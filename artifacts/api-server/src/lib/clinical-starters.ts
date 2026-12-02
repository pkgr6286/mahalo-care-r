import { CareplanTemplateSchema, NoteTemplateSchema } from "./program-policy-schema";
import { serviceTemplateStarters } from "./service-templates";

type Program = "RTM" | "RPM" | "CCM" | "PCM" | "BHI";

function plan(program: Program, key: string, title: string, description: string, goals: string[], interventions: string[], fields: Record<string, unknown> = {}) {
  return {
    kind: "careplan_template" as const, program,
    body: CareplanTemplateSchema.parse({ key, title, description, sections: { goals, interventions, ...fields }, items: [] }),
  };
}

// These are original workflow prompts, not treatment protocols. Leave clinical
// findings, targets, dates, prescriptions and timing for the practice to enter.
const plans = [
  plan("RTM", "rtm_default", "Low-back pain and daily function",
    "Start a lumbar pain plan around the activity the patient most wants to regain and the home program prescribed by their treating clinician.",
    ["Agree on one daily activity to track, with a baseline and a patient-specific goal."],
    ["Document baseline pain and activity limitations using a practice-approved measure.",
      "Confirm the treating clinician’s home-program instructions and any restrictions.",
      "Review participation, barriers and symptom changes at the agreed follow-up."]),
  plan("RTM", "rtm_knee", "Knee pain and mobility",
    "Capture how knee symptoms affect stairs, transfers or walking, and follow participation in the prescribed mobility program.",
    ["Choose a mobility activity the patient wants to improve and document how they do it today."],
    ["Confirm the affected side and the activity or assistive-device instructions in the treating plan.",
      "Document barriers to home-program participation and agree on how to check progress.",
      "Review changes in mobility and communicate concerns to the treating clinician."]),
  plan("RTM", "rtm_neck_shoulder", "Neck or shoulder function",
    "Track a patient-selected upper-body activity and document how the care team will review the prescribed home program.",
    ["Identify one relevant task, such as reaching, desk work or dressing, and agree on a way to track it."],
    ["Confirm the diagnosis, affected region and any clinician-documented movement restrictions.",
      "Record the treating clinician’s home-program reference and check that the patient can find it.",
      "Review changes in activity and barriers to participation at follow-up."]),
  plan("RPM", "rpm_default", "Hypertension monitoring setup",
    "Set up home blood-pressure monitoring and record who will review readings and how the patient can reach the practice.",
    ["Agree on a home blood-pressure monitoring routine the patient can follow."],
    ["Verify the assigned device and review cuff fit and measurement technique.",
      "Confirm the patient knows how readings reach the care team and how to get help with the device.",
      "Document the clinician-approved reading schedule, individualized targets and contact instructions."],
    { monitoredParameters: "Blood pressure" }),
  plan("RPM", "rpm_bp_followup", "Hypertension trend review",
    "Use for an established monitoring patient when the practice is reviewing recent trends, missing readings or barriers to continued monitoring.",
    ["Agree on a next step based on the patient’s recent monitoring experience."],
    ["Review the date range, reading trend and missing measurements in the chart.",
      "Check whether symptoms, measurement technique or device issues need clinician review.",
      "Confirm who will review the next set of readings and when."],
    { monitoredParameters: "Blood pressure" }),
  plan("RPM", "rpm_bp_post_change", "Blood-pressure follow-up after a care change",
    "Coordinate home monitoring after a clinician-documented change to the blood-pressure care plan.",
    ["Confirm the patient knows the follow-up plan and can share readings as agreed."],
    ["Record the ordering clinician and the documented change; do not infer a medication change from readings.",
      "Review symptoms and the patient’s questions with the responsible clinician.",
      "Confirm the updated measurement schedule, contact instructions and follow-up owner."],
    { monitoredParameters: "Blood pressure" }),
  plan("CCM", "ccm_default", "Chronic pain and hypertension",
    "Coordinate pain-related function and hypertension follow-up in one plan, with clear responsibilities across the care team.",
    ["Agree on a functional goal and a separate hypertension follow-up goal based on the patient’s priorities."],
    ["Review documented conditions and reconcile the medication list with the patient and chart.",
      "Coordinate functional follow-up with the pain team and blood-pressure follow-up with the responsible clinician.",
      "Document barriers and assign an owner for each follow-up action."]),
  plan("CCM", "ccm_pain_diabetes", "Chronic pain and type 2 diabetes",
    "Coordinate pain-related activity goals with the patient’s existing diabetes care plan without assuming a glucose target or regimen.",
    ["Agree on one functional goal and one diabetes self-management priority with the patient."],
    ["Review whether pain or activity limitations interfere with the existing diabetes plan.",
      "Reconcile the documented medication list and route discrepancies to the responsible clinicians.",
      "Confirm how the pain team and diabetes care team will share updates and follow up."]),
  plan("CCM", "ccm_pain_ckd", "Chronic pain and chronic kidney disease",
    "Coordinate pain and kidney care, with explicit responsibility for reviewing medicines, results and follow-up.",
    ["Agree on a patient-prioritized functional goal and a kidney-care coordination goal."],
    ["Confirm the documented kidney diagnosis and responsible clinician; do not infer a stage.",
      "Reconcile medications and route any kidney-related medication concerns for clinician review.",
      "Document pending follow-up from the treating teams and identify who will close each item."]),
  plan("PCM", "pcm_default", "Principal-condition coordination",
    "Document one clinician-identified complex condition and its patient-specific management needs. This starter does not establish eligibility.",
    ["Agree on a measurable patient-specific goal for the principal condition."],
    ["Confirm the exact qualifying problem, prospective duration and significant-risk rationale with the responsible clinician.",
      "Reconcile the documented care plan and medication list without inferring treatment changes.",
      "Assign follow-up ownership and clinician-approved escalation instructions."]),
  plan("BHI", "bhi_default", "Behavioral health assessment and follow-up",
    "Structure general BHI documentation around the responsible clinician's assessment, a reviewed measure and a clear follow-up pathway. Not a completed assessment or CoCM consultation.",
    ["Agree on one patient-prioritized functional goal and how progress will be reviewed."],
    ["Document the clinician's actual initial assessment and use an appropriate practice-reviewed symptom measure.",
      "Identify the behavioral care owner, clinical reviewer and practice-approved escalation pathway.",
      "Record follow-up responsibilities without inferring safety findings from a questionnaire score."]),
];

