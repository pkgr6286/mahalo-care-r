# Mahalo Care
## Five-patient manual test workbook
Prepared 1 December 2026 | Coordinator-led testing | Fictional data only

This is an execution workbook, not a report claiming that these new cases have already passed. Create five new fictional charts manually: RPM, RTM, CCM, PCM and BHI. Follow the shared instructions and the matching patient case. Record the actual result and evidence at each checkpoint.

**Safety boundary:** Run in an owner-approved, isolated training/development workspace. Do not add these cases to the customer-facing sandbox merely to follow this workbook. No patients, accounts, prescriptions, consents or billing records were created to produce this document. Never enter real patient information. The clinical facts below are invented test inputs, not treatment recommendations or assertions of actual care.

## 1. Run sheet and conventions

| Fill before starting | Your entry |
| --- | --- |
| Tester / coordinator | ______________________________ |
| Environment / URL | ______________________________ |
| Owner approved training writes | Yes / No. Stop if No. |
| Run identifier R | 20261201-A, or your actual date plus a unique letter |
| T | Today's date in YYYY-MM-DD, using the patient's America/New_York date |
| Actual device/browser timezone | ______________________________ |
| Clinical reviewer / signatory | ______________________________ |
| Billing reviewer | ______________________________ |
| Baseline patient count | ______ ; expected count after registration = baseline + 5 |
| Execution start / end | ______________________________ |

Replace every `{R}` and `{T}` before entry. For example, `{R}` can be `20261201-A`; do not type braces into fields. Keep the same run identifier across all five cases. Record the application-generated MRN and chart URL; **Add patient has no manual MRN field**.

Dates must not be future dates. These invented onset dates precede the issue date; if running this later, keep them as the fictional history. Use T for reconciliation, verification, enrollment-related review and the fictional initiating visit. Do not backdate system events.

Local time inputs follow the browser's timezone; patient schedules use the patient's timezone. Prefer a test browser set to America/New_York. If using a browser in India, convert the intended instant, record both timezones and check the saved timestamp. Do not type New York clock times into an India-local datetime field and assume they mean the same instant.

Each checkpoint uses **Pass / Fail / Blocked / Not run**, not a prefilled success. Keep a screenshot or record ID. A missing permission is a role handoff or setup blocker; it is not permission to use an administrator as every clinician.

## 2. One-time setup and role handoffs

| Actor | Use in this workbook |
| --- | --- |
| Administrator | Confirm locations, genuine accounts, role/site scopes and available policy/template versions. Invite owned training patient accounts if permitted. Do not create clinical attestations merely because the account is an administrator. |
| Clinical coordinator | Use an authorized Care manager with RN credential, such as the existing Elena Garcia persona in a supervised training environment. The product does not have a separate role named Clinical Coordinator. |
| Therapist | Use the qualified therapist, such as Mia Chen, for the RTM therapy review when appropriate. |
| Plan/note signatory | Use a role with the relevant signing permission and appropriate clinical qualification, such as the configured billing provider Nora Patel. Confirm the role and credentials in your environment; a display name alone is insufficient. |
| Behavioral care manager | Use Avery Morgan or your authorized equivalent for BHI follow-up. A psychiatric consultant is a separate role, not the coordinator. |
| Patient | A separately invited, owned fictional patient account. Staff preview is a fallback for testing patient controls, not proof that patient sign-in or privacy isolation works. |
| Billing reviewer | Use the configured billing role for read-only preview and, only in an isolated practice, authorized saved-period operations. |

Use existing approved accounts; obtain access through your administrator. No passwords or invitation tokens are included here. Do not invite real email addresses.

1. Confirm **Garden City** and **Port Jefferson** are active locations. If names differ, choose one real configured training location and write the substitution on this sheet. Never create a duplicate site just for this test.
2. Confirm the coordinator has access to the chosen patient locations and the intended billing provider is selectable.
3. Open **Policies and templates** and record the actual version shown. The inspected catalog has bundled provisional rulepacks `2026.1-demo`; bundled starters are not practice-approved clinical policy.
4. Existing care-plan starters: **Hypertension monitoring setup**, **Hypertension trend review**, **Blood-pressure follow-up after a care change**; **Low-back pain and daily function**, **Knee pain and mobility**, **Neck or shoulder function**; **Chronic pain and hypertension**, **Chronic pain and type 2 diabetes**, **Chronic pain and chronic kidney disease**.
5. Existing note starters: **RPM initiation / RPM follow-up**, **RTM initiation / RTM follow-up**, **CCM initiation / CCM follow-up**.
6. The inspected catalog has **no bundled PCM or BHI care-plan/note starter**. Those two cases deliberately use **No template** and **Freeform note**. The enrollment starter selector may be absent when none exist. Do not choose an unrelated program's template. If your practice has published an appropriate version, record that substitution and complete its actual required sections.
7. **Admin → Templates** is a reference list, not the same thing as the versioned care-plan/note starters in **Policies and templates**.
8. Record the baseline counts. Do not run demonstration preparation, whole-practice sweeps, broad imports or live integrations. Do not reopen a shared historical billing month.

Setup result: ______  Actual policy versions: __________________  Evidence: __________________

## 3. Registration: enter every field for all five cases

For each row set below: **Patients → search name/MRN first → Add patient**. These five identities must be new for this run; a reused run with an existing name/DOB is not a fresh baseline. Save once, record the MRN, reload the chart and compare all values.

### Case 1: RPM / Asha

| Add patient field | Exact fictional entry |
| --- | --- |
| First name | Asha |
| Last name | UAT-RPM-{R} |
| Date of birth | 1958-04-12 |
| Sex | Female |
| Email | rpm.{R}@example.test |
| Phone | 202-555-0101 |
| Location | Garden City |
| Care manager | Elena Garcia, or the authorized RN coordinator recorded above |
| Payer | Training Health - synthetic plan |
| Timezone | America/New_York |
| Conditions | Essential hypertension |
| Medications | Amlodipine 5 mg by mouth once daily - fictional existing order |

MRN: ______________  Chart URL: __________________  Result/evidence: __________________

### Case 2: RTM / Owen

| Add patient field | Exact fictional entry |
| --- | --- |
| First name | Owen |
| Last name | UAT-RTM-{R} |
| Date of birth | 1967-09-21 |
| Sex | Male |
| Email | rtm.{R}@example.test |
| Phone | 202-555-0102 |
| Location | Garden City |
| Care manager | Elena Garcia, or the authorized RN coordinator |
| Payer | Training Health - synthetic plan |
| Timezone | America/New_York |
| Conditions | Chronic low back pain |
| Medications | Leave blank; this invented patient takes no current medicines |

