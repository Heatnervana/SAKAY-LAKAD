# 35 — First swarm run: the two reviews

Recorded on December 22, 2026; it continues [note 31](31-swarm-results.md). Two fresh agents read the five modules against the migrations and the plans, without the orchestrator’s conclusions. They changed and ran nothing, and found no wrong rule. The fixes below were not reviewed again.

## 1. Fixed after the reviews

Each rule change began with a failing test. A test that only closes a gap cannot fail first, so the rule it guards was broken to prove it: a test caught each of 55 one-rule changes to the outbox and three contracts.

- **A paused rate limit lost its retry time,** which [offline states](../frontend/offline-states.md) asks the screen to show. It now keeps the time the server named.
- **Content that JSON would change is refused.** JSON writes `NaN` as `null`, which the server reads as unknown, and drops an `undefined` member. Queuing either now throws.
- **A request body is a copy,** so writing to it cannot change the command.
- **A wait is a finite number of seconds,** zero or more, and a gateway’s 503 can name one.
- **Untested rules now have tests:** month lengths, ID and time shapes in a route status, a negative mode share, a fractional effort score, a later save beside a finished submit, and sending a paused or finished command.
- **Two snapshot fixtures contradicted their own summaries.** Both are now answers the server could write.

## 2. Open questions

Proposals under [D61](../decisions-implementation-2.md), pending user review.

- **Abandon after reading.** [Contribution flows](../frontend/contribution-flows.md) wants an uncertain result reconciled before the draft is edited. Proposed: the screen reads the server’s draft before it offers `abandon`.
- **A snapshot that disagrees with its own summary is accepted:** a fare date beside “unverified”, or a charge key of another route. The server writes neither, so a rule should wait for real answers to test against.
- **A map box over 100 km is left to the server,** and a refused box still spends the shared public budget, so the map must limit its box.
- **A wait is capped at 86,400 seconds,** which holds only in a UTC session: the server’s daily wait adds `interval '1 day'`, 25 hours once a year where clocks change.
- **Pause reasons are coarse.** `FORBIDDEN` pauses as `denied`, though its only cause is an unconfirmed email, and `conflict` also covers a missing claim. The screen must read the field errors.

## 3. For the modules that come next

These add to [note 33](33-swarm-choices.md#4-for-the-modules-that-come-next).

Sender and store:

- Check the connection and the session before `markSending`. After it, a failed send counts as possibly sent.
- Store the outbox after `markSending`, before the request leaves. Call `recover` on every load.
- Give each send a timeout, settle it once and drop later answers.
- Keep a finished save’s version with the draft before queuing again or calling `clearDone`. After a replayed answer, read the draft.
- Keep the outbox in the account’s private database and check its shape on load.

Server:

- The post-restore conflict must not come as a plain `CONFLICT` ahead of the receipt lookup.
- Add an API case: save, save again under a new key, resend the first, expect a replay, not a conflict.
- Publication must recheck what submission checks: the contract refuses a route with no legs.

Screens:

- `unavailable` has no state in offline states.
- A notice’s time is the place’s update time.
- The check sends revision IDs with route IDs.

Deno needs an import map: the contracts import `zod` by bare name.
