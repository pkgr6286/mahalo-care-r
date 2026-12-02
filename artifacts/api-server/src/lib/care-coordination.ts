import { and, eq, getTableColumns, inArray, sql, type SQL } from "drizzle-orm";
import {
  monthlyServiceArrangements, primaryCareAttributions, qmbVerifications, serviceCapabilities,
  serviceEpisodes, serviceQualifications, serviceReviews, serviceTransitions, serviceReferrals,
  users, records, type PatientRow, type RecordRow, type ProgramPolicyRow,
} from "@workspace/db";
import { SaveCareCoordinationBody } from "@workspace/api-zod";
import { assertPatientAccess, authorize, hasPermission } from "./access";
import { AppError } from "./errors";
import {isCalendarDay,isIsoInstant} from "./service-dates";
import {serviceSafetyRouting} from "./service-safety-routing";
import {completesTreatmentResponse} from "./service-review-lifecycle";
import {practiceAvailability,savePracticeServiceEvidence} from "./practice-service-setup";
import { addRecord, patchRecord, id, writeAudit, type Store, type Actor } from "./store";
import { policyCatalog } from "./program-policies";
import { staffRoleAt } from "./staff-identity";
import {clinicalRecord} from "./datasets";
import { localDay } from "./periods";
import {localHourInstant} from "./task-schedules";
import {projectServiceWork} from "./service-workflows";
import { addCalendarDays, coversDay, evaluateServiceArrangement, fullMonthsWithoutServices, monthlyNeedKeys, safetyRoot, type ServiceContext } from "./service-readiness";

const tables = {
  attributions: primaryCareAttributions, qmb: qmbVerifications, qualifications: serviceQualifications,
  capabilities: serviceCapabilities, episodes: serviceEpisodes, arrangements: monthlyServiceArrangements,
  reviews: serviceReviews, transitions: serviceTransitions, referrals: serviceReferrals,
};
export type CoordinationEntity = keyof typeof tables;
const entities=Object.keys(tables) as CoordinationEntity[];
const dateKeys=new Set(["effectiveFrom","effectiveUntil","startedOn","endedOn","initiatingVisitOn","nextReviewOn","dischargedOn","dueOn"]);
const instantKeys=new Set(["occurredAt","attemptedAt","completedAt"]);
const verifierRoles=new Set(["admin","clinical_admin","billing_provider"]);
const staffProjection={id:users.id,name:users.name,role:users.role,credential:users.credential,
  status:users.status,locationScopes:users.locationScopes,siteRoles:users.siteRoles};
const clinicalStaffAt=(staff:{id:string;role:string;status:string;locationScopes:string[];siteRoles:Record<string,string>}[],patient:PatientRow)=>
  staff.filter(u=>u.status==="active"&&!!staffRoleAt(u,patient.location)
    &&hasPermission({role:staffRoleAt(u,patient.location)!} as Actor,"clinical.write")).map(u=>u.id);
export async function captureServiceConsent(s:Store,actor:Actor,patientId:string|undefined,program:string|undefined,payload:Record<string,unknown>) {
  authorize(actor,"clinical.write");
  if(!patientId||!["BHI","APCM"].includes(program??"")) throw new AppError(400,"Choose BHI or APCM and a patient");
  const patient=await assertPatientAccess(actor,patientId,s);
  if(payload.noticesConfirmed!==true||!["verbal","written"].includes(String(payload.method)))
    throw new AppError(400,"Document the actual consent method and confirm the program-specific disclosures");
  const practitioner=(await s.select().from(users).where(eq(users.id,String(payload.practitionerId))))[0];
  if(!practitioner||practitioner.status!=="active"||!staffRoleAt(practitioner,patient.location)
    ||!["billing_provider","clinical_admin","therapist","admin"].includes(staffRoleAt(practitioner,patient.location)!))
    throw new AppError(400,"Select the responsible active practitioner with access at this site");
  const enrollment=(await s.select().from(records).where(eq(records.patientId,patientId)))
    .find(r=>r.kind==="enrollments"&&r.program===program&&r.status==="active");
  const text=program==="APCM"
    ?"APCM consent: the patient was informed that only one practitioner may provide and receive payment for APCM per calendar month, that the patient may stop services at any time, and that cost sharing may apply."
    :"BHI consent: the patient gave permission for consultation with relevant specialists, including a psychiatric consultant when applicable, and was informed that cost sharing may apply to face-to-face and non-face-to-face services.";
  return addRecord(s,"consents",{patientId,program,title:`${program} practitioner-specific consent`,status:"captured",description:text,
    metadata:{method:payload.method,consentTypes:["program"],billingProviderId:practitioner.id,billingProvider:practitioner.name,
      apcmNoticesExplained:program==="APCM",specialistConsultationExplained:program==="BHI",costSharingExplained:true,
      noticesText:text,capturedBy:actor.name,capturedById:actor.id,capturedAt:new Date().toISOString(),enrollmentId:enrollment?.id}},actor);
}
export function validateCoordinationPeriod(period:string, patient:Pick<PatientRow,"timezone">) {
  if(!/^(?:20\d\d)-(0[1-9]|1[0-2])$/.test(period)||period>localDay(new Date().toISOString(),patient.timezone).slice(0,7))
    throw new AppError(400,"Choose a current or historical patient-local month");
  return period;
}

