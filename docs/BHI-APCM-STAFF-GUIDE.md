# BHI, CoCM and APCM: staff walkthrough and activation checklist

**Synthetic training only.** Use fictional charts and authorized demonstration accounts.
These instructions describe software, not clinical, legal, coding or payer approval.
No Mahalo-provided clinical team, emergency service, live eligibility feed or live
OmniMD connection is included.

## What changed

Open a patient chart and choose **Care coordination**. Clinical enrollment remains
separate from the patient's monthly payment choice. Existing CCM/PCM plans, notes,
consents and approved billing history are retained. **Billing** remains the one
place to preview, calculate, close and review billing evidence.

The operating scope is Groth plus future primary-care practices, both general BHI
and CoCM, and Traditional Medicare initially. A chronic-pain program does not by
itself establish responsibility for all primary care.

## Who enters what

- **Clinical coordinator:** enrollments, patient-specific draft plans, consent
  notices, clinical episodes, assessments, follow-ups, transitions and referrals.
  A clinical writer can export the sensitive internal review package.
- **Treating practitioner:** actual clinical decisions, plan/note signatures
  where permitted, and acceptance or rejection of consultant recommendations.
- **Psychiatric consultant:** their own case review and recommendations. A staff
  name or generic medical credential is not evidence of qualified consultation.
- **Authorized clinical administration or billing practitioner:** independently
  sourced attribution, professional scope and practice capability evidence.
- **Billing staff:** reviewed monthly payment choices and coverage/QMB evidence
  within their permissions; not clinical reviews, consent capture or full clinical exports.
- **Patient:** released plans/consents and assigned patient activities. Staff-only
  tasks do not become extra patient questionnaires.
- **Caregiver:** only the authorized shared subset. A general caregiver grant
  does not automatically disclose behavioral-health content or internal packets.

Site access still applies. One active site role is used, not a union of permissions
from different sites. Demonstration staff accounts are not staffing contracts.

## First-time setup: do not skip the external approvals

1. Open **Admin → Program setup**. APCM is **off by default**. An administrator
   can choose **Make APCM available** or **Turn APCM off**; this choice never
   verifies a clinical fact. No patient roster is needed for practice setup.
   Confirm the desired program configuration in **Programs** as well.
2. In **Policies and templates**, inspect the BHI/APCM starter material. New
   starters are bundled, unpublished drafts. Create a version, obtain qualified
   source/content review, and publish only what the practice actually approves.
   Do not mark practice material as clinically validated just to run a test.
3. Review measurement wording, source, license/use permission and exact version.
   An unreviewed placeholder PHQ/GAD result is not eligible clinical evidence.
4. Obtain the actual clinical/coding decisions, service dates, applicable edits,
   professional scope, payer conventions and unit limits. Published policy alone
   does not replace the separate reviewed coding fields.
5. In Program setup, create separate capability profiles:
   - **Clinical:** the actual clinical owner and distinct backup, acknowledgement
     target, safety protocol, staffing evidence, shared clinical/coding policy
     source and its approval. BHI and safety routing use this profile independently.
   - **APCM:** a separate profile for the billing entity, with actual access and
     continuity arrangements, comprehensive management, transitions/community
     coordination, enhanced communications, population management and reporting.
     Include electronic care-plan access/patient sharing, the applicable reporting
     pathway and certified-EHR arrangements in the actual evidence. Its **APCM
     approval/source** are separate from the Clinical profile's approval/source.
   Draft narratives may remain blank. Real approval requires reviewed status
   and the corresponding evidence. Keep approvals **pending** or **synthetic
   only** until actual qualified review exists. A new APCM draft never replaces
   the Clinical profile or interrupts BHI/safety routing.
6. For APCM, independently verify all-primary-care responsibility and outside
   practitioner conflicts, stable billing home, attribution and reporting
   arrangements. For CoCM, verify the behavioral manager's training/scope and the
   consultant's psychiatric prescribing qualifications. For G0323, verify the
   personally furnishing professional's applicable scope and effective dates.

**Expected result before approvals:** the workspace can record unknowns and
drafts. APCM-only missing evidence affects APCM and dependent add-ons, not
otherwise eligible standalone programs. BHI still requires its own reviewed
clinical/safety arrangements, qualified staff and clinical/coding evidence.

### Switching APCM off

- New APCM enrollment, service episodes and monthly APCM route activation are
  unavailable; new forms stop offering those choices.
- Existing charts, consent, episodes, retained staff work and approved billing
  history remain available. A previously selected route is shown as historical,
  not silently erased.
