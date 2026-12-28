# 24 — Choice help and errors reach their chips

Done on December 21, 2026 under D42: local files only, no commit or push. It closes the open item in [note 20](20-field-descriptions.md): a choice’s help or problem, such as “Choose a category.”, was shown and announced as an alert, but a screen reader moving between its chips did not hear it.

## 1. Change

`src/shared/ui/form.tsx`:

- A new local helper, `webDescription`, holds the web-only attributes. `Field` now uses it in place of its inline object, so the two controls share one rule.
- `Choice` gives its help or error text an id. Every chip gets the same text as its phone hint and, on the web, points at it with `aria-describedby`.
- The chips are not marked `aria-invalid`. They are toggle buttons, and an unpicked option is not wrong in itself; the problem is read as the description.

Choices covered: Category, the commute or own-vehicle choice, each leg’s mode, fare basis and effort, and the price kind and basis.

## 2. Tests

- `src/shared/ui/form.test.tsx`: a chip’s `accessibilityHint` is the choice’s error.
- `src/shared/ui/web-state.web.test.tsx`: with help only, every chip is described by the help; with an error, by the error. A choice with neither leaves its chips undescribed.

Both failed before the change.

## 3. Verification

| Check                                                       | Result                                                                                                                                                                                                    |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test -- --runInBand`                                   | 153 tests in 24 suites passed.                                                                                                                                                                            |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed.                                                                                                                                                                                                   |
| Browser pane, 390 px light                                  | New draft: all seven category chips described by the category help. After leaving Place empty and coming back: each described by “Choose a category.”, none marked invalid, no duplicate ids on the page. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The test draft was discarded.

## 4. Still open

- Not tried with a real screen reader or on a phone.
- Section-level hints, such as the legs list’s “Add at least one leg.”, are still not tied to a control. Fixed in [note 25](25-section-hints.md).

## 5. How to rerun

In PowerShell run `npm.cmd test`.