MRN: ______________  Chart URL: __________________  Result/evidence: __________________

### Case 3: CCM / Vera

| Add patient field | Exact fictional entry |
| --- | --- |
| First name | Vera |
| Last name | UAT-CCM-{R} |
| Date of birth | 1952-02-08 |
| Sex | Female |
| Email | ccm.{R}@example.test |
| Phone | 202-555-0103 |
| Location | Port Jefferson |
| Care manager | Elena Garcia, or the authorized RN coordinator |
| Payer | Training Health - synthetic plan |
| Timezone | America/New_York |
| Conditions | Chronic low back pain, Essential hypertension |
| Medications | Amlodipine 5 mg by mouth once daily - fictional existing order |

MRN: ______________  Chart URL: __________________  Result/evidence: __________________

### Case 4: PCM / Luis

| Add patient field | Exact fictional entry |
| --- | --- |
| First name | Luis |
| Last name | UAT-PCM-{R} |
| Date of birth | 1956-11-16 |
| Sex | Male |
| Email | pcm.{R}@example.test |
| Phone | 202-555-0104 |
| Location | Port Jefferson |
| Care manager | Elena Garcia, or the authorized RN coordinator |
| Payer | Training Health - synthetic plan |
| Timezone | America/New_York |
| Conditions | Chronic obstructive pulmonary disease |
| Medications | Tiotropium 18 micrograms inhaled once daily - fictional existing order |

MRN: ______________  Chart URL: __________________  Result/evidence: __________________

### Case 5: BHI / Isha

| Add patient field | Exact fictional entry |
| --- | --- |
| First name | Isha |
| Last name | UAT-BHI-{R} |
| Date of birth | 1983-06-14 |
| Sex | Female |
| Email | bhi.{R}@example.test |
| Phone | 202-555-0105 |
| Location | Garden City |
| Care manager | Avery Morgan, or your authorized behavioral care manager |
| Payer | Training Health - synthetic plan |
| Timezone | America/New_York |
| Conditions | Major depressive disorder recurrent moderate |
| Medications | Sertraline 50 mg by mouth once daily - fictional existing order |

The Conditions input splits on commas. The BHI entry deliberately has no commas so it creates one summary problem. In the structured diagnosis use the full description and code below.

MRN: ______________  Chart URL: __________________  Result/evidence: __________________

**Expected:** exactly five intended new charts, unique auto-assigned MRNs, correct site/owner, no automatic enrollment from registration alone. Missing contact/adherence history is not an adverse clinical finding.

## 4. Clinical profile: exact shared fields and patient-specific rows

For each chart open **Clinical profile → Edit**. Complete **Diagnoses, Medications, Coverage, Contacts and Identifiers**, then save and reload. Registration summaries are not coded diagnoses, verified insurance or medication reconciliation.

### Diagnoses

For every row: **Code system = ICD-10-CM; Status = Active; Source = Manual synthetic test packet {R}**. Do not add diagnoses to a real record.

| Patient | Code / Diagnosis / Onset |
| --- | --- |
| RPM | I10 / Essential hypertension / 2020-06-03 |
| RTM | M54.50 / Chronic low back pain / 2023-01-03 |
| CCM | Row 1: M54.50 / Chronic low back pain / 2023-01-03. Row 2: I10 / Essential hypertension / 2020-06-03. |
| PCM | J44.9 / Chronic obstructive pulmonary disease / 2019-03-05 |
| BHI | F33.1 / Major depressive disorder, recurrent, moderate / 2024-02-12 |

After saving, inspect the chart problem list. PCM signing matches its **Qualifying condition** against this list; copy the exact saved problem text later rather than introducing a new spelling.

### Medications

| Patient | Medication / Dose / Route / Frequency / Indication / Started |
| --- | --- |
| RPM | Amlodipine / 5 mg / Oral / once daily / Essential hypertension / 2020-06-03 |
| RTM | No rows. Do not add a fake prescription to fill an empty section. |
| CCM | Amlodipine / 5 mg / Oral / once daily / Essential hypertension / 2020-06-03 |
| PCM | Tiotropium / 18 micrograms / Inhalation / once daily / Chronic obstructive pulmonary disease / 2019-03-05 |
| BHI | Sertraline / 50 mg / Oral / once daily / Major depressive disorder / 2024-02-12 |

For each medication row: **Status = Active; RxNorm = blank (not supplied); Reconciled on = T**. These are invented existing orders; this test does not prescribe, change or clinically validate them. RTM's empty list is intentional; enter T in the care plan's reconciliation field.

### Coverage: one invented row per patient

| Coverage field | Entry for each of the five patients |
| --- | --- |
| Payer | Training Health |
| Plan | Synthetic UAT plan - not real coverage |
| Member ID | UAT-{R}-RPM, UAT-{R}-RTM, UAT-{R}-CCM, UAT-{R}-PCM or UAT-{R}-BHI |
| Effective from | 2026-01-01 |
| Effective to | Blank: no fictional termination supplied |
| Status | Active, for this invented coverage record only |
| Verified on | T, solely as part of this fictional exercise; never imply an actual payer inquiry |

### Contacts: one invented row per patient

| Contact field | Entry |
| --- | --- |
| Name | Training Contact RPM / RTM / CCM / PCM / BHI, matching the patient |
| Relationship | Sibling |
| Phone | 202-555-0111 / 202-555-0112 / 202-555-0113 / 202-555-0114 / 202-555-0115, matching case order |
| Email | contact.rpm.{R}@example.test, then rtm / ccm / pcm / bhi |
| Emergency contact | Checked for these fictional contacts |
| Patient permits sharing health information | RPM: checked, choose Readings and Careplans only. RTM: checked, choose Tasks and Careplans only. CCM, PCM, BHI: unchecked. |
| Other sharing scopes | Leave unselected. The current choices also include Messages, Appointments and Education. No contact automatically gets a portal account. |

### Identifiers: one row per patient

| Identifier field | Entry |
| --- | --- |
| System | UAT manual test |
| Value | {R}-RPM / {R}-RTM / {R}-CCM / {R}-PCM / {R}-BHI |
| Source | Manual synthetic test packet |

Profile checkpoints, each with screenshot/record reference: RPM ______ ; RTM ______ ; CCM ______ ; PCM ______ ; BHI ______ .

## 5. Enrollment and consent: every control

