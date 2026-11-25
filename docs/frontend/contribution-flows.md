# Contribution and moderation flows

Proposed under [Phase 5](../05-frontend.md); [write contracts](../backend/write-contracts.md) remain authoritative.

## Entry and authority

List your place first checks nearby/name matches through public discovery. Choose an existing place to request management, or create a new listing with owner/tourism-desk authority and bounded evidence. New intake requires online confirmed-email authentication; explain that public attractions can have an authorized tourism manager without private ownership. Existing-place claims provide no editing access until approved.

Show claim status independently from draft/publication status. Contributors may draft/submit a new intake while authority is pending; publication still requires approval. Never imply that submission proves ownership.

## Resumable steps

| Step | Fields and behavior |
| --- | --- |
| 1 Place | Name, kind/category, description, administrative area, location pin/coordinates, optional hours/contact and source. Label public contact and rights confirmation. |
| 2 Photos | Optional photos, rights, alt text, order; upload progress/reselection, processing/rejection. Allow removing a failed optional photo before submission. |
| 3 Directions | Named origin/destination, direction/variant, source/dates, access/parking/seasonality; separate records for return directions. |
| 4 Route legs | Numbered mode/from/to, landmarks/signboard, fare/basis/capacity, travel/wait, distance, effort and notes. Reorder through move controls; show missing essentials. |
| 5 Prices/offers | Required own-vehicle expense rows, separate entrance/guide/rental fees, optional charges and informational offers; explicit unknown values. |
| 6 Preview | Traveler-format preview labeled unpublished, assumptions, claim/upload status, validation summary; Submit for review. |

Steps 3–4 repeat for each documented route, bounded by backend limits. Show a step index with completed/error states; allow revisiting earlier steps. Opening a numeric field never turns unknown into zero. Use PHP labels and decimal entry validated into centavos; reject excess precision instead of rounding silently.

Autosave to the encrypted local draft after edits, reporting success only after persistence. Offer explicit Save online for server draft synchronization. Leaving a successfully saved local draft needs no interruption. A failed local write offers stay/discard; public browsing remains available.

Submit freezes the reviewed content, saves it online before submitting, and shows waiting-to-send while disconnected. Construct the submission request using the draft-save receipt's committed version. Only a submission receipt changes the state to submitted. Keep queued submissions read-only until canceled before dispatch; an uncertain in-flight result must reconcile before editing/replacing it. Do not queue duplicate taps.

Rejected submissions retain feedback and an immutable copy; “Revise” clones into a new draft after comparing the current published base. Published listings remain visible during edits/review. Conflicts show current versus local sections; users choose what to reapply to a fresh draft/version before submitting again.

## Moderation

Queues separate revisions, claims and reports. Review shows submitted/current facts, changed routes/fares/photos, management evidence and source dates. Distinguish owner-facing feedback from private notes with explicit labels.

Require current MFA/authority before each decision. Disable self-review with a reason; server enforcement still applies. Reject requires actionable feedback. Publishing a withdrawn place requires a separate explicit relist confirmation. A stale version refreshes the comparison and clears the pending decision.

Reports offer resolved/dismissed outcomes and links to the relevant listing; resolving a report never edits public facts. Urgent closure/access reports receive priority triage. No offline approval queue or role-assignment screen is included.
