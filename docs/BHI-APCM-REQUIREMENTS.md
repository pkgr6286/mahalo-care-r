# BHI, CoCM and APCM: requirements and activation gates

Research checked 2026-12-02, using public CMS material and the October 2026
HCPCS release. This is an implementation requirements baseline, not clinical,
coding, legal or payer approval. Functional summaries below are not licensed
CPT descriptors. No practice capabilities or patient eligibility are attested
by this document.

## Decisions that must not be inferred

**Customer-confirmed implementation scope:** Groth plus future primary-care
practices; both general BHI and CoCM; Traditional Medicare initially. This confirms
the software's target scope only. Actual primary-care responsibility, staffing,
coverage, service dates and clinical/coding approvals remain evidence gates.

1. **Practice model:** whether APCM is intended for a separately qualified
   primary-care practice, for a practice actually assuming comprehensive
   primary-care responsibility, or solely for synthetic demonstration.
   Managing chronic pain does not itself establish that responsibility.
2. **Behavioral model:** general BHI, CoCM with a qualified behavioral manager
   and psychiatric consultant, or both. A generic MD/NP credential, an account
   role, or a consultant name is not qualification evidence.
3. **Coverage and dates:** intended service dates and payer/MAC policies.
   Traditional Medicare research is not Medicare Advantage/commercial coverage.
4. **Customer approvals:** named qualified clinical/coding reviewers, approved
   content, staffing, escalation/backup coverage and reporting arrangements.
   The software must store unknown/unverified states until these are supplied.

No new billable route should become active merely because its software exists.
Existing reviewed policies, signed documents and approved billing history must
remain immutable.

## Authoritative sources

- **S1 — CMS APCM services**, page modified November 17, 2026:
  https://www.cms.gov/medicare/payment/fee-schedules/physician-fee-schedule/advanced-primary-care-management-services
- **S2 — CMS BHI booklet**, MLN909432, January 2026:
  https://www.cms.gov/files/document/mln909432-behavioral-health-integration-services.pdf
- **S3 — CMS claims-processing transmittal**, R13507CP, December 5, 2025,
  CR14315, effective January 1, 2026:
  https://www.cms.gov/files/document/r13507cp.pdf
- **S4 — CMS October 2026 alpha-numeric HCPCS file**, updated September 23,
  2026, inspected `HCPC2026_OCT_ANWEB_09232026.txt`:
  https://www.cms.gov/files/zip/october-2026-alpha-numeric-hcpcs-file.zip
  ZIP SHA-256:
  `08c2202fa92c1d1fb6f31b808b61c767bc487954f6930b6a0f8d09c89af5992f`
- **S5 — AAFP APCM operational guidance**:
  https://www.aafp.org/practice-operations/billing-and-coding/advanced-primary-care-management
- **S6 — CMS APCM FAQ**:
  https://www.cms.gov/files/document/advanced-primary-care-management-apcm-services-faq.pdf
- **S7 — CMS HCPCS quarterly index**:
  https://www.cms.gov/medicare/coding-billing/healthcare-common-procedure-system/quarterly-update

S4 verifies current HCPCS identifiers and effective dates, not payer coverage.
The January 2027 release is already listed on S7 but must not be applied to
2026 services merely because it is downloadable.

## Source differences requiring explicit handling

- S6's extracted FAQ text calls the base codes G0056/G0057/G0058. S1 and the
  inspected S4 identify **G0556/G0557/G0558**. Do not import the FAQ identifiers
  into software.
- S2 describes G0323 in terms of clinical psychologist/social-worker time.
  S4 also includes mental-health counselor and marriage/family therapist time.
  Use dated HCPCS source evidence and qualified coding review; do not infer
  Medicare enrollment, eligible professional status or personally furnished
  service from a generic application credential.
- S2 expressly says CPT time rules apply. Its headline 70/60/30-minute CoCM
  figures do not by themselves settle first-unit reporting conventions or
  add-on limits. Existing full-threshold demo rules must not be relabelled as
  verified payer policy. Licensed/current coding review and applicable
  NCCI/MUE/payer edits remain pending.
- S1 includes an initiating-visit exception based on another care-management
  service in the prior year; S6 is less complete. Preserve the source and basis
  for each recorded exception instead of a single unconditional checkbox.

## Requirement-to-evidence matrix

