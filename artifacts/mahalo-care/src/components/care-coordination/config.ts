/* Field specifications for the nine care-coordination evidence types.
 * Every enum mirrors lib/api-spec/care-services.yaml. Defaults are only ever the
 * conservative unknown/unverified/draft/pending state; dates and IDs are never invented. */

export type Entity = "attributions" | "qmb" | "qualifications" | "capabilities" | "episodes" | "arrangements" | "reviews" | "transitions" | "referrals";

export type FieldKind = "text" | "textarea" | "date" | "datetime" | "number" | "select" | "staff" | "record" | "sourceIds" | "needs" | "period";
export type RecordSource = "consents" | "careplans" | "responses" | "episodes" | "reviews" | "qmb" | "attributions" | "policies" | "enrollments";

export type FieldSpec = {
  key: string;
  label: string;
  kind: FieldKind;
  hint?: string;
  required?: boolean;
  /** Empty value is sent as null (otherwise "" for strings). */
  nullable?: boolean;
  options?: readonly string[];
  initial?: string;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  source?: RecordSource;
  /** Episode identity: shown read only when editing. */
  locked?: boolean;
  /** Only options for this program; "episode" means follow the form's program value. */
  program?: "APCM" | "BHI" | "episode";
  wide?: boolean;
};

export const NEED_KEYS = ["needs_assessment", "preventive_services", "medication_management", "care_plan", "transitions", "community_coordination", "communication"] as const;
export const NEED_VALUES = ["missing", "provided", "not_indicated"] as const;

export const humanize = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "");

const src = (key = "source", label = "Source evidence"): FieldSpec => ({ key, label, kind: "textarea", required: true, minLength: 10, maxLength: 4000, wide: true, hint: "Where this was verified: document, system, person and date. At least 10 characters." });
const range: FieldSpec[] = [
  { key: "effectiveFrom", label: "Effective from", kind: "date", required: true },
  { key: "effectiveUntil", label: "Effective until", kind: "date", required: true },
];
const apcmNarrative = (key: string, label: string, hint: string): FieldSpec => ({ key, label, kind: "textarea", maxLength: 4000, wide: true, hint: `${hint} Optional while drafting; required before APCM approval on an APCM-scope profile.` });
const draftNarrative = (key: string, label: string, hint: string): FieldSpec => ({ key, label, kind: "textarea", maxLength: 4000, wide: true, hint: `${hint} Optional while drafting.` });
const narrative = (key: string, label: string, hint: string): FieldSpec => ({ key, label, kind: "textarea", required: true, minLength: 10, maxLength: 4000, wide: true, hint });