Open each chart's **Enrollment & consent → Enroll**. Use the table. Inspect the actual selected policy summary before confirming. Record its version and provisional/approved state.

| Enrollment control | RPM / RTM / CCM / PCM / BHI entry |
| --- | --- |
| Program | The matching single program for that case |
| Qualifying condition | RPM: Essential hypertension. RTM: Chronic low back pain. CCM: Chronic low back pain and Essential hypertension. PCM: exact saved COPD problem text. BHI: exact saved depressive-disorder problem text. |
| Qualifying condition duration | PCM: 12 months. Other cases: 36 months only if that field appears under the selected policy; otherwise N/A, not a missing field. This is not a substitute for the plan's prospective eligibility review. |
| Initiating visit date | T, representing the invented clinician-reviewed initiating visit in this exercise |
| Therapeutic data stream | RTM only: Musculoskeletal. Other cases: N/A. |
| Billing provider | Nora Patel, only if the configured appropriate provider is available; otherwise your recorded qualified equivalent |
| Care-plan starter | RPM: Hypertension monitoring setup. RTM: Low-back pain and daily function. CCM: Chronic pain and hypertension. PCM/BHI: No template, or selector absent if none are available. |
| Informed consent | First leave unchecked and verify Enroll cannot proceed. Then check only for this explicit synthetic consent scenario. |
| Consent method | RPM: Verbal. RTM: Written. CCM: Electronic. PCM: Verbal. BHI: Verbal. These are staff-recorded fictional attestations, not actual patient signatures or proof of a verified e-signature. |
| Device/app data-sharing consent | RPM and RTM: check if required by the policy. For other cases follow the actual policy; do not invent a missing checkbox. |

Use this fictional discussion summary in the case note: **Synthetic UAT {R}: program purpose, possible cost sharing, monitoring expectations, data sharing and withdrawal rights reviewed in the fictional scenario. No actual patient consent or clinical encounter is asserted.**

Click **Enroll** once. Check Active enrollment, Captured consent, correct provider, program and pinned policy. Open the consent document and check the patient identity. Record any generated draft care-plan ID; use it rather than creating duplicate plans.

Expected conflict check: on the RPM chart, the current bundled policies should prevent or flag a same-period RTM conflict. Inspect the disabled program/rejection only; cancel without changing the RPM case. Never misstate the diagnosis to bypass a conflict.

Enrollment/consent IDs and result: RPM ______ ; RTM ______ ; CCM ______ ; PCM ______ ; BHI ______ .

## 6. Care-plan workflow and every shared field

Open **Care plans**, edit the enrollment-created draft or choose **New care plan** if none exists. For RPM, perform device assignment in section 7 before signing. Template preview is not a signature.

If the draft has no template: choose the case's **Start from template**, inspect the preview and choose **Fill blank fields**. Existing values are not overwritten; manually review and replace starter goals/assessment with this case's synthetic values. If a matching starter was applied at enrollment, verify its retained version instead. PCM/BHI intentionally start without a template.

| Shared field | Exact instruction |
| --- | --- |
| Title | UAT {R} - RPM initial plan, then the matching program for each case |
| Program | Matching enrolled program; do not change a signed plan's program |
| Assessment and summary | Copy that case's paragraph in sections 7-11 |
| Problems | One exact saved case problem per line; CCM needs both chronic problems |
| Measurable goals | Copy case-specific text; one goal per line |
| Interventions | Copy case-specific text; one intervention per line |
| Medications | Match structured reconciled medication rows. RTM: empty list, not an invented medication. |
| Medications reconciled on | T |
| Expected outcome | Copy the case-specific sentence. Each is more than 40 characters. |
| Care team | RPM/CCM/PCM: Elena Garcia - RN coordinator; Nora Patel - reviewing provider. RTM: add Mia Chen - therapist. BHI: Avery Morgan - behavioral care manager; Nora Patel - reviewing provider. Substitute only authorized staff recorded in setup. |
| Review interval (days) | RPM 30; RTM 14; CCM 30; PCM 30; BHI 14 |
| Complexity | Low for RPM/RTM/CCM; Moderate or high for PCM/BHI in these fictional cases. This select is not by itself a complex-billing qualification. |

### Recurring item controls

Use **Add item**; fill all fields below. Avoid leaving a duplicate starter activity if a different published template has already supplied the same item.

| Patient | Title / Kind / Repeats / Every / Hour / Window |
| --- | --- |
| RPM | UAT {R} home BP check / reading / Daily / 1 / 9 / 120 minutes |
| RTM | UAT {R} prescribed home-program check / exercise / Weekly / 1 / 10 / 120 minutes; select Monday, Wednesday and Friday |
| CCM | UAT {R} medication and function check / checkin / Daily / 1 / 11 / 120 minutes |
| PCM | UAT {R} COPD symptom check / checkin / Daily / 1 / 12 / 120 minutes |
| BHI | UAT {R} mood follow-up check / checkin / Daily / 1 / 13 / 120 minutes |

For Daily items the weekly-day chips are N/A. For the RTM weekly item, confirm at least one selected day; test blank days only in an unsaved draft and restore before saving. Item Kind choices are checkin, reading, exercise, medication and education; scheduled generic check-ins do not automatically assign a PHQ-9 questionnaire.

Save as **Draft**, reload, compare fields, then hand off to the qualified signatory. Check missing-field messages before signing; never fabricate a review to clear them. In this isolated synthetic exercise the signatory reviews the fictional plan and the fact it is a test, then confirms **Sign plan** only if authorized. The confirmation normally attests comprehensiveness/sharing; do not use it on real patients without actual review/sharing.

Open the signed document/PDF. Check name, program, goals, medication reconciliation, signature and version. Do not edit the original signed record. For a revision test, change one goal in a new draft and confirm the prior signed version/PDF remains accessible.

## 7. RPM case: Asha

### Assign the synthetic device before plan signature

Open **Devices → Assign device**. **Device model = UAT {R} upper-arm BP monitor; Patient = Asha's exact chart; Program = RPM; Status = Active; Serial = UAT-{R}-BP-01; Vendor = Training simulator - not a connected vendor**. Save once; search the serial and verify the linked patient. Do not reassign a curated patient's device.

The current device dialog exposes model, patient, program, status, serial and vendor. It does **not** provide a complete regulatory-clearance, setup-completion or education-attestation workflow. Assignment alone does not prove all setup/supply billing requirements.

### Complete RPM-specific plan values

