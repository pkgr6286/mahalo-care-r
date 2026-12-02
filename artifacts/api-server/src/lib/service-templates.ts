import { CareplanTemplateSchema, NoteTemplateSchema } from "./program-policy-schema";

// Original documentation prompts. These are bundled drafts for local qualified
// review, not treatment protocols, published plans or evidence of performed care.
const behavioral = [
  ["bhi_depression","Depression care","Discuss mood, daily function, patient priorities and acceptable treatment options."],
  ["bhi_anxiety","Anxiety care","Discuss worry, functioning, avoidance, patient priorities and acceptable support."],
  ["bhi_pain_depression","Chronic pain with depression","Coordinate the patient's functional pain goal and a distinct behavioral goal with the treating teams."],
  ["bhi_pain_anxiety","Chronic pain with anxiety","Explore how anxiety affects the patient's pain-related activity without assuming causation or diagnosis."],
  ["bhi_adjustment_function","Adjustment and functional impact","Explore the patient's own description of changed circumstances, supports and functional priorities."],
  ["bhi_cocm_initial","CoCM initial care","Confirm the behavioral manager, qualified psychiatric consultant, treating practitioner and registry episode."],
  ["bhi_cocm_nonresponse","CoCM nonresponse review","Review the actual longitudinal outcomes and consultant recommendations when treatment is not meeting agreed goals."],
  ["bhi_relapse_prevention","Relapse prevention and step-down","Discuss patient-recognized warning signs, agreed supports and criteria for recontact before step-down."],
] as const;
const comprehensive = [
  ["apcm_default","Comprehensive primary care: zero or one condition","Assess whole-person primary-care needs, even when there is no qualifying chronic condition."],
  ["apcm_hypertension_diabetes","Hypertension and diabetes","Coordinate the existing clinician-directed blood-pressure and diabetes plans and patient priorities."],
  ["apcm_hypertension_ckd","Hypertension and kidney disease","Coordinate the existing primary-care and kidney-care plans, medication questions and patient priorities."],
  ["apcm_heart_failure","Heart failure and multiple conditions","Review actual symptoms, current specialty instructions, medication discrepancies and coordination needs."],
  ["apcm_pain_multimorbidity","Chronic pain with multimorbidity","Coordinate pain-related function and whole-person primary care without replacing specialist responsibilities."],
  ["apcm_frailty_support","Older adult, frailty and caregiver support","Review function, medication support, patient preferences and explicitly consented caregiver participation."],
  ["apcm_transition","Primary care after hospitalization","Review the actual discharge information, discrepancies, clinical need and timely transition follow-up."],
  ["apcm_complex_social","Complex medical and social needs","Review patient-defined priorities, functional barriers, access, community support and responsible owners."],
] as const;

