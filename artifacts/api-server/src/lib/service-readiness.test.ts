import test from "node:test";
import assert from "node:assert/strict";
import type { RecordRow, ProgramPolicyRow } from "@workspace/db";
import { bundledRulepack } from "./default-rulepacks";
import { RulepackSchema } from "./program-policy-schema";
import { evaluateServiceArrangement, fullMonthsWithoutServices, addCalendarDays, serviceEvidenceFingerprint, type ServiceContext } from "./service-readiness";
import { billingConflictErrors,BILLING_SAFEGUARDS_VERSION } from "./billing-safeguards";
import {serializeRecord} from "./store";
import {evaluateBillingRecords} from "./billing";
import {evaluateBilling} from "./billing-engine";
import {coordinationSummaryRecord,renderCoordinationSummary} from "./service-summary";
import {mkdir,writeFile} from "node:fs/promises";
import {serviceAiRecords} from "./service-ai-context";
import {buildAiContext} from "./ai-context";
import {coordinationResponse,practiceSetupResponse} from "./care-coordination-response";
import {billingPreviewEvidence} from "./billing-preview";
import {serviceSafetyRouting} from "./service-safety-routing";
import {serviceSafetyDeadlineSql} from "./service-safety";
import {PgDialect} from "drizzle-orm/pg-core";
import {serviceReviews} from "@workspace/db";
import {serviceMemory} from "./service-memory.test-support";
import {calculateBilling,closeBilling} from "./billing";
import {dispatchStoredAction} from "./actions";
import {saveCoordinationEvidence,loadServiceContext} from "./care-coordination";
import {setApcmAvailability,savePracticeServiceEvidence,practiceServiceSetup} from "./practice-service-setup";
import type {Actor} from "./store";
import {serviceCapabilities,serviceEpisodes,settings,patients} from "@workspace/db";