export const ENTITY: Record<Entity, { title: string; noun: string; desc: string; fields: FieldSpec[] }> = {
  attributions: {
    title: "Primary-care attribution", noun: "attribution",
    desc: "Primary-care responsibility, any external conflict and the stable billing home. APCM requires verified responsibility for all primary care.",
    fields: [
      { key: "practitionerId", label: "Responsible practitioner", kind: "staff", required: true },
      { key: "billingEntity", label: "Billing entity", kind: "text", required: true, maxLength: 120 },
      { key: "billingHome", label: "Stable billing home", kind: "text", required: true, maxLength: 180, hint: "Practice or TIN that holds the patient's ongoing primary care." },
      ...range,
      { key: "responsibility", label: "Primary-care responsibility", kind: "select", options: ["unverified", "verified", "declined"], initial: "unverified", required: true },
      { key: "externalConflict", label: "External conflict", kind: "select", options: ["unknown", "none", "present"], initial: "unknown", required: true, hint: "Another practice billing overlapping care management." },
      src(),
    ],
  },
  qmb: {
    title: "QMB coverage evidence", noun: "QMB evidence",
    desc: "Qualified Medicare Beneficiary status as verified from an eligibility source.",
    fields: [
      { key: "status", label: "QMB status", kind: "select", options: ["unknown", "verified_qmb", "verified_not_qmb"], initial: "unknown", required: true },
      ...range,
      src(),
    ],
  },
  qualifications: {
    title: "Professional qualification", noun: "qualification",
    desc: "Verified professional scope for a service role. A job title alone is not a qualification.",
    fields: [
      { key: "userId", label: "Staff member", kind: "staff", required: true },
      { key: "kind", label: "Qualification", kind: "select", options: ["primary_care", "behavioral_manager", "psychiatric_prescriber", "g0323_professional"], required: true },
      { key: "status", label: "Verification status", kind: "select", options: ["unverified", "verified", "withdrawn"], initial: "unverified", required: true },
      ...range,
      src("source", "Verification source"),
      narrative("scope", "Verified scope of practice", "License, supervision and services this person may furnish."),
    ],
  },
  capabilities: {
    title: "Practice capability", noun: "capability",
    desc: "Practice-level services, staffing, safety owner and backup, shared policy approval and separate APCM approval. This software supplies no clinical staff and no 24/7 response. Saving records evidence; it never verifies or approves anything.",
    fields: [
      { key: "scope", label: "Profile scope", kind: "select", options: ["clinical", "apcm"], initial: "clinical", required: true, locked: true, hint: "Clinical is the shared profile used by BHI and safety routing. APCM is a separate profile; its drafts never replace clinical evidence. Fixed after creation." },
      { key: "billingEntity", label: "Billing entity", kind: "text", required: true, maxLength: 120 },
      { key: "status", label: "Review status", kind: "select", options: ["draft", "reviewed", "withdrawn"], initial: "draft", required: true, hint: "Reviewed is not billing approval. APCM eligibility needs a reviewed APCM-scope profile." },
      ...range,
      { key: "clinicalOwnerId", label: "Safety clinical owner", kind: "staff", required: true },
      { key: "backupOwnerId", label: "Safety backup owner", kind: "staff", required: true },
      { key: "acknowledgementMinutes", label: "Acknowledgement window (minutes)", kind: "number", required: true, min: 1, max: 1440, hint: "Staffed practice commitment, 1 to 1440." },
      apcmNarrative("accessAndContinuity", "APCM: access and continuity", "24/7 access to the care team and continuity with a designated clinician, as the practice actually staffs it. Name the on-call schedule and the documented after-hours route."),
      apcmNarrative("comprehensiveManagement", "APCM: comprehensive care management", "How assessment, preventive services and medication management are delivered, and where the electronic care plan lives in the certified EHR (CEHRT) the practice actually uses."),
      apcmNarrative("transitionsAndCommunity", "APCM: transitions and community resources", "Discharge follow-up workflow and referral partners for community services that actually exist today."),
      apcmNarrative("enhancedCommunication", "APCM: enhanced communication", "Asynchronous channels available now (portal, secure messaging) and who responds."),
      apcmNarrative("populationManagement", "APCM: population management", "Risk stratification method and registry review cadence actually in place."),
      apcmNarrative("reportingPathway", "APCM: quality reporting pathway", "The MIPS or other quality reporting route the billing practitioner actually uses, with the registry or CEHRT reporting source."),
      draftNarrative("safetyProtocol", "Safety protocol", "Crisis escalation and who acts outside business hours."),
      draftNarrative("staffingEvidence", "Staffing evidence", "Named staff and coverage schedule. Owners must be real staff; site coverage is checked separately."),
      draftNarrative("policySource", "Shared clinical, coding and safety policy source", "Approved policy document and version, recorded on the clinical-scope profile. BHI and safety routing rely on it."),
      { key: "policyApproval", label: "Shared clinical, coding and safety approval", kind: "select", options: ["pending", "synthetic_only", "approved"], initial: "pending", required: true, hint: "Belongs to the clinical-scope profile. On an APCM-scope profile leave this pending; do not record an approval that was not given here. Synthetic only never authorizes billing." },
      { key: "apcmPolicyApproval", label: "APCM-specific policy approval", kind: "select", options: ["pending", "synthetic_only", "approved"], initial: "pending", required: true, hint: "Used on the APCM-scope profile only. Approved requires all six APCM narratives and an APCM policy source. Turning APCM on in setup does not approve this." },
      { key: "apcmPolicySource", label: "APCM policy source", kind: "textarea", maxLength: 4000, wide: true, hint: "Optional for BHI-only setup. The approved APCM policy document, version and approver." },
    ],
  },
  episodes: {
    title: "Service episode", noun: "episode",
    desc: "A BHI (general or CoCM) or APCM episode linked to a captured consent and care plan.",
    fields: [
      { key: "program", label: "Program", kind: "select", options: ["BHI", "APCM"], required: true, locked: true },
      { key: "pathway", label: "Pathway", kind: "select", options: ["general_bhi", "cocm", "apcm"], required: true, locked: true },
      { key: "status", label: "Episode status", kind: "select", options: ["active", "paused", "discharged"], required: true },
      { key: "startedOn", label: "Started on", kind: "date", required: true, locked: true },
      { key: "enrollmentId", label: "Clinical enrollment", kind: "record", source: "enrollments", program: "episode", required: true, locked: true, hint: "Active or paused enrollment in the same program." },
      { key: "endedOn", label: "Ended on", kind: "date", nullable: true },
      { key: "practitionerId", label: "Billing practitioner", kind: "staff", required: true, locked: true },
      { key: "managerId", label: "Care manager", kind: "staff", required: true },
      { key: "consultantId", label: "Psychiatric consultant", kind: "staff", nullable: true, hint: "Required for CoCM." },
      { key: "billingEntity", label: "Billing entity", kind: "text", required: true, maxLength: 120, locked: true },
      { key: "consentId", label: "Captured consent", kind: "record", source: "consents", program: "episode", required: true, hint: "Only captured, unrevoked consents for this program. Capture one from the Care coordination tab if missing." },
      { key: "carePlanId", label: "Care plan", kind: "record", source: "careplans", program: "episode", nullable: true, hint: "Signed (active, superseded or closed) or draft plans for this program. Readiness blocks unsigned plans." },
      { key: "initiatingVisitBasis", label: "Initiating visit basis", kind: "select", options: ["unverified", "qualifying_visit", "visit_within_3_years", "management_within_1_year"], initial: "unverified", required: true },
      { key: "initiatingVisitOn", label: "Initiating visit date", kind: "date", nullable: true },
      { key: "previousEpisodeId", label: "Previous episode", kind: "record", source: "episodes", nullable: true },
      { key: "initiatingVisitSource", label: "Initiating visit source", kind: "textarea", maxLength: 4000, wide: true },
    ],
  },
  arrangements: {
    title: "Monthly arrangement", noun: "arrangement",
    desc: "Primary and behavioral payment route for one month. Choosing a route never deletes CCM or PCM care already delivered. APCM is optional; a behavioral-only arrangement does not disable standalone CCM/PCM.",
    fields: [
      { key: "period", label: "Month", kind: "period" },
      { key: "practitionerId", label: "Billing practitioner", kind: "staff", required: true },
      { key: "billingEntity", label: "Billing entity", kind: "text", required: true, maxLength: 120 },
      { key: "primaryRoute", label: "Primary-care route", kind: "select", options: ["none", "standalone", "apcm"], initial: "none", required: true, hint: "Standalone selects independent CCM/PCM billing. None makes no primary payment selection and does not suppress eligible CCM/PCM. A retained APCM selection must be explicitly changed before resuming standalone billing." },
      { key: "behavioralRoute", label: "Behavioral route", kind: "select", options: ["none", "standalone_general", "standalone_cocm", "g0323", "apcm_general", "apcm_cocm"], initial: "none", required: true, hint: "When leaving APCM, choose standalone general BHI, standalone CoCM, G0323 or none as appropriate; an APCM-linked route needs an eligible APCM parent." },
      { key: "primaryPolicyId", label: "APCM program policy", kind: "record", source: "policies", program: "APCM", nullable: true },
      { key: "behavioralPolicyId", label: "BHI program policy", kind: "record", source: "policies", program: "BHI", nullable: true },
      { key: "payer", label: "Payer", kind: "select", options: ["Traditional Medicare"], required: true },
      { key: "tier", label: "APCM tier", kind: "select", options: ["unverified", "zero_or_one", "two_plus", "qmb_two_plus"], initial: "unverified", required: true },
      { key: "qualifyingConditions", label: "Qualifying chronic conditions", kind: "number", nullable: true, min: 0, max: 100 },
      { key: "qmbVerificationId", label: "QMB evidence", kind: "record", source: "qmb", nullable: true },
      { key: "attributionId", label: "Attribution evidence", kind: "record", source: "attributions", nullable: true },
      { key: "payerEvidence", label: "Coverage verification source", kind: "textarea", maxLength: 4000, wide: true, hint: "Who verified Traditional Medicare coverage, how and when. Leave blank if unverified; there is no eligibility feed, and readiness stays blocked without a source." },
      { key: "conditionEvidence", label: "Condition evidence", kind: "textarea", maxLength: 4000, wide: true },
      narrative("reason", "Reason for this arrangement", "Why these routes were chosen this month."),
    ],
  },
  reviews: {
    title: "Clinical review", noun: "review",
    desc: "Reviews are immutable once recorded. Record a linked follow-up review for dispositions or acknowledgement.",
    fields: [
      { key: "episodeId", label: "Episode", kind: "record", source: "episodes", required: true },
      { key: "kind", label: "Review type", kind: "select", options: ["assessment", "followup", "caseload", "recommendation", "disposition", "intervention", "relapse", "discharge", "safety", "handoff", "monthly_needs"], required: true },
      { key: "occurredAt", label: "Occurred at", kind: "datetime", required: true },
      { key: "nextReviewOn", label: "Next review on", kind: "date", nullable: true },
      { key: "outcome", label: "Outcome", kind: "select", options: ["not_assessed", "improving", "not_improving", "remission", "relapse", "accepted", "declined", "acknowledged", "handed_off", "resolved"], initial: "not_assessed", required: true },
      { key: "assignedToId", label: "Assigned to", kind: "staff", nullable: true },
      { key: "responseId", label: "Measurement response", kind: "record", source: "responses", nullable: true },
      { key: "relatedReviewId", label: "Related review", kind: "record", source: "reviews", nullable: true, hint: "Link the review being answered. A follow-up/intervention with a clinical outcome completes its nonresponse/relapse task; not-assessed leaves it open. Original reviews are retained." },
      { key: "summary", label: "Clinician summary", kind: "textarea", required: true, minLength: 10, maxLength: 8000, wide: true },
      { key: "patientGoals", label: "Patient goals", kind: "textarea", maxLength: 4000, wide: true },
      { key: "treatmentPlan", label: "Treatment plan", kind: "textarea", maxLength: 4000, wide: true },
      { key: "nonresponseAction", label: "Action if not responding", kind: "textarea", maxLength: 4000, wide: true },
      { key: "applicableNeeds", label: "Monthly needs assessment", kind: "needs", wide: true },
      { key: "sourceRecordIds", label: "Supporting chart records", kind: "sourceIds", wide: true },
    ],
  },
  transitions: {
    title: "Care transition", noun: "transition",
    desc: "An actual discharge, whether follow-up is indicated, and attempted versus completed contact.",
    fields: [
      { key: "episodeId", label: "Episode", kind: "record", source: "episodes", required: true },
      { key: "setting", label: "Setting", kind: "select", options: ["ed", "hospital", "snf", "other"], required: true },
      { key: "dischargedOn", label: "Discharged on", kind: "date", required: true },
      { key: "followupIndicated", label: "Follow-up indicated", kind: "select", options: ["unknown", "yes", "no"], initial: "unknown", required: true },
      { key: "attemptedAt", label: "Contact attempted at", kind: "datetime", nullable: true, hint: "An attempt is not a completed follow-up." },
      { key: "completedAt", label: "Follow-up completed at", kind: "datetime", nullable: true },
      { key: "ownerId", label: "Owner", kind: "staff", required: true },
      { key: "provenance", label: "Provenance", kind: "select", options: ["manual", "import"], required: true },
      src("source", "Discharge source"),
      narrative("summary", "Summary", "What happened and what follow-up is planned."),
    ],
  },
  referrals: {
    title: "Referral or care gap", noun: "referral",
    desc: "Specialty and community referrals, preventive gaps, medication reconciliation and continuity work.",
    fields: [
      { key: "episodeId", label: "Episode", kind: "record", source: "episodes", required: true },
      { key: "kind", label: "Type", kind: "select", options: ["specialty", "community", "preventive_gap", "medication_reconciliation", "continuity"], required: true },
      { key: "status", label: "Status", kind: "select", options: ["open", "acknowledged", "completed", "declined", "cancelled"], initial: "open", required: true },
      { key: "ownerId", label: "Owner", kind: "staff", required: true },
      { key: "dueOn", label: "Due on", kind: "date", required: true },
      { key: "title", label: "Title", kind: "text", required: true, minLength: 3, maxLength: 180 },
      narrative("summary", "Summary", "What is needed and why."),
      { key: "outcomeEvidence", label: "Outcome evidence", kind: "textarea", maxLength: 4000, wide: true, hint: "Required in practice before marking completed." },
      { key: "completedAt", label: "Actual completion time", kind: "datetime", nullable: true, hint: "Required for completed work. An assignment or status change is not the completion date." },
    ],
  },
};

export const VERIFY_ROLES = ["admin", "clinical_admin", "billing_provider"];
