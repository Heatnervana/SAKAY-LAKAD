# Device permissions and local protection

Proposal D31 supplements [local-data policy](../architecture/local-data.md). Native configuration and device evidence remain release gates.

## Permissions and transmission

| Capability | Proposal |
| --- | --- |
| Location | Foreground, only after Near me and a purpose explanation. Accept approximate location; manual area selection works after denial. No background permission or movement history. |
| Photos | User-selected still images through the system picker; no blanket library scanning. No camera, microphone or video capture in the pilot. Inspect generated manifests for inherited permissions. |
| Notifications/contacts/tracking | None requested. Foreground retry is sufficient; no advertising ID, contact access or third-party behavioral analytics. |
| Network | TLS with platform validation; no cleartext exceptions or custom certificate-validation bypass. External contact URLs open only after user action. |

Near-me coordinates are transient request inputs, not retained profile fields. Tile services necessarily receive network requests revealing the viewed map area and IP; document this in the processor inventory. Never claim maps are wholly local.

Saved-route checks require “Check for updates” or a specific route refresh. Explain that selected route IDs go to the service, use public authorization without an account token, and retain no per-user saved list. Do not bulk-check on reconnection by default. Offline freshness remains uncertain until a requested check succeeds.

## Keys and caches

Use random per-account/environment private-database keys in SecureStore, with iOS WHEN_UNLOCKED_THIS_DEVICE_ONLY where supported. Verify SQLCipher at runtime and inspect database/WAL files. Persist bounded session records atomically; key failure disables private persistence, never public saved directions. Test device lock, interrupted refresh, reinstall and account switching. SecureStore documents platform storage and backup limitations. [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/).

Exclude private databases, outbox, tokens, media staging and public saved-route databases from OS cloud backup/device-transfer paths. Public destination facts do not make a person's saved list public. Test actual Android/iOS restore artifacts; key exclusion alone does not exclude the database. No secrets in AsyncStorage, query persistence, clipboard, notifications, crash payloads or navigation state.

Clear private memory, pending sends and app-owned keys/files on confirmed logout/account switch; close database handles before cleanup. An offline device cannot learn remote revocation immediately. On reconnection, check authorization before showing refreshed private content or sending edits. Cover private screens in app-switcher previews; test platform behavior without promising screenshot prevention.

## Links and lifecycle

Use exact environment-specific auth redirect allowlists and validated callback state/PKCE where the selected Auth flow supports it. Prefer verified application links for production callbacks. Never put access/refresh tokens into general navigation URLs, logs or analytics; reject unexpected schemes, hosts, paths and account-changing callbacks.

Require explicit confirmation before opening reviewed phone/email/HTTPS contacts. Never fetch submitted URLs server-side as previews. Local public snapshots remain until user removal; private media follows the [staging plan](media-hardening.md). First-install marker loss clears app-owned lingering session keys before enabling account features. Reinstall is not evidence of server logout.
