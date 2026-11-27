# Groth core-program verification

## Scope

This work hardens the existing synthetic RTM, RPM and CCM workflows. It does not
add APCM/TCM, connect OmniMD, validate an RTM medical device, enable real outbound
communications, certify reimbursement or authorize real patient data.

## Billing safeguards

- RPM 99453 and RTM 98975 require at least two counted monitoring days, including
  under older pinned policies. A higher explicitly configured setup-day threshold
  is respected. Setup does not require the entire supply window to have finished.
- Setup evidence comes from the enrollment episode; supply evidence comes from
  its rolling 30-day window. Invalid, future, other-program and earlier-episode
  evidence must not establish the new enrollment's eligibility.
- Overlapping RPM/RTM candidates are blocked on both sides. Historical approved
  supply windows are included even when their billing month differs.
- CCM/PCM concurrency remains conservatively blocked without a supported
  distinct-practitioner review. Distinct CCM plus RPM or RTM services remain
  possible; the same time evidence cannot belong to different programs.
- Base and add-on time-based codes retain source-time identifiers. Setup retains
  its source observations. A candidate is not a submitted or paid claim.
- Single and bulk approval use the same database-backed safety check, inside the
  existing serialized transaction. All bulk checks run before any approval write.
- Old frozen candidates must be explicitly reopened and recalculated before
  approval. Previously approved records, reviewed policy bodies and signed
  clinical documents are not rewritten by the upgrade.
- Inactive/no-longer-eligible enrollments do not leave stale open candidates
  approvable after recalculation.
- Once a period snapshot exists, recalculation preserves its recorded billing
  home and provider. This does not create a separate visit-location model.

## Clinical qualification

New structured CCM plans require at least two chronic problems, a clinician's
expected-duration basis (at least twelve months or until death), a patient-specific
risk/management rationale and an initiating-visit or applicable-exception review.

PCM plans require a named qualifying condition, at least three expected months,
a patient-specific high-risk/intensive-management rationale and an initiating-
visit or applicable-exception review.

These fields are visible in the plan editor and retained in generated clinical
documents. Missing evidence blocks billing, including for older signed plans;
a clinician can review and sign a new revision without overwriting the original.
The system does not infer clinical qualification from the diagnosis count alone,
or prefill a clinician's attestation. Text completeness is not independent
clinical, licensure, coverage or payer validation.

Bundled CoCM rules still use conservative full-time thresholds and full add-on
blocks. The BHI billing filter explicitly describes that limitation. This change
does not automatically switch reviewed policies to midpoint conventions or
implement the guide's additional BHI/APCM routes.

## Automated verification

- `pnpm --filter @workspace/api-server test`: 149 passing unit tests.
- `pnpm --filter @workspace/mahalo-care test:clinical-readiness`: six passing
  frontend regression tests for medication-free signing and appropriate,
  purpose-labeled patient questionnaires and simulated BP provenance.
- `pnpm run typecheck`: workspace type checks.
- `pnpm --filter @workspace/api-server test:core-billing`: fourteen real database
  checks in one rollback-only transaction, including zero/one/two setup days,
  base/add-on source evidence, billing-home stability, clinical qualification,
  sequential RPM-to-RTM conflict, stale candidates, legacy approval rejection,
  single/bulk conflicts and a nonconflicting approval case.
- The rollback suite creates no retained patients, billing decisions or audit
  changes. It does not close or reopen an existing practice billing period.

## Browser rehearsal

The first RTM run exposed a UI/server mismatch: an explicitly empty reconciled
medication list was incorrectly treated as missing. The UI now accepts an empty
array, while still requiring the reconciliation date and other plan fields.
No dummy medication entry is needed.

It also exposed behavioral questionnaires offered by default to an RTM-only
patient. Check-ins are now filtered by active enrollment and patient assignment,
with a pain-first RTM default and readable practice-questionnaire purpose labels.
Practice prompts remain explicitly labeled as nonvalidated synthetic content.

### RTM

