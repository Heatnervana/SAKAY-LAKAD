# Device and accessibility coverage

Proposal D32. Lock exact models, OS patches, emulator images and test-tool versions during the first native compatibility check. The proposed [dependency baseline](../architecture/dependencies.md) is unbuilt; this matrix does not invent supported OS versions.

## Device matrix

| Target | Minimum evidence |
| --- | --- |
| Android minimum | Emulator at the app's oldest supported API, derived from all native dependencies; N01–N08 and migration/permission checks. |
| Android current | Emulator on the current stable supported OS; full journey regression, system navigation and display scaling. |
| Modest Android | Physical ARM64 phone with ≤4 GiB RAM and roughly 360–412 logical-unit width; performance, TalkBack, storage/key, photo, background and weak-network checks. |
| iOS minimum | Simulator at the minimum deployment target; N01–N08, safe areas, keyboard, deep links and upgrade paths. |
| iOS current | Simulator on the current stable supported OS; full journeys and rotation/window-size checks. |
| Small iPhone | Physical supported iPhone around 375–390pt portrait width; VoiceOver, Keychain/reinstall, photo staging, performance and airplane-mode restart. |

Minimum/current rows may share an OS only when the supported range contains one version. Test a 320-unit layout fixture for narrow content reflow without claiming an unsupported device. Include landscape and a wider resizable window; no tablet-specific feature is implied.

Windows can host Android development/testing; iOS Simulator needs a macOS/Xcode runner. Maestro documents Windows/macOS/Linux CLI installation with Java 17+. Verify the locked tool's actual device support with a smoke flow rather than assuming every new OS works. [Maestro setup](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli), [platform setup](https://docs.maestro.dev/get-started/quickstart.md).

Missing physical devices or macOS capacity leaves the corresponding gate unverified; record it explicitly rather than substituting browser screenshots. Emulator/simulator binaries and signed physical-device binaries are separate artifacts built from the same source/runtime.

## Manual accessibility cases

| ID | Pass criteria |
| --- | --- |
| UX01 Reading/action order | Complete discovery→route→save and editor→submit with TalkBack/VoiceOver. Headings, selected states, progress, errors and changes announce meaningfully; no focus trap or inaccessible nested action. |
| UX02 Scaling/layout | Both themes, default and largest OS text/display settings; long names/origins/fares and Filipino-length placeholder strings wrap without clipped amounts/actions. Keyboard/safe areas never cover a field or primary action. |
| UX03 Alternatives | Every map selection and leg reorder works without dragging; unavailable variants explain why. Color is supplemented by text/icons; reduced motion removes optional animation. |
| UX04 Contrast/targets | Measure actual rendered allowed pairs and states, ≥4.5:1 text, ≥3:1 meaningful boundaries, ≥44pt iOS/48dp Android targets; verify focus and control spacing. |

Repeat loading, empty, partial, error/retry, offline, stale, permission-denied and conflict states on the affected screen. Check system back gestures, screen-reader focus restoration after sheets and error-summary navigation. Use the [component checklist](../frontend/components-accessibility.md) as the inventory, not a claim that automation proves accessibility.

Attach model/OS/theme/font settings and evidence to each run. Retest affected components after font/token/native-navigation changes; final release requires both platform readers on physical devices.
