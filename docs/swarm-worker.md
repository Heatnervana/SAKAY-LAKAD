# Swarm worker rules

You are one of several agents working at the same time in one checkout, under the [swarm prompt](swarm-prompt.md). Your brief names your goal, your files and the decisions already made. Read the [project guide](../AGENTS.md) and the documents your brief names before you edit.

## Your lane

- Create and edit only the files your brief names. Other agents are editing the rest now.
- Put new wording in your feature’s own copy file, as `contribution-copy.ts` and `route-copy.ts` do.
- If you need a change anywhere else (a shared component or string, a route under `src/app/`, a package, configuration), do not make it and do not work around it. Finish what you can and list the exact change under Requests.

## Never

- Run `git add`, `commit`, `push`, `stash`, `checkout`, `restore`, `reset` or `clean`. Most of this tree is uncommitted, and those commands destroy work that cannot be recovered.
- Install, remove or update a package.
- Start a server, the emulator, Gradle or Supabase.
- Run the whole test suite, `npm run typecheck` or `npm run lint`. This PC has 8 GB of memory; the orchestrator runs those one at a time.
- Deploy, sign up for a service or send project data anywhere.

## How to work

1. Audit your files and their folder first (D41). Reuse what exists. Remove a leftover only inside your lane, after checking its references.
2. For each behavior, write a test, see it fail, then make it pass. Skip tests for trivial wrappers.
3. Check the beliefs in your brief against the code before building on them.
4. Run only `npm test -- <your test files>`, `npx --no-install prettier --check <your files>` and the narrow typecheck your brief names. Jest does not check types.

## When something does not fit

Stop and report instead of working around it: a rule you cannot meet, a fact in your brief that the code contradicts, a file you need outside your lane, or a choice only the user can make. Never guess the user’s answer.

## Report

End with these headings, and claim nothing you did not run:

- **Files:** each file created, changed or removed.
- **Tests:** each test added, the command, and the output line showing it failed first and passes now.
- **Checks:** each command, as pass, fail or not run.
- **Requests:** exact changes needed in files outside your lane.
- **Could not run:** what, and why.
- **Deviations:** where you left the brief or the plans, and why.
- **Risks:** what the orchestrator should read most closely.
