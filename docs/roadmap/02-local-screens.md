# Local screens implementation plan

User direction D42: change local files only, never commit, and get a working local app first. D44 applied it while local Supabase was unavailable on the development PC: build each planned screen on bundled or on-device data, inside the same feature boundaries, and connect the backend later. Under D45 the user chose the backend after L2, so L3 and L4 wait. [I02–I07](../09-roadmap.md) keep their backend, security and release requirements.

Every step follows the [project guide](../../AGENTS.md): audit first, write a failing test for each behavior, keep strings and tokens shared, use fictional content, and record the result in the [setup log](../setup-log.md).

## L1 · Traveler screens — done

See [stage 06](../setup/06-traveler-screens.md). Explore cards carry the route origin, basis, transport, time and effort. Place shows hours, a trip summary with a mode bar, prices and offers. Seven fictional places exercise complete, incomplete, free, unknown and missing data.

## L2 · List your place drafts — done

See [stage 07](../setup/07-listing-drafts.md). This is the client work every direction needs, from [I04](04-contributions.md) and the [contribution flows](../frontend/contribution-flows.md):

- A draft holds what was typed for the place, one route with ordered legs, prices and offers. Unknown stays distinct from zero.
- A guest draft store in its own SQLite file: save on every change, resume, discard, and a cap of 50 drafts. Encryption at rest and account scoping wait for I03 and SQLCipher on a device.
- A six-step editor with inline problems that name their field, and a preview built from the traveler Place and Getting there components, labeled unpublished.
- Entry points from Explore and Profile, and a My places list with draft status.

Submission stays visibly unavailable until the backend exists. A draft never appears in Explore. The local route is `/contributions/[draftId]`. I04’s `[revisionId]` route, private draft store and outbox arrive with accounts.

## Next · Backend

Under D45 and D46 the Supabase schema, policies, functions and tests are built and tested in the agent’s cloud workspace first. The app keeps bundled and on-device data until the user chooses where the backend runs for this PC: Docker here, or a free hosted project after its terms and limits are checked under [project mode](../project-mode.md).

## L3 · On-device review loop — deferred

Submit a draft to a local queue, review it under a clearly labeled demo reviewer switch in Profile, and publish it into Explore on that device. This demonstrates the flow only. It provides no authentication, authorization or audit, and it must never ship as access control.

## L4 · Map and list — deferred

A schematic map of the fictional area with pins that stay in step with search, chips and cards, plus the equivalent list. Licensed tiles and MapLibre wait for a native build under [I02](02-discovery.md).

## Still needs the device or the user

- A native run. The emulator needs VT-x and the Android toolchain in [stage 04](../setup/04-android-emulator.md). A physical Android phone is the lighter option.
- Local Supabase on this PC needs Docker, which was absent. See D46.
- Maestro journeys, screen-reader checks and the airplane-mode cold start need an installed build.
