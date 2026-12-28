# 20 — Field help and errors on the web

Done on December 21, 2026 under D42: local files only, no commit or push. It fixes the first item [note 19](19-walks-after-fixes.md) saw on the way: on the web, a text field's help or error was not tied to its input.

## 1. Cause

`Field` in `src/shared/ui/form.tsx` passed its help or error text as `accessibilityHint`. Android and iOS read that hint after the label. react-native-web 0.21.4 drops it, so the page input had no description, and a field with an error was not marked invalid. A screen reader on the web heard only the label. The error was still announced once when it appeared, through `role="alert"`.

## 2. Change

- `Hint` takes an optional `nativeID`, which react-native-web renders as the `id` of the help or error text.
- `Field` makes one id per field with React's `useId` and passes it to its `Hint`.
- On the web only, the input gets `aria-describedby` with that id whenever there is help or an error, and `aria-invalid="true"` while there is an error.
- Phones keep `accessibilityHint` and are otherwise unchanged. React Native's types do not list the two attributes, so the web props go through one spread typed as `object`, with a comment saying why.

`Choice` and section-level hints are unchanged. A choice's error is still announced through `role="alert"` but is not tied to its chips.

## 3. Tests

Four tests were added to `src/shared/ui/web-state.web.test.tsx`. They render through react-native-web into jsdom and follow `aria-describedby` to the text it names:

- help only: described by the help, not invalid;
- an error: described by the error, `aria-invalid="true"`;
- neither: no description and no invalid mark;
- two fields on one page: each described by its own text.

Before the change, the first, second and fourth failed. The third passed, since nothing was linked yet.

## 4. Verification

| Check                                                       | Result                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test -- --runInBand`                                   | 145 tests in 24 suites passed on three runs. The first run after the change had one failure in `tests/contributions.test.tsx` (“Explore and Profile both lead to My places”), which passed alone and on every later full run. It does not render a `Field`.                                                                     |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed.                                                                                                                                                                                                                                                                                                                         |
| Browser pane, 390 px light, new draft                       | Place step: Area, About and Opening hours were described by their help; Place name, which has none, had no description. Route legs, fare: described by its help; after typing `3o`, `aria-invalid="true"` and described by “Use digits only…”; after `30`, back to the help with no invalid mark. No duplicate ids on the page. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The test draft was discarded.

## 5. Still open

- Not heard with a real screen reader (NVDA, Narrator, VoiceOver or TalkBack).
- Choice errors are not tied to their chips. Fixed in [note 24](24-choice-descriptions.md).

## 6. How to rerun

In PowerShell run `npm.cmd test -- --selectProjects web` for the web tests, or `npm.cmd test` for all.