| Field | Synthetic test entry |
| --- | --- |
| Assessment and summary | Fictional patient with established hypertension, no acute symptoms in this scenario, and a need for coordinated home BP review. Medication and device technique require routine review; no treatment change is ordered by this test. |
| Measurable goals | Submit one scheduled BP check on each agreed monitoring day over the next 30 days; demonstrate the fictional measurement routine at follow-up. |
| Interventions | Review monitoring technique and assigned device; review saved readings and missing data; route concerns to the responsible clinician using the practice-approved protocol. |
| Expected outcome | The fictional patient can follow the agreed monitoring routine and the team can identify missed readings and arrange appropriate clinical review. |
| Monitored parameters | Blood pressure: systolic and diastolic, mmHg |
| Reading schedule | One scheduled check daily at 09:00 America/New_York; this workbook does not prescribe a real patient's measurement schedule. |
| Escalation contact | Elena Garcia via the training practice workflow; urgent real symptoms require the practice's actual emergency protocol, not this test packet. |

Sign only after device assignment and full review. In **Readings → Test a reading**, enter **Systolic 138; Diastolic 84 → Submit reading**. Verify both values, mmHg, patient, date and source in Reading log. Then submit **166 / 98** to exercise an elevated reading against the actual configured rule. If no exception is produced, inspect the active rule/threshold; report the result rather than promising a specific severity.

Open **Worklists → Team queue**, filter to Asha or her MRN and RPM. Open any resulting exception, acknowledge under the permitted role, add the synthetic review note, and resolve only with the reason **UAT {R}: elevated synthetic measurement reviewed; test workflow completed, no actual clinical contact or treatment asserted**. Verify the retained closed item. Never apply this reason to another patient's exception.

Use **RPM initiation** for the first note, filling:

| Required note section | Entry |
| --- | --- |
| Reason for blood-pressure monitoring | Synthetic UAT {R}: hypertension monitoring initiation; no actual encounter asserted. |
| Device and setup review | UAT-{R}-BP-01 assigned in the training workspace; simulated readings 138/84 and 166/98 inspected. Assignment is not certification of actual setup education. |
| Clinician-approved schedule and contact plan | Fictional plan specifies daily 09:00 review routine and responsible training care team; no real medical advice is issued. |
| Patient understanding and next contact | Fictional scenario includes teach-back of the routine; next synthetic review in 30 days. No real conversation is asserted. |

Note Title = **UAT {R} RPM initiation**; Program = RPM; Save draft, then authorized review/sign. Later test **RPM follow-up** using the period, saved values, device barriers and next owner in its four actual sections.

RPM result / plan / note / reading / exception IDs: __________________________________

## 8. RTM case: Owen

This case covers the musculoskeletal pathway important to pain/spine care. It is distinct from blood-pressure monitoring; do not enroll RPM on this chart to make RTM work.

| Field | Synthetic test entry |
| --- | --- |
| Assessment and summary | Fictional patient with chronic low back pain, baseline pain 5/10 and walking tolerance of 10 minutes. No new neurologic warning symptoms are part of this scenario. Treating-therapist instructions are referenced, not prescribed by a template. |
| Measurable goals | Increase fictional walking tolerance from 10 to 15 minutes by the 14-day review; report participation on scheduled home-program days. |
| Interventions | Review the fictional treating therapist's home-program reference; track pain, activity and barriers; communicate persistent worsening to the treating clinician. |
| Expected outcome | The fictional patient reports participation and barriers consistently so the therapist can review functional progress against the agreed walking goal. |
| Diagnosis | Chronic low back pain |
| Therapy reference | UAT-{R}-HEP-01, fictional therapist-reviewed home-program reference, reviewed T |
| Exercises | Follow only the fictional program documented in UAT-{R}-HEP-01; record participation and walking tolerance. This packet intentionally supplies no new exercise prescription. |

Optional device-inventory coverage: add **UAT {R} home-therapy tracking app**, Patient Owen, Program RTM, Status Active, Serial **UAT-{R}-RTM-01**, Vendor **Training simulator**. This is a synthetic inventory item, not proof of a live therapeutic feed.

In **Patient app**, choose Owen in Staff preview only if genuine patient sign-in is unavailable. Complete the scheduled exercise task on an actual due day. If the next Monday/Wednesday/Friday is in the future, return then; do not mark a future task done. Test one available task **Done** and, on another due occurrence, **Skip → Other → UAT {R}: fictional scheduling barrier → Save**. Verify staff sees the correct occurrence and barrier.

Open **Check-in**, choose **Pain NRS**, answer **4**, submit once and inspect the response on the staff chart. A pain scale response is not a physiologic blood-pressure reading or automatic evidence of 16 monitoring days.

Use **RTM initiation**, Title **UAT {R} RTM initiation**, and these sections:

| Required note section | Entry |
| --- | --- |
| Reason for therapy monitoring | Synthetic UAT {R}: review of chronic low-back-pain home-program participation. |
| Baseline pain and function | Fictional baseline pain 5/10, walking 10 minutes; subsequent submitted Pain NRS 4/10. |
| Prescribed home-program reference | UAT-{R}-HEP-01, fictional treating-therapist-reviewed program; no new exercise order in this test. |
| Patient goal and next contact | Fictional goal walking 15 minutes, therapy review in 14 days; no real conversation asserted. |

For the second note choose **RTM follow-up**; enter the observed saved score/task/barrier in **Patient-reported pain and function**, **Home-program participation and barriers**, **Care-team assessment**, and **Next step and owner**. Do not report a task completion that has not actually been submitted in the training chart.

RTM result / plan / note / response / task IDs: __________________________________

## 9. CCM case: Vera

| Field | Synthetic test entry |
| --- | --- |
| Assessment and summary | Fictional patient with chronic low back pain and hypertension requiring coordination between pain and primary-care teams. Pain-related functional limitation and difficulty organizing follow-up create risk of worsening control and functional decline. |
| Measurable goals | Complete one coordinated medication/follow-up review during the next 30 days; record a baseline walking limit of 10 minutes and reassess the functional goal at review. |
| Interventions | Reconcile the fictional medication list; coordinate pain and hypertension follow-up; document barriers and the named owner for each next action. |
| Expected outcome | The fictional patient has an understandable coordinated follow-up plan with accountable owners for pain-related function and hypertension review. |
| Expected duration of qualifying chronic conditions | At least 12 months |
| Significant risk and care-management rationale | The fictional patient's persistent pain limits function while hypertension requires ongoing review; missed coordinated follow-up creates risk of exacerbation and functional decline. Both conditions are expected to continue for at least 12 months. |
| Initiating visit or applicable exception | Fictional initiating clinical visit on T reviewed for this UAT scenario; no established-patient exception or actual encounter is being asserted. |

