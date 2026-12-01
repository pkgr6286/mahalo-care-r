# Patient-workflow gap fixes

## Scope and deployment boundary

These changes address issues observed during the five-patient UI walkthrough.
They change application code, not published patient records. They do not publish
the application, approve clinical templates, change billing thresholds, or
rewrite signed documents. The published workbook cases remain historical test
evidence; new behavior must first be verified in Preview.

## Save and action handling

- Shared actions and record saves attach completion to the request promise,
  rather than relying on per-call callbacks that can disappear on unmount.
- A synchronous in-flight guard prevents rapid repeat submissions within the
  editor. Pending state remains visible through the refresh.
- Confirmed returned records update existing chart/list caches before the
  completion callback. Existing in-flight reads for those caches are canceled
  so that an older result cannot replace a confirmed signature or committed row.
- Server conflict detection and clinical signing permissions remain unchanged.
- Failed or ambiguous requests refresh the current data. Patient creation keeps
  an inline error and the entered fields, with a warning to check the panel
  before retrying an uncertain create.

This is client-side repeat-click protection, not a claim that all mutations
have durable cross-session idempotency.

## Pause and resume

Paused enrollments now have a Resume action that preserves the original episode
and history instead of requiring a second enrollment. The server requires an
active patient and current captured consent, rejects another active enrollment
for the same program, and does not allow a discharged episode to be resumed.
Revoked consent cannot be bypassed. A paused episode can also be discharged so
that a genuinely new consent/enrollment workflow remains available.

Pausing requires an active enrollment and no running timer for that patient and
program. Timer-start failures remain in an inline alert; a chart without an
active enrollment shows an explanatory hint and disables starting new time.
Enrollment/time views refresh every 15 seconds while open and on window focus.

## Template availability

Bundled templates are original documentation prompts, not practice-approved
policy. Their absence from effective-template selectors was an approval-state
distinction, not permission to auto-publish them.

Editors now show the bundled/draft/reviewed counts and explain the workflow:
copy a bundled starter, obtain authorized clinical review, then publish an
effective practice version. Query failure remains distinct from an empty
template list. Manual drafts remain available.

The catalog now includes:

- RPM: three plan starters and initiation/follow-up note prompts.
- RTM: three plan starters and initiation/follow-up note prompts.
- CCM: three plan starters and initiation/follow-up note prompts.
- PCM: principal-condition plan starter and initiation/follow-up note prompts.
- BHI: general behavioral-health plan starter and initiation/follow-up prompts.

New PCM/BHI prompts contain no patient diagnosis, completed assessment,
prospective-duration attestation, treatment order, signature or scheduled task.
They still need practice review/publication. General BHI is not a complete CoCM
consultation workflow.

## Time and eligibility

Manual entry no longer assumes a previous 20-minute session. Both timestamps
start blank, accept seconds and show the browser timezone. The timer remains
the appropriate control for work being performed now.

Display formatting limits decimal noise without altering stored values.
Policy progress explicitly labels eligible minutes. The existing credential
and activity predicates remain intact, with explanations of recorded totals,
unsupported activity/credentials, and practitioner time outside the displayed
staff-management bucket.

Progress and billing now share the same enrollment-episode evidence filter:
no evidence before enrollment, after its end, from a different episode or in
the future is counted toward the current episode. The billing predicate itself
is unchanged. Progress also excludes administrative credentials even if a
misconfigured practice list includes them.

In particular, a provider's CCM/PCM/BHI time must not silently become RN/staff
minutes merely to make the progress card increase. Code-specific billing
evidence remains the authority for that calculation.

## Billing guidance

Each preview blocker keeps the original decision and adds an explanation:
elapsed monitoring time/data; setup/education evidence; genuine live
communication; time eligibility; consent/enrollment; or clinical review.

No calculation bypass, invented monitoring day, fabricated conversation,
automatic clearance attestation, or saved-period approval is introduced.

## File and monitoring boundaries

Supporting PDFs remain quarantined by default. The existing administrative
demo-release action requires a synthetic-source confirmation and explicit
unscanned-file acknowledgement. Release is not antivirus scanning or clinical
approval. Supporting-file status now refreshes every 15 seconds while the
panel is open and whenever the window regains focus, so another authorized
reviewer's decision does not require a manual reload.

The default critical blood-pressure rule is systolic >=180 or diastolic >=120.
A 166/98 reading does not satisfy that particular rule; absence of a critical
exception from that reading alone is not a defect. Rule-specific configuration,
normal asynchronous processing and source evidence still need verification.

## Verification

- API TypeScript check passed.
- Web TypeScript check passed.
- API unit suite: 220 passing tests, including new starter, time-explanation,
  enrollment-transition and episode-boundary tests. Existing attachment validation, billing and
  rule-engine tests passed.
- Eleven focused frontend unit checks passed for record reconciliation, duration
  display and billing guidance, alongside existing clinical-readiness checks.
- API and web Preview workflows restarted; readiness probe returned ready.
- Preview UI checks verified enrollment, a published owned test-note template,
  signing/PDF viewing, measured timers, read-only billing blockers, enrollment
  CSV/XLSX downloads and narrow-screen layouts. Curated charts were untouched.
- Focused follow-up verified immediate draft visibility without reload, signed
  state, and a measured timer's committed row/bar removal. Resume restored the
  same paused enrollment with no duplicate enrollment or consent.
- The actual 26-page workbook PDF passed UI upload, quarantine, administrative
  demo release and download. The 99,245 downloaded bytes matched the source;
  a PDF parser confirmed 26 A4 pages and extracted text. Another session showed
  its release after about 15 seconds without reload.
- Current read-only CCM preview and progress agreed: 1.1346 eligible staff
  minutes before display formatting, with practitioner time separately
  excluded from that bucket. No saved billing recalculation/approval occurred.
- An arbitrary manual test-time interval was voided through the UI with a
  retained reason. It is not evidence of care performed.
- An earlier stale-draft view did not reproduce in the final focused check.
  The confirmed record was present immediately after save and after refresh.
  This is not proof that every historical intermittent save failure is gone.
- Critical-BP rule text was inspected; rule-engine unit tests passed. No new
  critical observation or whole-practice sweep was injected. No task was
  completed because this owned fixture had no currently due task.
- Revoked-consent resume rejection is unit-tested, not browser-tested. The
  paused-enrollment cross-session poll and forced timer error were not
  separately browser-retested. Malware scanning and clinical approval were
  not claimed or bypassed.
- These are Preview results, not a published-customer-sandbox acceptance run.

## Separate published-worker finding

A read-only production investigation confirmed repeated worker-heartbeat
database-connection timeouts on 2026-12-01, including 19:41–19:45 UTC. One
earlier episode recovered; the later episode had not recorded recovery by the
end of the observation window. Deployment metadata reported a successful,
public autoscale deployment.

The investigation did not establish the underlying database/network cause,
pool exhaustion, CPU throttling or an interactive HTTP error rate. No
infrastructure, publishing, database, pool-size or timeout settings were
changed. The Preview workflow fixes must not be described as a fix for those
published-worker timeouts or proof that historical production 500s are gone.