Verified normal staff login and UI enrollment/consent, personalized plan signing
and retained PDF, invitation/password setup and normal patient login at 390×844,
synthetic pain/function responses, a prescribed exercise task completed on the
phone, persisted staff-chart responses, a signed progress note/PDF and a short
real elapsed timer. The original medication-list UI mismatch was fixed and the
same shared signing logic was subsequently verified without a dummy medication
in the combined RPM/CCM case.

### Combined RPM and CCM

Verified both enrollments/consents on one chart. CCM signing stayed disabled with
the three new clinical reviews missing, then enabled when they were completed.
Both plans signed with empty medication arrays. A new RPM revision preserved the
superseded signed plan; all retained plan PDFs downloaded successfully.

UI-created simulated BP readings retained both values (142/88 and 182/96); the
second opened the expected critical BP exception. A CCM note signed and its PDF
downloaded. A short real CCM timer committed without fabricated minimum minutes.
The invited patient signed in normally on the phone, could access both program
plans and retained history, and completed the scheduled RPM check-in task. Staff
reload showed the persisted completion.

Patient creation, long unchanged plan-field setup, device fixtures, account
invitation creation and PDF byte checks used authenticated APIs. They are not
claimed as browser-only setup proof. Main clinical signing, new CCM fields,
patient responses/task completion and staff review used the UI.

### Contact documentation and remaining boundaries

The pass found no contact-logging form, so an explicit **Record contact** workflow
was added to Messages & EHR → Interactions. It records the chosen program,
phone/video method, outcome, actual past timestamp, summary and staff attestation.
Attribution is server-owned and these attestations are append-only.

Demonstration mode is checked by default. Demonstration entries, no answer and
voicemail cannot establish actual live-contact evidence. The form does not call
anyone or create clinical time. Actual completed-contact semantics are covered
by unit tests; no real patient conversation is claimed by these tests.

The focused browser follow-up passed: incomplete/unattested forms could not save;
a synthetic CCM example persisted after reload without adding time or changing
the last actual-contact value. Missing attestation, a future date, an unenrolled
program and editing an attested record were rejected. Separate authenticated
HTTP checks also rejected raw live-contact flags and promotion of a synthetic
attestation into actual evidence, leaving the contact count unchanged.

The corrected medication-card labels, rounded care minutes, phone simulated-BP
label and RTM-only pain/function questionnaire choices were confirmed visually.
Browser tests retain clearly named synthetic test patients and signed documents
for review; they do not alter an existing customer's clinical case.

Billing was inspected read-only. No current practice period was reopened,
recalculated, closed or approved. New test cases therefore have no saved billing
lines yet: that absence is not proof of eligibility or a blocked decision.
Positive and negative calculations and single/bulk approval safety were verified
by the rollback-only database suite, not by approving sandbox claims in the UI.

These checks verify development/sandbox behavior, not production health,
throughput, payer acceptance or the licensing/clinical validity of questionnaires.
Published logs contained repeated worker-heartbeat warnings; their current
production impact and cause were not investigated in this sandbox pass.
The later [production-readiness investigation](GROTH-PRODUCTION-READINESS.md)
confirmed healthy current samples but could not establish historical throughput
or the warning's root cause; continuous unattended processing remains unqualified.

Retained browser cases:

- RTM: synthetic MRN `MC-MWY8AZX8`.
- Combined RPM/CCM: synthetic MRN `MC-MWY8YBQU`.

These cases intentionally do not assert a fabricated actual conversation or a
saved current-period billing approval.

The subsequent [patient billing preview](BILLING-PREVIEW-VERIFICATION.md) now
explains these cases' actual code-by-code blockers without recalculating or
reopening their practice month. Both retained cases remain correctly blocked;
the preview does not manufacture missing days, time or actual contact.

## Customer demonstration

1. Use clearly synthetic RTM, RPM and CCM cases, with RTM first for Groth.
2. Show enrollment and documented consent.
3. Personalize and sign the plan; download the retained PDF.
4. Show patient check-in/task activity and its persisted staff-chart evidence.
5. Review the result, document actual work and sign a note.
6. Explain billing candidates and missing-evidence blockers honestly.
7. Show PDF/report export separately from EHR filing or claim submission.

Groth supplies its own clinical team. Live vendor integrations, clinical/payer
approval and real-patient operational qualification remain separate gates.
