# Offline, saving and recovery UX

Proposal D30 translates [local-data rules](../architecture/local-data.md) and [transaction rules](../backend/transactions.md) into visible states. Public snapshots and private drafts never share a storage/status label.

## Public route saves

| State | Copy/action contract |
| --- | --- |
| Not saved | “Save offline”; explain text directions and optional photos, excluding map tiles. |
| Fetching/validating | “Saving directions…”; cancel available; show received bytes if known, no fabricated percentage. |
| Committing | Brief saving status; never claim completion until the local transaction succeeds. |
| Complete | “Available offline”; show saved date, size, origin/direction, verification/fare dates. Optional photos have separate progress. |
| Interrupted/failed | “Directions weren’t saved”; retry. During refresh, say the previous saved version remains available. |
| Capacity reached | Explain route/storage limit, open storage management; never evict directions silently. |
| Update found | Show changed revision/date and material changes; “Review update,” then explicit atomic replacement. |
| Closed/removed | Persistent notice with known timestamp; retain the saved copy as historical directions until user removal. Never imply current availability. |

Saved directions open immediately after restart without authentication, tiles or requests. With unknown connectivity, start from local content. Online, offer “Check for updates”; explain selected route IDs are sent, and never bulk-check automatically under [Phase 6](../security/device-permissions.md). Use “Saved copy · last synced…” until refreshed. Verification/fare freshness is separate from synchronization; follow Phase 4 thresholds.

Refresh resets any quantity overrides for the old revision and asks the user to review party assumptions. Missing photos show placeholders without blocking text. Removal confirms the named route and releases its snapshot; shared photos remain while referenced. Storage management shows route count, text/image usage and remove controls.

## Private drafts and outbox

Visible states: “Saved on this device,” “Saved online,” “Waiting to send,” “Sending,” “Submitted for review,” “Sign in to continue,” “Resolve changes” and “Couldn’t send.” Only confirmed responses produce online/submitted labels. A local save is not a moderation submission.

Queue server commands only after explicit Save online, Send or Submit intent. Preserve the frozen request/key while retrying, with save-before-submit dependency ordering. Foreground reconnection may send previously authorized work after current session/permission checks; do not promise background delivery. Online draft saving does not publish anything.

Expose attempt status, safe retry and cancel-before-dispatch. Rate limits display the retry time. Expired sessions pause sending and offer reauthentication; denied management locks the draft. Version conflicts preserve input and require explicit comparison/reapplication. Expired queued requests require review before creating a new request key. Never turn a timeout into a fresh duplicate command.

Uploads distinguish waiting, uploading, processing, ready and rejected. After restart, request photo reselection when source bytes are unavailable; only resume matching content. Expired reservations explain restart. Processing failures offer removal/replacement, never a false success badge.

Logout/account switching warns about unsent private work, offers cancel/return to drafts, then clears private data according to policy. Public saved routes remain. Key/storage failure pauses private persistence with a recovery explanation; never fall back to unencrypted storage. Privacy requests show pending until confirmed fulfillment; local clearing and remote deletion are separate outcomes.