export async function loadServiceContext(s:Store, patient:PatientRow):Promise<ServiceContext> {
  const pid=patient.id;
  const [arrangements,attributions,qmbEvidence,capabilities,episodes,qualifications,reviews,transitions,referrals,rs,policies,staff,availability]=await Promise.all([
    s.select().from(monthlyServiceArrangements).where(eq(monthlyServiceArrangements.patientId,pid)),
    s.select().from(primaryCareAttributions).where(eq(primaryCareAttributions.patientId,pid)),
    s.select().from(qmbVerifications).where(eq(qmbVerifications.patientId,pid)),
    s.select().from(serviceCapabilities),
    s.select().from(serviceEpisodes).where(eq(serviceEpisodes.patientId,pid)),
    s.select().from(serviceQualifications),
    s.select().from(serviceReviews).where(eq(serviceReviews.patientId,pid)),
    s.select().from(serviceTransitions).where(eq(serviceTransitions.patientId,pid)),
    s.select().from(serviceReferrals).where(eq(serviceReferrals.patientId,pid)),
    s.select().from(records).where(and(eq(records.patientId,pid),clinicalRecord)),policyCatalog(s),s.select(staffProjection).from(users),practiceAvailability(s),
  ]);
  return {patient,arrangements,attributions,qmbEvidence,capabilities,episodes,qualifications,reviews,transitions,referrals,records:rs,policies,eligibleStaffIds:clinicalStaffAt(staff,patient),now:new Date(),apcmEnabled:availability.apcmEnabled};
}
/** Batch collection for practice-wide calculation; no per-patient query fan-out. */
export async function loadServiceContexts(s:Store, ps:PatientRow[], rs:RecordRow[], policies:ProgramPolicyRow[]):Promise<ServiceContext[]> {
  const patients=ps.filter(p=>p.dataset==="clinical"),ids=patients.map(p=>p.id);
  if(!ids.length) return [];
  const [arrangements,attributions,qmbEvidence,capabilities,episodes,qualifications,reviews,transitions,referrals,staff,availability]=await Promise.all([
    s.select().from(monthlyServiceArrangements).where(inArray(monthlyServiceArrangements.patientId,ids)),
    s.select().from(primaryCareAttributions).where(inArray(primaryCareAttributions.patientId,ids)),
    s.select().from(qmbVerifications).where(inArray(qmbVerifications.patientId,ids)),s.select().from(serviceCapabilities),
    s.select().from(serviceEpisodes).where(inArray(serviceEpisodes.patientId,ids)),s.select().from(serviceQualifications),
    s.select().from(serviceReviews).where(inArray(serviceReviews.patientId,ids)),
    s.select().from(serviceTransitions).where(inArray(serviceTransitions.patientId,ids)),
    s.select().from(serviceReferrals).where(inArray(serviceReferrals.patientId,ids)),s.select(staffProjection).from(users),practiceAvailability(s),
  ]);
  const byPatient=<T extends {patientId:string|null}>(rows:T[])=>{
    const map=new Map<string,T[]>();for(const row of rows) if(row.patientId) map.set(row.patientId,[...(map.get(row.patientId)??[]),row]);return map;
  };
  const aa=byPatient(arrangements),at=byPatient(attributions),q=byPatient(qmbEvidence),e=byPatient(episodes),
    r=byPatient(reviews),t=byPatient(transitions),ref=byPatient(referrals),rr=byPatient(rs),now=new Date();
  return patients.map(patient=>({patient,arrangements:aa.get(patient.id)??[],attributions:at.get(patient.id)??[],qmbEvidence:q.get(patient.id)??[],
    capabilities,episodes:e.get(patient.id)??[],qualifications,reviews:r.get(patient.id)??[],transitions:t.get(patient.id)??[],referrals:ref.get(patient.id)??[],
    records:rr.get(patient.id)??[],policies,eligibleStaffIds:clinicalStaffAt(staff,patient),now,apcmEnabled:availability.apcmEnabled}));
}
export async function careCoordinationWorkspace(s:Store, actor:Actor, patientId:string, period:string) {
  authorize(actor,"clinical.read");
  const patient=await assertPatientAccess(actor,patientId,s);
  validateCoordinationPeriod(period,patient);
  const c=await loadServiceContext(s,patient);
  const staff=(await s.select({id:users.id,name:users.name,role:users.role,credential:users.credential,
    status:users.status,locationScopes:users.locationScopes,siteRoles:users.siteRoles}).from(users))
    .filter(u=>u.status==="active"&&!!staffRoleAt(u,patient.location)&&!["patient","caregiver","front_desk","read_only","billing"].includes(staffRoleAt(u,patient.location)!))
    .map(u=>({id:u.id,name:u.name,role:staffRoleAt(u,patient.location)!,credential:u.credential}));
  const visibleStaff=new Set(staff.map(u=>u.id));
  const clinical=hasPermission(actor,"clinical.write");
  const restricted="Restricted clinical narrative; available to the authorized clinical team.";
  return {
    patientId,period,localDay:localDay(c.now.toISOString(),patient.timezone),apcmEnabled:c.apcmEnabled===true,
    warning:"Synthetic clinical workspace. Mahalo supplies software, not clinical staff, psychiatric consultants or 24/7 response. New code routes require reviewed effective policies, verified staffing and clinical evidence. No live eligibility, discharge or OmniMD connection is implied.",
    arrangements:c.arrangements.filter(a=>a.period===period),attributions:c.attributions,qmbEvidence:c.qmbEvidence,
    qualifications:c.qualifications.filter(q=>visibleStaff.has(q.userId)),
    capabilities:c.capabilities.filter(q=>visibleStaff.has(q.clinicalOwnerId)&&visibleStaff.has(q.backupOwnerId)),
    episodes:clinical?c.episodes:c.episodes.map(e=>({...e,initiatingVisitSource:restricted})),
    reviews:clinical?c.reviews:c.reviews.map(r=>({...r,summary:restricted,patientGoals:"",treatmentPlan:"",nonresponseAction:"",sourceRecordIds:[]})),
    transitions:clinical?c.transitions:c.transitions.map(t=>({...t,source:restricted,summary:restricted})),
    referrals:clinical?c.referrals:c.referrals.map(r=>({...r,title:"Clinical coordination item",summary:restricted,outcomeEvidence:r.outcomeEvidence?restricted:""})),
    readiness:c.arrangements.filter(a=>a.period===period).flatMap(a=>evaluateServiceArrangement(a,c)),
    policies:c.policies.filter(p=>p.kind==="rulepack"&&["BHI","APCM"].includes(p.program)&&p.status==="published")
      .map(p=>({id:p.id,program:p.program,version:p.version,status:p.status,effectiveFrom:p.effectiveFrom})),
    staff,
  };
}

