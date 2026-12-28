# Native dependency review

Current [D35 project mode](../project-mode.md) permits local Android progress while unavailable iOS/hosted evidence remains deferred. Verify packages on the platforms actually tested; never claim full compatibility from partial evidence.

I00 shell dependencies are in the [setup record](../setup/02-app-shell.md). I01 added Expo SQLite and Zod for the [traveler demo](../setup/05-offline-traveler-demo.md). I00 later added SecureStore and Crypto for [encrypted drafts](../setup/36-encrypted-drafts.md), and TanStack Query with `expo-network` for [online and focus state](../setup/39-online-focus-state.md). Remaining package additions are proposals. Native device compatibility is pending.

## Core compatibility

| Package/tool | Proposed baseline and evidence |
| --- | --- |
| `expo`, `react-native`, `react` | SDK 58, RN 0.88.x, React 19.3.0; use Expo's compatible patch versions. [SDK matrix](https://docs.expo.dev/versions/latest/), [stable release](https://expo.dev/changelog/sdk-58). |
| Node/npm | Node 22.x, minimum 22.13, with bundled npm; record exact tool versions when scaffolding. [Tool requirements](https://expo.dev/changelog/sdk-58#tool-version-bumps). |
| `@maplibre/maplibre-react-native` | 11.5.1, the current stable release checked. Requires RN ≥0.80 and New Architecture; configure its Expo plugin and rebuild. [Release](https://github.com/maplibre/maplibre-react-native/releases/tag/v11.5.1), [requirements](https://maplibre.org/maplibre-react-native/docs/setup/getting-started/), [Expo setup](https://maplibre.org/maplibre-react-native/docs/setup/expo/). |
| `@supabase/supabase-js` | Stable 2.x; current release checked: 2.119.0. Use one client and a SecureStore-backed session adapter. [Releases](https://github.com/supabase/supabase-js/releases), [native setup](https://supabase.com/docs/guides/auth/quickstarts/react-native). |
| `@tanstack/react-query` | Stable 5.x; connect `onlineManager` to `expo-network` and `focusManager` to AppState. [Native integration](https://tanstack.com/query/latest/docs/framework/react/react-native). |
| `zod`, `zustand` | Zod 4.x; Zustand 5.x only when shared UI state needs it. Pin compatible stable patches. [Zod](https://zod.dev/), [Zustand releases](https://github.com/pmndrs/zustand/releases). |
| Jest/component tests | SDK-matched `jest-expo`, Jest 30, `@types/jest` and Testing Library 14.x; checked stable library release: 14.1.0. [Expo migration requirements](https://docs.expo.dev/develop/unit-testing/#migrate-tests-to-sdk-58), [library releases](https://github.com/callstack/react-native-testing-library/releases). |

Inference: the documented version floors align. This does not prove the complete native combination builds or behaves correctly. No replacement of the fixed stack is proposed.

## Expo-managed native packages

Resolve `expo-router`, `expo-dev-client`, `expo-updates`, `expo-sqlite`, `expo-secure-store`, `expo-network`, `expo-location`, `expo-font`, `expo-image`, `expo-image-picker`, `expo-image-manipulator`, `expo-file-system`, `expo-crypto`, `react-native-screens` and `react-native-safe-area-context` through `npx expo install` after implementation approval. Add Router peers from the selected template. Use `react-native-url-polyfill` for Supabase's documented native setup. Keep TypeScript strict and SDK-compatible; add no styling framework or ORM.

Use config plugins for MapLibre, SecureStore and SQLite SQLCipher. Expo Go cannot validate MapLibre or SQLCipher. Native plugin changes require a rebuilt binary. SQLCipher support must be checked at runtime before private persistence. [SQLite configuration](https://docs.expo.dev/versions/latest/sdk/sqlite/#sqlcipher).

## Devices and host

SDK 58 documents Android 7+/API 24 and iOS 16.4+; use these floors rather than MapLibre's lower Android minimum. [OS matrix](https://docs.expo.dev/versions/latest/#support-for-android-and-ios-versions).

Develop Android on Windows; use EAS for iOS builds and test a physical iPhone or hosted simulator. A local iOS simulator requires macOS. Physical-device signing requirements and costs belong in Phase 8. [Expo simulator guidance](https://docs.expo.dev/workflow/ios-simulator/). Maestro supports Windows with Java 17+; select a stable CLI release during tool setup. [Maestro installation](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli.md).

## Verification before feature work

After implementation approval: recheck stable releases, create the lockfile, run Expo dependency/doctor checks, then build Android/iOS development clients. Verify map rendering, SQLite encryption, large-session persistence/refresh, restart offline and one component test. Check app/Edge shared-contract bundling separately. Freeze versions only after these pass; never suppress peer conflicts to force installation. Package/native changes require rerunning the affected checks.
