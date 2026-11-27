---
name: Production worker evidence
description: How to interpret production worker telemetry without overstating reliability.
---

Do not rely solely on the telemetry provider's severity filter when checking
application warnings; inspect the embedded structured event level and message
as well.

**Why:** During a production worker investigation, actual Pino warning events
appeared under provider-level INFO. Warning-only searches would have hidden
the incident.

**How to apply:** Correlate exact event messages with structured levels and
time-bounded build history before concluding that warnings have stopped.
Distinguish missing evidence from a clean result.

Treat a successful heartbeat and an empty due queue as point-in-time evidence,
not proof of completed jobs, absence of terminal failures or uninterrupted
processing while idle.

**Why:** Read-only production database access was unavailable during the same
investigation. Current readiness could not substitute for missing job-history
evidence, and the publicly probed web lifecycle did not prove idle availability.

**How to apply:** Report inaccessible history explicitly. Never bypass the
production database authorization boundary with alternate credentials or
infer success from a lack of tick-level errors.

Separate three claims when discussing a worker repair: a reproduced code defect,
a verified mitigation, and the historical production root cause.

**Why:** Production heartbeat warnings remained unclassified even after nested
SQLSTATE logging; installed PostgreSQL drivers also emit code-less connection
timeouts. Reproducing recovery from those errors does not identify which error
actually occurred in the published process.

**How to apply:** Use exact, allowlisted driver-message classification without
logging raw messages. Publish bounded recovery only with explicit limits, then
verify the new production evidence before declaring the incident resolved.

Interpret managed production SQL server statistics as replica-local unless
proven otherwise; they cannot rule out primary database pressure.

**Why:** Authorized production queries returned `pg_is_in_recovery() = true`.
A low backend count on that read replica said nothing about primary connections
or the application's pool when a timeout occurred.

**How to apply:** Use production SQL for authorized job-history evidence, but
check replica identity before drawing connection-capacity or server-health
conclusions. Keep the driver-identified failure stage separate from upstream
network/database root-cause claims.