| Area | Source baseline | Persisted evidence and workflow | Fail-closed behavior |
| --- | --- | --- | --- |
| APCM primary-care responsibility | S1, S4, S5 | Responsible practitioner identity, effective attribution, billing entity, assumption of all primary care, external-primary-care conflict review | Unknown responsibility or unresolved conflict blocks APCM billing; pain/spine affiliation is insufficient |
| Stable chart and billing home | Product requirement | One patient identity; stable home site separate from encounter site and session-access scope | Do not create a second chart or reset unrelated program history |
| Monthly payment choice | S1, S3, S5 | Effective-dated patient/month/practitioner arrangement with standalone versus APCM-linked behavioral route | Do not treat continuing CCM/PCM clinical history as an additional APCM bill |
| APCM consent | S1, S5 | Specific consent, real actor/time, method, practitioner, single-provider/month notice, right to stop and possible cost sharing | CCM consent is not APCM consent; withdrawal/change invalidates affected future readiness |
| Initiating visit | S1, S5 | Actual qualifying visit or documented prior-visit/prior-care-management exception, date and source | No inferred visit or backfilled attestation |
| Complexity and tier | S1, S4 | Clinically reviewed qualifying conditions, expected duration/risk; zero/one versus two-plus condition tier | Diagnosis count alone is not complete clinical evidence |
| QMB and cost sharing | S1, S5 | Verified status, source/date, effective coverage interval; explicit unknown/expired states and cost-sharing restriction | No G0558 from unknown/expired verification; do not bill QMB cost sharing |
| APCM capabilities | S1, S5, S6 | Reusable practice-level access, continuity, communications, population management and reporting evidence, named owners and review validity | Missing capabilities block readiness; Mahalo software does not supply staffing or certified-EHR status |
| Patient-specific service needs | S1, S6 | Individual needs review, applicable services, source-linked actions and documented clinical rationale for non-applicability | No minute threshold and no blanket demand to complete every service element every month |
| APCM clinical operations | S1, S4 | Comprehensive plan, reconciliation, preventive gaps, referrals, community support and transition records | Separate recorded event, outreach attempt, completed contact and unavailable external data |
| Transition follow-up | S1, S5 | Actual discharge/source, clinical indication, patient-local seven-day due date, attempts and completed follow-up | An attempt is not automatically completed follow-up; manual/import provenance remains visible |
| General BHI | S2 | Practitioner-linked consent, assessment/monitoring, applicable validated scores, behavioral plan, designated continuity owner and interventions | Questionnaire score is not a diagnosis; templates cannot attest completed services |
| CoCM team and episode | S2 | Verified consultant qualification, designated trained manager, treating practitioner, episode dates, registry, caseload reviews and recommendations | A consultant name or generic role alone is insufficient; preserve explicit unknown qualification |
| Treatment-to-target | S2 | Longitudinal score history, patient goals, response/nonresponse review, recommendations, practitioner disposition and relapse/discharge planning | Never auto-change medication or convert AI suggestions into treatment decisions |
| Safety follow-up | S2 plus customer clinical protocol | Reviewed staffed route, acknowledgement, backup/handoff, actual owner, response record and access restrictions | No claim of monitored emergency coverage from an unstaffed notification or dashboard flag |
| Standalone code evaluation | S2, S4 and pending licensed/payer review | Dated code policy, professional eligibility, actual eligible time and clinical components; explicit episode initial/subsequent basis | No assumed practitioner time counted as additional performed time; no automatic eligibility |
| APCM base codes | S1, S4 | G0556/G0557/G0558, once per patient/calendar month, selected tier and qualifying practitioner/entity evidence | Non-time-based; preserve unknown tier/QMB/attribution as blockers |
| APCM behavioral add-ons | S1, S3, S4 | G0568 initial CoCM, G0569 subsequent CoCM, G0570 general BHI; eligible base by same practitioner in same month, effective from 2026-01-01 | No linked add-on without an eligible parent; no standalone-plus-linked duplicate |
| Patient-wide compatibility | S2, S5 plus pending applicable edits | Effective payer/provider/group/code-family relationships across candidate, approved and externally reported services | No general BHI plus CoCM in same month; no bundled APCM service duplication for applicable entity; do not assume every monitoring combination is permitted |
| Templates and signatures | Product requirement, S1, S2 | Program/pathway-specific reviewed versions, source hashes, patient-specific completion and immutable signed lineage | Starters stay drafts/bundled until authorized review/publication; no prefilled diagnosis, service, signature or reconciliation date |
| Patient/caregiver access | Product requirement | One patient home, coordinated prompts, sensitive-data scope and caregiver grants, scoped PDFs/exports | No behavioral data leakage through summary, tasks, documents, AI context or exports |
| AI and external integrations | Product requirement | Source-linked reviewable drafts; synthetic-only boundary; honest manual/import/export workflows | No auto-sign, approval, medication order, live OmniMD claim or real-patient AI activation |