/** API validation is reused per entity, rather than allowing a different union member's fields. */
export function parseCoordinationEvidence(entity:CoordinationEntity, input:unknown) {
  const raw=input as Record<string,unknown>;
  if(!raw||typeof raw!=="object"||Array.isArray(raw)) throw new AppError(400,"Supply a structured evidence record");
  for(const [key,value] of Object.entries(raw)) {
    if(dateKeys.has(key)&&!(value===null&&["endedOn","initiatingVisitOn","nextReviewOn"].includes(key))&&!isCalendarDay(value))
      throw new AppError(400,`${key} must be a real ISO calendar date`);
    if(instantKeys.has(key)&&!(value===null&&["attemptedAt","completedAt"].includes(key))
      &&(!isIsoInstant(value)||Date.parse(value)>Date.now()+1000))
      throw new AppError(400,`${key} must be a real, non-future recorded time`);
  }
  const parser=SaveCareCoordinationBody.shape.evidence.options[entities.indexOf(entity)]!;
  const parsed=parser.parse(raw) as Record<string,unknown>;
  return Object.fromEntries(Object.entries(parsed).map(([key,value])=>[key,
    dateKeys.has(key)&&value instanceof Date?value.toISOString().slice(0,10):value]));
}

export async function saveCoordinationEvidence(s:Store,actor:Actor,patientId:string,entity:CoordinationEntity,raw:unknown,period:string) {
  if(!entities.includes(entity)) throw new AppError(400,"Unknown care-coordination entity");
  if(entity==="arrangements") authorize(actor,"billing.write");
  else if(entity==="qmb") {
    if(!verifierRoles.has(actor.role)&&!hasPermission(actor,"billing.write")) throw new AppError(403,"Coverage verification requires clinical administration or billing");
  } else if(["qualifications","capabilities","attributions"].includes(entity)) {
    if(!verifierRoles.has(actor.role)) throw new AppError(403,"Clinical administration or the billing practitioner must verify this evidence");
    if(["qualifications","capabilities"].includes(entity)&&actor.role!=="admin"&&actor.locationScopes?.length)
      throw new AppError(403,"Practice-level staffing and capability verification requires access to all locations");
  } else authorize(actor,"clinical.write");
  const patient=await assertPatientAccess(actor,patientId,s);
  validateCoordinationPeriod(period,patient);
  if(entity==="capabilities"||entity==="qualifications") {
    await savePracticeServiceEvidence(s,actor,entity,raw);
    return;
  }
  // Same serialization boundary as billing approval, consent changes and signature actions.
  await s.execute(sql`SELECT pg_advisory_xact_lock(7348202)`);
  const input=parseCoordinationEvidence(entity,raw);
  const previousId=typeof input.id==="string"?input.id:undefined;
  const table=tables[entity], columns=getTableColumns(table);
  const existing=previousId?(await s.select().from(table).where(eq(table.id,previousId)))[0] as Record<string,unknown>|undefined:undefined;
  if(previousId&&!existing) throw new AppError(404,"Evidence record not found");
  if(existing&&"patientId" in existing&&existing.patientId!==patientId) throw new AppError(403,"Evidence belongs to another patient");
  if(existing&&input.expectedVersion!==existing.version) throw new AppError(409,"Evidence changed. Refresh and reopen it before saving");
  if(existing&&entity==="reviews") throw new AppError(409,"Clinical reviews are immutable; add a linked correction, acknowledgement or disposition");
  if(existing&&entity==="arrangements"&&["period","patientId","billingEntity","practitionerId"].some(k=>k!=="patientId"&&input[k]!==existing[k]))
    throw new AppError(409,"Arrangement month, practitioner and entity cannot be reassigned; retain history and create the correct arrangement");
  const rs=await s.select().from(records).where(eq(records.patientId,patientId));
  const locked=(month:string)=>rs.some(r=>r.kind==="billing"&&r.metadata.period===month&&r.metadata.closed===true);
  if(entity==="arrangements"&&locked(String(input.period))) throw new AppError(409,"Reopen the billing period with a reason before changing its payment arrangement");
  if(input.effectiveFrom&&String(input.effectiveUntil)<String(input.effectiveFrom)) throw new AppError(400,"Effective end precedes start");
  if(input.effectiveFrom&&String(input.effectiveFrom)>localDay(new Date().toISOString(),patient.timezone)
    &&["verified","reviewed","verified_qmb","verified_not_qmb"].includes(String(input.status??input.responsibility)))
    throw new AppError(400,"Do not attest future verification as current evidence");
  const staff=await s.select().from(users);
  const checkedStaff=(value:unknown)=>{
    const user=staff.find(u=>u.id===value&&u.status==="active"&&!!staffRoleAt(u,patient.location));
    if(!user||!hasPermission({...actor,role:staffRoleAt(user,patient.location)!},"clinical.read")||["patient","caregiver"].includes(user.role))
      throw new AppError(400,"Choose active clinical staff with access at the patient's home site");
    return user;
  };
  for(const key of ["practitionerId","managerId","consultantId","ownerId","clinicalOwnerId","backupOwnerId","userId","assignedToId"])
    if(input[key]) checkedStaff(input[key]);
  for(const key of ["consentId","carePlanId","responseId"]) if(input[key]) {
    const kind=key==="consentId"?"consents":key==="carePlanId"?"careplans":"responses";
    const record=rs.find(r=>r.id===input[key]&&r.kind===kind);
    if(!record) throw new AppError(400,"Selected clinical evidence has the wrong patient or record type");
  }
  if(entity==="qmb") input.verifiedAt=input.status==="unknown"?null:new Date();
  const c=await loadServiceContext(s,patient);
  if(entity==="attributions"&&input.responsibility==="verified"
    &&c.attributions.some(a=>a.id!==previousId&&a.responsibility==="verified"
      &&a.effectiveFrom<=String(input.effectiveUntil)&&a.effectiveUntil>=String(input.effectiveFrom)))
    throw new AppError(409,"Resolve overlapping primary-care responsibility before verifying another attribution");
  if(entity==="arrangements") {
    if(!c.apcmEnabled&&(input.primaryRoute==="apcm"&&existing?.primaryRoute!=="apcm"
      ||String(input.behavioralRoute).startsWith("apcm_")&&!String(existing?.behavioralRoute).startsWith("apcm_")))
      throw new AppError(409,"APCM is off for this practice. Enable availability in Admin program setup, or choose standalone/none; existing history is retained");
    if(input.period!==period) throw new AppError(400,"Arrangement month must match the selected workspace month");
    if(c.arrangements.some(a=>a.id!==previousId&&a.period===period
      &&(a.billingEntity===input.billingEntity||a.primaryRoute==="apcm"&&input.primaryRoute==="apcm")))
      throw new AppError(409,"This patient already has a monthly choice for this entity or an APCM choice for this month. Edit the existing arrangement.");
    for(const [key,rows] of [["attributionId",c.attributions],["qmbVerificationId",c.qmbEvidence]] as const)
      if(input[key]&&!rows.some(r=>r.id===input[key])) throw new AppError(400,"Selected evidence belongs to another patient");
    for(const [key,program] of [["primaryPolicyId","APCM"],["behavioralPolicyId","BHI"]])
      if(input[key]&&!c.policies.some(p=>p.id===input[key]&&p.kind==="rulepack"&&p.program===program&&p.status==="published"))
        throw new AppError(400,"Choose a published code policy for the matching program");
    if(String(input.behavioralRoute).startsWith("apcm_")&&input.primaryRoute!=="apcm") throw new AppError(400,"Linked behavioral billing requires an APCM primary route");
  }
  if(entity==="episodes") {
    if(input.program==="APCM"&&!existing&&!c.apcmEnabled)
      throw new AppError(409,"APCM is off for this practice. Enable availability in Admin program setup before starting a new APCM episode");
    if(input.endedOn&&String(input.endedOn)>localDay(new Date().toISOString(),patient.timezone))throw new AppError(400,"A recorded discharge cannot be in the future");
    if(input.program==="APCM"&&input.pathway!=="apcm"||input.program==="BHI"&&!["general_bhi","cocm"].includes(String(input.pathway)))
      throw new AppError(400,"Choose a pathway that belongs to the selected program");
    const consent=rs.find(r=>r.id===input.consentId&&r.kind==="consents"&&r.program===input.program&&r.status==="captured");
    if(!consent) throw new AppError(400,"Choose current captured consent for this program");
    const enrollment=rs.find(r=>r.id===input.enrollmentId&&r.kind==="enrollments"&&r.program===input.program);
    if(!enrollment||!["active","paused"].includes(enrollment.status)) throw new AppError(400,"Choose the matching current program enrollment");
    if(consent.metadata.enrollmentId&&consent.metadata.enrollmentId!==enrollment.id) throw new AppError(400,"Consent belongs to another enrollment episode");
    if(input.carePlanId&&!rs.some(r=>r.id===input.carePlanId&&r.kind==="careplans"&&r.program===input.program
      &&(!r.metadata.enrollmentId||r.metadata.enrollmentId===enrollment.id)))
      throw new AppError(400,"Care plan belongs to another program");
    if(rs.some(r=>r.kind==="time"&&r.program===input.program&&r.status==="running")&&input.status!=="active")
      throw new AppError(409,"Stop or discard the running program timer before pausing or discharging");
    if(String(input.startedOn)>localDay(new Date().toISOString(),patient.timezone)) throw new AppError(400,"An actual service episode cannot start in the future");
    if(input.pathway==="cocm"&&!input.consultantId) throw new AppError(400,"Designate the CoCM psychiatric consultant");
    if(input.endedOn&&String(input.endedOn)<String(input.startedOn)) throw new AppError(400,"Episode end precedes start");
    if(input.status==="discharged"&&!input.endedOn) throw new AppError(400,"Record the actual episode discharge date");
    if(input.status!=="discharged"&&input.endedOn) throw new AppError(400,"Only discharged episodes have an end date");
    if(existing&&["program","pathway","startedOn","enrollmentId","practitionerId","billingEntity"].some(k=>input[k]!==existing[k]))
      throw new AppError(409,"Do not rewrite episode identity or practitioner. Discharge and start a new episode with specific consent");
    if(existing?.status==="discharged") throw new AppError(409,"Retain discharged history and start a new episode");
    if(input.previousEpisodeId) {
      const previous=c.episodes.find(e=>e.id===input.previousEpisodeId&&e.program===input.program&&e.status==="discharged");
      if(!previous||!previous.endedOn||previous.endedOn>=String(input.startedOn)) throw new AppError(400,"Choose an earlier discharged episode for this patient and program");
      const priorReviews=c.reviews.filter(r=>r.episodeId===previous.id);
      const lastCare=priorReviews.map(r=>localDay(r.occurredAt.toISOString(),patient.timezone)).sort().at(-1)??previous.endedOn;
      if(input.pathway==="cocm"&&!priorReviews.some(r=>r.kind==="discharge")&&fullMonthsWithoutServices(lastCare,String(input.startedOn))<6)
        throw new AppError(400,"A new CoCM initial episode needs documented clinical discharge or six consecutive complete months without service");
    }
    if(!existing&&input.pathway==="cocm") {
      const latest=c.episodes.filter(e=>e.pathway==="cocm"&&e.status==="discharged")
        .sort((a,b)=>String(b.endedOn).localeCompare(String(a.endedOn)))[0];
      if(latest&&input.previousEpisodeId!==latest.id) throw new AppError(400,"Link the latest prior CoCM episode so restart eligibility can be reviewed");
    }
  }
  const episode=input.episodeId?c.episodes.find(e=>e.id===input.episodeId):undefined;
  if(["reviews","transitions","referrals"].includes(entity)&&!episode) throw new AppError(400,"Choose a service episode belonging to this patient");
  if(entity==="reviews"&&episode) {
    const day=localDay((input.occurredAt as Date).toISOString(),patient.timezone);
    const priorResponse=input.relatedReviewId?c.reviews.find(r=>r.id===input.relatedReviewId&&r.episodeId===episode.id):undefined;
    const closingRetainedWork=(input.kind==="followup"&&completesTreatmentResponse(input,priorResponse))
      ||input.kind==="disposition"&&priorResponse?.kind==="recommendation"&&["accepted","declined"].includes(String(input.outcome))
      ||input.kind==="safety"&&!!priorResponse&&!!safetyRoot(c.reviews,priorResponse.id)&&["acknowledged","resolved","handed_off"].includes(String(input.outcome));
    if(day<episode.startedOn||episode.endedOn&&day>episode.endedOn&&!closingRetainedWork) throw new AppError(400,"Review date is outside this service episode; only linked completion of retained treatment-response, safety or consultant work is allowed after discharge");
    if(["caseload","recommendation"].includes(String(input.kind))&&actor.id!==episode.consultantId) throw new AppError(403,"The designated consultant must author this review");
    if(input.kind==="discharge"&&actor.id!==episode.practitionerId) throw new AppError(403,"The treating practitioner must document clinical discharge");
    if(input.kind==="disposition"&&(actor.id!==episode.practitionerId||!["accepted","declined"].includes(String(input.outcome))))
      throw new AppError(403,"The treating practitioner must record acceptance or decline and rationale");
    const related=input.relatedReviewId?c.reviews.find(r=>r.id===input.relatedReviewId&&r.episodeId===episode.id):undefined;
    if(input.relatedReviewId&&!related) throw new AppError(400,"Linked review belongs to another patient or episode");
    if(input.kind==="disposition"&&related?.kind!=="recommendation") throw new AppError(400,"Select the consultant recommendation being addressed");
    if(related&&(input.occurredAt as Date)<related.occurredAt) throw new AppError(400,"A follow-up cannot precede the review it answers");
    const incident=related?safetyRoot(c.reviews,related.id):undefined;
    if(input.kind==="safety"&&related&&!incident)throw new AppError(400,"Link an existing safety incident, or leave the related review empty for a new incident");
    if(input.kind==="safety"&&!incident&&["acknowledged","resolved","handed_off"].includes(String(input.outcome)))
      throw new AppError(400,"Link the safety incident being acknowledged, resolved or handed off");
    if(incident) {
      const latestCap=c.capabilities.filter(r=>r.scope==="clinical"&&r.billingEntity===episode.billingEntity&&coversDay(r,day))
        .sort((a,b)=>b.updatedAt.getTime()-a.updatedAt.getTime())[0];
      const cap=latestCap?.status==="reviewed"?latestCap:undefined;
      const latestHandoff=c.reviews.filter(r=>r.outcome==="handed_off"&&safetyRoot(c.reviews,r.id)?.id===incident.id)
        .sort((a,b)=>b.occurredAt.getTime()-a.occurredAt.getTime())[0];
      const latestOwnership=c.reviews.filter(r=>safetyRoot(c.reviews,r.id)?.id===incident.id&&r.assignedToId
        &&(r.outcome==="handed_off"||["acknowledged","resolved"].includes(r.outcome)&&r.assignedToId===r.createdBy))
        .sort((a,b)=>b.occurredAt.getTime()-a.occurredAt.getTime()||b.createdAt.getTime()-a.createdAt.getTime())[0];
      const ownerId=latestOwnership?.assignedToId??incident.assignedToId;
      const explicitClaim=!ownerId&&input.assignedToId===actor.id;
      if(actor.id!==ownerId&&actor.id!==cap?.backupOwnerId&&!explicitClaim)
        throw new AppError(403,"Only the assigned safety clinician or named backup may acknowledge, resolve or hand off");
      if(latestHandoff&&["acknowledged","resolved"].includes(String(input.outcome))
        &&(input.occurredAt as Date)<latestHandoff.occurredAt)
        throw new AppError(400,"Acknowledgement or resolution must occur after the latest handoff");
      input.rootSafetyReviewId=incident.id;
      input.rootSafetyResponseId=incident.responseId;
      if(["acknowledged","resolved"].includes(String(input.outcome))) input.assignedToId=actor.id;
      if(input.outcome==="handed_off"&&!input.assignedToId) throw new AppError(400,"Identify the receiving clinician and document handoff");
      if(input.outcome==="handed_off") input.acknowledgementDueAt=serviceSafetyRouting(c,episode.billingEntity,input.occurredAt as Date).acknowledgementDueAt;
    }
    if(input.kind==="assessment"&&(!String(input.patientGoals).trim()||!String(input.treatmentPlan).trim()))
      throw new AppError(400,"Assessment requires patient-defined goals and a treatment plan");
    if(["not_improving","relapse"].includes(String(input.outcome))&&!String(input.nonresponseAction).trim())
      throw new AppError(400,"Document the nonresponse or relapse follow-up action");
    if(["not_improving","relapse"].includes(String(input.outcome))&&(!input.assignedToId||!input.nextReviewOn))
      throw new AppError(400,"Assign the nonresponse/relapse follow-up owner and review date");
    if(["caseload","recommendation"].includes(String(input.kind))&&input.nextReviewOn
      &&String(input.nextReviewOn)>addCalendarDays(day,7)) throw new AppError(400,"CoCM caseload follow-up is due within the weekly review cadence");
    const sourceIds=input.sourceRecordIds as string[];
    if(sourceIds.some(sourceId=>!rs.some(r=>r.id===sourceId))) throw new AppError(400,"Supporting chart records must belong to this patient");
    if(input.responseId&&!rs.some(r=>r.id===input.responseId&&r.kind==="responses"&&r.program===episode.program))
      throw new AppError(400,"Questionnaire result must belong to this program");
    if(input.kind==="monthly_needs"&&monthlyNeedKeys.some(k=>!(k in (input.applicableNeeds as object))))
      throw new AppError(400,"Review every monthly needs category, including missing and not-indicated states");
    if(input.kind==="safety"&&!related) {
      const routing=serviceSafetyRouting(c,episode.billingEntity,input.occurredAt as Date);
      if(!routing.staffed&&input.assignedToId)throw new AppError(400,"Record this incident unassigned because no reviewed staffed route exists, then explicitly claim it with a related acknowledgement");
      input.assignedToId=routing.ownerId;input.acknowledgementDueAt=routing.acknowledgementDueAt;
    }
  }
  if(entity==="transitions") {
    input.dueOn=addCalendarDays(String(input.dischargedOn),7);
    if(String(input.dischargedOn)>localDay(new Date().toISOString(),patient.timezone)) throw new AppError(400,"Discharge is an actual event, not a future appointment");
    for(const key of ["attemptedAt","completedAt"]) if(input[key]&&localDay((input[key] as Date).toISOString(),patient.timezone)<String(input.dischargedOn))
      throw new AppError(400,"Transition contact cannot precede the discharge");
    if(input.followupIndicated==="no"&&String(input.summary).trim().length<20) throw new AppError(400,"Document the clinical reason follow-up is not indicated");
  }
  if(entity==="referrals"&&input.status==="completed"&&(!input.completedAt||String(input.outcomeEvidence).trim().length<10))
    throw new AppError(400,"Record the actual completion time and closed-loop outcome; an assignment alone is not completion");
  delete input.id;delete input.expectedVersion;
  const values={...input,patientId,updatedAt:new Date(),version:Number(existing?.version??0)+1,
    ...(!existing?{id:id(),createdBy:actor.id}: {})};
  const entries=Object.entries(values).filter(([key])=>key in columns);
  const names=columns as Record<string,{name:string}>;
  const parameter=(key:string,value:unknown):SQL=>["sourceRecordIds","applicableNeeds"].includes(key)?sql`${JSON.stringify(value)}::jsonb`:sql`${value}`;
  if(existing) {
    await s.execute(sql`UPDATE ${table} SET ${sql.join(entries.map(([k,v])=>sql`${sql.identifier(names[k]!.name)}=${parameter(k,v)}`),sql`, `)} WHERE id=${previousId} AND version=${existing.version}`);
  } else {
    await s.execute(sql`INSERT INTO ${table} (${sql.join(entries.map(([k])=>sql.identifier(names[k]!.name)),sql`, `)}) VALUES (${sql.join(entries.map(([k,v])=>parameter(k,v)),sql`, `)})`);
  }
  if(entity==="episodes") {
    const enrollment=rs.find(r=>r.id===input.enrollmentId)!;
    const endedAt=input.status==="discharged"?new Date(Math.min(Date.now(),Date.parse(localHourInstant(addCalendarDays(String(input.endedOn),1),0,patient.timezone))-1)).toISOString():undefined;
    await patchRecord(s,enrollment,{status:String(input.status),metadata:{...enrollment.metadata,
      serviceEpisodeId:previousId??values.id,...(endedAt?{endedAt}:{}),cocm:input.pathway==="cocm"}},actor,"link_service_episode");
    if(input.status==="discharged") {
      for(const plan of rs.filter(r=>r.kind==="careplans"&&r.program===input.program&&r.status==="active"
        &&(!r.metadata.enrollmentId||r.metadata.enrollmentId===enrollment.id)))
        await patchRecord(s,plan,{status:"closed",metadata:{...plan.metadata,closedReason:"Clinical service episode discharged",closedAt:new Date().toISOString()}},actor,"close");
      for(const task of rs.filter(r=>r.kind==="tasks"&&r.program===input.program&&r.status==="pending"&&r.metadata.audience!=="staff"))
        await patchRecord(s,task,{status:"cancelled",metadata:{...task.metadata,closedReason:"Clinical service episode discharged"}},actor,"cancel");
    }
  }
  await projectServiceWork(s,actor,patientId,entity,input,String(previousId??values.id),patient.timezone);
  await writeAudit(s,actor,`service_${entity}_${existing?"updated":"created"}`,String(previousId??values.id),patientId,{entity,version:values.version});
}