Keep both chronic problems in **Problems**, not just the enrollment's free-text condition. Do not infer qualification from a count of diagnosis labels alone.

Use **CCM initiation**, Title **UAT {R} CCM initiation**:

| Required note section | Entry |
| --- | --- |
| Documented chronic conditions | Synthetic case: chronic low back pain and essential hypertension, expected to persist at least 12 months. |
| Patient priorities and barriers | Fictional priority: improve walking and organize follow-up; barrier: keeping pain and primary-care plans coordinated. |
| Medication and care-team review | Fictional amlodipine list reconciled on T; RN coordinator and reviewing provider identified in the plan. |
| Agreed coordination plan | Synthetic medication and function check, named care owners, review in 30 days; no actual clinical encounter asserted. |

Test **CCM follow-up** in a second note: complete **Progress on patient goals**, **Condition or medication changes reported**, **Coordination actually completed**, **Next steps and ownership**. For changes enter **No change is part of this fictional scenario; no new medication order**. For completed coordination state that it is synthetic, not actual outreach.

CCM result / plan / note / evidence IDs: __________________________________

## 10. PCM case: Luis

| Field | Synthetic test entry |
| --- | --- |
| Assessment and summary | Fictional patient with a single principal complex condition, COPD, with two invented exacerbations in the prior year and complex follow-up needs. No current acute respiratory distress is part of this scenario. |
| Measurable goals | Complete a fictional inhaler-use and symptom-action-plan review within 30 days; identify the responsible follow-up clinician and escalation route. |
| Interventions | Review the fictional existing medication and symptom plan; coordinate the responsible clinician's follow-up; document changes and barriers without issuing new treatment orders. |
| Expected outcome | The fictional patient has a clearly owned COPD follow-up plan and the care team can identify deterioration or missed follow-up for appropriate review. |
| Qualifying condition | Copy the exact saved COPD problem text from this chart's current problem list |
| Expected duration (months) | 12 |
| Significant risk and intensive management rationale | The fictional COPD case includes recurrent prior exacerbations, risk of hospitalization and functional decline, and a need for ongoing disease-specific medication and symptom-plan coordination. |
| Initiating visit or applicable exception | Fictional initiating visit on T reviewed for this exercise; no actual encounter or undocumented exception is asserted. |

Use **No template** for care-plan creation and **Freeform note** in Notes; do not expect a PCM starter in the inspected catalog. Set Title **UAT {R} PCM review**, Program PCM. Paste:

**Synthetic UAT {R}. Principal condition: chronic obstructive pulmonary disease. Fictional history includes two prior-year exacerbations, no current acute distress, and expected ongoing management for 12 months. Existing tiotropium list was reviewed in the fictional scenario on T. The plan assigns disease-specific follow-up, symptom-plan review and responsible staff. This is a manual training entry, not actual care, a medication order or a claim of payer qualification.**

Save draft, reload, review under the qualified signatory and test note/plan signing permissions. A care coordinator without signing rights must hand off, not change credentials.

PCM result / plan / note / evidence IDs: __________________________________

## 11. BHI case: Isha

This covers **general BHI**, not proof of a complete CoCM or APCM implementation.

| Field | Synthetic test entry |
| --- | --- |
| Assessment and summary | Fictional patient with recurrent moderate depression and difficulty sustaining daily routines. The supplied scenario includes no current self-harm thoughts, plan or intent; this is invented input, not a real safety assessment. |
| Measurable goals | Complete baseline PHQ-9 and review the fictional care plan within 14 days; document one routine-related goal and accountable follow-up owner. |
| Interventions | Review the fictional symptom score and functioning; reconcile existing treatment information; coordinate behavioral follow-up and the practice-approved escalation pathway. |
| Expected outcome | The fictional patient has a measurable baseline and a clear behavioral follow-up plan, with worsening symptoms routed to an appropriately qualified clinician. |
| Initial assessment | Synthetic baseline: reduced interest, low mood, disrupted sleep and energy, with functional difficulty. The invented case has no current self-harm thoughts; clinical assessment remains the responsible clinician's task in real care. |
| Measurement scale | phq9 |
| Referral path | Avery Morgan for behavioral coordination and Nora Patel for clinical review; use the actual practice crisis/emergency pathway for real safety concerns, not this fictional packet. |

Use **No template** and **Freeform note**. Title **UAT {R} BHI initial assessment**, Program BHI. Note body:

**Synthetic UAT {R}. Fictional depressive symptoms and daily-routine difficulty reviewed. Initial assessment and referral pathway are recorded in the BHI plan. Submit and verify the baseline PHQ-9 below; do not claim the score exists before saving it. No actual interview, safety assessment, prescription or clinical encounter is asserted. Behavioral care manager owns the 14-day follow-up; qualified clinician review is a separate handoff.**

### PHQ-9: answer every question

From this patient's **Patient app → Check-in**, select **PHQ-9**. Enter these numeric response choices by question order after reading the actual displayed wording.

| Question / theme | Response value |
| --- | --- |
| 1. Interest or pleasure | 1 - Several days |
| 2. Feeling down | 1 - Several days |
| 3. Sleep | 2 - More than half the days |
| 4. Energy | 2 - More than half the days |
| 5. Appetite | 1 - Several days |
| 6. Feeling bad about yourself | 1 - Several days |
| 7. Concentration | 1 - Several days |
| 8. Movement/restlessness | 1 - Several days |
| 9. Thoughts of self-harm | 0 - Not at all |

Expected sum = **10**. If a functional-difficulty field appears, use **Somewhat difficult**; if absent, record N/A. Verify the saved instrument/version, all answers, score, date and the correct patient's staff chart. A saved score does not replace assessment. Never create a self-harm alert in a shared customer sandbox for demonstration.

Optional GAD-7 coverage: answers **1,1,1,1,0,0,1**, expected sum **5**. This is a distinct response, not a PHQ-9 replacement. Do not choose licensed/custom instruments whose required content is unavailable.

Optional CoCM extension is **not part of the five-case pass gate**: it needs a separate registry/treatment target and qualified consultant review. A coordinator's BHI note is not a consultant assessment; do not claim CoCM billing is tested by this case.

BHI result / plan / note / PHQ-9 response IDs: __________________________________

## 12. Contact and time: apply to each of the five charts