const plans=[...behavioral.map(([key,title,focus])=>({program:"BHI",key,title,focus})),
  ...comprehensive.map(([key,title,focus])=>({program:"APCM",key,title,focus}))].map(({program,key,title,focus})=>({
  kind:"careplan_template" as const,program,
  body:CareplanTemplateSchema.parse({
    key,title,description:`${focus} Starting prompts only: individualize, clinically review and publish before use.`,
    sections:{
      goals:["Ask what matters to the patient; record their own functional or health goal, baseline, target and review schedule."],
      interventions:[
        focus,
        "Record the responsible practitioner and care manager; verify clinical scope and existing consent rather than inferring them from a job title.",
        "Review the actual chart and patient report; record what was assessed and what remains unknown.",
        program==="BHI"?"Use the locally reviewed instrument version and record the agreed measurement schedule and treatment-response review.":"Review preventive needs, actual medication reconciliation, referrals, community support and transitions as individually indicated.",
        key.includes("cocm")?"Link consultant caseload review, recommendations and the treating practitioner's disposition; assign a nonresponse follow-up owner.":"Assign an owner and next review date to each agreed action.",
        "Document the practice-approved escalation/contact instructions and verified staffed backup; do not imply continuous monitoring.",
      ],
      desiredOutcome:"Agree and document a patient-defined outcome; do not prefill that the outcome was achieved.",
      careTeamRoles:program==="BHI"?"Treating practitioner; designated behavioral manager; qualified psychiatric consultant only for CoCM.":"Responsible primary-care practitioner; designated care manager; other clinicians and consented supports as appropriate.",
    },items:[],
  }),
}));
const notes=[
  ["BHI","bhi_structured_intake","BHI structured intake",["Reason for referral and patient priorities","Consent and responsible practitioner","Clinical assessment and reviewed instrument/source","Patient-defined goals and treatment plan","Clinical safety review, staffed route and follow-up"]],
  ["BHI","bhi_behavioral_followup","Behavioral follow-up",["Patient report and function","Reviewed instrument version and longitudinal response","Adherence, tolerability and clinician-directed treatment","Nonresponse or relapse action and owner","Clinical safety and next review"]],
  ["BHI","bhi_cocm_assessment","CoCM initial assessment",["Consent, practitioner and qualified team","Initial assessment and reviewed measures","Episode, registry entry and patient goals","Brief intervention and treatment plan","Consultant review and follow-up"]],
  ["BHI","bhi_cocm_caseload","Weekly CoCM caseload review",["Episode and actual participants","Longitudinal measures and treatment response","Cases reviewed and clinical discussion","Consultant recommendations","Responsible practitioner and next weekly review"]],
  ["BHI","bhi_consultant_recommendation","Psychiatric consultant recommendation",["Episode and source evidence","Clinical question and response/nonresponse","Recommendation for treating-practitioner review","Safety considerations and follow-up"]],
  ["BHI","bhi_practitioner_disposition","Treating-practitioner disposition",["Linked consultant recommendation","Accepted, modified or declined with clinical rationale","Actual treatment decision and patient discussion","Orders/referrals if actually made and follow-up"]],
  ["BHI","bhi_discharge_relapse","Behavioral discharge and relapse prevention",["Episode and actual discharge reason","Patient goals and response","Patient-agreed warning signs and recontact plan","Referral or handoff evidence","Consent, continuity owner and remaining needs"]],
  ["APCM","apcm_comprehensive_intake","APCM comprehensive assessment",["Primary-care responsibility, attribution and consent","Medical, functional and psychosocial assessment","Medication review and unresolved discrepancies","Patient-defined goals and comprehensive plan","Preventive, transition, referral and community needs","Continuity, access and follow-up owners"]],
  ["APCM","apcm_monthly_coordination","APCM monthly coordination",["Selected monthly arrangement and individual needs","Actually provided services and linked sources","Clinically not-indicated elements and rationale","Outstanding gaps, barriers and responsible owners","Patient communication and next review"]],
  ["APCM","apcm_medication_reconciliation","Medication reconciliation",["Information sources and actual review date","Patient-reported versus documented medicines","Discrepancies, tolerability and clinician questions","Actual reconciliation decision and owner","Patient communication and follow-up"]],
  ["APCM","apcm_transition_followup","Transition outreach and follow-up",["Actual discharge event and source","Clinical indication and seven-day due date","Outreach attempts versus completed contact","Medication and care-plan discrepancies","Referrals, handoff and next actions"]],
  ["APCM","apcm_referral_closure","Referral and community-service closure",["Referral or support request and patient preference","Actual receiving service and communication","Completed outcome or unresolved barrier","Responsible primary-care team update","Remaining follow-up"]],
  ["APCM","apcm_preventive_review","Preventive care-gap review",["Source and applicable measure","Patient-specific clinical need and preferences","Actually completed service or documented exception","Remaining action, owner and due date"]],
  ["APCM","apcm_afterhours_handoff","After-hours and continuity handoff",["Actual contact and clinical concern","Staffed receiving clinician and backup","Advice or decision actually provided","Acknowledged handoff and primary-team update","Follow-up owner and due time"]],
] as const;
export const serviceTemplateStarters=[...plans,...notes.map(([program,key,title,labels])=>({
  kind:"note_template" as const,program,
  body:NoteTemplateSchema.parse({key,title,sections:labels.map((label,i)=>({key:`section_${i+1}`,label,required:true}))}),
}))];
