# 02 — Native app shell

Executed 2026-11-17 at the project root, after [stage 01](01-environment.md).

## 1. Install navigation and local assets

Followed the official [Router installation](https://docs.expo.dev/router/installation/) and [SDK 58 test setup](https://docs.expo.dev/develop/unit-testing/). Commands used approved registry access:

```powershell
npm.cmd exec -- expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar expo-dev-client expo-font expo-splash-screen expo-system-ui @expo/vector-icons
npm.cmd install react-dom@19.3.0 @expo-google-fonts/inter @expo-google-fonts/space-grotesk --fetch-timeout=30000 --fetch-retries=1
npm.cmd install --save-dev jest-expo@~58.0.14 jest@^30 @types/jest@^30 @testing-library/react-native@^14 eslint eslint-config-expo@~58.0.4 prettier --fetch-timeout=30000 --fetch-retries=1
npm.cmd exec -- expo install react-native-web
npm.cmd exec -- expo install expo-asset
```

The Router install selected React DOM 19.3.1, conflicting with React 19.3.0; an initial fonts-only install failed. Explicitly installing **React DOM 19.3.0** resolved that conflict. `npm ls react react-dom --depth=1` confirmed aligned versions. No peer checks were bypassed.

Tests exposed missing `expo-asset`. Installed its SDK-compatible version, then manually added its plugin: Expo cannot rewrite dynamic `app.config.ts`, so that install command returned exit 1 **after npm succeeded**. Configuration was corrected before verification.

The lockfile records all versions, including Router **58.0.31**, jest-expo **58.0.14**, Jest **30.5.2**, Testing Library **14.1.0**, ESLint **9.39.5** and Prettier **3.10.1**. Use `npm.cmd ci` for later locked installs.

## 2. Configure the local application

Replaced the generated `app.json` with `app.config.ts`: local package/bundle ID `com.sakaylakad.local`, scheme `sakaylakad-dev`, system appearance, Router/font/asset/splash plugins and OTA disabled. These identifiers are local placeholders, not registered store identities. No EAS project or backend was provisioned.

Added strict TypeScript, Expo ESLint, Prettier and Jest configuration. Explicit Jest types resolve TypeScript 6's missing test globals. Tab icons use the app's semantic colors, avoiding incompatible nullable/native color types.

## 3. Build the first screens

`src/app/` contains Router entries and layouts. Feature screens live under `src/features/`; shared text, controls and light/dark tokens under `src/shared/`. Fonts load from package files bundled with the app, with no remote font download. Imported only the three selected font weights.

Built Explore/search/categories, two visibly fictional destinations, destination details, an honest Saved empty state and guest Profile. Added recovery for unknown place IDs and routes. UI strings are centralized; controls have labels and selection state, support text scaling and use 48-unit minimum targets where custom controls are used.

The sample content exercises the shell; it does not satisfy I01's route/offline acceptance. Maps, directions, persistence, accounts and backend remain pending.

## 4. Verify incrementally

Observed two search assertions fail before implementing filtering. A navigation assertion then failed because tapping a card stayed on `/`; connected its Router handler. See [verification results](03-verification.md) for final checks and limits.

Added `npm.cmd run preview` using Expo's web target for PC visual inspection. This uses the same React Native screens; Android still requires a native development build.
