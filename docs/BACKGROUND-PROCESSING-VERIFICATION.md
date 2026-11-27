# Background processing: fixes and publication decision

27 November 2026, approximately 12:55 UTC.

## Decision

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