- Unapproved APCM billing remains ineligible while availability is off. To
  resume standalone CCM/PCM, first reopen the billing period if closed. Open
  the patient's **Care coordination → Monthly
  arrangement → Review billing route**, explicitly choose **standalone** primary
  billing, and change any APCM-linked behavioral route to the appropriate
  standalone route or **none**. Save and recalculate.
  Approved history is retained. Turning APCM off does not silently
  change a saved payment choice or create CCM time or eligibility.
- A primary route of **none** records no primary payment selection. A
  behavioral-only arrangement using it does not suppress otherwise eligible
  CCM/PCM; **standalone** explicitly records that payment choice.
- RPM, RTM, CCM, PCM and standalone BHI/CoCM keep their own requirements and
  compatibility rules. Disabling APCM is not a general billing-approval shortcut.
- BHI/CoCM or APCM alongside RPM/RTM does not require an additional blanket
  monitoring-compatibility approval. An absent or unreviewed compatibility field
  alone is not a blocker. An explicit **not permitted** restriction in the
  selected service policy is enforced. Independent program evidence, no shared
  minutes and genuine duplicate/conflicting-service checks remain mandatory.

### Completing retained work after discharge

Use a new linked review with the **actual date**. The responsible safety
clinician/backup can acknowledge, hand off or resolve a retained safety incident;
the receiving clinician must acknowledge the handoff. The treating practitioner
can accept or decline a retained consultant recommendation with rationale.
Unlinked new assessments or ordinary service reviews cannot be backfilled
after the episode end. These operational outcomes close their source-owned
tasks and retain history; they do not become performed-care evidence for the
ended episode.

## Common patient workflow

1. Create the fictional patient through **Patients → Add patient**. Enter name,
   date of birth, existing location, accurate patient timezone and fictional
   clinical details. Do not provide a real email, phone or patient identifier.
2. Open **Clinical profile**. Enter the fictional diagnoses, patient-specific
   condition duration/risk evidence, medications, goals and relevant history.
   A diagnosis count alone is not qualifying-condition evidence.
3. In **Enrollment**, choose the program and appropriate care-plan starter, or
   explicitly use chart details only when no reviewed starter is available.
   Do not claim that an unavailable draft template was applied.
4. Review the plan, individualize every applicable field and leave it as a draft
   until an authorized practitioner actually reviews/signs it.
5. In **Care coordination → Capture consent**, select the active enrollment and
   named practitioner. Record the actual method and explanations. BHI includes
   specialist-consultation and possible cost-sharing notices. APCM includes its
   program-specific notices. Previous consent history is not overwritten.
6. Add the clinical episode. Select the exact enrollment, consent and plan;
   choose APCM, general BHI or CoCM, actual start date, practitioner, manager,
   consultant when applicable, entity and initiating-visit evidence/basis.
   Draft plans can be linked for preparation, but do not satisfy billing checks.
7. Add human-authored reviews and applicable operational work using the forms
   below. Record what actually happened, not what a task assignment suggests.
   In the note editor, enter **Actual service date** separately from when the
   note is entered or signed. A BHI assessment's linked signed note must identify
   that assessment's patient-local service date. Later documentation can
   describe earlier care; a later assessment cannot establish an earlier month's
   eligibility. Unknown-dated notes remain documentation, not qualifying proof.
8. Choose the patient-local month. Authorized billing staff record the monthly
   primary/behavioral route, practitioner/entity, coverage source, reviewed
   condition tier and policy versions. Unknown coverage and QMB stay unknown.
9. Review each readiness blocker. Use **Billing → Patient preview** first.
   Preview does not save, approve, close a period or submit a claim.
10. For a permitted saved calculation, use the existing Billing workflow:
    calculate, inspect evidence, close the period, then review approvable lines.
    A linked behavioral add-on needs its eligible APCM parent approved first
    or in the same review batch. Resolve blockers; never bypass them.

### Field checklist for each evidence form

