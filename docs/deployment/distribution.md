# Native distribution readiness

Future deployment reference. [D35 project mode](../project-mode.md) defers paid services and hosted release checks; these are not prerequisites for the current local project.

Proposal D33. This is a release checklist, not a store submission or enrollment.

## Ownership and prerequisites

Confirm the legal operator and whether each store account is individual or organizational. The operator must control account recovery, app identifiers, signing credentials, support contacts and billing. Record any organization verification prerequisites before estimating a launch date.

Use Android Play testing tracks and Apple TestFlight for beta distribution. Keep staging app identities separate; final release candidates use the production identity and backend. Testers must know which environment they are using. Avoid real private contribution data before the [privacy gate](../security/legal-readiness.md).

For personal Google Play developer accounts created after November 13, 2023, the current prerequisite is a closed test with at least 12 continuously opted-in testers for 14 days before applying for production access. This is eligibility to apply, not automatic approval. [Google testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465). Recheck account-specific requirements when enrolling.

## Submission package

Prepare application name, icon, screenshots from the actual app, descriptions, content/age ratings, support URL/contact and a public privacy notice. Describe offers as information/contact rather than booking or payment. Do not market unverified routes as guaranteed safe or current.

Supply working account deletion inside the app and the applicable external request path. Complete store data/privacy declarations from the real SDK/network inventory, including Auth, selected photos, foreground location, map requests and diagnostics. Recheck current store forms, target SDK/toolchain requirements and permission declarations at release; this plan does not freeze future store policy.

Provide reviewers the minimum access needed to exercise authenticated flows using dedicated review identities and safe test content. Do not expose infrastructure credentials or production moderator privileges. Plan supervised/synthetic evidence for privileged workflows if store review needs it.

## Signing and artifact checks

Escrow recovery material securely; record who can sign, submit, release and revoke. Verify Android upload/app-signing configuration and iOS certificates/profiles against operator ownership. Build IDs/version numbers must increase for replacement releases.

Keep symbols and mapping files with artifact hashes. Verify release permission lists, encryption declarations, deep links, privacy notices and absence of test hooks. Run [native and accessibility evidence](../07-testing.md) on the exact candidate. A simulator build is not a distributable store binary.

## Launch conditions

The operator records explicit release approval after all applicable acceptance evidence, restore/incident drills, provider conditions, independent content review and support readiness pass. Release during staffed hours, observe feedback and hold expansion on material failures under [delivery](delivery.md).

Account verification, review timing, tester recruitment and physical-device access remain schedule dependencies. No store account, signing identity, distribution link or review outcome is currently verified.
