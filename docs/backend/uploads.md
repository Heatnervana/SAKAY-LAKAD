# Media and asynchronous work

All ordinary JSON contracts use [Phase 4](../04-backend.md). Photo processing is a durable workflow, not part of the publication transaction.

## Reservation and upload

1. `reserve_upload_v1` checks C authorization, declared size/type/hash, rights confirmation and quotas. Allocate a fresh asset UUID/object key. Reserve the full 8 MiB source limit plus 1 MiB derivative allowance, regardless of declared bytes, so a signed token cannot exceed the charged capacity.
2. Edge `member-v1/upload-ticket` accepts assetId. `authorize_upload_ticket_v1` rechecks caller/reservation and records each issuance attempt, capped at three/asset. Sign only the stored quarantine path, without overwrite, within one minute of authorization. Capability issuance is not an idempotent business receipt; every retry reauthorizes and updates its retention deadline.
3. Use Supabase TUS with signed token in `x-signature`; the documented chunk size is 6 MiB. Persist only encrypted upload identifiers/offsets, not token-bearing URLs in public caches. Resume only when the selected file still matches the expected hash. [Resumable uploads](https://supabase.com/docs/guides/storage/uploads/resumable-uploads).
4. Edge `member-v1/finalize-upload` calls `queue_media_processing_v1` with assetId/common mutation fields; authorize and queue quarantine processing. Return 202 with assetId/state. Workers inspect Storage independently; a reconciler finds completed uploads with lost client acknowledgments.

Signed upload tokens last two hours; a TUS resource may last another 24 hours after creation. Hold reservations until at least 26 hours plus one minute after the last issuance authorization, then confirm cleanup. Cancellation does not revoke issued tokens. Test continuation/expiry behavior before release. Expired uploads need a new reservation/key. [Token lifetime](https://supabase.com/docs/reference/javascript/storage-from-createsigneduploadurl), [TUS lifetime](https://supabase.com/docs/guides/storage/uploads/resumable-uploads#upload-url).

## Sanitization and persistence

Bucket-enforced source limit: 8 MiB; accept JPEG/PNG/WebP only. Worker checks byte signature, declared/actual size/hash, single-frame decoding, ≤8 megapixels and ≤4,096 pixels per dimension. Reject SVG, animation, malformed/oversized decodes and MIME mismatch. Re-encode to JPEG/WebP, strip metadata, bound long edge to 1,600 pixels and derivative size to 1 MiB. Client resizing alone is insufficient.

Keep originals and derivatives in private buckets with immutable names. Mark ready only after derivative upload and verified metadata succeed. Worker failure leaves quarantine/rejected status with a safe error code; never publish a half-processed asset. Verify processor CPU/memory limits on the selected runtime before enabling uploads.

Use `media_assets` as the durable queue. Service-only `claim_media_jobs_v1(limit≤10)` returns leased asset IDs/tokens; `finish_media_job_v1(assetId,leaseToken,resultMetadata)` verifies the lease/asset; `expire_media_assets_v1(limit≤20)` cleans expired unreferenced assets. Retry processing three times; expired leases recover. Reconcile external failures; SQL rollback cannot undo Storage writes. Test repeated partial TUS uploads against provider limits; byte reservations bound final objects, not all transient ingress.

## Read links and privacy

Edge `public-v1/photo-links` signs public-authorized paths. `member-v1/asset-preview` calls `authorize_asset_preview_v1(assetId)` with live-session C/M checks. TTL is five minutes; private originals use no-store. Accept no arbitrary paths/URLs. Existing links may remain usable until expiry; withdrawal stops new public authorization. [Phase 6](../security/media-hardening.md) denies direct client Storage reads and specifies staging/disposal; purged originals cannot be previewed.

Privacy fulfillment also runs asynchronously from durable requests. Trusted workers verify identity and apply Phase 6 retention/deletion rules, revoke sessions and mark completion only after confirmed effects. Client requests receive pending status, never a premature deletion guarantee.