## Code-family activation checklist

| Family | Functional treatment | Additional activation evidence |
| --- | --- | --- |
| 99484 | Standalone general BHI, qualifying time and clinical components | Approved CPT time convention; qualified team; consent and clinical evidence |
| G0323 | Personally furnished qualifying behavioral-professional BHI | Effective-dated eligible professional categories, Medicare enrollment/scope, initiating visit and approved policy |
| 99492/99493/99494/G2214 | Standalone CoCM initial/subsequent/shorter-month/additional-time routes | Licensed time conventions, add-on limits, current edits, qualified team and episode logic |
| G0556/G0557/G0558 | Non-time-based monthly APCM tier | Primary-care responsibility, specific consent, capabilities, individual needs and tier/QMB evidence |
| G0568/G0569 | Non-time-based initial/subsequent APCM-linked CoCM | Same-practitioner same-month eligible APCM parent and CoCM components |
| G0570 | Non-time-based APCM-linked general BHI | Same-practitioner same-month eligible APCM parent and general BHI components |

No rates are included. Coverage, modifiers, applicable edits, units and export
activation must be tied to reviewed effective-dated policy, not national code
existence alone.

## Starting-code gaps that guided the implementation

- At the start, the shared program validator listed RPM/RTM/CCM/PCM/BHI, not APCM.
- The earlier policy grammar required minute thresholds for management codes
  and minute blocks for add-ons. It cannot represent non-time APCM and its
  linked behavioral routes correctly by merely adding codes to an array.
- Earlier CoCM evidence relied partly on enrollment flags and a consultant
  name. Typed qualifications, episode/review/disposition evidence and
  practitioner linkage must replace that shortcut for the expanded pathway.
- The earlier billing path evaluated program enrollments before cross-line guards.
  Monthly arrangements and patient/month/provider context must participate in
  calculation, single/bulk approval and export while preserving frozen history.
- Reports previously identified APCM as unsupported. The integrated workflow
  now uses the same monthly service evaluator in reports and billing.
- The earlier generic BHI starter prompts were not the proposed reviewed,
  pathway-specific library and do not establish staffing or operational readiness.

## Software implementation and retained activation gates

APCM is an optional practice choice, off by default. Admin Program setup works
without a patient roster and records independent Clinical and APCM capability
profiles. APCM drafts, missing primary-care attribution and APCM-only approval
do not prevent otherwise eligible standalone BHI/CoCM or legacy programs.
Shared clinical/safety evidence, professional scope and program-specific
clinical/coding requirements remain enforced. Enabling availability never
marks a capability, qualification or patient eligible.

The integrated software now has separate clinical episodes and monthly payment
arrangements, typed attribution/QMB/qualification/capability evidence, authored
reviews and dispositions, source-owned follow-up queues, non-time service
evaluation and cross-route approval guards. The same evaluator supports saved
billing and read-only patient previews. Clinical exports include readable
coordination summaries; AI context distinguishes recorded evidence from signed
notes or clinical acknowledgement.

The operational walkthrough, field inventory, five fictional cases and
activation checklist are in `docs/BHI-APCM-STAFF-GUIDE.md`. Run
`node scripts/export-coordination-guide.mjs` to build its self-contained,
product-branded printable HTML handout without accessing patient data.

### Pending external decisions

Target practice scope, both behavioral pathways and the initial Traditional
Medicare baseline have been confirmed. The actual delivering practice, service
dates, patient coverage, behavioral staffing and
consultant qualifications, clinical escalation protocol/coverage, approved
clinical content, licensed CPT review, applicable edits, QMB verification
process and APCM reporting/certified-EHR arrangements are unconfirmed.

This document does not clear any of those gates. It establishes what the
software must capture and what remains blocked until qualified evidence exists.
