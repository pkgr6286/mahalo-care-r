# Groth sandbox: background-processing readiness

**Code update, 27 November 2026, approximately 12:55 UTC:** Bounded transient
heartbeat recovery, code-less driver diagnostics, monotonic replica heartbeats
and a worker shutdown fix passed development verification. See
[background reliability verification](BACKGROUND-PROCESSING-VERIFICATION.md).
These changes have **not** been published by this investigation. The historical
production cause remains unconfirmed; the autoscale idle limitation remains.

**Assessment date:** 27 November 2026, approximately 01:55–02:00 UTC
(07:25–07:30 India time). This is a time-bounded investigation, not ongoing monitoring.

**Later observation, 02:15:11 UTC:** A new published “Worker heartbeat could not
be recorded” warning with `errorType: Error` appeared during development billing
verification. Treat the symptom as **recurrent, not resolved**. The healthy
samples below remain valid only for their stated times; the root cause and
current job-history impact are still unverified. No production fix was published.

## Decision

**Conditional GO for an attended synthetic demonstration. NO-GO for promising
continuous unattended processing or external delivery.**

The published sandbox was reachable and reported a recent embedded-worker
heartbeat with no due queued/retry work at the sampled times. Historical
heartbeat-recording warnings are real, but their underlying cause and historical
job outcomes cannot be established from the evidence available here.

Do not describe this as a complete production qualification. No production
configuration, jobs, clinical records or billing decisions were changed. Nothing
was published by this investigation.

## Evidence and confidence

| Question | Result | What the evidence establishes |
| --- | --- | --- |
| Is the sandbox published? | **Verified** | Deployment metadata reports a successful, public autoscale deployment at https://sandbox-mahalo-care.mahalo.health. |
| Does the API answer? | **Verified at observation** | Public GET `/api/healthz` returned HTTP 200 and `status: ok` at 01:58:33 UTC. This is a liveness check, not queue or storage qualification. |
| Can readiness read its required schema and database? | **Verified at observation** | Public GET `/api/readyz` returned HTTP 200, `status: ready`, database/schema ready and embedded worker mode. |
| Is a worker recording heartbeats now? | **Verified at samples** | Last-seen values advanced between samples: 01:56:45.331, 01:58:17.631 and 01:59:32.634 UTC. These do not prove uninterrupted activity between samples or while idle. |
| Is due queued/retry work currently overdue? | **No overdue work reported at samples** | Each readiness sample reported `dueJobs: 0`, `oldestDueAt: null`. This excludes future work and terminal failures and is not a completion count. |
| Were heartbeat writes previously failing? | **Historical failure verified** | The production investigation found repeated “Worker heartbeat could not be recorded” warnings from at least 00:01:41 through 00:39:13 UTC. |
| What caused those failures? | **Unverified** | Historical logs retained only the error type. They cannot distinguish permissions, connection errors, schema trouble or other exceptions. |
| Did scheduled tasks and reminders complete? | **Unverified in production history** | No authorized production queue aggregate was available. Current readiness is not proof of job completion. |
| Are there retrying or permanently failed jobs? | **Partially unverified** | No *due* retry work at the sampled moments; future retries, terminal failures, attempt totals and historical overdue work were not available. |
| Is processing continuous when no one visits? | **Not qualified** | The worker is embedded in the autoscaling API. The hosting lifecycle can scale to zero; no always-running arrangement was verified. |
| Are email/SMS/push delivered? | **Not implemented by the current adapter** | Source captures notifications with `driver: console`, `delivery: console_only` and `deliveredExternally: false`. A captured notification is not a delivered message. |
| Is private storage connected? | **Unverified by this check** | Readiness says configured, with `connectivity: not_checked_by_probe`. No files were downloaded in this investigation. |

## Investigation method and limitations

A production-investigation specialist examined published runtime logs and build
history with a read-only, report-only boundary. The main agent independently
confirmed deployment metadata and the public liveness/readiness GET responses.
No authenticated production clinical session was created.

The specialist reported complete queried log windows (`truncated: false`), no
matching heartbeat/tick warnings after the later successful build through
approximately 01:56 UTC, and no “Background worker tick failed” matches in the
examined incident windows. This absence does **not** prove job success:
individual job errors are caught inside a savepoint and recorded as retry/failed
rows, so they need not produce a tick-level error.

The historical warning samples contained `errorType: Error`, not the TypeError
stated in the initial handoff. Neither identifies a root cause. The telemetry
provider categorized some embedded Pino warning records as INFO, so filtering
only provider-level warnings would miss them.

Production database access was attempted through the supported, read-only
production query interface. It was rejected with **“Production database access
requires an authenticated user.”** No credentials were accessed and no alternate
connection was used to bypass that boundary. Completion totals, queue history,
terminal failures and retry details therefore remain explicitly unverified.

The specialist found later successful build records around 01:07 and 01:17–01:22
UTC, after the observed warning interval. Main-agent deployment-log review also
showed transient startup health-check 500s around 01:22:23–01:22:32, followed by
successful API health checks. That chronology does not establish why heartbeat
writes stopped failing. One process termination at 01:34 is visible; it does not
prove every replica stopped or that any work was lost.

Public probes may wake or keep an autoscaling service active. These samples are
not an idle/scale-to-zero test, load test, failover test or service-level guarantee.

