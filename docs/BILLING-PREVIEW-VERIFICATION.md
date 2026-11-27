# Patient billing preview verification

## Scope and safety boundary

Added a staff-only **Billing → Patient preview** workflow for one patient and
current/historical month. This is separate from **Saved billing**. No production
writes, practice-wide recalculation, period close/reopen, clinical edits, time
inflation or billing approvals were performed for this work.

The preview request runs inside a PostgreSQL-enforced **read-only,
repeatable-read transaction**. It has no clinical/domain audit writes, persistent
preview records or mutations disguised as GET requests. Normal authentication
and session activity remain separate from billing evaluation.

The HTTP handler and service require `billing.read`; patient, caregiver,
care-manager-only and emergency-read-only roles cannot use it. The service
resolves the stored patient's actual site and enforces the current session's
scope. Nonclinical datasets are excluded. Only the requested patient's source
summaries are returned, not other patients' charts or billing peer details.

## Shared calculation, not a second billing engine

Persisted recalculation and non-persisting preview both use the same evaluator:
policy and payer selection, enrollment episode, historical as-of time,
patient-local monitoring days, setup versus supply windows, signed plan and
consent evidence, eligible time/credential buckets, live contact, clinical
qualification and cross-program conflict checks.

The preview evaluates all the patient's applicable programs before any
presentation filter. Previously approved historical supply windows remain
conflict peers across calendar-month boundaries. Shared-time and RPM/RTM
exclusions are not bypassed by choosing a program filter.

Approved saved decisions remain **approved history**, unchanged and explicitly
not newly evaluated/reapproved. Unapproved closed snapshots can be compared with
a fresh preview without reopening their saved period. An old saved safeguard
version remains visible; previewing does not upgrade it or authorize approval.

Existing Saved billing recalculation, approval, close/reopen, CSV/XLSX and
retained-document paths are still separate. Practice-wide recalculation still
rejects closed months. No preview identifier is supplied to those mutations.

## How to demonstrate

1. Sign in as staff with billing access and open **Billing**.
2. Choose **Patient preview**, not Recalculate.
3. Select a patient and month, then choose **View preview**.
4. Explain each code's status, every blocker, counted/excluded source evidence,
   policy version/hash, payer override and billing home/provider.
5. If the patient/month changes, explicitly choose View preview again. The
   previous result retains its original patient/month heading until refreshed.
6. The program filter only changes what is displayed; all programs were
   evaluated together.
7. Use **Refresh preview** to evaluate again. Do not reopen or approve anything
   simply to complete a demonstration.

Preview has no Recalculate, close/reopen, approve/reject, bulk approval,
CSV/XLSX or document-download controls. Evidence tables show dates, kinds,
titles, values where meaningful, source IDs and inclusion/exclusion reasons.
Missing referenced sources are labeled unavailable, not fabricated.

Minutes are displayed to two decimal places for readability, with the exact
number available on hover; eligibility uses the original unrounded number.
Nonmeasurement sources such as signed plans do not appear as zero-valued
measurements.

## Retained synthetic cases: expected versus actual

Observed on **27 November 2026**, evaluating **November 2026** in development.
These are real current database results from a read-only transaction, not
artificially completed positive billing examples.

| Case | Expected | Actual |
| --- | --- | --- |
| RTM, MRN `MC-MWY8AZX8` | Limited monitoring and a short actual timer should not qualify billing. | Six RTM code lines, all blocked. One counted monitoring day; about 1.66 eligible minutes. |
| RPM+CCM, MRN `MC-MWY8YBQU` | CCM time must not become RPM time; multiple same-day BP readings must not become multiple days. | Twelve lines: six RPM and six CCM, all blocked. RPM has one counted day and zero eligible minutes; CCM has about 0.63 eligible minutes. |

### RTM case

- **98975:** requires at least two counted days; setup/education is incomplete.
- **98985:** incomplete thirty-day supply window and needs one more counted day.
- **98977:** incomplete supply window and needs fifteen more counted days.
- **98979 / 98980:** insufficient eligible time and no actual completed live
  two-way contact evidence.
