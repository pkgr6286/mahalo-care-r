# Background processing: fixes and publication decision

27 November 2026, approximately 12:55 UTC.

## Deeper timeout diagnosis — 27 November 2026, approximately 13:31 UTC

The owner authorized deeper investigation, not a publishing or paid-hosting
change. No application code, production records, connection limits or hosting
configuration were changed in this follow-up.

### Confirmed failure stage

The published `database_connection_timeout` category maps to two exact installed
driver messages. In the locked PostgreSQL dependencies, both originate while
establishing a new connection: `pg-pool`'s `newClient()` connection deadline and
`pg`'s `_connect()` connection deadline. Waiting for an occupied pool slot maps
to the different `database_pool_timeout` category; query read/statement timeouts
also have separate categories. The configured connection deadline is five
seconds. This narrows the failing stage; it does not establish whether the delay
is networking, database availability/wake-up, or process scheduling.

### Additional evidence and limits

- The production investigation covered the same published revision through
  13:31:07.108 UTC. It found the same six heartbeat retries, two exhausted
  heartbeat cycles and one recorded recovery, with no later matching database
  messages in that window. Targeted log results were non-truncated.
- Request count was 27 over approximately 23 minutes, with zero or one request
  per minute in failure buckets. No traffic surge was observed.
- CPU averaged approximately 2.1–2.4% in the failure/recovery buckets and peaked
  at 5.28% during the window. Memory was approximately 8.5% during failures.
  Those aggregates do not support resource saturation, but cannot measure a
  missing throttling counter or prove uninterrupted scheduling.
- Minute-level instance counts alternated between zero and one. These
  aggregates cannot establish an exact stop/start sequence or prove that
  autoscale caused an individual connection timeout.
- Authorized read-only production SQL found nine completed notification jobs,
  two completed task-expiry jobs and two completed time-reminder jobs created
  since the successful-build timestamp. All had one attempt. The latest
  notification completed at 13:31:01.448 UTC. This establishes actual outcomes
  for that queried set, not that every missed scheduling bucket was recovered.
- Production SQL runs against a **read replica** (`pg_is_in_recovery() = true`).
  Its snapshot showed one local backend, 450 maximum connections, and zero
  recorded deadlocks/conflicts. Those replica-local statistics do **not** rule
  out primary database connection pressure or characterize the failing app's
  pool at incident time.

Official documentation says production databases can suspend after five minutes
of inactivity and add wake-up latency on resume. It also says autoscale can stop
the application when idle. Neither statement proves that those lifecycle events
caused these particular failures:

- [Production databases](https://docs.replit.com/features/data-and-storage/development-and-production)
- [Autoscale deployments](https://docs.replit.com/features/publishing/autoscale-deployments)
- [Deployment types](https://docs.replit.com/features/publishing/deployment-types)

### Corrective decision

Do not increase pool size, increase timeouts, reset connections or add more
retries solely to suppress these warnings. The underlying handshake delay
requires correlated primary-database/connection-service evidence or an
authorized runtime diagnostic beyond the available aggregate telemetry.

For the separate, proven idle-execution limitation, use an approved
always-running hosting arrangement if unattended care processing is required.
Moving the existing API and embedded worker to a Reserved VM is the simplest
topology to evaluate; a separate always-running worker requires additional
deployment and worker-mode coordination. Either can change charges and requires
owner approval. A hosting change must be followed by verification of new
connections and actual job outcomes; it is **not** a guaranteed timeout repair.

No new publication is necessary for this investigation because no runtime code
was changed. No test fixtures were created or deleted.

## Post-publication check — 27 November 2026, 13:23–13:24 UTC

**Result: partial pass. Current health and actual job completion passed, but the
published revision still recorded intermittent database connection timeouts.
Do not call the production incident resolved.**

The owner published the release. Read-only deployment metadata reported a
successful public autoscale deployment at the same sandbox URL.

- Published revision: `97ff610b-5962-425b-b01c-ae6c269a5177`; build created
  13:05:00.879 UTC, updated successfully at 13:07:50.181 UTC.
- Build source: `8370f1fad7568d0ab44668b4c056a70bb9c09911`. Although the local
  checkout commit differed, direct Git blob comparison confirmed identical
  contents for `worker.ts`, `worker-runtime.ts`, `worker-heartbeat.ts` and
  `background-error.ts`. The database pool file also had no diff. This establishes
  parity for the relevant source files, not a complete runtime/configuration
  attestation.
- Public `/api/healthz` returned HTTP 200. Three `/api/readyz` samples at
  13:23:44, 13:24:00 and 13:24:17 UTC returned HTTP 200, ready schema/database,
  embedded worker and zero due jobs. Heartbeat timestamps advanced from
  13:23:35.407 to 13:23:50.505 to 13:24:05.507 UTC.
- Authorized production read-only SQL now worked. The production queue showed
  actual completed notification and time-reminder jobs during the check, rather
  than relying solely on the heartbeat. An earlier aggregate also showed recent
  completed rule-sweep and task-expiry jobs.
- At the final queue observation there were 3,773 completed jobs, no queued or
  retry jobs, and 11 historical failed jobs. The newest failed job finished on
  11 November 2026, before this release/check. Historical failures were not
  erased, retried or relabeled.

The production telemetry investigation scoped searches to this revision from
13:07:50.181 UTC (successful build-update time used as activation proxy) through
13:23:40.523 UTC. Exact activation time was unavailable. All targeted results
were non-truncated:

| Event | Count | Evidence |
| --- | --- | --- |
| Temporary heartbeat failure, retrying | 6 | 13:19:28.705, 13:19:38.406, 13:20:08.804, 13:20:35.804, 13:22:41.104 and 13:22:49.305 UTC |
| Heartbeat could not be recorded | 2 | 13:19:50.305 and 13:20:42.006 UTC |
| Heartbeat recovered | 1 | 13:22:55.012 UTC, three attempts |
| Matching idle-connection, worker-tick, crash or shutdown events | 0 | Scoped message searches only; not proof that no differently worded event occurred |

Failure entries now identify **`database_connection_timeout`**. The collector
returned them as INFO, while structured warning payloads had level 40. The
new diagnostics and bounded recovery are demonstrably running, but recovery did
not succeed on every occasion. The underlying cause of connection establishment
timeouts (database availability, network, capacity or hosting behavior) still
needs investigation. No production fault was deliberately injected.

### Data safety and cleanup

This pass used public GET probes, read-only production SQL aggregates and
read-only deployment telemetry. It created no accounts, test jobs, patients,
notes, time entries, billing records or clinical documents. A production query
found **zero** `test.worker.heartbeat.%` settings. No fixture cleanup was needed
and no pre-existing data or protected audit history was deleted. Normal worker
activity and ordinary access logging continued; they are not test fixtures.

### Remaining decision

The observed service is healthy for the sampled attended use, but background
reliability is not fully qualified. Investigate the now-identified connection
timeouts before declaring the incident closed. Autoscale idle behavior remains
a separate limitation: this short, actively probed check does not prove
continuous processing while idle. No further application, publishing, database
or hosting changes were made during this verification.

## Pre-publication decision — 12:55 UTC

**The code changes are ready for an owner-controlled sandbox publication.**
Do not describe the historical production incident as conclusively fixed yet:
its underlying database cause was not exposed in production telemetry. The
new code recovers from known transient heartbeat failures and supplies safe
diagnostics if failures recur.

No production publishing, hosting change, secret operation, database
synchronization, schema migration or clinical-data mutation was performed.

## What the investigation established

The read-only production investigation confirmed a successful, public
**autoscale** deployment at `https://sandbox-mahalo-care.mahalo.health`.
Warnings recurred after previous successful releases; the newest available
matching event was 09:30:16 UTC. Newer warning events still said
`errorCategory: unclassified`. Idle database connection failures also occurred,
but cannot be proven to have caused an individual heartbeat failure.

The installed PostgreSQL drivers can throw timeout/connection errors with no
SQLSTATE/network code. The previous classifier ignored those exact driver
messages, explaining a diagnostic blind spot, not establishing which of those
errors happened in production.

Code review found an independent, reproducible shutdown defect: a skipped timer
tick replaced the reference to still-running work with a resolved promise.
Shutdown could consequently close the database pool before that work ended.
It is not claimed as the proven cause of the historical heartbeat warnings.

## Changes

- Heartbeat upserts retry only allowlisted transient connection, timeout,
  concurrency, capacity or availability errors. Maximum three attempts with
  250 ms and 750 ms backoff; existing connection/statement timeouts still apply.
- Permission, schema, unknown and programming failures are not retried.
  Exhausted failures still warn; recovered attempts produce a recovery event.
- The retry helper is for the idempotent heartbeat only. Clinical jobs retain
  their existing transactional rollback and durable retry mechanism.
- Exact installed-driver messages are converted to fixed categories. Raw
  messages, SQL, parameters, stacks and credentials are never included.
- Worker idle-pool failures include the same safe categories and worker
  instance identifier, enabling correlation with heartbeat/tick events.
- A delayed replica cannot overwrite the shared heartbeat with an older
  timestamp.
- Timer callbacks no longer replace the tracked in-flight operation when busy.
  Shutdown stops future runs and waits for actual work, including heartbeat
  recovery, before the entry point closes the pool. Existing process shutdown
  deadlines still bound total shutdown time.

## Verification

| Check | Result |
| --- | --- |
| Server unit suite | **174 passed**, including 11 new diagnostic/runtime cases |
| Real PostgreSQL recovery | Forced a statement timeout inside a savepoint; the heartbeat retry succeeded after rollback |
| Database checks | **6 passed**: retry count/category, persisted heartbeat, stale-replica rejection, newer-replica update and complete fixture rollback |
| Lifecycle regression | Busy ticks never overlap; stop waits for original work and retry backoff; no new work after stop |
| Failure limits | Persistent transient failure stops at three attempts; nontransient failures stop immediately |
| Type checking | Full workspace passed |
| Restart | API rebuilt and started successfully |
| Development readiness | HTTP 200, schema/database ready, zero due jobs; heartbeat advanced from 12:55:07.106 to 12:55:37.111 UTC |
| Real development queue | One newly created scheduled job completed after restart; no failed/pending jobs in that newly created set at observation |
| Repository whitespace | `git diff --check` passed |

The database probe uses a unique test key, not the live readiness key, and rolls
back its whole transaction. It does not create patients, notes, time entries or
billing evidence. No browser mutation suite was needed for these server-only
changes. Point-in-time queue/readiness observations are not load testing or
proof of uninterrupted execution.

Commands:

```sh
pnpm --filter @workspace/api-server test
pnpm --filter @workspace/api-server test:worker
pnpm run typecheck
```

## Owner publication checklist

1. Publish the current code to the existing sandbox through the normal
   publishing flow. These changes need **no new schema, seed or development
   database copy**. Do not select a database data-copy/reset to install them.
   Investigate any unrelated destructive schema proposal instead of accepting it.
2. Keep the existing worker embedded in the API unless a separately provisioned
   standalone worker has been explicitly approved and verified. Do not set
   external-worker mode just to hide readiness warnings.
3. After publication, verify the new build succeeded and check `/api/healthz`
   and `/api/readyz`. Expect an advancing recent heartbeat and no overdue queue.
4. Inspect the new build's logs for heartbeat retry, recovery, terminal warning,
   worker pool and tick events. A repeated warning must be investigated using
   its new safe category; do not merely suppress it.
5. With authorized production access, verify actual completed/retried/failed
   jobs in Administration → Operations or read-only database evidence.
   A heartbeat alone is not proof of job completion.

## Always-running processing is a separate hosting decision

Autoscale can stop the API when no requests arrive, which also stops its
embedded worker. Code retries cannot make a stopped process execute.
For reliable unattended care scheduling, an always-running arrangement is
needed, such as an approved Reserved VM hosting the API/embedded worker or a
separately deployed always-running worker. This can change hosting costs and
was **not** applied automatically. See the official
[deployment types documentation](https://docs.replit.com/features/publishing/deployment-types).

Until that is approved and verified, qualify the sandbox for attended synthetic
demonstrations only; do not promise continuous unattended monitoring, timely
alerts during idle periods, real external delivery or clinical production use.