const noteSections = {
  RTM: {
    intake: ["Reason for therapy monitoring", "Baseline pain and function", "Prescribed home-program reference", "Patient goal and next contact"],
    followup: ["Patient-reported pain and function", "Home-program participation and barriers", "Care-team assessment", "Next step and owner"],
  },
  RPM: {
    intake: ["Reason for blood-pressure monitoring", "Device and setup review", "Clinician-approved schedule and contact plan", "Patient understanding and next contact"],
    followup: ["Reading period and data reviewed", "Patient report and device issues", "Care-team assessment", "Follow-up and escalation if indicated"],
  },
  CCM: {
    intake: ["Documented chronic conditions", "Patient priorities and barriers", "Medication and care-team review", "Agreed coordination plan"],
    followup: ["Progress on patient goals", "Condition or medication changes reported", "Coordination actually completed", "Next steps and ownership"],
  },
  PCM: {
    intake: ["Principal condition and documented complexity", "Expected duration and patient-specific risk", "Current treatment and responsible clinician", "Patient goals and follow-up ownership"],
    followup: ["Progress on the principal-condition goal", "Reported symptoms, changes and barriers", "Coordination actually completed", "Next steps and responsible clinician"],
  },
  BHI: {
    intake: ["Initial assessment and source", "Reviewed symptom measure and functioning", "Patient priorities and clinical review", "Referral pathway and follow-up ownership"],
    followup: ["Symptoms and function since last review", "Measure results and clinical interpretation", "Coordination actually completed", "Next steps and escalation pathway"],
  },
};
const notes = (["RTM", "RPM", "CCM", "PCM", "BHI"] as const).flatMap(program =>
  (["intake", "followup"] as const).map(purpose => ({
    kind: "note_template" as const, program,
    body: NoteTemplateSchema.parse({
      key: `${program.toLowerCase()}_${purpose}`,
      title: `${program} ${purpose === "intake" ? "initiation" : "follow-up"}`,
      sections: noteSections[program][purpose].map((label, i) => ({ key: `section_${i + 1}`, label, required: true })),
    }),
  })),
);

export const clinicalStarters = [...plans, ...notes, ...serviceTemplateStarters];