- **98981:** no full add-on block and no actual completed live-contact evidence.

### Combined RPM and CCM case

- **99453:** one counted monitoring day is insufficient for setup.
- **99445 / 99454:** supply window incomplete and monitoring-day thresholds unmet.
- **99470 / 99457 / 99458:** no eligible RPM management minutes and no actual
  live-contact evidence; no add-on block.
- **99490:** the short CCM timer leaves approximately 19.4 additional eligible
  minutes needed.
- **99439 / 99437:** no full add-on block.
- **99491:** no practitioner minutes.
- **99487 / 99489:** complex-CCM time/complexity requirements remain unmet.

The current examples have no saved billing lines. The preview now shows actual
missing requirements instead of leaving their absence unexplained. Demonstration
contacts remain excluded from actual live-contact evidence. No clinical
qualification, conversation or monitoring-day history was invented.

Positive qualification and conflict cases were exercised only with explicitly
synthetic rollback fixtures; they are not represented as retained customer
billing decisions or payer approvals.

## Automated verification

- **163 server unit tests passed**, including eight new preview/evaluation tests.
- The existing **14-check core billing database suite passed** after extraction
  of the shared evaluator; all its fixture writes rolled back.
- The new **21-check preview database suite passed**: no-write store guard and
  before/after hashes, source-linked positive evaluation, parity with persisted
  calculation, saved billing home, approved history, closed snapshots, locked
  time preservation, stale safeguard comparison, denied roles/site scopes,
  allowed read-only billing access, invalid/future months, nonclinical dataset
  denial and read-only evaluation of both retained cases.
- Full workspace TypeScript checking passed; frontend checking also passed after
  display-only changes.
- API and web workflows restarted once for the coherent implementation batch.

Commands:

```sh
pnpm --filter @workspace/api-server test
pnpm --filter @workspace/api-server test:core-billing
pnpm --filter @workspace/api-server test:billing-preview
pnpm run typecheck
```

The preview database suite is restricted to synthetic development. It uses one
rollback-only fixture transaction and a separate database-enforced read-only
transaction for the retained cases. It does not close, reopen, recalculate or
approve a retained practice month.

## Browser verification

One focused signed-in browser pass **passed** on the development preview:

- Both retained cases produced the expected six RTM and twelve RPM/CCM blocked
  lines, with current patient/month headings, source summaries and policy hashes.
- Changing a selection did not mislabel the previous result; View/Refresh worked.
- RPM/CCM program filtering was local and issued no new evaluation request.
- The empty historical month January 2000 showed an honest “Nothing to evaluate”
  state. Future and empty months disabled submission without a request.
- Preview had none of the saved-billing mutation, export or document controls.
  Its actions issued GETs only; normal session-activity POSTs were separate.
- Anonymous preview access returned HTTP 401.
- Before/after full response hashes were identical for **198 saved billing
  records and 77 time records**. Counts describe this observation, not fixed
  fixture assertions for future test runs.
- Returning to Saved billing preserved its existing view, filters, exports,
  period controls and row actions; none of those mutation controls was clicked.
- At 390px, no page-level horizontal overflow occurred; wide evidence tables
  scrolled inside their own containers.

**Closed-month UI observation was unavailable** because the existing 198 saved
lines were all in the open November 2026 period. Closed/frozen/approved-history
behavior and locked-time preservation passed the rollback database checks;
no practice month was closed merely to obtain a screenshot.

The tester reported no application bugs. Representative desktop RTM and mobile
screens were visually inspected. Existing clinical/patient journeys were not
rerun as part of this focused pass.

## Release and operational limitations

This feature is **development-preview only until separately published**. A
preview is neither a saved frozen candidate, approval, claim submission, payer
coverage determination nor compliance certification.

The production heartbeat warning recurred at 02:15:11 UTC during this work.
The [production-readiness assessment](GROTH-PRODUCTION-READINESS.md) now includes
that observation; do not describe the earlier healthy samples as a resolved
production incident.

The downstream customer-guide work should use the read-only preview for the
Groth demonstration and preserve the distinction between actual current gaps
and synthetic rollback-only positive tests.
