# Native journeys and recovery

Proposal D32. Automate stable user interactions with Maestro on installed Android/iOS builds; use host fault controls where OS actions are not automatable. Record the actual mechanism. Native testing requires a built app, not an Expo Go/web approximation. [Expo/Maestro example](https://docs.expo.dev/eas/workflows/examples/e2e-tests).

## Critical flows

| ID | Steps and pass condition |
| --- | --- |
| N01 Discover | Launch as guest → search/category → map/list → Place → back. Preserve filters/scroll; deny location and use manual area. Block tiles: matching list remains usable. |
| N02 Directions | Select a documented origin/direction → compare available variants/party assumptions → inspect every leg. All figures change together; missing return route stays unavailable. GPS cannot replace origin. |
| N03 Offline restart | Save complete directions → terminate app → enable airplane mode/deny network → relaunch → Saved → open route. No login, session refresh, tiles or requests; all required directions/dates present. Capture app request instrumentation as well as blocked-network evidence. |
| N04 Interrupted save | Interrupt before fetch completion, during validation and immediately before/after local commit. Reopen: either complete new snapshot or prior valid snapshot, never partial “available offline.” Repeat with image failure and disk-full error. |
| N05 Updates/capacity | Reconnect: no automatic saved-ID upload. Explicit Check for updates surfaces changed/closed/removed routes. Decline retains labeled copy; interrupted accepted refresh preserves old copy. At count/byte limits, additions pause; optional-image eviction never removes directions. |
| N06 Private restart | Edit locally → kill/reopen → recover under the same account. Interrupt SecureStore writes/migrations; no plaintext fallback or cross-account draft access. Reselect the same/different photo after restart; resume only matching content. |
| N07 Submission/review | Save online → preview → submit; disconnect after server commit before response → retry. Exactly one submission, correct save version and one review decision. Session expiry pauses; conflicts preserve input. Reject→revise→independent publish retains prior public revision until commit. |
| N08 Account/privacy | Logout/switch accounts clears private stores/sends while public saves remain. Offline logout cannot claim server revocation. Rights request remains pending until verified effects; ordinary moderator cannot open admin privacy queue. |

## Failure injection

Use release-like test builds with narrowly scoped hooks for disk/transaction/key failures; strip these hooks from distributable production binaries. Ordinary E2E credentials never gain bypass authority. Confirm the final candidate's normal journeys separately without hooks.

Run loss, timeout, captive-portal/blackhole, late response, 429/503, malformed snapshot, unsupported schema and permission-revocation variants. Simulate duplicate taps, process death, device lock, background/foreground, clock rollback and rapid account switching. Corrupt a copied fixture database, never the user's real data. Native SQLite checks must use native storage, not an in-memory JS replacement.

Use app-controlled-request counters for “no offline requests”; an offline proxy capture alone cannot prove no attempted traffic. Test the counter instrumentation against a known attempted request before relying on it. OS background traffic is outside the app assertion.

Keep accounts/test seeds isolated and reset only run-owned data between flows. Preserve state across the specific restart/upgrade steps; clearing app data there would invalidate the test. Wait for observable states with bounded timeouts, not fixed sleeps. Save redacted failure screenshots/logs and the exact app/runtime/fixture version.
