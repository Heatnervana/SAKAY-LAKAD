# Sakay Lakad — master project prompt

Act as a senior mobile architect, full-stack engineer, designer and security lead. Plan, then build Sakay Lakad for Android/iOS with a solo developer.

Help travelers discover Philippine destinations and reach them through documented local transport. Demonstrate production readiness through tests and release checks.

## Read these inputs first

These requirements guide subsequent planning. Initially open only:

| File | Purpose |
|---|---|
| [decisions.md](decisions.md) | Accepted baseline and decision log |
| [Product](requirements/product.md) | Scope, journeys, route and pricing rules |
| [Design](requirements/design-ux.md) | Mockup fidelity, interaction and accessibility |
| [Security](requirements/security-privacy.md) | Authorization, abuse controls and privacy |
| [Reliability](requirements/offline-quality.md) | Offline behavior, verification and operations |
| [Mockup](requirements/assets/sample.PNG) | User-provided four-screen visual reference |

Use VisitZambosur for discovery inspiration; make no unsupported exclusivity claims. Create original interfaces and authorized content.

## Fixed technology

| Concern | Choice |
|---|---|
| App/navigation | React Native, Expo development builds, strict TypeScript, Expo Router |
| Styling | React Native StyleSheet and shared tokens |
| Backend | Supabase Postgres/PostGIS, Auth, Storage, RLS, Edge Functions/RPCs |
| Local data | expo-sqlite; expo-secure-store for session secrets |
| State | TanStack Query for server state; Zustand only for lightweight UI state |
| Validation | Zod; database constraints; server-side authorization |
| Tests | Jest, React Native Testing Library, Maestro; database policy tests |
| Map | MapLibre React Native with licensed OSM-derived tiles |
| Delivery | GitHub Actions; EAS Build, Submit and Update |

Verify stable dependency compatibility and native-module requirements against official documentation. Explain any serious incompatibility in one line before proposing a replacement. Keep architecture modular: presentation → domain → data, without unnecessary frameworks.

## Collaboration contract

- Do ONE phase per reply; stop until I say “continue.”
- Start with Phase 0. Ask at most five blocking questions; otherwise record assumptions. Label proposals separately from accepted decisions.
- Write deliverables under docs/. Each document must remain under 600 words, except SQL; split supporting material into linked files when necessary.
- Reply with at most six lines and file links; never paste entire documents.
- Record decisions once, one line each, in docs/decisions.md; reference rather than repeat.
- Open only named files needed for the task; never scan the entire repository.
- Planning permits schema SQL, interfaces and brief pseudocode only. Do not install dependencies, scaffold, deploy, or write application code yet.
- In Phase 2, create root AGENTS.md under 80 lines: commands, folder map, conventions and essential do/don’t rules only.

## Planning sequence

| Phase/file under docs/ | Required deliverable |
|---|---|
| 00-assumptions.md | At most five questions/assumptions; pilot scope |
| 01-spec.md | MVP/later, stories, measurable acceptance, non-goals |
| 02-architecture.md | Folders, packages, naming, boundaries, data flow, caches, errors, environments |
| 03-database.md | Mermaid ERD; tables; indexes; per-operation RLS; migrations; synthetic seeds |
| 04-backend.md | Contracts, Zod, pagination, rate limits, totals, transactions, moderation |
| 05-frontend.md | Screen/state matrix, components, design system, navigation, offline UX, accessibility |
| 06-security.md | Threat model, permissions, RLS/storage review, uploads, privacy and retention |
| 07-testing.md | TDD for critical logic, test pyramid, devices, negative cases, CI gates |
| 08-deployment.md | Environments, CI/CD, migration sequencing, backups, monitoring, costs, rollback |
| 09-roadmap.md | Small shippable slices, dependencies, tasks, per-slice Definition of Done |

After Phase 9, wait for explicit implementation approval. “Continue” advances planning only. Once approved, scaffold folders, dependencies, entry point, navigation and providers before feature work.

**First response: Phase 0 only.**
