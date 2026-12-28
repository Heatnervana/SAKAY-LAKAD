# 39 — Online and focus state

Recorded on December 23, 2026 under D42: no commit or push. The user chose “Online and focus state” from the open I00 work, which asks to “connect network/app-state lifecycle without making Saved depend on authentication or network initialization”.

## 1. What changed

- **Packages.** `npx expo install expo-network @tanstack/react-query` added `expo-network` ~58.0.6 (the SDK 58 version) and `@tanstack/react-query` 5.108.9 (latest stable per `npm view`). `expo-network` needs no config plugin; its manifest adds `ACCESS_NETWORK_STATE` and `ACCESS_WIFI_STATE`.
- **`src/platform/connectivity.ts`.** `watchConnectivity` reads the starting network state, then follows changes; a change outranks a slower starting read, and a failed read keeps the last state. `watchAppFocus` follows AppState; only `active` is focused.
- **`src/bootstrap/providers.tsx`.** `AppProviders` holds one `QueryClient` and, on Android and iOS, gives those watchers to TanStack Query’s `onlineManager` and `focusManager`. `src/app/_layout.tsx` wraps the app in it.
- **Probe screen.** `tests/native/readiness.tsx`, a development-only screen ([note 38](38-release-without-probes.md)), gained a Lifecycle card: the live network state and a count of focus changes.

Nothing queries a server yet, so no screen behaves differently. Saved places and drafts read SQLite directly.

## 2. Choices

Proposal D65, pending review:

- **Unknown is online.** Offline means `isConnected` or `isInternetReachable` is `false`. A wrong “offline” would hold every request; a wrong “online” only lets one fail and retry.
- **The web keeps its defaults.** TanStack Query already follows the browser’s network events and page visibility.
- **Nothing waits.** The providers render their children at once.

## 3. Tests

- `src/platform/connectivity.test.ts` (8 tests): reachability, the starting read and its races, a failed read, stopping, app states.
- `src/bootstrap/providers.test.tsx` (4 tests): children render before any network answer; the managers follow the device; a query pauses offline and runs once online; the web sets nothing.
- `tests/network-test-double.ts`, an always-online network, replaces jest-expo’s stub in the navigation and contributions suites. That stub’s listener returns no subscription.

## 4. Checks

Typecheck, lint, the format check and Jest (726 tests in 43 suites) passed. The first run failed until mock variables were renamed with a `mock` prefix, as Jest requires, and the app suites got the test double.

`npx expo-doctor` passed 19 of 20 checks after one retry of its schema check, which had hit a network error. The other check, like `npx expo install --check`, lists six patch releases published since [note 32](32-expo-patch-update.md), led by `expo` 58.1.5. They predate this change; [note 40](40-expo-patch-update-2.md) applies them.

`gradlew assembleDebug -PreactNativeArchitectures=x86_64` took 10.6 minutes: 102 MB, SHA-256 `bc9a793f…3be1c507`. The installed app holds both permissions.

`gradlew assembleRelease` took 21.6 minutes: 38 MB, SHA-256 `ea2b5c30…a1e2eda8`, still without “readiness” in its bundle. Installed and opened in airplane mode, it showed Explore with no app errors.

## 5. Emulator

The debug build loaded 1,555 modules from Metro and opened `sakaylakad-dev://readiness`:

| Step                                       | Lifecycle card                  |
| ------------------------------------------ | ------------------------------- |
| Open, network on                           | online; 1 focus change, focused |
| `cmd connectivity airplane-mode enable`    | offline                         |
| Home, then reopen                          | 3 focus changes, focused        |
| Airplane mode off, Wi-Fi and data back on  | online                          |
| Force-stop and cold start in airplane mode | offline at once                 |

`svc data disable` left the emulator’s mobile network up, so airplane mode was used. Saved opened offline. All 10 storage probes passed; their data was removed. `logcat` showed no `ReactNativeJS` or `AndroidRuntime` errors.

## 6. Not covered

No real query runs on a device yet; only the providers test shows one pausing offline. iOS is deferred.
