# 33 — First swarm run: choices the lanes made

Recorded on December 22, 2026 as proposals under [D61](../decisions-implementation-2.md), pending the user’s review. The plans left these points open, and the modules in [note 31](31-swarm-results.md) had to choose. Each is cheap to change now, before a screen, an adapter or an Edge function depends on it.

## 1. Shared contracts

- **Requests are strict, answers tolerant.** A request with an unknown key is refused, as the server refuses it. An answer’s unknown keys are dropped, so a newer server does not break an older app.
- **IDs follow the server’s own pattern:** hexadecimal digits in either case, not only the RFC versions.
- **A timestamp keeps a real clock,** 00:00:00 to 23:59:59.
- **Typed text is trimmed,** as the server trims it. A blank, or `null` for an optional key, is refused: the caller leaves the key out. The server would read both as absent.
- **Answer keys that a listing needs before it is submitted are never null.** Two rows that exist only in the database tests would be refused: `fixtures.psql` line 151 and `04_public_reads.test.sql` lines 211-216.
- **A place’s `contact` is not declared,** so the app drops it until a screen shows it.
- **The trip summary leaves two things unchecked:** an assumption may name a `required:` charge, and an unknown total time is accepted even when nothing is listed as missing.

## 2. Saved-route update checks

- A saved copy with no server revision, or with an ID the server never issued, is not sent. It is reported as uncheckable.
- A server ID repeats without regard to letter case. Any other ID repeats only when written the same.
- A closed route is reported as closed even when a newer version exists.
- An answer that does not line up with its request is refused whole, and no route is labelled from it.

## 3. Contributions outbox

- **Retry wait:** 1, 2, 4, 8 and 16 seconds plus up to a quarter. The plan asks for jitter and names no amount.
- **Rate limits:** when the server names a wait, the command retries after the longer of the two waits, as one of its five retries. Without one it pauses.
- **`INTERNAL` and unknown codes** pause the command as possibly applied.
- **No local expiry.** The outbox never calls a command too old. The server does.
- **What a refusal proves.** `CONFLICT`, `VALIDATION_FAILED`, `BAD_REQUEST` and `TOO_LARGE` show that no send took effect. Every other refusal comes before the server looks for the command’s receipt, or from more than one place. After one of those, a command whose earlier send got no answer stays in doubt.
- **Two ways out of the queue.** `cancel` removes a command that certainly did not take effect. `abandon` removes one whose outcome is unknown, and the screen must say so.
- **One use per key,** and no new command for a revision with unfinished work.
- **`clearDone`** removes finished commands once the caller has kept their receipts.

## 4. For the modules that come next

- The contract’s `PlaceKind` and `PlaceCategory` do not mean what `src/features/places/domain/place.ts` means by those names.
- An update notice carries the revision ID in the server’s lower-case form.
- The sender must turn a 401 that has no envelope into `UNAUTHENTICATED`, and build every result from a parsed envelope.
- Before `abandon`, read the draft from the server ([note 35](35-swarm-reviews.md)).
- The contract files import each other without file extensions. Deno will need its own setting for that.