## What the existing worker does

Source review established the following design, not verified production throughput:

| Work | Enqueue/deduplication cadence |
| --- | --- |
| Rules and exception escalation | Hourly key |
| Patient task materialization | Daily key |
| Task expiry | Fifteen-minute key |
| Uncommitted-time reminders | Fifteen-minute key |
| Notification capture | Minute key |
| Security-report scheduling | Daily key |

The default worker checks every two seconds and claims up to eight due jobs per
tick. PostgreSQL row locking with `SKIP LOCKED` coordinates claims. Job effects
run in a savepoint; errors increment attempts, schedule bounded exponential
retries and eventually create a failed-job staff task. A heartbeat is attempted
every fifteen seconds. Readiness flags heartbeat age at two minutes and due work
older than five minutes.

Those intervals are targets **while a process is running**, not a timing promise
across hosting downtime. Enqueuing current time buckets does not by itself
reconstruct every bucket missed while no worker was running.

## Local correction made

The historical exception cannot be reconstructed safely. Instead, this update
fixes the diagnostic gap for future heartbeat/tick failures:

- Keeps the existing warning/error events and adds an explicit operation label.
- Extracts only known database/network error codes, including through bounded,
  cycle-safe nested causes.
- Reports a safe category such as database permission, schema, connection,
  concurrency or shutdown; unknown errors stay unclassified.
- Does **not** log raw messages, stacks, SQL, parameters, connection strings,
  payloads, patient identifiers or arbitrary custom error names.
- Does not alter schedules, retries, clinical writes, queue claims or readiness
  response semantics.

**This correction is tested locally and remains unpublished.** It improves the
next diagnosis; it does not claim to repair an unproven historical cause.

Verification completed:

- Six focused diagnostic regression tests passed, including wrapped database
  causes, TypeError preservation, secret/detail exclusion, network codes,
  cyclic/deep causes and inherited-property names.
- API TypeScript check passed.
- Whitespace/diff check passed.
- Development API workflow rebuilt/restarted once; startup logs were clean apart
  from an existing Google-auth deprecation warning. The platform's root `/` API
  probe returns 404 as expected; actual `/api/readyz` returned HTTP 200 with a
  recent heartbeat and no due work after restart at approximately 02:00 UTC.

No browser test was needed: the change has no new UI or clinical journey.

## What requires access or approval next

### 1. Authorized aggregate-only queue review

An authorized operator can provide the following read-only results through the
production database interface. Do not export payloads, patient records, raw
error strings or credentials. These queries have **not** been run successfully
against production in this investigation.

```sql
SELECT now() AS observed_at,
       value->>'seenAt' AS last_seen_at,
       value->>'mode' AS worker_mode
FROM care_settings
WHERE id = 'system.worker.heartbeat';
```

```sql
SELECT now() AS observed_at, kind, status, count(*) AS jobs,
       count(*) FILTER (WHERE status IN ('queued','retry') AND run_at <= now()) AS due,
       count(*) FILTER (WHERE status IN ('queued','retry')
                        AND run_at < now() - interval '5 minutes') AS overdue,
       min(run_at) FILTER (WHERE status IN ('queued','retry')
                           AND run_at <= now()) AS oldest_due_at,
       count(*) FILTER (WHERE attempts > 1) AS attempted_more_than_once,
       max(finished_at) AS last_finished_at
FROM care_jobs
GROUP BY kind, status
ORDER BY kind, status;
```

```sql
SELECT date_trunc('hour', finished_at) AS hour_utc, kind, status,
       count(*) AS finished_jobs
FROM care_jobs
WHERE finished_at >= now() - interval '24 hours'
  AND status IN ('completed','failed')
GROUP BY date_trunc('hour', finished_at), kind, status
ORDER BY hour_utc, kind, status;
```

These are snapshots of retained rows, not a permanent queue event ledger. A later
retry/requeue can change a row's state and finished time. Per-hour counts are
not proof of every scheduled occurrence or notification delivery. For precise
UTC buckets, the operator must use a UTC database session/display.

### 2. Continuous-processing hosting decision

Official Replit documentation confirms that autoscale deployments can scale to
zero when idle, whereas Reserved VM deployments run continuously:
https://docs.replit.com/features/publishing/deployment-types.

Approve an appropriate always-running worker arrangement before promising
unattended timely processing. The existing standalone worker is a starting
point, not a provisioned service. Review compute cost, shared database/private
storage access, least-privilege configuration, shutdown/retry behavior and
monitoring before changing any hosting settings.

Do not switch the API to external-worker mode until the separate worker is
running and its readiness has been verified. Do not use repeated public pings
as a substitute for an approved operating design.

### 3. Demo runbook

Immediately before an attended demo, check readiness and inspect Operations
using an authorized account. Do not retry or erase failures simply to make
the screen look healthy. Show already materialized synthetic tasks and recorded
evidence; do not promise that a scheduled event will occur live on a particular
minute. If readiness is degraded, avoid live scheduled demonstrations until
the cause is understood.

The downstream customer-guide task should include these boundaries. Patient
billing verification is separate. No published customer guide should describe
console capture as real outbound delivery or this investigation as clinical,
security or reimbursement certification.
