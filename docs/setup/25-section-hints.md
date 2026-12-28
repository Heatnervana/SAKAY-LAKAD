# 25 — Section problems reach the buttons that fix them

Done on December 21, 2026 under D42: local files only, no commit or push. It closes the open item in [note 24](24-choice-descriptions.md): a problem with a whole section was announced as an alert but tied to no control.

## 1. Where this applies

The only section-level problem is on Route legs, under `route.legs`: “Add at least one leg.” or “An own-vehicle route needs at least one drive.” Both are fixed by adding a leg, so the add buttons (Add a ride, Add a walk, Add a drive) now carry the problem.

## 2. Change

- `src/shared/ui/form.tsx`: new `useDescription(text)`. It returns an id for the `Hint` and the props to spread on each control: the text as the phone hint and, on the web, `aria-describedby`. Without text the controls stay undescribed. `Choice` now uses it too, in place of its own copy of the same code.
- `src/features/contributions/presentation/route-steps.tsx`: the legs step gives its section `Hint` that id and spreads the props on each add button.

As before, the problem waits until the step has been left once. Until then the buttons have no description.

## 3. Tests

- `tests/contributions.test.tsx`: after leaving an empty Route legs step, Add a drive and Add a walk have “Add at least one leg.” as their hint. In the own-vehicle case, Add a drive has no hint before the step is left and the drive problem after.
- `src/shared/ui/web-state.web.test.tsx`: two buttons beside a section `Hint` point at its error and are undescribed without one.

Both failed before the change.

## 4. Verification

| Check                                                       | Result                                                                                                                                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test -- --runInBand`                                   | 154 tests in 24 suites passed.                                                                                                                                              |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed.                                                                                                                                                                     |
| Browser pane, 390 px light                                  | New draft, Route legs opened: Add a ride and Add a walk undescribed. After leaving for Prices and coming back: both described by “Add at least one leg.”, no duplicate ids. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The test draft was discarded.

## 5. Seen on the way

Leaving the empty Prices and offers step ticked it as complete, because prices and offers are optional. After a reload it shows no tick, since [note 23](23-step-ticks.md) does not count an empty step as finished. Fixed in note 23, section 7.

## 6. Still open

- Not tried with a real screen reader or on a phone.

## 7. How to rerun

In PowerShell run `npm.cmd test`.