/** Patient safety responses persist even when the practice has not staffed a route. */
export async function routeBehavioralSafety(s:Store,actor:Actor,response:RecordRow) {
  if(!response.patientId) return;
  const patient=await assertPatientAccess(actor,response.patientId,s);
  const c=await loadServiceContext(s,patient),day=localDay(response.date,patient.timezone);
  const episode=c.episodes.find(e=>e.program==="BHI"&&e.status==="active"&&e.startedOn<=day);
  if(!episode) return; // Existing critical-exception path remains; do not invent an episode.
  const routing=serviceSafetyRouting(c,episode.billingEntity,new Date(response.date));
  const owner=routing.ownerId?(await s.select().from(users).where(and(eq(users.id,routing.ownerId),eq(users.status,"active"))))[0]:undefined;
  const staffed=!!owner&&routing.staffed,deadline=staffed?routing.acknowledgementDueAt:new Date(response.date);
  const reviewId=id();
  await s.insert(serviceReviews).values({id:reviewId,patientId:patient.id,episodeId:episode.id,kind:"safety",
    occurredAt:new Date(response.date),responseId:response.id,summary:staffed?"Positive safety response routed for clinical review; acknowledgement required.":"Positive safety response has NO verified staffed route. Immediate practice follow-up is required; this software is not an emergency response service.",
    assignedToId:staffed?owner!.id:null,acknowledgementDueAt:deadline,
    sourceRecordIds:[response.id],createdBy:actor.id});
  await addRecord(s,"tasks",{patientId:patient.id,program:"BHI",title:staffed?"Acknowledge behavioral safety follow-up":"Urgent: safety response has no staffed route",
    status:"open",severity:"critical",assignee:staffed?owner.name:"Unassigned",
    description:"Use the practice's approved clinical protocol. Console notifications are not a verified pager or external delivery.",
    metadata:{audience:"staff",serviceEpisodeId:episode.id,serviceReviewId:reviewId,assignedUserId:staffed?owner!.id:null,backupUserId:staffed?routing.backupId:null,dueAt:deadline.toISOString()}},actor);
  await writeAudit(s,actor,"behavioral_safety_routed",reviewId,patient.id,{staffed:!!staffed,responseId:response.id});
}