These are separate records: a note does not log time; a timer does not prove a live conversation; recording contact does not place a call.

### Record the synthetic contact

Use **Record contact** on the chart:

| Field | Entry |
| --- | --- |
| Program | Matching case program |
| Method | RPM/CCM/PCM/BHI: Phone. RTM: Video, for control coverage only. |
| Outcome | Completed conversation, explicitly within the synthetic scenario |
| Contact date and time | Actual completed training-session instant, not future; record browser timezone |
| Clinical summary | UAT {R} {PROGRAM}: fictional review of the case plan, patient questions and next follow-up owner. This is a synthetic workflow exercise, not an actual conversation. |
| Demonstration only - exclude from actual live-contact evidence | **Keep checked** |
| Synthetic-details review attestation | Check only after reading and confirming the synthetic details |

Record contact once, reload and verify method/outcome/time and synthetic status. An additional **No answer** or **Voicemail left** record can test those branches; keep it synthetic and do not count it as completed two-way contact.

### Log care time manually

Stop active timers before manual entry. For each case note your actual training start S and end E. Both must be after enrollment/consent, E must have occurred, and intervals for the same staff member must not overlap across any patient/program. Perform the training review between S and E; do not copy the UI's default previous 20 minutes if that predates enrollment.

| Case | Program / Activity / Example duration to exercise |
| --- | --- |
| RPM | RPM / Review monitoring data / 10 minutes |
| RTM | RTM / Care coordination / 10 minutes |
| CCM | CCM / Care coordination / 20 minutes |
| PCM | PCM / Care coordination / 30 minutes |
| BHI | BHI / Care coordination / 20 minutes |

These are target training intervals, not an instruction to create time that has not elapsed. Shorter actual intervals are acceptable and should produce honest shortfall explanations. Reaching all targets sequentially takes at least 90 minutes after enrollments. It is fine to finish over multiple sessions; do not falsify time to complete the workbook quickly.

For **Log care time**, fill **Program**, **Activity**, **Started = S**, **Ended = E**, **Activity involved patient communication = unchecked** for these review/coordination entries, and **Manual-entry reason = UAT {R}: synthetic manual training interval; not actual clinical service or payer evidence**. Reason is required above 30 minutes; supply it for these shorter entries too. Choose **Commit time**, reload and check duration/author/program.

Negative overlap test: attempt a second entry for the same staff member overlapping the first interval. Expected: a rejection or explicit conflict, not silent double counting. Cancel it. Negative date test: End before Start should disable/reject commit. Do not use a shared closed billing period.

Optional void test: only void a deliberately extra entry you created for this run, with reason **UAT {R}: duplicate synthetic training entry**. Verify it remains in history and is excluded from eligible totals. Do not void the case's only time row if you still need its evidence.

Time/contact IDs and results: RPM ______ ; RTM ______ ; CCM ______ ; PCM ______ ; BHI ______ .

### Separate timer-control check

After the manual intervals have ended, use Owen's owned RTM chart for a short additional timer test. In the chart header choose **Program = RTM; Activity = Documentation**, then start the timer. Keep this training chart active while reviewing the synthetic note. Navigate away briefly and check that the global timer still identifies the same patient/program, without making navigation itself clinical evidence.

Stop the timer using the available Stop/commit control and inspect the saved interval in **Time**. Record its actual, possibly fractional duration; do not round it to a billing threshold. If the stop flow opens a review step, complete it once; do not create a second manual entry for the same interval. If discarding a running timer is exposed, exercise it only on a second deliberately started owned test interval and record the resulting status. Check that no timer remains Running before switching patients or signing out.

Timer start/end, resulting row ID and duration: __________________________________

## 13. Patient access, secure messaging, preferences and privacy

1. Administrator opens **Accounts → Invite account** for each owned fictional patient, selects the matching patient identity and appropriate Patient role. Use the case's `example.test` address. Record only whether local setup succeeded; never put one-time links/passwords in this workbook or screenshots.
2. The owner hands off the local setup link privately to the tester, who sets their own training password and signs in in a separate browser/private context. No email delivery is implied. If patient invitation is unavailable, mark **Blocked**, use explicitly labelled Staff preview for UI checks and do not mark genuine patient access Passed.
3. Verify the patient sees only their own plan, tasks, readings/responses, consents, messages and documents. Do not attempt unauthorized mutations on another person's chart. Use a known other **training** chart URL for the negative read check: access must be denied or no patient data returned.
4. Under preferences set **Email reminders = off; Text reminders = off; Push reminders = on; Quiet hours = enabled, 20:00 to 08:00**. Save/reload. This tests saved preferences, not actual push delivery. Verify the displayed timezone. If the practice globally disables patient notifications, it takes priority; patient quiet-hours choices override the practice default where enabled.
5. From staff **Messages**, send only to this owned chart: **UAT {R}: synthetic plan review complete. Please use this training portal to view your plan and task. No clinical advice is being given.** Confirm it appears in the correct patient's secure inbox. Patient replies: **UAT {R}: training message received.** Verify staff sees the reply, without email/SMS delivery claims.
6. For RPM verify the 138/84 measurement is not shown as a PHQ-9 response. For BHI verify PHQ-9 10 is not shown as a blood-pressure measurement. RTM should show its own Pain NRS 4 and tasks, not Asha's readings.
7. Open the signed plan PDF in the patient workspace if released. Check the identity and program; a draft-only plan should not appear as a signed released document.
8. Sign out before switching identities. Staff preview remains a staff session and can change data; it is not a substitute for this privacy test.

Patient access and messaging result by case: __________________________________

## 14. Files and document checks

Use a small PDF containing only **UAT {R}; program; synthetic training document; no patient information**. A print-to-PDF of a blank training note is sufficient; do not upload this whole five-patient workbook into one patient's real chart.

For each owned training chart: open **Files**, select the appropriate PDF, upload once and check the original filename/status. Download/open and compare the text. Retry only if the upload fails; do not create repeated copies to test the button.

If your role exposes a **Title/Description/Category** control, use **UAT {R} {PROGRAM} training attachment / Synthetic manual-test evidence / the matching available document category**, respectively. If those controls are absent, mark N/A; do not search for nonexistent required fields. The current upload path expects a PDF; an unsupported non-PDF selection should be rejected with a useful message.

Keep plan PDFs, consent documents and uploaded files distinct. A downloaded PDF is not automatic OmniMD filing, external exchange or evidence that a real patient signed.

File/document result and record references: __________________________________

## 15. Billing preview: honest end-to-end expectations

