# Swarm prompt for parallel agents

Proposal D54 in [decisions](decisions-implementation-2.md); [first run](setup/28-swarm-run.md), [results](setup/31-swarm-results.md). To start, send this; a slice can replace the scope:

> Orchestrate this with parallel subagents: follow `docs/swarm-prompt.md`. Scope: next unblocked work.

The rest addresses the orchestrator, under the [project guide](../AGENTS.md).

## Ground rules

Checked 2026-12-22; verify them first.

- **Nothing since the first commit is committed**, and D42 forbids agent commits. A worktree or cloud session would lack that work (D39), so every agent works in this checkout and none runs `git add`, `commit`, `push`, `stash`, `checkout`, `restore`, `reset` or `clean`.
- **This PC has 8 GB of memory.** Only you start heavy processes, one at a time: full Jest, typecheck, lint, the preview server, Gradle, the emulator, Supabase. At most two workers write at once; under 1,500 MB free, one.
- **The backend’s location (D46) waits on the user.** Report it as blocked. Apart from shared contracts, change `supabase/` and `tests/api/` only through one worker, while `npx --no-install supabase status` shows a local stack.

## 1. Prepare

1. Read the [roadmap](09-roadmap.md), the scope’s slice file and the [setup log](setup-log.md) status.
2. In Git Bash, save a baseline under ignored `.tools/`. Stop if a command fails.

   ```bash
   B=.tools/swarm/$(date +%Y%m%d-%H%M) && mkdir -p "$B"
   git ls-files -co --exclude-standard -z | tar --null -T - -czf "$B/snapshot.tgz"
   git ls-files -co --exclude-standard -z | xargs -0 sha1sum > "$B/before.sha1"
   ```

3. Run `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm test`. Start no worker on a red tree.

## 2. Plan

1. Send up to four read-only scouts at once. Each returns facts with file, line and command, marked verified or belief, and no fixes.
2. Cut the work into lanes that share no file: one `src/features/<feature>/` folder, one `src/platform/` module, the shared contracts with `tests/contracts/`, or exact named files.
3. Keep for yourself: `package.json`, the lockfile, root configuration, `src/shared/`, `src/app/` and every document. Install packages ([dependency rules](architecture/dependencies.md)) and land shared changes before the workers that need them, with no agent running.
4. Write the lanes, their files, blocked items and questions only the user can answer to `$B/plan.md`. Show the user and wait for a yes; workers cannot ask. Update the file as lanes land.

## 3. Run

1. Point each worker at the [worker rules](swarm-worker.md) and brief it: goal, done condition, exact files, decisions and reasons, documents, tests, and a narrow typecheck. Mark each fact verified or belief.
2. Run one lane alone first, correct the briefs from it, then start the rest.
3. Run no check while a worker is editing.

## 4. Land

1. `sha1sum -c --quiet "$B/before.sha1"` lists changed files; compare `git ls-files -co --exclude-standard` with its names for new ones. Stop on any change nobody was assigned, unless another session made it: record that.
2. Unpack `snapshot.tgz` into `$B/base/` and read every change with `diff -u` against it; `git diff` would mix in the earlier uncommitted work. Read tests as hard as code. Apply the shared-file changes workers requested.
3. Rerun each lane’s commands, then the four checks. Give a failure and its output to a fresh worker, or fix a small one yourself.
4. Give one fresh reviewer the changed files and the slice’s Definition of Done, not your conclusions. Stop after two rounds.
5. If a screen changed, walk it in the web preview yourself ([note 12](setup/12-windows-browser-walks.md)).
6. Write the setup notes and roadmap ticks yourself, only for behavior that ran here.
7. Tell the user each lane’s changes, each check’s result line, what is blocked on whom, the baseline folder, and that nothing was committed.
