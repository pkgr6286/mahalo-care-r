# Practice reports: meaning and verification

Updated 1 December 2026. Applies to the expanded `/reports` page in development.

## Using the reports

1. Open **Reports**. The initial period is the practice's current month through today.
2. Choose inclusive start/end dates (up to 93 days), program, site and current patient care manager. Select **Apply filters**.
3. Choose a report from the desktop list or the phone's **Report** selector.
4. Read **Definition and denominator** and **Time basis** before interpreting totals.
5. Search loaded rows or open **Details** to see the complete explanation, source record IDs and patient-chart link.
6. Download **CSV** or **XLSX**. A download reevaluates the report with the same applied filters and latest data. It includes every filtered evidence row, not just the visible page or local-search matches.
7. **Reset** restores the server's current-period defaults.

Date inputs are drafts until Apply is selected. Counts, report rows and downloads use applied filters, not unsubmitted edits. The scope line and exports include the selected program/site/care manager. The separate **Practice data exports** section is explicitly broader and unaffected by report filters.

## Report catalog

| Report | What is counted | Important boundary |
| --- | --- | --- |
| Enrollment and retention | Enrollment episodes started by range end, their current status and known end dates | Current statuses are not historical retention rates; start/end evidence is shown without inventing transitions |
| Monitoring and transmissions | Policy-counted monitoring records, deduplicated into patient-local days per current RPM/RTM episode | Selected date ranges are not rolling billing supply windows |
| RTM participation | Explicit exercise tasks due in range and their recorded outcomes | Medication/education tasks and generic readings are not exercise completion |
| Contact and follow-up gaps | One row per currently enrolled patient, with last documented completed contact and age | Never-documented contact has a missing age, not a fabricated zero; 14 days is an operational review flag |
| Due and overdue staff tasks | Open staff tasks due by range end, including earlier carryover | Patient activities are excluded; age is calculated against generation day |
| Exception aging and risk | Currently open/acknowledged alerts raised by range end | Multiple alerts can belong to one patient; severity is the recorded value |
| Care documentation gaps | Missing recorded plan signature/consent per current episode, plus unsigned notes dated in range | Presence checks are not clinical sufficiency, latest-version validation or billing qualification |
| Staff time and workload | Committed time rows and recorded minutes | Not automatically billing-eligible minutes; every contributor to the selected patient cohort is retained |
| Devices and connectivity | Current non-retired assigned devices and linked observation/sync freshness | Missing device-linked evidence is unknown connectivity, not proof of failure |
| Billing readiness and blockers | Existing billing-engine output per patient/enrollment/code/overlapping whole month | Non-persisting, provisional, no approval or claim; historical approved rows are preserved |
| Saved billing evidence | Actual saved lines and their review/freeze state for overlapping whole months | No saved lines means not calculated/saved in scope, not no opportunity |
| Approved code distribution | Approved saved units grouped by program and recorded CPT | Units are not dollars, claims, payments or payer approvals |
| Location comparison | Current patient panel, enrollment/alert counts and selected-period committed time | Current site is not historical visit location or an inferred billing home |
| Program comparison | Distinct currently enrolled patients, unresolved-alert patients and documented time | Cross-program patient counts overlap; alert count is separate from patient count |

**Daily trend** retains readings, completed tasks and enrollment starts. It shows one metric at a time and includes an accessible table. A valid observation row is not a monitoring day, and task completion requires an explicit completion timestamp rather than a bulk-insertion timestamp.

## Supported programs and honest empty states

- Existing RPM, RTM, CCM, PCM and BHI/CoCM evidence is supported.
- TCM/APCM may be selected to inspect available recorded evidence, but this build does not implement their billing policies. Readiness is explicitly unsupported rather than a misleading zero.
- **No evidence** means no source rows match. **0** on a populated monitoring row means an episode exists but no counted monitoring evidence exists in the period. **Not available** is distinct from both.
- Billing-read permission is required for readiness, saved billing and code distributions. Clinical staff without it receive no billing rows; report exports also enforce this on the server.
- Practice/site permissions and clinical dataset boundaries apply before aggregation. Validation, legacy and pending-validation memberships are excluded, including linked excluded staff identities.
- Current-state reports disclose carryover and are not historical reconstructions. Billing reports disclose whole-month semantics even when the selected range is partial.
- The care-manager filter selects the patient's current care manager. It does not discard other staff members' evidence from that patient's chart.