Use **Billing → Patient preview**, not a shared practice-wide recalculation. Select the matching patient, month containing the real test entries and program, then **View preview**. Record source IDs, counts, policy/version, eligible/excluded time and every blocker. Compare these to your own entered records.

| Case | What to inspect; what not to assume |
| --- | --- |
| RPM | Enrollment/consent, signed plan, device/setup facts, actual distinct qualifying monitoring days/window, eligible minutes and actual live-contact requirement. Two simulated readings today do not prove a 30-day supply window; synthetic contact must not count as actual live contact. A blocked supply/management candidate can be the correct result. |
| RTM | Musculoskeletal stream, plan/task/response sources, monitoring-day rules and time/contact evidence. Pain NRS or one completed exercise does not automatically prove qualifying device-supply days. Keep all synthetic-contact blockers honest. |
| CCM | Two qualifying chronic problems, prospective duration/risk/visit review, signed plan and eligible monthly minutes. Verify exactly the time entered, with no same-staff overlap or duplicate attribution. Threshold met is still provisional software evidence, not payer approval. |
| PCM | One appropriate principal condition, expected duration, intensive-management/risk/visit review, plan and appropriate staff/practitioner bucket. A 30-minute target is not automatic eligibility if any other requirement is missing. |
| BHI | Initial assessment, current PHQ-9 response, reviewed plan and eligible BHI time. General BHI does not become CoCM merely because a consultant account exists. Record unmet registry/consultant requirements if examining a CoCM candidate. |

**Success is a correct, traceable explanation**, including a correct blocked/no-candidate result. Do not uncheck the synthetic-contact box, invent monitoring dates, attest to actual education, change payer rules or fabricate a clinician's approval to force a green result.

The inspected rulepacks are provisional demo defaults. Record the actual current policy; this workbook is not coding, reimbursement or coverage advice. PCM/BHI surfaces existing in the app do not establish acceptance of a separate BHI/APCM expansion.

### Saved billing and approval controls: isolated-practice extension

Only an authorized reviewer in a dedicated training practice with no unrelated patients should test **Saved billing → month/program/patient filters → Recalculate → inspect sources/blockers → Close period → Approve eligible line → export**. Check that blocked lines cannot be approved and frozen evidence is preserved. Reopen only that owned training period with an explicit UAT reason if a second calculation is needed.

If your environment is the shared customer sandbox, **do not execute Recalculate, Close, Reopen or Approve** for this exercise. Mark these mutations **Not run - shared practice protection** and inspect existing history read-only. If all new lines are blocked by honest synthetic/missing evidence, positive approval is **Blocked by test prerequisites**, not Passed. A safe same-day script cannot honestly guarantee an approvable RPM/RTM line.

No claim is submitted to a payer by these tests.

Billing results / blockers / evidence: __________________________________

## 16. Reports, worklists and end-of-session reconciliation

1. Filter **Patients** by run suffix, then program; confirm exactly the five intended charts and each single enrollment. Clear pagination/status/site filters before treating an absent chart as lost.
2. In **Worklists**, use patient/MRN, program, status, owner and location. Confirm your tasks/exceptions can be traced to these five charts. Do not expect all five cases to produce an exception automatically.
3. In **Reports**, filter date range to include T, then program/site/care manager as appropriate. Inspect the available enrollment, clinical activity, monitoring/adherence, time, tasks/exceptions, billing-evidence and operational views. Record the actual report name/version rather than assuming identical labels across published builds.
4. Follow patient/source drill-downs. Compare report totals with saved rows. Clinical event dates, elapsed device windows and month-end billing snapshots are different time bases; explain differences before calling them defects.
5. Export CSV/XLSX where offered. Check columns, row count, patient scope, dates and leading-zero identifiers. Keep exports secure and fictional. No unrelated patient should appear in an explicitly patient-scoped export.
6. Check **Audit** for this run's normal create/sign/update/void actions. Audit history intentionally remains; removing test identities from operational views does not mean erasing clinical or audit history.
7. Stop active timers, leave no unintended unsigned draft, record outstanding follow-ups and sign out all owned test sessions.

Reconciliation: baseline ______ ; added five ______ ; actual final ______ ; unexpected additions ______ ; explanation __________________ .

## 17. Controlled negative tests and final lifecycle

Run only against the five owned cases. Save screenshots of rejections, not sensitive setup links.

| Test | Expected result / action |
| --- | --- |
| Missing first name or DOB | Registration required-field control prevents save; cancel the incomplete attempt. |
| Missing informed consent | Enrollment cannot proceed. |
| Missing RPM device at plan signing | Requirement is surfaced; assign the owned device before the positive signing test. |
| Expected outcome shorter than 40 characters | Draft can expose missing fields; signing must not accept an incomplete plan. Restore the full sentence. |
| CCM only one problem or missing duration/risk review | Qualification/signing/billing must not silently treat it as fully complete. Restore the case's two problems and reviewed fields. |
| PCM expected duration 2 months / condition not in problem list | Plan must not pass the required PCM checks. Restore 12 and the exact saved condition. |
| Missing required template note section | Cannot sign a complete-looking templated note with that required section empty; restore it. |
| Overlapping time or End before Start | Reject/disable, no silent duplicate eligible minutes. |
| Wrong role signing / wrong-site access | No unauthorized signature or patient data disclosure. Record a permission blocker rather than changing clinical credentials to bypass it. |
| Signed record revision | New draft/version or addendum; original signed history remains. |
| Consent withdrawal / revoke | Perform only after all positive-path observations. Use reason UAT {R}: end of owned synthetic exercise; confirm program pause/stopped reliance and retained consent history. |
| Discharge | Only for an owned test enrollment at the end: reason UAT {R}: manual test completed. Verify no further active program work is expected and history remains. |

If a failed negative test accidentally saves an invalid row, stop, record its ID and request a controlled correction. Do not hide the failure by deleting history.

## 18. Optional administration and broader coverage checklist

This workbook exercises patient-centric paths, not every possible field in every administrator editor or every clinical permutation. For each item below record Pass / Fail / Blocked / Not run and evidence; a read-only check is not proof of its write action.

