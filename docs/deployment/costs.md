# Current spending constraint and future deployment estimate

Proposal D33 · USD prices checked 2026-11-17; taxes, exchange rates and local enrollment prices excluded. No spending is authorized by this estimate.

**D35 overrides the earlier budget proposal:** no deployment spending now. Build/test locally using existing resources under [project mode](../project-mode.md). The amounts below are historical planning figures for a possible later public pilot, not required purchases or a current monthly budget. Recheck them only if deployment is requested.

## Deferred services and usage

| Service | Proposed monthly amount | Basis |
| --- | ---: | --- |
| Supabase Pro, two Micro projects | $35 | $25 plan + $20 compute − $10 credit; production and staging. [Pricing](https://supabase.com/pricing). |
| Stadia Maps Starter | $20 | 1,000,000 credits; standard vector tiles cost one credit each. Optional overages disabled. [Pricing](https://stadiamaps.com/pricing/). |
| GitHub Team, one seat | $4 | Private repository protection; add seats when needed. Confirm checkout terms. [Pricing](https://github.com/pricing). |
| Expo Free | $0 | 15 Android and 15 iOS builds monthly, low-priority queue; insufficient capacity delays builds. Starter is $19 plus usage. [Pricing](https://expo.dev/pricing). |
| Amazon SES | Usage | $0.10 per 1,000 outbound messages, plus applicable data/other charges; 3,000 messages illustrates $0.30 base. [Pricing](https://aws.amazon.com/ses/pricing/). |
| Backups, monitoring, domain/support mailbox | Unquoted | S3 storage/requests/transfer, Lambda/CloudWatch/SNS, domain and mailbox need regional/account quotes. [S3 cost components](https://aws.amazon.com/s3/pricing/). |

Earlier estimate: **$59/month** fixed services plus a **$30/month reserve**, giving **$89/month**. This proposal is deferred and is not the current budget. Existing accounts, hardware, labor and mobile data were not priced.

## CI example

GitHub lists standard Linux at $0.006/minute and macOS at $0.062/minute. An illustrative 1,000 Linux + 300 macOS minutes costs $24.60 before allowances. [Runner rates](https://docs.github.com/en/billing/reference/actions-runner-pricing). The billing documentation lists $18/month included compute for Team, shared with other eligible usage: this example leaves $6.60 if no other usage consumes it. Artifact/cache storage is separate. [Billing rules](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

Measure native build/test duration before budgeting; do not assume 300 macOS minutes cover every PR. Use changed-scope jobs and local development builds, while retaining required tests. Confirm account billing because marketing pages still describe included minutes differently.

## Enrollment and optional upgrades

Apple Developer Program: **$99/year**, subject to local pricing/eligibility. [Enrollment](https://developer.apple.com/help/account/membership/program-enrollment/). Google Play Console: **$25 once**. [Registration](https://support.google.com/googleplay/android-developer/answer/6112435). Combined initial listed fees: $124; annual Apple renewal remains.

The illustrative first-year envelope is $89 × 12 + $99 + $25 = **$1,192**, excluding taxes, equipment and overruns. A Mac/iPhone/test Android device or access arrangement still needs a quote.

Signed Expo OTA would require a different budget; see [delivery](delivery.md). PITR, replicas, paid log drains and bigger databases are excluded.

## Controls if deployment is later approved

Keep Supabase Spend Cap enabled: it covers selected usage, not compute and several add-ons. [Scope](https://supabase.com/docs/guides/platform/cost-control). Set CI spending controls, disable map overages, bound email/upload/API use and alert at 50/75/90% forecasts. Alerts are not hard caps; service throttling may affect availability. Verify each provider's actual enforcement before launch.