## Safety, privacy and limits

Reporting aggregation runs in a PostgreSQL-enforced, repeatable-read, read-only transaction. Normal authenticated access and export audit events are retained separately. No report action recalculates saved billing, freezes a period, locks time, signs documents or submits claims.

The full patient evidence set is retained during billing evaluation so a program filter cannot hide a cross-program conflict. Presentation filtering happens afterward.

Downloads are authorized again on the server, use no-store responses, neutralize spreadsheet formula-leading text, and include definitions, period basis, generation time, units, scope and source IDs. XLSX also includes a Definition sheet. Empty CSVs contain column headers, not invented data rows; empty XLSX files still include definitions.

This synchronous reporting build fails explicitly instead of returning partial results when source data exceeds 10,000 clinical patients or 50,000 clinical records, or a report exceeds 50,000 rows. It is not load-tested for a large migrated practice. Larger panels need database-scoped aggregation and server-side report paging.

## Verification performed

### Automated checks

- OpenAPI code generation and shared-library declaration build passed.
- Backend and care-web TypeScript checks passed.
- **197 backend unit tests passed**, including **23 focused reporting tests**.
- **42 database integration checks passed** in a database-enforced read-only transaction, with mutation methods also explicitly disabled. Created fixtures: **0**.
- Focused tests cover practice-timezone month boundaries, invalid/future/reversed dates, inclusive 93-day limits, date-only evidence, site isolation, excluded patient datasets, care-manager/program filters, empty configured locations, monitoring-day deduplication, exercise-only RTM evidence, missing contact ages, carryover tasks/alerts, committed minutes, unknown connectivity, billing-read restrictions, whole-month saved billing, unsupported programs, unique patient risk counts, explicit completion times, and CSV/XLSX parity/formula safety.
- Billing-readiness output was compared with the existing evaluator, including preservation of approved snapshots and no mutation of input evidence.

### Browser journey

One comprehensive browser pass used the existing synthetic development administrator, followed by a focused recheck of reported issues. No users, patients, invitations or clinical fixtures were created.

The comprehensive pass verified:
- Fourteen report families and default/previous-month totals against API responses.
- RPM/RTM, location and care-manager filters; Apply and Reset.
- Evidence details, source IDs, correct patient-chart link and Escape dismissal.
- Search and 25-row pagination on a 36-row enrollment result.
- CSV and XLSX downloads with 36 source rows matching the API; local search did not incorrectly restrict exports.
- APCM readiness explicitly unsupported, denied readiness export, honest no-saved-December-billing state.
- Invalid date/range responses, retained practice exports and integration/AI diagnostics.
- No application page errors; deliberate invalid requests produced expected errors.

The first pass identified phone overflow and two clarity issues (selected-filter scope and future-date recovery). Focused rechecks confirmed:
- Future dates are rejected inline, with the filter form retained and no invalid API request; correcting the date submits successfully.
- Program/site/care-manager selections appear in the API/UI scope and populated CSV metadata.
- At a 390px phone viewport, document width equals client width (**375px**) on both enrollment and contact reports; attempted page scrolling stays at **scrollX 0**. Tables retain their own local horizontal scrolling (**341px** viewport over **860px/909px** content).
- No application page errors in the final phone check.

Optional login as a separate care-manager browser account was not performed because its documented password was unavailable; server-level billing-read denial was verified in the unit and database integration checks. This is not a full accessibility certification or production load test.

### Published sandbox

These changes have **not been published** by this task, and the new reports have not been verified on the published sandbox. No production data was modified. Admin cleanup and all-tab verification are a separate accepted task.