// Pure unit fixtures, never inserted into a database or treated as clinical approval.
const now=new Date("2026-11-28T15:00:00Z");
const identity={version:1,createdBy:"unit-clinician",createdAt:now,updatedAt:now};
const window={effectiveFrom:"2026-01-01",effectiveUntil:"2026-12-31"};
const record=(id:string,kind:string,program="APCM",metadata:Record<string,unknown>={}):RecordRow=>({
  id,kind,program,patientId:"unit-patient",title:"Fictional unit evidence",status:kind==="consents"?"captured":"active",
  severity:"low",description:"Not a performed clinical service",assignee:"Unit clinician",date:"2026-11-01T12:00:00Z",
  value:0,unit:"",metadata,createdBy:"unit-clinician",createdAt:now,updatedAt:now,
});
function reviewedPolicy(program:string):ProgramPolicyRow {
  const body=bundledRulepack(program);
  body.codes.forEach(code=>{code.disabled=false;});
  body.coding_review={source:"UNIT ONLY: fictional reviewed coding evidence, not an actual policy",
    time_convention:program==="APCM"?"not_time_based":"full_threshold",unit_limits_reviewed:true,professional_scope_reviewed:true,
    effective_until:"2026-12-31",monitoring_compatibility:"unreviewed"};
  return {id:`policy-${program}`,kind:"rulepack",program,version:"unit",payer:"Traditional Medicare",effectiveFrom:"2026-01-01",
    status:"published",body,sourceRef:"UNIT ONLY",reviewNote:"UNIT ONLY",createdBy:"unit-clinician",reviewedBy:"unit-clinician",
    reviewedAt:now,publishedAt:now,retiredAt:null,createdAt:now,updatedAt:now};
}
function fixture():ServiceContext {
  const c:ServiceContext={
    now,apcmEnabled:true,eligibleStaffIds:["unit-practitioner","unit-manager","unit-backup","unit-consultant"],
    patient:{id:"unit-patient",mrn:"UNIT-NOT-A-PATIENT",firstName:"Unit",lastName:"Fixture",dob:"1900-01-01",sex:"",
      email:"",phone:"",location:"Unit home",timezone:"America/New_York",status:"active",dataset:"clinical",conditions:[],
      medications:[],payer:"Traditional Medicare",careManager:"Unit manager",communicationPreferences:{email:false,sms:false,push:false},createdAt:now,updatedAt:now},
    arrangements:[{...identity,id:"arrangement",patientId:"unit-patient",period:"2026-11",practitionerId:"unit-practitioner",
      billingEntity:"unit-group",primaryRoute:"apcm",behavioralRoute:"none",payer:"Traditional Medicare",tier:"zero_or_one",
      payerEvidence:"UNIT ONLY: independently verified Traditional Medicare coverage for this month",
      qualifyingConditions:0,conditionEvidence:"",qmbVerificationId:null,attributionId:"attribution",
      primaryPolicyId:"policy-APCM",behavioralPolicyId:null,reason:"Unit-only monthly arrangement"}],
    attributions:[{...identity,...window,id:"attribution",patientId:"unit-patient",practitionerId:"unit-practitioner",
      billingEntity:"unit-group",billingHome:"Unit home",responsibility:"verified",externalConflict:"none",source:"UNIT ONLY: fictional responsibility evidence"}],
    qmbEvidence:[],
    capabilities:[{...identity,...window,id:"capability",scope:"clinical",apcmPolicyApproval:"pending",apcmPolicySource:"",billingEntity:"unit-group",status:"reviewed",clinicalOwnerId:"unit-manager",
      backupOwnerId:"unit-backup",acknowledgementMinutes:15,accessAndContinuity:"UNIT ONLY: capability evidence",
      comprehensiveManagement:"UNIT ONLY: capability evidence",transitionsAndCommunity:"UNIT ONLY: capability evidence",
      enhancedCommunication:"UNIT ONLY: capability evidence",populationManagement:"UNIT ONLY: capability evidence",
      reportingPathway:"UNIT ONLY: reporting evidence",safetyProtocol:"UNIT ONLY: staffed route",
      staffingEvidence:"UNIT ONLY: staffing evidence",policySource:"UNIT ONLY: coding evidence",policyApproval:"approved"}],
    episodes:[{...identity,id:"episode-apcm",patientId:"unit-patient",enrollmentId:"enrollment-apcm",program:"APCM",pathway:"apcm",status:"active",
      startedOn:"2026-11-01",endedOn:null,practitionerId:"unit-practitioner",managerId:"unit-manager",consultantId:null,billingEntity:"unit-group",
      consentId:"consent-apcm",carePlanId:"plan-apcm",initiatingVisitBasis:"qualifying_visit",initiatingVisitOn:"2026-10-31",
      initiatingVisitSource:"UNIT ONLY: qualifying visit",previousEpisodeId:null}],
    qualifications:[{...identity,...window,id:"qualification-primary",userId:"unit-practitioner",kind:"primary_care",
      status:"verified",source:"UNIT ONLY: qualification",scope:"UNIT ONLY: all primary care"}],
    reviews:[{...identity,id:"monthly",patientId:"unit-patient",episodeId:"episode-apcm",kind:"monthly_needs",occurredAt:now,nextReviewOn:null,responseId:null,
      relatedReviewId:null,outcome:"not_assessed",summary:"UNIT ONLY: clinically reviewed individual needs",patientGoals:"",treatmentPlan:"",nonresponseAction:"",
      sourceRecordIds:["plan-apcm"],applicableNeeds:{needs_assessment:"not_indicated",preventive_services:"not_indicated",
        medication_management:"not_indicated",care_plan:"provided",transitions:"not_indicated",community_coordination:"not_indicated",communication:"not_indicated"},
      assignedToId:null,acknowledgementDueAt:null}],
    transitions:[],referrals:[],policies:[reviewedPolicy("APCM")],
    records:[record("enrollment-apcm","enrollments"),record("consent-apcm","consents","APCM",{billingProviderId:"unit-practitioner",apcmNoticesExplained:true,enrollmentId:"enrollment-apcm"}),
      record("plan-apcm","careplans","APCM",{signedAt:"2026-11-01T13:00:00Z"})],
  };
  c.capabilities.push({...c.capabilities[0]!,id:"capability-apcm",scope:"apcm",apcmPolicyApproval:"approved",apcmPolicySource:"UNIT ONLY: fictional APCM approval source"});
  return c;
}
const evaluate=(c:ServiceContext)=>evaluateServiceArrangement(c.arrangements[0]!,c);
const blockers=(c:ServiceContext)=>evaluate(c).flatMap(r=>r.blockers).join("; ");
function withBehavioral(cocm=false, linked=false) {
  const c=fixture(),a=c.arrangements[0]!;
  a.primaryRoute=linked?"apcm":"none";a.behavioralRoute=linked?(cocm?"apcm_cocm":"apcm_general"):(cocm?"standalone_cocm":"standalone_general");
  a.behavioralPolicyId="policy-BHI";c.policies.push(reviewedPolicy("BHI"));
  c.episodes.push({...c.episodes[0]!,id:"episode-bhi",enrollmentId:"enrollment-bhi",program:"BHI",pathway:cocm?"cocm":"general_bhi",
    consentId:"consent-bhi",carePlanId:"plan-bhi",consultantId:cocm?"unit-consultant":null});
  c.records.push(record("enrollment-bhi","enrollments","BHI",{cocm}),record("consent-bhi","consents","BHI",{
    billingProviderId:"unit-practitioner",enrollmentId:"enrollment-bhi",specialistConsultationExplained:true,costSharingExplained:true}),
    record("plan-bhi","careplans","BHI",{signedAt:"2026-11-01T13:00:00Z"}),
    {...record("assessment-note","notes","BHI",{serviceOn:"2026-11-01",signedAt:"2026-11-01T13:00:00Z"}),status:"signed"},
    {...record("response-bhi","responses","BHI",{instrument:"phq9",instrumentContentHash:"a".repeat(64),
      instrumentSnapshot:{reviewedById:"unit-clinician"}}),date:"2026-11-28T12:00:00Z",status:"completed"},
    {...record("time-bhi","time","BHI",{activity:"care_coordination",credential:"RN",userId:"unit-manager",enrollmentId:"enrollment-bhi",
      startedAt:"2026-11-27T12:00:00Z",endedAt:cocm?"2026-11-27T13:10:00Z":"2026-11-27T12:20:00Z"}),
      status:"committed",createdBy:"unit-manager",date:"2026-11-27T12:00:00Z",value:cocm?70:20});
  c.reviews.push({...c.reviews[0]!,id:"assessment",episodeId:"episode-bhi",kind:"assessment",occurredAt:new Date("2026-11-01T14:00:00Z"),
    sourceRecordIds:["assessment-note"],patientGoals:"UNIT ONLY: patient's functional priority",treatmentPlan:"UNIT ONLY: clinician-directed plan",
    applicableNeeds:{}},
    {...c.reviews[0]!,id:"followup",episodeId:"episode-bhi",kind:"followup",responseId:"response-bhi",sourceRecordIds:["assessment-note"],applicableNeeds:{}});
  if(cocm) {
    c.qualifications.push({...identity,...window,id:"manager-training",userId:"unit-manager",kind:"behavioral_manager",status:"verified",source:"UNIT ONLY: training",scope:"UNIT ONLY: behavioral care"},
      {...identity,...window,id:"consultant-training",userId:"unit-consultant",kind:"psychiatric_prescriber",status:"verified",source:"UNIT ONLY: psychiatric training",scope:"UNIT ONLY: full-range prescribing"});
    for(const date of ["06","13","20","27"]) c.reviews.push({...c.reviews[0]!,id:`consult-${date}`,episodeId:"episode-bhi",kind:"caseload",
      createdBy:"unit-consultant",occurredAt:new Date(`2026-11-${date}T14:00:00Z`),applicableNeeds:{}});
    c.reviews.push({...c.reviews[0]!,id:"intervention",episodeId:"episode-bhi",kind:"intervention",applicableNeeds:{}});
  }
  return c;
}
test("APCM zero/one tier uses service evidence and never counts optional productivity minutes",()=>{
  const c=fixture();c.records.push({...record("optional-time","time"),status:"committed",value:999});
  const result=evaluate(c)[0]!;
  assert.equal(result.cpt,"G0556");assert.equal(result.met,true);assert.equal(result.minutes,0);assert.deepEqual(result.sourceTimeIds,[]);
});
test("APCM higher complexity requires reviewed condition duration/risk and matching count",()=>{
  const c=fixture(),a=c.arrangements[0]!;
  a.tier="two_plus";a.qualifyingConditions=2;
  assert.match(blockers(c),/duration and risk/);
  a.conditionEvidence="UNIT ONLY: qualifying duration and patient-specific clinical risk reviewed";
  assert.equal(evaluate(c)[0]!.cpt,"G0557");assert.equal(evaluate(c)[0]!.met,true);
  a.qualifyingConditions=1;assert.match(blockers(c),/does not match/);
});
test("G0558 cannot infer QMB from complexity, unknown or expired coverage",()=>{
  const c=fixture(),a=c.arrangements[0]!;
  a.tier="qmb_two_plus";a.qualifyingConditions=2;a.conditionEvidence="UNIT ONLY: qualifying chronic duration and risk";
  assert.match(blockers(c),/current verified QMB/);
  c.qmbEvidence.push({...identity,...window,id:"qmb",patientId:"unit-patient",status:"verified_qmb",verifiedAt:now,source:"UNIT ONLY: current verification"});a.qmbVerificationId="qmb";
  assert.equal(evaluate(c)[0]!.cpt,"G0558");assert.equal(evaluate(c)[0]!.met,true);
  c.qmbEvidence[0]!.effectiveUntil="2026-10-31";assert.match(blockers(c),/current verified QMB/);
});
test("pain management, a provider name and unknown outside attribution do not establish primary care",()=>{
  const c=fixture();c.attributions[0]!.responsibility="unverified";assert.match(blockers(c),/all primary care/);
  c.attributions[0]!.responsibility="verified";c.attributions[0]!.externalConflict="unknown";assert.match(blockers(c),/external attribution/);
});
test("synthetic review and incomplete coding review never activate a new route",()=>{
  const c=fixture();c.capabilities[0]!.policyApproval="synthetic_only";assert.match(blockers(c),/does not activate billing/);
  c.capabilities[0]!.policyApproval="approved";delete c.policies[0]!.body.coding_review;assert.match(blockers(c),/coding convention/);
});
test("inactive safety backup or practitioner invalidates current readiness",()=>{
  const c=fixture();c.eligibleStaffIds=c.eligibleStaffIds.filter(id=>id!=="unit-backup");assert.match(blockers(c),/active clinical owner and backup/);
  c.eligibleStaffIds=[];assert.match(blockers(c),/responsible practitioner must be active/);
});
test("revoked or different-practitioner consent cannot support approval",()=>{
  const c=fixture();c.records.find(r=>r.kind==="consents")!.status="revoked";assert.match(blockers(c),/withdrawn/);
  c.records.find(r=>r.kind==="consents")!.status="captured";c.records.find(r=>r.kind==="consents")!.metadata.billingProviderId="other";
  assert.match(blockers(c),/current treating/);
});
test("APCM monthly needs allow clinical non-applicability but not missing services or checklist-only completion",()=>{
  const c=fixture();c.reviews[0]!.applicableNeeds.communication="missing";assert.match(blockers(c),/monthly needs/);
  c.reviews[0]!.applicableNeeds.communication="not_indicated";c.reviews[0]!.sourceRecordIds=[];assert.match(blockers(c),/linked source/);
});
test("seven-day transition contact distinguishes attempt from completion",()=>{
  const c=fixture();c.transitions.push({...identity,id:"transition",patientId:"unit-patient",episodeId:"episode-apcm",setting:"hospital",
    dischargedOn:"2026-11-20",followupIndicated:"yes",dueOn:"2026-11-27",attemptedAt:now,completedAt:null,ownerId:"unit-manager",
    source:"UNIT ONLY: discharge source",provenance:"manual",summary:"UNIT ONLY: attempted follow-up"});
  assert.match(blockers(c),/attempts are not completed/);
  c.transitions[0]!.completedAt=now;assert.equal(evaluate(c)[0]!.met,true);
});
test("calendar due dates and full-month CoCM breaks do not depend on elapsed 30-day approximations",()=>{
  assert.equal(addCalendarDays("2026-12-28",7),"2027-01-04");
  assert.equal(fullMonthsWithoutServices("2026-01-31","2026-08-01"),6);
  assert.equal(fullMonthsWithoutServices("2026-01-01","2026-07-31"),5);
});
test("APCM add-on remains blocked without the same month's eligible parent",()=>{
  const c=fixture();c.arrangements[0]!.behavioralRoute="apcm_general";c.arrangements[0]!.primaryRoute="none";
  assert.match(blockers(c),/same.*eligible APCM base/);
});
test("G0568/G0569/G0570 effective date is not inferred from availability of current code files",()=>{
  const c=fixture();c.arrangements[0]!.period="2025-12";c.arrangements[0]!.behavioralRoute="apcm_general";
  assert.match(blockers(c),/effective January 1, 2026/);
});
test("source fingerprints preserve JSONB key order but change when evidence actually changes",()=>{
  const c=fixture(),result=evaluate(c)[0]!,before=serviceEvidenceFingerprint(result,c);
  const consent=c.records.find(r=>r.kind==="consents")!;
  consent.metadata=Object.fromEntries(Object.entries(consent.metadata).reverse());
  assert.equal(serviceEvidenceFingerprint(result,c),before);
  consent.metadata.billingProviderId="another";
  assert.notEqual(serviceEvidenceFingerprint(result,c),before);
});
test("patient-local late-night evidence remains in its actual calendar month",()=>{
  const c=fixture();c.now=new Date("2026-12-01T03:00:00Z");c.reviews[0]!.occurredAt=new Date("2026-12-01T02:00:00Z");
  assert.equal(evaluate(c)[0]!.met,true);
  c.reviews[0]!.occurredAt=new Date("2026-12-01T06:00:00Z");assert.match(blockers(c),/monthly needs/);
});
test("non-time grammar cannot weaken timed codes or supply minute thresholds for APCM",()=>{
  const pack=bundledRulepack("APCM");assert.ok(RulepackSchema.safeParse(pack).success);
  pack.codes[0]!.requires.minutes_min=20;assert.equal(RulepackSchema.safeParse(pack).success,false);
  const rpm=bundledRulepack("RPM");rpm.codes.find(r=>r.cpt==="99457")!.basis="service";assert.equal(RulepackSchema.safeParse(rpm).success,false);
});
test("same-month general BHI/CoCM and standalone/linked duplicates are blocked even within BHI",()=>{
  const line=(id:string,cpt:string)=>({id,patientId:"p",program:"BHI",status:"candidate",metadata:{period:"2026-11",met:true,cpt,billingEntity:"unit-group"}});
  assert.match(billingConflictErrors(line("a","99484"),[line("b","99493")]).join(),/General BHI and CoCM/);
  assert.match(billingConflictErrors(line("a","G0570"),[line("b","99484")]).join(),/standalone and APCM-linked/);
  assert.match(billingConflictErrors(line("a","99484"),[line("b","G0323")]).join(),/one general BHI reporting route/);
  const outside={...line("outside","99492"),metadata:{...line("outside","99492").metadata,billingEntity:"another-group"}};
  assert.match(billingConflictErrors(line("a","G0568"),[outside]).join(),/standalone and APCM-linked/);
});
test("APCM base duplicates and bundled services are guarded without conflating separate entities",()=>{
  const line=(id:string,cpt:string,entity="group")=>({id,patientId:"p",program:cpt.startsWith("G")?"APCM":"CCM",status:"candidate",
    metadata:{period:"2026-11",met:true,cpt,billingEntity:entity}});
  assert.match(billingConflictErrors(line("a","G0557"),[line("b","G0558","other")]).join(),/one APCM base/);
  assert.match(billingConflictErrors(line("a","G0557"),[line("b","99490")]).join(),/bundled/);
  assert.deepEqual(billingConflictErrors(line("a","G0557"),[line("b","99490","other")]),[]);
});
test("monitoring combinations honor explicit restrictions without an extra permission gate",()=>{
  const service={id:"s",patientId:"p",program:"APCM",status:"candidate",metadata:{period:"2026-11",met:true,cpt:"G0557",arrangementId:"a"}};
  const rpm={id:"r",patientId:"p",program:"RPM",status:"candidate",metadata:{period:"2026-11",met:true,cpt:"99457"}};
  assert.deepEqual(billingConflictErrors(service,[rpm]),[]);
  assert.match(billingConflictErrors({...service,metadata:{...service.metadata,monitoringCompatibility:"not_permitted"}},[rpm]).join(),/explicitly prohibits/);
  assert.deepEqual(billingConflictErrors({...service,metadata:{...service.metadata,monitoringCompatibility:"independent_requirements_permit"}},[rpm]),[]);
});
test("general BHI uses actual reviewed measures, clinical assessment and qualifying work",()=>{
  const c=withBehavioral();assert.equal(evaluate(c).find(r=>r.cpt==="99484")!.met,true);
  c.records.find(r=>r.id==="response-bhi")!.metadata.instrument="gad7";
  assert.match(blockers(c),/required scored instrument/);
  c.records.find(r=>r.id==="response-bhi")!.metadata.instrument="phq9";
  c.records.find(r=>r.id==="assessment-note")!.status="draft";
  assert.match(blockers(c),/score alone is not a diagnosis/);
});
test("CoCM requires qualified consultant participation, not an enrollment name or generic role",()=>{
  const c=withBehavioral(true);assert.equal(evaluate(c).find(r=>r.cpt==="99492")!.met,true);
  c.qualifications.find(q=>q.kind==="psychiatric_prescriber")!.status="unverified";
  assert.match(blockers(c),/psychiatry-trained consultant/);
});
test("CoCM actual weekly review gaps and missing practitioner disposition block readiness",()=>{
  const c=withBehavioral(true);c.reviews=c.reviews.filter(r=>r.id!=="consult-13");assert.match(blockers(c),/weekly caseload review history has a gap/);
  const complete=withBehavioral(true);
  complete.reviews.push({...complete.reviews.find(r=>r.id==="consult-27")!,id:"recommendation",kind:"recommendation"});
  assert.match(blockers(complete),/practitioner disposition/);
  complete.reviews.push({...complete.reviews.find(r=>r.id==="followup")!,id:"disposition",kind:"disposition",createdBy:"unit-practitioner",
    relatedReviewId:"recommendation",outcome:"accepted"});
  assert.equal(evaluate(complete).find(r=>r.cpt==="99492")!.met,true);
});
test("APCM-linked general BHI and initial CoCM are non-time based but keep their clinical requirements",()=>{
  for(const cocm of [false,true]) {
    const c=withBehavioral(cocm,true);c.records=c.records.filter(r=>r.kind!=="time");
    const behavioral=evaluate(c).find(r=>r.cpt===(cocm?"G0568":"G0570"))!;
    assert.equal(behavioral.met,true);assert.equal(behavioral.minutes,0);assert.deepEqual(behavioral.sourceTimeIds,[]);
  }
});
test("prior-episode responses, future evidence and unresolved safety follow-up do not qualify",()=>{
  const c=withBehavioral();c.episodes.find(e=>e.program==="BHI")!.startedOn="2026-11-28";
  c.records.find(r=>r.id==="response-bhi")!.date="2026-11-27T12:00:00Z";assert.match(blockers(c),/Current reviewed instrument/);
  const safety=withBehavioral();
  safety.reviews.push({...safety.reviews.find(r=>r.id==="followup")!,id:"safety",kind:"safety",assignedToId:"unit-manager"});
  assert.match(blockers(safety),/safety response has not been acknowledged/);
  safety.reviews.push({...safety.reviews.find(r=>r.id==="followup")!,id:"acknowledgement",kind:"safety",
    relatedReviewId:"safety",outcome:"acknowledged",assignedToId:"unit-manager",createdBy:"unit-manager"});
  // Only root safety events open a new incident; a linked acknowledgement is not another incident.
  assert.equal(evaluate(safety).find(r=>r.cpt==="99484")!.met,true);
});
test("a safety handoff needs the receiving clinician's acknowledgement, not a notification",()=>{
  const c=withBehavioral();
  c.reviews.push({...c.reviews.find(r=>r.id==="followup")!,id:"safety-root",kind:"safety",assignedToId:"unit-manager"},
    {...c.reviews.find(r=>r.id==="followup")!,id:"handoff",kind:"handoff",relatedReviewId:"safety-root",outcome:"handed_off",
      assignedToId:"unit-backup",createdBy:"unit-manager"});
  assert.match(blockers(c),/safety response has not been acknowledged/);
  c.reviews.push({...c.reviews.find(r=>r.id==="followup")!,id:"receiver-ack",kind:"handoff",relatedReviewId:"handoff",
    outcome:"acknowledged",createdBy:"unit-backup"});
  assert.equal(evaluate(c).find(r=>r.cpt==="99484")!.met,true);
});
test("Traditional Medicare is a reviewed baseline, not an automatic patient eligibility determination",()=>{
  const c=fixture();c.arrangements[0]!.payerEvidence="";assert.match(blockers(c),/actual verification source/);
  c.arrangements[0]!.payerEvidence="UNIT ONLY: manually verified source";c.patient.payer="Medicare Advantage";
  assert.match(blockers(c),/does not match Traditional Medicare/);
});
test("legacy calculations also reject a month that has not begun in the patient's timezone",()=>{
  const c=fixture(),lines=evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",new Date("2026-11-01T00:30:00Z"));
  assert.ok(lines.length>0);assert.ok(lines.every(l=>l.metadata.met===false&&l.metadata.units===0));
  assert.match(JSON.stringify(lines),/has not begun in the patient's timezone/);
});
test("only source-linked actual committed time after consent can count for standalone BHI",()=>{
  for(const change of ["other_episode","invented_duration","future_end","before_consent"]){
    const c=withBehavioral(),time=c.records.find(r=>r.id==="time-bhi")!;
    if(change==="other_episode")time.metadata.enrollmentId="unrelated-enrollment";
    if(change==="invented_duration")time.value=200;
    if(change==="future_end")time.metadata.endedAt="2027-01-01T12:00:00Z";
    if(change==="before_consent")c.records.find(r=>r.id==="consent-bhi")!.metadata.capturedAt="2026-11-28T12:00:00Z";
    assert.equal(evaluate(c).find(r=>r.cpt==="99484")!.met,false,change);
  }
});
test("G0323 requires verified eligible professional scope and that professional's personal work",()=>{
  const c=withBehavioral();c.arrangements[0]!.behavioralRoute="g0323";
  const time=c.records.find(r=>r.id==="time-bhi")!;
  time.createdBy="unit-practitioner";time.metadata.userId="unit-practitioner";time.metadata.credential="LCSW";
  const policy=RulepackSchema.parse(c.policies.find(p=>p.program==="BHI")!.body);
  policy.time_rules.counts_for_management.practitioner_only.push("LCSW");c.policies.find(p=>p.program==="BHI")!.body=policy;
  assert.match(blockers(c),/G0323 professional eligibility/);
  c.qualifications.push({...identity,...window,id:"g0323-scope",userId:"unit-practitioner",kind:"g0323_professional",
    status:"verified",source:"UNIT ONLY: eligible professional verification",scope:"UNIT ONLY: licensed clinical social worker personal service"});
  assert.equal(evaluate(c).find(r=>r.cpt==="G0323")!.met,true);
  time.createdBy="unit-manager";assert.equal(evaluate(c).find(r=>r.cpt==="G0323")!.met,false);
});
test("QMB cost-sharing protection also applies to a lower APCM tier and unknown coverage never permits collection",()=>{
  const c=fixture(),evaluateLines=()=>evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",now,[c]);
  assert.equal(evaluateLines()[0]!.metadata.costSharingDisposition,"do_not_collect_unverified");
  c.qmbEvidence.push({...identity,...window,id:"qmb",patientId:"unit-patient",status:"verified_qmb",verifiedAt:now,source:"UNIT ONLY: verified fictional source"});
  c.arrangements[0]!.qmbVerificationId="qmb";
  const line=evaluateLines()[0]!;
  assert.equal(line.metadata.cpt,"G0556");assert.equal(line.metadata.qmbCostSharingProhibited,true);
  c.qmbEvidence[0]!.effectiveUntil="2026-10-31";assert.equal(evaluateLines()[0]!.metadata.costSharingDisposition,"do_not_collect_unverified");
});
test("approved service history is retained unchanged even when later readiness fails",()=>{
  const c=fixture(),approved=evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",now,[c])[0]!;
  approved.id="retained-approved";approved.status="approved";approved.metadata.closed=true;c.records.push(approved);
  c.attributions[0]!.responsibility="declined";
  assert.strictEqual(evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",now,[c])[0],approved);
});
test("a reviewed payer convention can configure CoCM add-on reporting without hardcoded headline bases",()=>{
  const policy=RulepackSchema.parse(reviewedPolicy("BHI").body),addon=policy.codes.find(c=>c.cpt==="99494")!;
  policy.coding_review!.time_convention="payer_defined";
  // Fictional test thresholds, not a claim about licensed CPT reporting conventions.
  addon.base_minutes_by_phase={initial:70,subsequent:60};addon.first_addon_minutes_by_phase={initial:86,subsequent:76};
  const inputs={program:"BHI",minutes:86,practitionerMinutes:0,deviceDays:0,liveInteractions:0,consent:true,activePlan:true,setup:false,
    conditionCount:2,assessment:true,scoreInPeriod:true,instrumentsInPeriod:["phq9"],cocm:true,initialMonth:true,hasConsultant:true,complexity:false};
  assert.equal(evaluateBilling(inputs,policy).find(c=>c.cpt==="99494")!.units,1);
  assert.equal(evaluateBilling({...inputs,minutes:85},policy).find(c=>c.cpt==="99494")!.met,false);
  assert.equal(evaluateBilling({...inputs,initialMonth:false,minutes:106},policy).find(c=>c.cpt==="99494")!.units,2);
  policy.coding_review!.time_convention="full_threshold";assert.equal(RulepackSchema.safeParse(policy).success,false);
  policy.coding_review!.time_convention="payer_defined";
  const shorter=policy.codes.find(c=>c.cpt==="G2214")!;
  shorter.minutes_max_exclusive_by_phase={initial:50,subsequent:40};
  assert.equal(evaluateBilling({...inputs,minutes:49},policy).find(c=>c.cpt==="G2214")!.met,true);
  assert.equal(evaluateBilling({...inputs,minutes:60},policy).find(c=>c.cpt==="G2214")!.met,false,"A reviewed limit cannot be silently extended by a hardcoded exception");
  assert.equal(evaluateBilling({...inputs,initialMonth:false,minutes:40},policy).find(c=>c.cpt==="G2214")!.met,false);
});
test("the readable summary contains clinical names and real states, not JSON dumps or automatic approvals",async()=>{
  const c=withBehavioral(true,true);c.patient.firstName="Unit Élodie";c.patient.lastName="François";
  const names=new Map([["unit-practitioner","Unit Practitioner"],["unit-manager","Unit Manager"],["unit-consultant","Unit Consultant"],["unit-backup","Unit Backup"]]);
  const record=coordinationSummaryRecord(c,names),text=Object.values(record.metadata.sectionValues as Record<string,string>).join("\n");
  assert.match(text,/Unit Practitioner/);assert.match(text,/Not automatically|Not payer approval|not proof/);
  assert.doesNotMatch(text,/\[object Object\]/);assert.equal(record.status,"draft");assert.equal(record.metadata.signedAt,undefined);
  const pdf=await renderCoordinationSummary(c,names);
  assert.equal(pdf.subarray(0,5).toString(),"%PDF-");assert.ok(pdf.length>5000);
  const out=new URL("../../../../generated-artifacts/bhi-apcm-verification/",import.meta.url);
  await mkdir(out,{recursive:true});await writeFile(new URL("unit-summary.pdf",out),pdf);
});
test("AI context cites the actual program's authored service evidence without inventing signed notes or consultation",()=>{
  const c=withBehavioral(true,true),projected=serviceAiRecords(c);
  assert.ok(projected.length>0);assert.ok(projected.every(r=>r.kind.startsWith("service_")&&!r.metadata.signedAt));
  const selected=buildAiContext([...c.records,...projected],"BHI",30,now,c.patient.timezone);
  assert.ok(selected.references.some(r=>r.kind==="service_reviews"));
  assert.ok(selected.timeline.every(r=>r.program==="BHI"||r.program==="Shared chart"));
  assert.ok(selected.serviceCaveats.length>0);
  assert.ok(!JSON.stringify(projected).includes("UNIT ONLY: coding evidence"));
});
test("HTTP coordination projection serializes stored timestamps and preserves calendar-only fields",()=>{
  const c=withBehavioral(true,true);
  c.qmbEvidence.push({...identity,...window,id:"qmb-wire",patientId:c.patient.id,status:"verified_qmb",verifiedAt:now,source:"UNIT ONLY: fictional verification"});
  c.transitions.push({...identity,id:"transition-wire",patientId:c.patient.id,episodeId:"episode-apcm",setting:"hospital",
    dischargedOn:"2026-11-25",followupIndicated:"yes",dueOn:"2026-12-02",attemptedAt:now,completedAt:null,ownerId:"unit-manager",
    provenance:"manual",source:"UNIT ONLY: fictional discharge",summary:"UNIT ONLY: not a real transition"});
  c.referrals.push({...identity,id:"referral-wire",patientId:c.patient.id,episodeId:"episode-apcm",kind:"community",status:"completed",
    ownerId:"unit-manager",dueOn:"2026-11-29",title:"UNIT referral",summary:"UNIT ONLY: fictional follow-up",
    outcomeEvidence:"UNIT ONLY: not an actual performed service",completedAt:now});
  const wire=coordinationResponse({...c,patientId:c.patient.id,period:"2026-11",localDay:"2026-11-28",
    warning:"UNIT ONLY",staff:[],readiness:evaluate(c)});
  assert.equal(wire.episodes[0]!.createdAt,now.toISOString());
  assert.equal(wire.episodes[0]!.startedOn,"2026-11-01");
  assert.equal(wire.qualifications[0]!.effectiveUntil,"2026-12-31");
  assert.equal(wire.reviews[0]!.occurredAt,now.toISOString());
  assert.equal(wire.qmbEvidence[0]!.verifiedAt,now.toISOString());
  assert.equal(wire.transitions[0]!.dischargedOn,"2026-11-25");
  assert.equal(wire.referrals[0]!.completedAt,now.toISOString());
  assert.equal("patient" in wire,false,"Unexpected source properties must not escape in the HTTP response");
  assert.throws(()=>coordinationResponse({...wire,episodes:[{...wire.episodes[0],createdAt:null}]}),/No new changes were saved/);
});
test("patient billing preview shows referenced typed evidence without leaking clinical narratives or calling it counted care",()=>{
  const c=withBehavioral(true,true);
  c.reviews[0]!.summary="UNIT_ONLY_PRIVATE_CLINICAL_NARRATIVE";
  const lines=evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",now,[c]);
  const refs=billingPreviewEvidence(lines[0]!,c.records,c).filter(r=>r.disposition==="referenced");
  assert.ok(refs.some(r=>r.kind==="attribution"&&r.available));
  assert.ok(refs.some(r=>r.kind==="clinical_review"));
  assert.ok(!JSON.stringify(refs).includes("UNIT_ONLY_PRIVATE_CLINICAL_NARRATIVE"));
});
test("saved billing uses the server's current safeguards rather than a stale hardcoded client revision",()=>{
  const r=record("version-check","billing");
  r.metadata={safeguardsVersion:"old",billingSafeguardsCurrent:true};
  assert.equal(serializeRecord(r).metadata.billingSafeguardsCurrent,false);
  r.metadata={safeguardsVersion:BILLING_SAFEGUARDS_VERSION,billingSafeguardsCurrent:false};
  assert.equal(serializeRecord(r).metadata.billingSafeguardsCurrent,true);
  assert.equal(r.metadata.billingSafeguardsCurrent,false,"The presentation flag must not mutate frozen source records");
});
test("a December assessment cannot retrospectively establish November behavioral eligibility",()=>{
  const c=withBehavioral();c.now=new Date("2026-12-05T15:00:00Z");
  c.reviews.find(r=>r.id==="assessment")!.occurredAt=new Date("2026-12-01T14:00:00Z");
  assert.match(blockers(c),/structured assessment/);
  assert.ok(evaluate(c).every(r=>!r.met));
});
test("historical evaluation ignores later assessments while allowing later documentation of actual November care",()=>{
  const c=withBehavioral();c.now=new Date("2026-12-05T15:00:00Z");
  const note=c.records.find(r=>r.id==="assessment-note")!;
  note.date="2026-12-02T15:00:00Z";note.createdAt=new Date(note.date);
  note.metadata.signedAt="2026-12-03T15:00:00Z";note.updatedAt=new Date(String(note.metadata.signedAt));
  for(const review of c.reviews.filter(r=>r.episodeId==="episode-bhi"))
    review.createdAt=review.updatedAt=new Date("2026-12-04T15:00:00Z");
  c.reviews.push({...c.reviews.find(r=>r.id==="assessment")!,id:"later-assessment",occurredAt:new Date("2026-12-01T15:00:00Z"),sourceRecordIds:[]});
  assert.equal(evaluate(c)[0]!.met,true);
  assert.ok(!evaluate(c)[0]!.sourceIds.includes("later-assessment"));
  note.metadata.serviceOn="2026-12-01";
  assert.match(blockers(c),/actual assessment service date/);
  assert.equal(evaluate(c)[0]!.met,false);
});
test("behavioral assessment source dates and explicit episode provenance cannot be inferred from a signature",()=>{
  const c=withBehavioral(),note=c.records.find(r=>r.id==="assessment-note")!;
  delete note.metadata.serviceOn;assert.match(blockers(c),/actual assessment service date/);
  note.metadata.serviceOn="2026-11-01";note.metadata.serviceEpisodeId="another-episode";
  assert.equal(evaluate(c)[0]!.met,false);
  note.metadata.serviceEpisodeId="episode-bhi";note.metadata.signedAt="2026-10-31T15:00:00Z";
  assert.equal(evaluate(c)[0]!.met,false,"A signature before the recorded service cannot attest to that performed service");
});
test("historical service cutoff follows the patient's month rather than UTC",()=>{
  const c=withBehavioral();c.patient.timezone="Pacific/Kiritimati";c.now=new Date("2026-12-05T15:00:00Z");
  c.reviews.find(r=>r.id==="assessment")!.occurredAt=new Date("2026-12-01T00:30:00+14:00");
  assert.match(blockers(c),/structured assessment/);
});
test("APCM provided-service sources also distinguish actual care dates from later signatures",()=>{
  const c=fixture();c.now=new Date("2026-12-05T15:00:00Z");
  c.reviews[0]!.applicableNeeds.medication_management="provided";
  const note={...record("actual-service","notes","APCM",{serviceOn:"2026-12-01",signedAt:"2026-12-03T15:00:00Z"}),status:"signed"};
  c.records.push(note);c.reviews[0]!.sourceRecordIds.push(note.id);
  assert.match(blockers(c),/service-dated.*medication management/);
  note.metadata.serviceOn="2026-11-20";assert.equal(evaluate(c)[0]!.met,true);
});
test("optional APCM and pending APCM-only capability profiles never suppress eligible standalone BHI",()=>{
  const c=withBehavioral();c.apcmEnabled=false;
  const before=evaluate(c)[0]!;assert.equal(before.met,true);
  const hash=serviceEvidenceFingerprint(before,c),apcm=c.capabilities.find(r=>r.scope==="apcm")!;
  apcm.status="draft";apcm.apcmPolicyApproval="pending";apcm.reportingPathway="";apcm.updatedAt=new Date();
  assert.equal(evaluate(c)[0]!.met,true);
  assert.equal(serviceEvidenceFingerprint(evaluate(c)[0]!,c),hash);
  assert.equal(serviceSafetyRouting(c,"unit-group",now).staffed,true);
  const primary=fixture();primary.apcmEnabled=false;assert.match(blockers(primary),/APCM is off/);
  primary.apcmEnabled=true;primary.capabilities.find(r=>r.scope==="apcm")!.apcmPolicyApproval="pending";
  assert.match(blockers(primary),/Separate APCM/);
});
const unitActor=(id="unit-practitioner",role="billing_provider"):Actor=>({id,role,name:id,email:"unit@example.test",credential:role==="care_manager"?"RN":"MD",locationScopes:[],siteRoles:{}});
function addStandaloneProgram(c:ServiceContext,program:"CCM"|"PCM"|"RPM"|"RTM") {
  c.patient.conditions=["Hypertension","Chronic pain"];
  const policy=reviewedPolicy(program),enrollmentId=`enrollment-${program}`;
  c.policies.push(policy);
  c.records.push(
    record(enrollmentId,"enrollments",program,{rulepackId:policy.id}),
    record(`consent-${program}`,"consents",program,{enrollmentId,consentTypes:["program","device_sharing"]}),
    record(`plan-${program}`,"careplans",program,{enrollmentId,signedAt:"2026-11-01T13:00:00Z",
      problems:["Hypertension","Chronic pain"],qualifyingCondition:"Hypertension",eligibilityDurationBasis:"12_months",
      expectedDurationMonths:12,riskRationale:"UNIT ONLY: significant patient-specific risk requiring coordinated condition management.",
      initiatingVisitReview:"UNIT ONLY: qualifying initiating visit documented before this service."}),
    {...record(`time-${program}`,"time",program,{enrollmentId,activity:"care_coordination",credential:"RN",
      userId:"unit-manager",startedAt:"2026-11-27T15:00:00Z",endedAt:"2026-11-27T15:30:00Z"}),
      status:"committed",createdBy:"unit-manager",date:"2026-11-27T15:00:00Z",value:30},
    record(`device-${program}`,"devices",program,{enrollmentId,fdaCleared:true,setupCompleted:true}),
    {...record(`contact-${program}`,"interactions",program,{enrollmentId,isLiveTwoWay:true,driver:"manual"}),status:"completed"},
  );
}
for(const program of ["CCM","PCM"] as const)for(const route of ["none","standalone"] as const)for(const enabled of [false,true])
  test(`${program} remains independently eligible with ${route} primary route and APCM ${enabled?"on":"off"}`,()=>{
    const c=withBehavioral();c.apcmEnabled=enabled;c.arrangements[0]!.primaryRoute=route;
    addStandaloneProgram(c,program);
    const lines=evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",now,[c]);
    assert.equal(lines.find(r=>r.metadata.cpt===(program==="CCM"?"99490":"99426"))?.status,"candidate");
    assert.equal(lines.find(r=>r.metadata.cpt==="99484")?.status,"candidate");
    assert.equal(c.arrangements[0]!.primaryRoute,route,"Calculation must not rewrite the saved choice");
  });
for(const cocm of [false,true])for(const monitoring of ["RPM","RTM"] as const)
  test(`${cocm?"CoCM":"BHI"} and ${monitoring} calculate independently with APCM off and no compatibility approval`,()=>{
    const c=withBehavioral(cocm);c.apcmEnabled=false;addStandaloneProgram(c,monitoring);
    const evaluateAll=()=>evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",now,[c]);
    const behaviorCode=cocm?"99492":"99484",monitorCode=monitoring==="RPM"?"99457":"98980";
    const before=evaluateAll();
    assert.equal(before.find(r=>r.metadata.cpt===behaviorCode)?.status,"candidate");
    assert.equal(before.find(r=>r.metadata.cpt===monitorCode)?.status,"candidate");
    c.policies.find(p=>p.program==="BHI")!.body.coding_review={
      ...c.policies.find(p=>p.program==="BHI")!.body.coding_review as Record<string,unknown>,
      monitoring_compatibility:"not_permitted"};
    const restricted=evaluateAll();
    assert.equal(restricted.find(r=>r.metadata.cpt===behaviorCode)?.status,"blocked");
    assert.equal(restricted.find(r=>r.metadata.cpt===monitorCode)?.status,"blocked");
    assert.match(restricted.find(r=>r.metadata.cpt===behaviorCode)!.description,/explicitly prohibits/);
  });
for(const program of ["CCM","PCM"] as const)
  test(`APCM-off retained payment choice requires explicit change before ${program} calculate → close → approve`,async()=>{
    const c=fixture();c.apcmEnabled=false;addStandaloneProgram(c,program);
    const h=serviceMemory(c),actor=unitActor(),cpt=program==="CCM"?"99490":"99426";
    const before=await calculateBilling(h.store,actor,"2026-11");
    assert.equal(before.find(r=>r.metadata.cpt===cpt)?.status,"blocked");
    assert.match(before.find(r=>r.metadata.cpt===cpt)!.description,/APCM is off.*retains an APCM payment selection/);
    const a=c.arrangements[0]!;
    assert.equal(a.primaryRoute,"apcm");
    await saveCoordinationEvidence(h.store,actor,c.patient.id,"arrangements",
      {...a,expectedVersion:a.version,primaryRoute:"standalone"},"2026-11");
    const after=await calculateBilling(h.store,actor,"2026-11");
    const line=after.find(r=>r.metadata.cpt===cpt)!;
    assert.equal(line.status,"candidate");
    await closeBilling(h.store,actor,"2026-11");
    const result=await dispatchStoredAction(h.store,actor,{action:"approveLine",id:line.id},{});
    assert.equal(result.record?.status,"approved");
  });
test("APCM-on explicit payment choice still prevents additive CCM billing",()=>{
  const c=fixture();addStandaloneProgram(c,"CCM");
  const lines=evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",now,[c]);
  assert.equal(lines.find(r=>r.metadata.cpt==="G0556")?.status,"candidate");
  assert.equal(lines.find(r=>r.metadata.cpt==="99490")?.status,"blocked");
});
test("APCM-off does not erase approved APCM history or permit additive CCM after route changes",()=>{
  const c=fixture();addStandaloneProgram(c,"CCM");
  const initial=evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",now,[c]);
  const approved={...initial.find(r=>r.metadata.cpt==="G0556")!,status:"approved"};
  c.records.push(approved);c.apcmEnabled=false;c.arrangements[0]!.primaryRoute="standalone";
  const current=evaluateBillingRecords(c.records,[c.patient],c.policies,"2026-11",now,[c]);
  assert.deepEqual(current.find(r=>r.id===approved.id),approved);
  const ccm=current.find(r=>r.metadata.cpt==="99490")!;
  assert.equal(ccm.status,"blocked");assert.match(ccm.description,/bundled/);
});
for(const cocm of [false,true])for(const bulk of [false,true])
  test(`${cocm?"CoCM":"general BHI"} calculate → close → ${bulk?"bulk":"single"} approve retains clinical fingerprints after locking`,async()=>{
    const c=withBehavioral(cocm);
    if(cocm&&bulk){const time=c.records.find(r=>r.id==="time-bhi")!;time.value=100;time.metadata.endedAt="2026-11-27T13:40:00Z";}
    const h=serviceMemory(c),actor=unitActor();
    const calculated=await calculateBilling(h.store,actor,"2026-11");
    const candidates=calculated.filter(r=>r.program==="BHI"&&r.status==="candidate");
    const candidate=candidates[0];assert.ok(candidate);
    const fingerprint=candidate.metadata.serviceFingerprint;
    await closeBilling(h.store,actor,"2026-11");
    assert.equal(h.records().find(r=>r.id==="time-bhi")!.metadata.locked,true);
    const closed=h.records().find(r=>r.id===candidate.id)!;
    assert.equal(closed.metadata.serviceFingerprint,fingerprint);
    const result=await dispatchStoredAction(h.store,actor,bulk?{action:"bulkApproveLines"}:{action:"approveLine",id:closed.id},bulk?{ids:candidates.map(r=>r.id)}:{});
    assert.equal((result.record??result.records?.[0])?.status,"approved");
    if(cocm&&bulk){assert.ok((result.records?.length??0)>=2);assert.ok(result.records!.every(r=>r.status==="approved"));}
  });
test("a real clinical time change after locking still invalidates billing approval",async()=>{
  const h=serviceMemory(withBehavioral()),actor=unitActor();
  await calculateBilling(h.store,actor,"2026-11");await closeBilling(h.store,actor,"2026-11");
  const line=h.records().find(r=>r.kind==="billing"&&r.status==="candidate")!;
  const time=h.records().find(r=>r.id==="time-bhi")!;time.value=21;time.metadata.endedAt="2026-11-27T12:21:00Z";
  await assert.rejects(()=>dispatchStoredAction(h.store,actor,{action:"approveLine",id:line.id},{}),/changed after calculation/);
});
test("APCM availability is admin-only, changes no approvals/history, and is enforced on new selections",async()=>{
  const c=fixture(),h=serviceMemory(c),admin=unitActor("unit-admin","admin");
  await assert.rejects(()=>setApcmAvailability(h.store,unitActor(),false),/does not permit/);
  const before=structuredClone(h.rows(serviceCapabilities));
  await setApcmAvailability(h.store,admin,false);
  assert.equal((h.rows(settings)[0]!.value as Record<string,unknown>).apcmEnabled,false);
  assert.deepEqual(h.rows(serviceCapabilities),before);
  await assert.rejects(()=>dispatchStoredAction(h.store,admin,{action:"enroll",patientId:c.patient.id,program:"APCM"},{}),/APCM is off/);
  const existing={...c.arrangements[0],id:"arrangement",expectedVersion:1,reason:"UNIT ONLY: retain historical selection while disabled"};
  await saveCoordinationEvidence(h.store,admin,c.patient.id,"arrangements",existing,"2026-11");
  const next={...existing,id:undefined,expectedVersion:undefined,period:"2026-10"};
  await assert.rejects(()=>saveCoordinationEvidence(h.store,admin,c.patient.id,"arrangements",next,"2026-10"),/APCM is off/);
});
test("practice setup works without a patient roster and cannot approve incomplete APCM capabilities",async()=>{
  const c=fixture(),h=serviceMemory(c),admin=unitActor("unit-admin","admin");
  h.rows(patients).splice(0);
  const setup=await practiceServiceSetup(h.store,admin);assert.ok(setup.staff.length);
  const draft={...c.capabilities[1],id:undefined,status:"draft",apcmPolicyApproval:"pending",accessAndContinuity:"",
    comprehensiveManagement:"",transitionsAndCommunity:"",enhancedCommunication:"",populationManagement:"",reportingPathway:"",apcmPolicySource:""};
  await savePracticeServiceEvidence(h.store,admin,"capabilities",draft);
  assert.equal(h.rows(serviceCapabilities).length,3);
  await assert.rejects(()=>savePracticeServiceEvidence(h.store,admin,"capabilities",{...draft,status:"reviewed",apcmPolicyApproval:"approved"}),/actual source|actual practice evidence/);
  await assert.rejects(()=>practiceServiceSetup(h.store,unitActor("unit-manager","care_manager")),/must verify/);
});
const reviewInput=(kind:string,outcome:string,occurredAt:string,relatedReviewId:string|null=null)=>({
  kind,outcome,occurredAt,relatedReviewId,episodeId:"episode-bhi",summary:"UNIT ONLY: fictional recorded operational follow-up",
  sourceRecordIds:[],applicableNeeds:{},patientGoals:"",treatmentPlan:"",nonresponseAction:"",assignedToId:null,nextReviewOn:null,responseId:null,
});
test("practice setup transports calendar dates without UTC conversion and rejects null bookkeeping timestamps",async()=>{
  const c=fixture(),h=serviceMemory(c),setup=await practiceServiceSetup(h.store,unitActor("unit-admin","admin"));
  const wire=practiceSetupResponse(setup);
  assert.equal(wire.capabilities[0]!.effectiveFrom,c.capabilities[0]!.effectiveFrom);
  assert.equal(wire.capabilities[0]!.effectiveUntil,c.capabilities[0]!.effectiveUntil);
  assert.match(String(wire.capabilities[0]!.createdAt),/T.*Z$/);
  assert.throws(()=>practiceSetupResponse({...setup,capabilities:[{...setup.capabilities[0],createdAt:null}]}),/No new changes were saved/);
});
test("the actual save path permits linked safety handoff, acknowledgement, resolution and consultant disposition after discharge",async()=>{
  const c=withBehavioral(true),h=serviceMemory(c),manager=unitActor("unit-manager","care_manager"),practitioner=unitActor();
  await saveCoordinationEvidence(h.store,manager,c.patient.id,"reviews",reviewInput("safety","not_assessed","2026-11-27T14:00:00Z"),"2026-11");
  const root=h.rows(serviceReviews).find(r=>r.kind==="safety")!;
  await saveCoordinationEvidence(h.store,unitActor("unit-consultant","psychiatric_consultant"),c.patient.id,"reviews",
    {...reviewInput("recommendation","not_assessed","2026-11-27T15:00:00Z"),nextReviewOn:"2026-11-28"},"2026-11");
  const recommendation=h.rows(serviceReviews).find(r=>r.kind==="recommendation")!;
  const episode=c.episodes.find(e=>e.program==="BHI")!;
  await saveCoordinationEvidence(h.store,practitioner,c.patient.id,"episodes",{...episode,expectedVersion:1,status:"discharged",endedOn:"2026-11-27"},"2026-11");
  assert.equal(h.rows(serviceEpisodes).find(r=>r.id===episode.id)!.status,"discharged");
  await saveCoordinationEvidence(h.store,manager,c.patient.id,"reviews",reviewInput("safety","acknowledged","2026-11-28T14:00:00Z",String(root.id)),"2026-11");
  await saveCoordinationEvidence(h.store,manager,c.patient.id,"reviews",
    {...reviewInput("safety","handed_off","2026-11-29T14:00:00Z",String(root.id)),assignedToId:"unit-backup"},"2026-11");
  await assert.rejects(()=>saveCoordinationEvidence(h.store,manager,c.patient.id,"reviews",
    reviewInput("safety","resolved","2026-11-29T15:00:00Z",String(root.id)),"2026-11"),/assigned safety clinician/);
  const backup=unitActor("unit-backup","care_manager");
  await saveCoordinationEvidence(h.store,backup,c.patient.id,"reviews",reviewInput("safety","acknowledged","2026-11-30T14:00:00Z",String(root.id)),"2026-11");
  await saveCoordinationEvidence(h.store,backup,c.patient.id,"reviews",reviewInput("safety","resolved","2026-12-01T14:00:00Z",String(root.id)),"2026-11");
  await assert.rejects(()=>saveCoordinationEvidence(h.store,manager,c.patient.id,"reviews",
    reviewInput("disposition","accepted","2026-11-28T16:00:00Z",String(recommendation.id)),"2026-11"),/treating practitioner/);
  await saveCoordinationEvidence(h.store,practitioner,c.patient.id,"reviews",
    reviewInput("disposition","accepted","2026-11-28T16:00:00Z",String(recommendation.id)),"2026-11");
  for(const source of [root.id,recommendation.id])assert.equal(h.records().find(r=>r.kind==="tasks"&&r.metadata.serviceSourceId===source)!.status,"completed");
  await assert.rejects(()=>saveCoordinationEvidence(h.store,manager,c.patient.id,"reviews",
    reviewInput("assessment","improving","2026-11-28T17:00:00Z"),"2026-11"),/outside this service episode/);
  const context=await loadServiceContext(h.store,c.patient),result=evaluate(context);
  const post=h.rows(serviceReviews).filter(r=>r.occurredAt instanceof Date&&r.occurredAt>new Date("2026-11-28T04:59:59.999Z"));
  for(const row of post)assert.ok(result.every(r=>!r.sourceIds.includes(String(row.id))),"Post-discharge operational work cannot become ended-episode service evidence");
  assert.equal(h.rows(serviceReviews).find(r=>r.id===root.id)!.outcome,"not_assessed");
});
test("an unstaffed safety concern is recorded as immediately unassigned instead of being hidden or inventing coverage",()=>{
  const c=fixture(),route=()=>serviceSafetyRouting(c,"unit-group",now);
  assert.equal(route().ownerId,"unit-manager");
  assert.equal(route().acknowledgementDueAt.getTime(),now.getTime()+15*60000);
  c.capabilities[0]!.policyApproval="synthetic_only";
  assert.equal(route().ownerId,"unit-manager","A synthetic operational drill is not billing approval");
  c.capabilities[0]!.status="withdrawn";
  assert.equal(route().ownerId,null);assert.equal(route().acknowledgementDueAt.getTime(),now.getTime());
  c.capabilities=[];assert.equal(route().staffed,false);
});
test("latest capability withdrawals and missing active backup access cannot fall back to an old staffed safety route",()=>{
  const c=fixture();
  c.capabilities.push({...c.capabilities[0]!,id:"withdrawn",status:"withdrawn",updatedAt:new Date(now.getTime()+1)});
  assert.equal(serviceSafetyRouting(c,"unit-group",now).staffed,false);
  c.capabilities.pop();c.eligibleStaffIds=c.eligibleStaffIds.filter(id=>id!=="unit-backup");
  assert.equal(serviceSafetyRouting(c,"unit-group",now).staffed,false);
});
test("safety escalation uses the latest handoff target before the original deadline and never drops an undated legacy concern",()=>{
  const query=new PgDialect().sqlToQuery(serviceSafetyDeadlineSql()).sql;
  const current=query.indexOf("dueAt"),original=query.indexOf(serviceReviews.acknowledgementDueAt.name),fallback=query.indexOf(serviceReviews.occurredAt.name);
  assert.ok(current>=0&&original>current&&fallback>original);
  assert.match(query,/^COALESCE\(care_safe_timestamp/);
});
test("an older unresolved safety review remains visible to AI after acknowledgement until actual resolution",()=>{
  const c=withBehavioral();c.now=new Date("2026-12-28T15:00:00Z");
  const root={...c.reviews[0]!,id:"old-safety",episodeId:"episode-bhi",kind:"safety" as const,
    occurredAt:new Date("2026-11-15T12:00:00Z"),summary:"UNIT ONLY: unresolved safety concern"};
  c.reviews.push(root);
  const select=()=>buildAiContext([...c.records,...serviceAiRecords(c)],"BHI",30,c.now,c.patient.timezone);
  assert.ok(select().sources.some(r=>r.id===root.id));
  c.reviews.push({...root,id:"old-safety-ack",relatedReviewId:root.id,outcome:"acknowledged",occurredAt:new Date("2026-11-16T12:00:00Z")});
  assert.ok(select().sources.some(r=>r.id===root.id));
  c.reviews.push({...root,id:"old-safety-resolution",relatedReviewId:root.id,outcome:"resolved",occurredAt:new Date("2026-11-17T12:00:00Z")});
  assert.ok(!select().sources.some(r=>r.id===root.id));
});
