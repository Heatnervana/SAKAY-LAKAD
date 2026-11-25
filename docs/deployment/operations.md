# Monitoring and operational response

Future deployment reference. [D35 project mode](../project-mode.md) defers paid services and hosted release checks; these are not prerequisites for the current local project.

Proposal D33. Assign an engineering responder, controller/privacy contact and backup responder before the pilot. No checks, alerts or schedules are active yet.

## Signals and proposed thresholds

Use a small AWS scheduled Lambda for external synthetic health checks and operational heartbeats, with CloudWatch alarms/SNS to designated operator contacts. Monitor the checker itself. It uses a dedicated nonprivileged synthetic probe, never a service-role health query that bypasses public policies.

Scheduling and notification capabilities: [EventBridge/Lambda](https://docs.aws.amazon.com/lambda/latest/dg/with-eventbridge-scheduler.html), [CloudWatch alarms](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Alarms.html).

| Signal | Trigger and response |
| --- | --- |
| API availability | Every five minutes; three consecutive read failures alert the responder. Check provider status and direct-RPC behavior before declaring recovery. |
| API errors/latency | Alert on >5% unexpected failures over 15 minutes with ≥20 requests, or synthetic p95 >2 seconds over an hour. Exclude expected validation/quota denials; investigate those separately. |
| Privacy/auth | Any confirmed cross-account access, unauthorized publication or secret disclosure: contain immediately and use the incident process. |
| Recovery | Backup age >18 hours warns; >24 hours breaches the target. Missing worker heartbeat for two scheduled intervals alerts. |
| Queues/media | Expired leases, three failed processing attempts, overdue retention or stuck privacy jobs surface to the operator daily; never mark cleanup complete without receipts. |
| Capacity/cost | Review 50/75/90% of paid quotas and budget forecasts; at 90%, restrict optional images/new uploads before direction reads. Preserve safe queued drafts. |
| Mobile stability | Review store crash/ANR reports and tester feedback daily during rollout; any reproducible startup/offline-save/data-loss failure halts promotion. |

Deploy server metrics as bounded counters/histograms with operation, status, duration and version. Correlation IDs must not encode a person or location. Do not log bodies, tokens, email links, coordinates or saved IDs. Retain minimal restricted security events separately from routine metrics.

## Mobile diagnostics and retention

Use Play Console Android vitals and Apple TestFlight/App Store diagnostics initially, without adding an analytics/crash SDK. Android collection depends on user settings; TestFlight automatically shares crash reports. Coverage is incomplete and can be delayed. [Android vitals](https://developer.android.com/google/play/vitals), [Apple crash reports](https://developer.apple.com/documentation/xcode/acquiring-crash-reports-and-diagnostic-logs).

Keep symbols/mappings tied to build IDs. Redact diagnostic exports; allow user-initiated issue reporting without automatic screenshots or local database uploads. Obtain macOS access for iOS diagnosis as well as CI.

Supabase Pro's provider logs last seven days; this does not supply the application's 90-day security or 365-day audit evidence. [Plan retention](https://supabase.com/pricing). Store minimal application events in restricted operational tables with [Phase 6 cleanup](../security/retention.md); routine application logs expire within 14 days. Provider diagnostics are separately disclosed: Apple lists TestFlight crash downloads for 120 days. [Tester feedback retention](https://developer.apple.com/help/app-store-connect/test-a-beta-version/view-tester-feedback/). Resolve processor retention differences before inviting real testers.

## Runbooks and ownership

Daily: inspect alerts, privacy deadlines, worker failures and backup receipts. Weekly: review costs, dependency advisories, capacity and publication backlog. Monthly: review access, stale cases, sender health and recovery contacts.

For an incident, record detection time, contain affected APIs/signers, preserve minimal evidence and follow [notification and recovery](../security/incident-response.md). Alerts are intended notifications only; this plan sends none. A sole developer cannot promise continuous coverage: agree reachable hours and absence cover before public launch.