| Form | Entries to review |
|---|---|
| Attribution | Practitioner, entity, stable billing home, effective start/end, responsibility state, external conflict state and actual verification source. |
| QMB evidence | Unknown / verified QMB / verified not QMB, effective dates and actual source. A negative assumption is not verification. |
| Professional qualification | Named user, specific qualification kind, status, effective dates, verification source and licensed/trained scope. |
| Practice capability | Immutable profile scope (Clinical or APCM), entity, review status, dates, owner/backup, acknowledgement target, narratives and the corresponding approval/source. Separate profiles prevent APCM-only setup from affecting BHI. |
| Clinical episode | Program/pathway, exact enrollment, consent and plan, dates/status, responsible team/entity, initiating basis/date/source and prior CoCM episode when applicable. Identity fields cannot be reassigned after creation. |
| Monthly choice | Patient-local month, practitioner/entity, primary route, behavioral route, coverage source, condition tier/count/evidence, QMB and attribution references, policy versions and rationale. |
| Clinical review | Episode, kind, actual timestamp, summary, goals/treatment where required, measure/source records, related review, outcome, action/owner/next review and individualized monthly needs when applicable. |
| Transition | Episode, setting, actual discharge day, whether follow-up is indicated, seven-day due day, real attempted/completed contact timestamps, owner, manual/import provenance, source and summary. |
| Referral/care gap | Episode, type, status, owner, due day, title, summary and actual closed-loop outcome. Completed work requires its actual completion timestamp. |

Clinical reviews are append-only: add a linked correction, recommendation
disposition, acknowledgement or resolution, not an edit of the original.
Other editable evidence uses version checks; a stale form must be refreshed.
Time-of-day inputs explicitly use the device's local timezone; the workspace
month and clinical billing calendar use the patient's timezone.

## Five additional manual scenarios

These extend the existing RPM/RTM/CCM/PCM manual journeys; do not replace or erase
the curated demo charts. Create the following charts through the UI only when
you want to rehearse them. All names and clinical scenarios here are fictional.

### 1. APCM with zero or one qualifying condition

Use **Manual Primary One**, born 1960-03-15, at an existing practice location.
Enter only the fictional condition evidence you intend to test. Select an APCM
episode and an APCM primary route; select the lower tier only after reviewing its
actual requirements. Record all seven monthly need categories as **provided**,
**not indicated** or **unknown**, individually.

Expected: source-linked appropriate care is required; not every category must
be performed every month. APCM does not require reaching a minute threshold.
Without verified primary-care responsibility/capability/coverage, G0556 is blocked.

### 2. APCM with multiple qualifying conditions and general BHI

Use **Manual Primary Two**, born 1958-06-20. Fictional hypertension and diabetes
can support a training narrative, but the clinician must document the actual
duration/risk basis instead of inferring it from two diagnosis labels.
Create separate APCM and general BHI episodes with individualized plans and
reviewed behavioral measures. Choose APCM plus APCM-linked general BHI.

Expected: G0557 and G0570 are possible code routes only with all required
evidence and effective policies. G0570 is not a minute-based add-on. A standalone
99484 line must not be approved for the same behavioral service as G0570.

### 3. QMB APCM with CoCM

Use **Manual Collaborative Three**, born 1955-09-10. Start QMB as unknown; then
exercise the actual verification form only with a clearly labeled synthetic
training source, never as real eligibility verification. Use a CoCM episode,
qualified behavioral manager and psychiatric consultant evidence, actual
consultant-authored case review/recommendation and practitioner disposition.
Include treatment-to-target goals, intervention and nonresponse follow-up.

Expected: QMB plus the required condition tier cannot be inferred. G0558 is
blocked without current verification. Initial/subsequent linked CoCM uses G0568
or G0569 as applicable, not timed units. Expired QMB becomes unknown, not verified
non-QMB. QMB cost-sharing protection applies even when another tier is selected.

### 4. Standalone general BHI or eligible professional service

Use **Manual Behavioral Four**, born 1962-01-25. Keep the primary monthly route
none or the independently permitted standalone route. Select general BHI,
document the behavioral condition in a signed assessment note, link a reviewed
measure, specify patient goals and document the treatment/follow-up plan.

Expected: 99484 requires qualifying actual clinical work. G0323 additionally
requires the applicable verified professional scope and that professional's
personal work. Do not select both to bill the same service. A generic account
role, score alone, administrative time or somebody else's work is insufficient.

### 5. Standalone CoCM with monitoring and a safety handoff

Use **Manual Collaborative Five**, born 1957-11-05. Use a CoCM episode and the
standalone CoCM monthly route. Add actual consultant-authored review and
recommendation, practitioner acceptance/rejection with rationale, reviewed
measures, intervention, next review date and relapse/nonresponse planning.
Exercise a manually entered safety incident, acknowledgement, handoff to a
named active clinician, recipient acknowledgement and final resolution.

