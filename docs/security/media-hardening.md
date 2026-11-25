# Media security and cleanup

Proposal D31 supplements the [upload contract](../backend/uploads.md); its quotas, byte limits and capability lifetime remain binding.

## On the device

System pickers can produce app-cache file URIs; do not treat a URI as proof that private bytes stayed in memory. Inventory picker, resize, preview and upload caches. [Expo ImagePicker](https://docs.expo.dev/versions/latest/sdk/imagepicker/).

Process one selection at a time. Check encoded size/dimensions before expensive work; use bounded decode/re-encode to an accepted format. Prefer streaming from the selected source. If temporary plaintext copies are unavoidable, restrict them to app-private, backup-excluded staging, delete immediately after conversion/upload/cancel/background, and clean crash remnants before private screens initialize. Never delete the user's original library asset. This is a transient-processing exception, not an offline plaintext photo cache.

Any app-owned copy retained between steps must be authenticated-encrypted with a random per-selection key held only for the foreground session; use supported AES-GCM with fresh nonces and full authentication tags, not handwritten cryptography. Test Expo's [AES-GCM APIs](https://docs.expo.dev/versions/latest/sdk/crypto/) and memory limits before adoption. Clear keys/staging on background or restart; resume requires reselection/hash matching. Cleanup failure blocks further photo processing and reports a safe error. Flash-file deletion is not a guaranteed physical overwrite.

This refines Phase 2's no-persistent-plaintext requirement; if the chosen native pipeline cannot meet the bounded temporary-file rules, uploads cannot ship. Do not claim end-to-end encryption: trusted processing workers decrypt source images.

## At the service

Reserve the full source/derivative allowance before signing; immutable server-selected paths only. Reject arbitrary URLs, path traversal, overwrite, cross-place references and unreserved uploads. Direct Storage writes remain denied. Verify bucket limits and every alternative Storage ingress path, including repeated partial TUS resources.

Workers inspect actual bytes, MIME signature, hash, dimensions and frame count; enforce the existing 8 MiB/8-megapixel/4,096-dimension limits. Re-encode a metadata-free derivative within 1,600 pixels/1 MiB. Decoder isolation has bounded memory, CPU and retry limits; malformed metadata or decompression bombs must not exhaust the worker. Inspect outputs to prove EXIF/GPS removal.

Only ready derivatives can enter moderation/publication. Review recognizable people, private addresses and contact details for a valid publication basis; rights confirmation by an uploader alone does not authorize everyone pictured. No identity-document or sensitive personal-data uploads. Flag prohibited material for restricted handling rather than copying it into general logs.

## Expiry and erasure

Keep read URLs at five minutes and out of logs/public caches; originals never become public. Deleting/revoking an account stops new authorization but does not retract issued capabilities. Hold reservations through the 26-hour-plus-one-minute TUS safety horizon and confirmed cleanup; test this bound against the provider.

Delete original bytes and abandoned derivatives on the [retention schedule](retention.md), reconciling both object storage and metadata. An original that has been purged is no longer previewable; show the sanitized derivative instead. Remove expired links from UI memory; previously downloaded public photos cannot be remotely erased from other devices.