| Area | Safe check / boundary |
| --- | --- |
| Settings | Verify practice name/timezone/support fields, current notification default and backup export. Do not change shared practice settings while testing five patients. |
| Accounts | Verify correct role, credential/site access, local invitation handoff and owned test-session revocation. Leave unrelated accounts untouched. |
| Locations | Confirm active sites and fixed patient home location; a visit elsewhere is not a reason for a duplicate chart or an arbitrary access-key rename. |
| Staff directory | Verify genuine coordinator/provider/therapist/behavioral staff only. A directory row is not a sign-in account. |
| Rules | Inspect the rule that produced an owned test exception; historical Preview is read-only. Do not publish broad rule changes for this exercise. |
| Templates | Distinguish reference templates from versioned plan/note starters. Check the three starter families and PCM/BHI manual fallback above. |
| Instruments | Inspect PHQ-9/Pain NRS/GAD-7 definitions and versions. Do not attest to licenses or publish an unreviewed questionnaire. |
| Learning | Open an available reviewed item; patient acknowledgement if assigned/available. Do not invent a nonexistent assignment field or treat an acknowledgement as clinical understanding. |
| Operations | Inspect inbox/jobs/failed items for your events. A recent worker heartbeat is not proof of uninterrupted background operation. No whole-practice sweeps, simulator preparation or unrelated-job retries. |
| Integrations | Confirm simulated status. Do not turn on live devices, SMS/email, paid AI, video or EHR connections to follow this workbook. |
| Audit | Filter your actions and export permitted evidence; never delete audit trails to clean a demo. |
| Access governance | Inspect roles/session controls; no actual revocation of unrelated users. Report generation creates a retained snapshot, so do it only if separately included in the isolated run. |

Separate extensions requiring their own acceptance: respiratory RTM, other device types/vendors, a complete multi-day/month billing cycle, positive live-contact-dependent billing, CoCM consultant workflow, custom licensed instruments, real EHR/notification delivery, scale/performance, APCM and TCM. Do not mark these passed by association.

### Optional AI-assisted drafting on one owned chart

On Owen's or Vera's training chart, open the clinical AI drafting area if available. Select **Deterministic test**, not **Live AI / OpenAI direct**; choose the matching program and an available look-back window that contains this run. Record the actual draft type and window selected. Generate one draft, open its source evidence and compare patient, program, dates and claims with the saved training records.

Reject it with reason **UAT {R}: controlled draft rejection test**, if that action is offered. Generate another deterministic summary/progress-note draft only if needed for the acceptance path. Review and accept using the displayed action; acceptance of note content should produce an **unsigned note**, not a clinical signature. Review/sign separately only under the permitted role. Verify a source change or superseded draft is not silently treated as a freshly reviewed current output.

Do not choose **Send message now** unless you intend to deliver that approved synthetic text to this owned patient's secure portal immediately. Priority/time review must not silently change queue priority or create committed minutes. Record any absent action as N/A; do not infer a completed action from a review badge.

This is optional UI/source-review coverage, not a claim about AI clinical usefulness, external model availability or production provider connectivity.

AI draft IDs, source check and actual outcome: __________________________________

## 19. Completion scorecard

| Checkpoint | RPM | RTM | CCM | PCM | BHI |
| --- | --- | --- | --- | --- | --- |
| Registration and reload | ____ | ____ | ____ | ____ | ____ |
| Five clinical-profile sections | ____ | ____ | ____ | ____ | ____ |
| Enrollment, consent, policy/version | ____ | ____ | ____ | ____ | ____ |
| Correct starter/manual fallback | ____ | ____ | ____ | ____ | ____ |
| Complete plan and signed PDF | ____ | ____ | ____ | ____ | ____ |
| Correct note template/freeform and signature | ____ | ____ | ____ | ____ | ____ |
| Device/reading or program response | ____ | ____ | ____ | ____ | ____ |
| Recurring task and due-date behavior | ____ | ____ | ____ | ____ | ____ |
| Synthetic contact and separate time | ____ | ____ | ____ | ____ | ____ |
| Genuine patient access / privacy | ____ | ____ | ____ | ____ | ____ |
| Secure message/preferences/files | ____ | ____ | ____ | ____ | ____ |
| Billing preview and correct blockers | ____ | ____ | ____ | ____ | ____ |
| Reports/export/source reconciliation | ____ | ____ | ____ | ____ | ____ |
| Lifecycle/retained history | ____ | ____ | ____ | ____ | ____ |

Use P/F/B/NR, then attach evidence. N/A needs a reason, such as no device requirement for CCM, not a blank.

### Defect entry - copy for each issue

| Field | Fill in |
| --- | --- |
| Defect ID / severity | ______________________________ |
| Run / environment / app build | ______________________________ |
| Case / MRN / role / site | ______________________________ |
| Exact page and steps | ______________________________ |
| Field values used, without secrets | ______________________________ |
| Expected result | ______________________________ |
| Actual result / error | ______________________________ |
| Screenshot / source record IDs | ______________________________ |
| Reproducible after reload? | Yes / No |
| Owner / retest result | ______________________________ |

## 20. Keep the customer sandbox clean

Do not create duplicate runs in the customer-facing sandbox. This workbook itself makes no application-data changes.

At the end of an approved isolated run, give the owner the five exact MRNs/chart IDs, run identifier, owned devices, patient accounts and related artifacts. Request the approved retention/retirement process. Revoke owned test sessions/unused setup links, and discharge/pause only the owned enrollments when instructed. Never bulk-delete, erase signed evidence or deactivate unrelated genuine staff.

The existing **verified legacy test-staff retirement** control is specifically guarded for known historical generator identities; it is **not a general cleanup button for these new manually registered patients**. Normal patient deactivation may remove active work but does not guarantee erasure or complete hiding of every related artifact. Mark cleanup pending until the owner verifies the normal customer-facing views.

Final disposition: training workspace retained / exact owned records retired by owner / cleanup pending.

Coordinator sign-off: __________________  Clinical reviewer: __________________

Billing reviewer: __________________  Owner acceptance/date: __________________

## 21. Basis and limits

Grounded in the current registration, clinical-profile, enrollment, care-plan, note, device, patient check-in, contact, time, preferences, attachment and billing-preview code, plus a read-only inspection of the current training policy/staff/location catalog on 1 December 2026. The guide does not assert that the published build is identical. Verify the visible controls and actual versions before execution.

Source pointers for maintainers: `pages/patients.tsx`, `pages/patient-detail.tsx`, `pages/devices.tsx`, `pages/patient-app.tsx`; `components/clinical-profile.tsx`, `careplan-editor.tsx`, `note-editor.tsx`, `contact-log-dialog.tsx`, `patient-preferences.tsx`, `attachments/patient-attachments.tsx`; backend `lib/careplan-validation.ts`, policy catalog, and the existing customer user guide. No real records or credentials are included.