Expected: initial/subsequent CoCM, 99494 add-ons and G2214 follow the reviewed
phase, source and unit conventions. No double counting with general BHI or linked
APCM services. An RPM/RTM clinical enrollment may coexist when appropriate, but
billing combinations remain blocked without explicit reviewed compatibility and
independent qualifying work. The same time cannot pay two programs.

**For every scenario:** do not alter clocks or invent committed minutes to force
a green billing result. Use actual elapsed timers and real interactions within
the synthetic walkthrough. Initial/subsequent calendar math and thresholds also
have pure automated tests; a manual exercise need not fabricate historical care
or wait a month just to verify the calculation code.

## Closed-loop operational checks

- **CoCM:** use the consultant's own login to author consultation. The treating
  practitioner uses their own login for disposition. Document weekly review
  cadence, goal progress, brief intervention and a named/date-specific action
  for nonresponse or relapse. Discharge and restart preserve prior episodes.
  Restart does not automatically reset initial-month eligibility.
- **Transition:** record whether follow-up is clinically indicated. The software
  computes/checks the seven-day target; an attempted call is not completed contact.
  Manual entry or imported provenance is displayed honestly, not as a live feed.
- **Referral/medication/prevention/continuity:** leave open until the actual
  outcome is documented. Completing the source form updates the staff queue.
  Source-owned tasks cannot be marked complete through the generic task button.
- **Safety:** a name or queue assignment is not acknowledgement. An unstaffed
  concern can still be recorded; leave its initial owner blank. It remains
  urgent and visibly unassigned rather than disappearing behind a setup error.
  A clinician must explicitly claim an
  unassigned incident, acknowledge, document follow-up and resolve or hand off.
  Handoff alone does not acknowledge receipt; the receiving clinician must do so.
  Overdue acknowledgement produces an in-app backup assignment when authorized,
  otherwise an unroutable warning without discarding an explicitly named
  recipient. Queue timing uses the actual recorded event time, not a later
  data-entry time. No SMS, external delivery, contact or emergency
  response is implied. The worker requires continuous execution.
- **Nonresponse or relapse:** use Add review, choose **Followup** or
  **Intervention**, and select the originating review in **Related review**.
  Document the actual clinical work and its outcome. Improving, remission or
  resolved completes the originating follow-up task. Not improving or relapse
  completes the prior action and opens a new owned, dated follow-up; it does not
  falsely mark the condition improved. Not assessed leaves the prior task open.
  A linked follow-up can finish retained staff work after discharge, but that
  post-discharge work does not establish billing evidence for the ended episode.
  The original review, reason, owner and completion-review lineage are retained.

## Exports, AI and OmniMD

Use **Export record** in the chart header for the sensitive staff-only ZIP. It
includes structured history, retained documents, source/integrity information
and, when coordination evidence exists, a readable unsigned coordination summary.
Saved monthly calculations retain application-append-only source snapshots,
including the clinical evidence behind the fingerprint. Approved history is not
reinterpreted when current evidence changes.

This is not an automatically approved patient/caregiver disclosure packet.
Behavioral narratives, drafts and staffing evidence require minimum-necessary
review. Patient-facing plans remain separate released documents.

AI drafting is for synthetic material only, grounded in selected source records
and human-authored coordination evidence. It cannot invent diagnosis, qualified
staffing, performed services, eligibility, signatures or approval. Review every
draft; provider success is not clinical usefulness. No paid model call is needed
to run the deterministic regression tests.

OmniMD handoff remains manual and vendor-specific. Verify the patient and
appropriate reviewed document, then enter or attach the authorized material in
the vendor's supported workflow. An exported file is not proof of EHR filing.

## Acceptance and publishing

- Reload and confirm your own entries persisted, including source references.
- Confirm draft/unknown/unverified states do not become signed/completed/eligible.
- Test unauthorized roles/sites without accessing another patient's data.
- Check the actual downloaded PDF opens and its text is parseable; a success
  toast or PDF-looking filename alone is not sufficient.
- Do not modify an unrelated patient's chart, real clinical policies or global
  billing periods just to exercise a test.
- Retire only your newly created rehearsal patient through the UI when finished;
  preserve chart history and the curated demos.
- Code and development-schema changes do not themselves publish the app.
  Review and use the managed publish/schema process separately. Do not add
  production startup DDL, run seed scripts, or copy the development database.
- Before real use, obtain qualified clinical/coding approval, actual patient
  coverage and staffing, reporting arrangements, deployment/worker readiness
  and the separately approved privacy/infrastructure controls.

See **BHI-APCM-REQUIREMENTS.md** for the official-source matrix and external gates.
