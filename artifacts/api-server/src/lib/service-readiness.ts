import type {
  monthlyServiceArrangements, primaryCareAttributions, qmbVerifications, serviceCapabilities,
  serviceEpisodes, serviceQualifications, serviceReviews, serviceTransitions, serviceReferrals,
  PatientRow, RecordRow, ProgramPolicyRow,
} from "@workspace/db";
import { RulepackSchema, visitWithinCalendarMonths, type Rulepack } from "./program-policy-schema";
import { evaluateBilling, type BillingInputs } from "./billing-engine";
import { localDay } from "./periods";
import { createHash } from "node:crypto";
import {isCalendarDay} from "./service-dates";
import {apcmCapabilityErrors} from "./service-capabilities";

type Row<T extends { $inferSelect: unknown }> = T["$inferSelect"];
export type ServiceContext = {
  apcmEnabled?: boolean;
  patient: PatientRow;
  arrangements: Row<typeof monthlyServiceArrangements>[];
  attributions: Row<typeof primaryCareAttributions>[];
  qmbEvidence: Row<typeof qmbVerifications>[];
  capabilities: Row<typeof serviceCapabilities>[];
  episodes: Row<typeof serviceEpisodes>[];
  qualifications: Row<typeof serviceQualifications>[];
  reviews: Row<typeof serviceReviews>[];
  transitions: Row<typeof serviceTransitions>[];
  referrals: Row<typeof serviceReferrals>[];
  records: RecordRow[];
  policies: ProgramPolicyRow[];
  eligibleStaffIds: string[];
  now: Date;
};
export type ServiceCodeResult = {
  cpt: string; route: string; arrangementId: string; met: boolean;
  blockers: string[]; sourceIds: string[]; minutes: number; units: number;
  sourceTimeIds: string[]; policyId: string | null; policySnapshot: Rulepack | null;
};
export const monthlyNeedKeys = ["needs_assessment","preventive_services","medication_management","care_plan","transitions","community_coordination","communication"] as const;
export function serviceEvidenceSnapshot(result:Pick<ServiceCodeResult,"sourceIds"|"cpt"|"units"|"minutes">,c:ServiceContext) {
  const ids=new Set(result.sourceIds);
  const apcmRoute=["G0556","G0557","G0558","G0568","G0569","G0570"].includes(result.cpt);
  const rows=[...c.arrangements,...c.attributions,...c.qmbEvidence,...c.capabilities,...c.episodes,...c.qualifications,
    ...c.reviews,...c.transitions,...c.referrals,...c.records,...c.policies].filter(r=>ids.has(r.id)).map(r=>{
      if("kind" in r&&r.kind==="time"&&"metadata" in r) {
        // Locking is billing bookkeeping, not a change to performed clinical work.
        const {updatedAt:_updatedAt,...clinical}=r;
        return {...clinical,metadata:Object.fromEntries(Object.entries(r.metadata).filter(([key])=>!["locked","period"].includes(key)))};
      }
      return r;
    });
  return {cpt:result.cpt,units:result.units,minutes:result.minutes,
    patientContext:{id:c.patient.id,timezone:c.patient.timezone,home:c.patient.location,payer:c.patient.payer,status:c.patient.status,
      ...(apcmRoute?{apcmEnabled:c.apcmEnabled===true}:{})},
    rows:rows.sort((a,b)=>a.id.localeCompare(b.id))};
}
export function serviceEvidenceFingerprint(result:ServiceCodeResult,c:ServiceContext) {
  const canonical=(v:unknown):unknown=>v instanceof Date?v.toISOString():Array.isArray(v)?v.map(canonical):
    v&&typeof v==="object"?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])):v;
  return createHash("sha256").update(JSON.stringify(canonical(serviceEvidenceSnapshot(result,c)))).digest("hex");
}
export const coversDay = (r: {effectiveFrom: string; effectiveUntil: string}, day: string) =>
  r.effectiveFrom <= day && r.effectiveUntil >= day;
export const addCalendarDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0,10);
export function fullMonthsWithoutServices(lastDay: string, restartDay: string) {
  const months = (Number(restartDay.slice(0,4))-Number(lastDay.slice(0,4)))*12
    + Number(restartDay.slice(5,7))-Number(lastDay.slice(5,7))-1;
  return Math.max(0,months);
}
export function safetyRoot(reviews:ServiceContext["reviews"],reviewId:string) {
  let review=reviews.find(r=>r.id===reviewId);
  const visited=new Set<string>();
  while(review?.relatedReviewId&&!visited.has(review.id)) {
    visited.add(review.id);review=reviews.find(r=>r.id===review!.relatedReviewId);
  }
  return review?.kind==="safety"&&!review.relatedReviewId?review:undefined;
}
export function unacknowledgedSafety(reviews:ServiceContext["reviews"],backupId?:string) {
  return reviews.filter(root=>root.kind==="safety"&&!root.relatedReviewId).filter(root=>{
    const followups=reviews.filter(r=>r.relatedReviewId&&safetyRoot(reviews,r.id)?.id===root.id)
      .sort((a,b)=>a.occurredAt.getTime()-b.occurredAt.getTime());
    const handoff=followups.filter(r=>r.outcome==="handed_off").at(-1);
    const owner=handoff?.assignedToId??root.assignedToId;
    return !followups.some(r=>["acknowledged","resolved"].includes(r.outcome)&&r.occurredAt>=(handoff?.occurredAt??root.occurredAt)
      &&(r.createdBy===owner||!handoff&&(r.createdBy===backupId||!root.assignedToId&&r.createdBy===r.assignedToId)));
  });
}
export function arrangementQmbStatus(a:ServiceContext["arrangements"][number],c:ServiceContext) {
  const lastDay=new Date(Date.UTC(Number(a.period.slice(0,4)),Number(a.period.slice(5,7)),0)).toISOString().slice(0,10);
  const day=[lastDay,localDay(c.now.toISOString(),c.patient.timezone)].sort()[0]!;
  return c.qmbEvidence.find(q=>q.id===a.qmbVerificationId&&q.patientId===c.patient.id&&coversDay(q,day)
    &&q.verifiedAt&&q.verifiedAt<=c.now)?.status??"unknown";
}

/** A research-backed, deliberately fail-closed evaluator, with no writes or inferred attestations. */
export function evaluateServiceArrangement(a: Row<typeof monthlyServiceArrangements>, c: ServiceContext): ServiceCodeResult[] {
  const monthStart = `${a.period}-01`;
  const [year,month] = a.period.split("-").map(Number);
  const monthEnd = new Date(Date.UTC(year!,month!,0)).toISOString().slice(0,10);
  const today = localDay(c.now.toISOString(),c.patient.timezone);
  const day = monthEnd < today ? monthEnd : today;
  const signedServiceNote=(r:RecordRow,program:string|null,from:string,until:string)=>{
    const serviceOn=r.metadata.serviceOn,signedAt=Date.parse(String(r.metadata.signedAt??""));
    return r.patientId===c.patient.id&&r.kind==="notes"&&r.program===program&&r.status==="signed"
      &&isCalendarDay(serviceOn)&&serviceOn>=from&&serviceOn<=until
      &&Number.isFinite(signedAt)&&signedAt<=c.now.getTime()
      &&localDay(new Date(signedAt).toISOString(),c.patient.timezone)>=serviceOn;
  };
  const sources = new Set<string>([a.id]);
  const common: string[] = [];
  const primary: string[] = [];
  const behavioral: string[] = [];
  if (monthStart > today) common.push("Future months cannot establish performed service evidence");
  if (c.patient.status !== "active") common.push("Patient is not active");
  if (a.payer !== "Traditional Medicare") common.push("This payer has no approved service policy in this implementation");
  if(a.payerEvidence.trim().length<20) common.push("Traditional Medicare coverage for this month needs an actual verification source; no eligibility feed is connected");
  if(c.patient.payer.trim()&&!/^(traditional medicare|medicare(?: part b)?)$/i.test(c.patient.payer.trim()))
    common.push("The patient payer record does not match Traditional Medicare; reconcile coverage before using this policy");
  if(!c.eligibleStaffIds.includes(a.practitionerId)) common.push("The responsible practitioner must be active with clinical access at the patient's site");
  const capabilities = c.capabilities.filter(r=>r.scope==="clinical"&&r.billingEntity===a.billingEntity&&coversDay(r,day))
    .sort((x,y)=>y.updatedAt.getTime()-x.updatedAt.getTime());
  const capability=capabilities[0];
  if (!capability || capability.status!=="reviewed") common.push("Current reviewed practice capabilities and staffed safety coverage are required");
  else {
    sources.add(capability.id);
    if (capability.policyApproval!=="approved") common.push("Clinical and coding approval is pending; synthetic-only review does not activate billing");
    if([capability.safetyProtocol,capability.staffingEvidence,capability.policySource].some(value=>value.trim().length<10))
      common.push("Document actual shared safety, staffing and clinical/coding policy evidence");
    if(![capability.clinicalOwnerId,capability.backupOwnerId].every(id=>c.eligibleStaffIds.includes(id)))
      common.push("Safety coverage needs an active clinical owner and backup at this site");
  }
  const qualify=(userId:string|null,kind:Row<typeof serviceQualifications>["kind"],onDay=day)=>{
    const proof=c.qualifications.filter(q=>q.userId===userId&&q.kind===kind&&coversDay(q,onDay))
      .sort((a,b)=>b.updatedAt.getTime()-a.updatedAt.getTime())[0];
    if(proof) sources.add(proof.id);
    return proof?.status==="verified"&&!!userId&&c.eligibleStaffIds.includes(userId);
  };
  const episode=(program:"BHI"|"APCM")=>{
    const matches=c.episodes.filter(e=>e.program===program&&e.billingEntity===a.billingEntity
      &&e.practitionerId===a.practitionerId&&e.startedOn<=day&&(!e.endedOn||e.endedOn>=monthStart));
    const e=matches.sort((x,y)=>y.startedOn.localeCompare(x.startedOn))[0];
    if(e) sources.add(e.id);
    return e;
  };
  const apcm=episode("APCM"),bhi=episode("BHI");
  const episodeEvidence=(e:ReturnType<typeof episode>,errors:string[])=>{
    if(!e) { errors.push("A matching service episode and billing practitioner are required");return []; }
    if(!c.eligibleStaffIds.includes(e.managerId)) errors.push("The designated care manager is inactive or lacks clinical access at this site");
    const enrollment=c.records.find(r=>r.id===e.enrollmentId&&r.kind==="enrollments"&&r.program===e.program&&r.patientId===c.patient.id);
    if(!enrollment) errors.push("The service episode has no matching clinical enrollment");
    else sources.add(enrollment.id);
    const consent=c.records.find(r=>r.id===e.consentId&&r.kind==="consents"&&r.program===e.program
      &&r.patientId===c.patient.id&&r.status==="captured"&&localDay(r.date,c.patient.timezone)<=day&&Date.parse(r.date)<=c.now.getTime());
    if(!consent) errors.push("Current program-specific consent is missing or withdrawn");
    else {
      sources.add(consent.id);
      if(String(consent.metadata.billingProviderId??"")!==e.practitionerId
        ||consent.metadata.enrollmentId&&consent.metadata.enrollmentId!==e.enrollmentId)
        errors.push("Consent must identify the current treating/billing practitioner");
      if(e.program==="APCM"&&consent.metadata.apcmNoticesExplained!==true)
        errors.push("APCM consent must explain one provider per month, withdrawal and possible cost sharing");
      if(e.program==="BHI"&&(consent.metadata.specialistConsultationExplained!==true||consent.metadata.costSharingExplained!==true))
        errors.push("BHI consent must document specialist consultation permission and possible cost sharing");
    }
    const plan=c.records.find(r=>r.id===e.carePlanId&&r.patientId===c.patient.id&&r.program===e.program
      &&r.kind==="careplans"&&["active","superseded","closed"].includes(r.status)&&!!r.metadata.signedAt
      &&localDay(String(r.metadata.signedAt),c.patient.timezone)<=day&&Date.parse(String(r.metadata.signedAt))<=c.now.getTime());
    if(!plan) errors.push("An explicitly linked signed program care plan is required");
    else sources.add(plan.id);
    const visitMonth=e.initiatingVisitBasis==="visit_within_3_years"?36:
      e.initiatingVisitBasis==="management_within_1_year"?12:null;
    const visitValid=e.initiatingVisitBasis!=="unverified"&&!!e.initiatingVisitOn
      &&e.initiatingVisitOn<=e.startedOn&&e.initiatingVisitSource.trim().length>=10
      &&(visitMonth===null||visitWithinCalendarMonths(e.initiatingVisitOn,e.startedOn,visitMonth));
    if(!visitValid) errors.push("A qualifying initiating visit or source-supported permitted exception is required");
    if(e.program==="BHI"&&["visit_within_3_years","management_within_1_year"].includes(e.initiatingVisitBasis))
      errors.push("APCM initiating-visit exceptions cannot be reused for standalone BHI");
    const reviews=c.reviews.filter(r=>r.episodeId===e.id&&localDay(r.occurredAt.toISOString(),c.patient.timezone)>=e.startedOn
      &&localDay(r.occurredAt.toISOString(),c.patient.timezone)<=day
      &&(!e.endedOn||localDay(r.occurredAt.toISOString(),c.patient.timezone)<=e.endedOn)&&r.occurredAt<=c.now);
    const monthly=reviews.filter(r=>localDay(r.occurredAt.toISOString(),c.patient.timezone).startsWith(a.period));
    for(const r of monthly) {sources.add(r.id);r.sourceRecordIds.forEach(id=>sources.add(id));}
    const unresolved=unacknowledgedSafety(reviews,capability?.backupOwnerId);
    if(unresolved.length) errors.push("A safety response has not been acknowledged or handed off to the staffed clinical route");
    return monthly;
  };
  let apcmMonthly: Row<typeof serviceReviews>[]=[];
  if(a.primaryRoute==="apcm") {
    if(c.apcmEnabled!==true)primary.push("APCM is off for this practice; enable availability in Admin program setup. Other programs keep their own eligibility rules");
    const apcmCap=c.capabilities.filter(r=>r.scope==="apcm"&&r.billingEntity===a.billingEntity&&coversDay(r,day))
      .sort((x,y)=>y.updatedAt.getTime()-x.updatedAt.getTime())[0];
    primary.push(...apcmCapabilityErrors(apcmCap));
    if(apcmCap)sources.add(apcmCap.id);
    if(apcmCap&&![apcmCap.clinicalOwnerId,apcmCap.backupOwnerId].every(id=>c.eligibleStaffIds.includes(id)))
      primary.push("APCM capability ownership requires active clinical access at this patient's site");
    apcmMonthly=episodeEvidence(apcm,primary);
    const attribution=c.attributions.find(r=>r.id===a.attributionId&&r.practitionerId===a.practitionerId
      &&r.billingEntity===a.billingEntity&&coversDay(r,day));
    if(!attribution||attribution.responsibility!=="verified"||attribution.externalConflict!=="none")
      primary.push("Verified responsibility for all primary care and resolved external attribution are required");
    else {
      sources.add(attribution.id);
      if(attribution.billingHome!==c.patient.location) primary.push("The recorded primary-care billing home must match the patient's stable home site");
    }
    if(!qualify(a.practitionerId,"primary_care")) primary.push("Verified primary-care practitioner scope is required");
    if(a.tier==="unverified"||a.qualifyingConditions===null) primary.push("Clinically reviewed complexity and tier are unverified");
    if(a.qualifyingConditions!==null&&a.qualifyingConditions>0&&a.conditionEvidence.trim().length<20)
      primary.push("Qualifying condition duration and risk rationale are required");
    if(a.tier==="zero_or_one"&&Number(a.qualifyingConditions)>1||["two_plus","qmb_two_plus"].includes(a.tier)&&Number(a.qualifyingConditions)<2)
      primary.push("Selected tier does not match the reviewed qualifying condition count");
    const qmb=c.qmbEvidence.find(q=>q.id===a.qmbVerificationId&&coversDay(q,day)&&q.verifiedAt&&q.verifiedAt<=c.now);
    if(a.tier==="qmb_two_plus"&&qmb?.status!=="verified_qmb") primary.push("G0558 requires current verified QMB coverage; unknown or expired evidence is not sufficient");
    if(qmb) sources.add(qmb.id);
    const needs=apcmMonthly.filter(r=>r.kind==="monthly_needs").sort((x,y)=>y.occurredAt.getTime()-x.occurredAt.getTime())[0];
    if(!needs||monthlyNeedKeys.some(k=>!["provided","not_indicated"].includes(needs.applicableNeeds[k]??"missing")))
      primary.push("Review individual monthly needs and document provided or clinically not-indicated services");
    if(needs) for(const k of monthlyNeedKeys) if(needs.applicableNeeds[k]==="provided"&&!needs.sourceRecordIds.length)
      primary.push("Performed monthly services require linked source records, not only a checklist");
    if(needs)for(const key of monthlyNeedKeys.filter(k=>needs.applicableNeeds[k]==="provided"))
      if(!needs.sourceRecordIds.some(id=>c.records.some(r=>{
        if(r.id!==id||r.patientId!==c.patient.id||(r.program!=="APCM"&&r.program!==null))return false;
        if(signedServiceNote(r,r.program,monthStart,day))return true;
        const signedAt=Date.parse(String(r.metadata.signedAt??""));
        return key==="care_plan"&&r.kind==="careplans"&&["active","superseded","closed"].includes(r.status)
          &&Number.isFinite(signedAt)&&signedAt<=c.now.getTime()
          &&localDay(new Date(signedAt).toISOString(),c.patient.timezone)>=monthStart
          &&localDay(new Date(signedAt).toISOString(),c.patient.timezone)<=day;
      })))primary.push(`Link actual signed, service-dated clinical evidence for provided ${key.replaceAll("_"," ")}; later care or an open task is not evidence of this month's service`);
    const overdue=c.transitions.filter(t=>t.episodeId===apcm?.id&&t.followupIndicated!=="no"&&t.dueOn<=day&&!t.completedAt);
    if(overdue.length) primary.push("Review indicated/unknown transition follow-up overdue within seven calendar days; attempts are not completed contact");
    if(c.referrals.some(r=>r.episodeId===apcm?.id&&r.dueOn<day&&["open","acknowledged"].includes(r.status)))
      primary.push("Overdue preventive, medication, referral or continuity work needs clinical review");
    if(c.arrangements.some(x=>x.id!==a.id&&x.period===a.period&&x.primaryRoute==="apcm"))
      primary.push("Another APCM attribution exists for this patient and month");
  }
  const primarySources=[...sources,...c.transitions.filter(t=>t.episodeId===apcm?.id).map(t=>t.id),
    ...c.referrals.filter(t=>t.episodeId===apcm?.id).map(t=>t.id)];
  let bhiMonthly: Row<typeof serviceReviews>[]=[];
  let bhiInstrumentKeys:string[]=[];
  let hasAssessment=false;
  const cocm=a.behavioralRoute.includes("cocm");
  if(a.behavioralRoute!=="none") {
    bhiMonthly=episodeEvidence(bhi,behavioral);
    if(!bhi||bhi.pathway!==(cocm?"cocm":"general_bhi")) behavioral.push("Behavioral payment route does not match the clinical pathway");
    if(a.behavioralRoute.startsWith("apcm_")&&a.primaryRoute!=="apcm")
      behavioral.push("APCM-linked behavioral services require the same practitioner's same-month eligible APCM base");
    if(bhi) {
      if(cocm&&!qualify(bhi.managerId,"behavioral_manager")) behavioral.push("Designated CoCM behavioral manager training and scope are unverified");
      if(cocm&&!qualify(bhi.consultantId,"psychiatric_prescriber")) behavioral.push("A psychiatry-trained consultant qualified to prescribe the full range of medications is required");
      if(a.behavioralRoute==="g0323"&&!qualify(bhi.practitionerId,"g0323_professional")) behavioral.push("G0323 professional eligibility and personally furnished scope are unverified");
      const assessment=c.reviews.filter(r=>r.episodeId===bhi.id&&r.kind==="assessment"&&r.occurredAt<=c.now
        &&localDay(r.occurredAt.toISOString(),c.patient.timezone)>=bhi.startedOn
        &&localDay(r.occurredAt.toISOString(),c.patient.timezone)<=day
        &&(!bhi.endedOn||localDay(r.occurredAt.toISOString(),c.patient.timezone)<=bhi.endedOn))
        .sort((x,y)=>y.occurredAt.getTime()-x.occurredAt.getTime()||y.createdAt.getTime()-x.createdAt.getTime())[0];
      if(!assessment?.patientGoals.trim()||!assessment?.treatmentPlan.trim()) behavioral.push("An episode-linked structured assessment, patient goals and treatment plan are required");
      if(assessment) {
        sources.add(assessment.id);hasAssessment=true;
        const assessmentDay=localDay(assessment.occurredAt.toISOString(),c.patient.timezone);
        if(!assessment.sourceRecordIds.some(id=>c.records.some(r=>r.id===id&&signedServiceNote(r,"BHI",assessmentDay,assessmentDay)
          &&(!r.metadata.enrollmentId||r.metadata.enrollmentId===bhi.enrollmentId)
          &&(!r.metadata.serviceEpisodeId||r.metadata.serviceEpisodeId===bhi.id))))
          behavioral.push("Link a signed BHI assessment note for the actual assessment service date and matching episode; a score alone is not a diagnosis. Later documentation can describe earlier care, not create it.");
      }
      const responses=c.records.filter(r=>r.patientId===c.patient.id&&r.program==="BHI"&&r.kind==="responses"
        &&localDay(r.date,c.patient.timezone).startsWith(a.period)&&localDay(r.date,c.patient.timezone)>=bhi.startedOn
        &&localDay(r.date,c.patient.timezone)<=day&&Date.parse(r.date)<=c.now.getTime()
        &&["phq9","gad7"].includes(String(r.metadata.instrument))&&r.metadata.nonValidatedDemo!==true
        &&!!(r.metadata.instrumentSnapshot as Record<string,unknown>|undefined)?.reviewedById
        &&typeof r.metadata.instrumentContentHash==="string");
      // Review linkage prevents a response from an old episode establishing current monitoring.
      const linked=responses.filter(r=>bhiMonthly.some(review=>review.responseId===r.id));
      bhiInstrumentKeys=[...new Set(linked.map(r=>String(r.metadata.instrument)))];
      if(!linked.length) behavioral.push("Current reviewed instrument results must be linked to this episode's assessment/follow-up");
      linked.forEach(r=>sources.add(r.id));
      if(!bhiMonthly.some(r=>["followup","assessment","intervention"].includes(r.kind))) behavioral.push("Current behavioral monitoring, treatment coordination or intervention evidence is missing");
      if(bhiMonthly.some(r=>["not_improving","relapse"].includes(r.outcome)&&!r.nonresponseAction.trim())) behavioral.push("Nonresponse or relapse requires a documented follow-up action");
      if(cocm) {
        const consultantReviews=bhiMonthly.filter(r=>["caseload","recommendation"].includes(r.kind)&&r.createdBy===bhi.consultantId
          &&qualify(bhi.consultantId,"psychiatric_prescriber",localDay(r.occurredAt.toISOString(),c.patient.timezone)));
        if(!consultantReviews.length) behavioral.push("A current consultant-authored case review/recommendation is required");
        if(!bhiMonthly.some(r=>r.kind==="intervention")) behavioral.push("Document the episode's brief evidence-based intervention");
        for(const r of consultantReviews.filter(x=>x.kind==="recommendation"))
          if(!bhiMonthly.some(d=>d.kind==="disposition"&&d.relatedReviewId===r.id&&d.createdBy===bhi.practitionerId))
            behavioral.push("Treating-practitioner disposition of the consultant recommendation is missing");
        // Weekly cadence is evaluated from actual review dates, never a name-only enrollment flag.
        const last=consultantReviews.sort((x,y)=>y.occurredAt.getTime()-x.occurredAt.getTime())[0];
        if(!last||addCalendarDays(localDay(last.occurredAt.toISOString(),c.patient.timezone),7)<day)
          behavioral.push("Weekly consultant caseload review is overdue");
        const cadence=[bhi.startedOn>monthStart?bhi.startedOn:monthStart,...consultantReviews
          .map(r=>localDay(r.occurredAt.toISOString(),c.patient.timezone)).sort(),day];
        if(cadence.some((date,i)=>i>0&&date>addCalendarDays(cadence[i-1]!,7)))
          behavioral.push("The episode's weekly caseload review history has a gap requiring review");
      }
    }
  }
  const choosePolicy=(policyId:string|null,program:string,errors:string[])=>{
    const row=c.policies.find(p=>p.id===policyId&&p.kind==="rulepack"&&p.program===program&&p.status==="published"
      &&!!p.reviewedAt&&!!p.reviewedBy&&p.effectiveFrom<=monthStart
      &&(!p.payer||p.payer==="Traditional Medicare"));
    const parsed=RulepackSchema.safeParse(row?.body);
    if(!row||!parsed.success) {errors.push("Select an effective published and clinically reviewed code policy");return null;}
    const proof=parsed.data.coding_review;
    if(!proof||proof.effective_until<day||!proof.unit_limits_reviewed||!proof.professional_scope_reviewed)
      errors.push("Effective coding convention, professional scope and unit-limit review are required");
    if(program==="APCM"&&proof?.time_convention!=="not_time_based")
      errors.push("APCM policy must explicitly use non-time service evidence");
    if(program==="BHI"&&!a.behavioralRoute.startsWith("apcm_")&&proof?.time_convention==="not_time_based")
      errors.push("Standalone behavioral codes require reviewed time-reporting conventions");
    sources.add(row.id);
    return parsed.data;
  };
  const primaryPolicy=a.primaryRoute==="apcm"?choosePolicy(a.primaryPolicyId,"APCM",primary):null;
  const behavioralPolicy=a.behavioralRoute!=="none"?choosePolicy(a.behavioralPolicyId,"BHI",behavioral):null;
  const result:ServiceCodeResult[]=[];
  const push=(cpt:string,route:string,errors:string[],policy:Rulepack|null,minutes=0,units=1,timeIds:string[]=[])=>{
    const rule=policy?.codes.find(r=>r.cpt===cpt);
    const blockers=[...common,...errors];
    if(!rule||rule.disabled) blockers.push("Code is absent or disabled in the selected reviewed policy");
    if(["G0568","G0569","G0570"].includes(cpt)&&a.period<"2026-01") blockers.push("APCM behavioral add-ons are effective January 1, 2026");
    if(["G0556","G0557","G0558"].includes(cpt)&&a.period<"2025-01") blockers.push("APCM codes are effective January 1, 2025");
    result.push({cpt,route,arrangementId:a.id,met:!blockers.length,blockers:[...new Set(blockers)],
      sourceIds:[...new Set([...(route==="apcm"?primarySources:sources),...(route==="apcm"&&a.primaryPolicyId?[a.primaryPolicyId]:[]),
        ...(a.qmbVerificationId?[a.qmbVerificationId]:[]),...timeIds])],minutes,units:blockers.length?0:units,sourceTimeIds:timeIds,
      policyId:route==="apcm"?a.primaryPolicyId:a.behavioralPolicyId,policySnapshot:policy});
  };
  if(a.primaryRoute==="apcm") push(a.tier==="qmb_two_plus"?"G0558":a.tier==="two_plus"?"G0557":"G0556","apcm",primary,primaryPolicy);
  if(a.behavioralRoute.startsWith("apcm_")) {
    const parent=result.find(r=>r.route==="apcm");
    if(!parent?.met) behavioral.push("The required same-month APCM parent is not eligible");
    push(cocm?(bhi?.startedOn.startsWith(a.period)?"G0568":"G0569"):"G0570",a.behavioralRoute,behavioral,behavioralPolicy);
  } else if(a.behavioralRoute!=="none") {
    const capturedConsent=c.records.find(r=>r.id===bhi?.consentId&&r.status==="captured");
    const consentAt=Date.parse(String(capturedConsent?.metadata.capturedAt??capturedConsent?.date??""));
    const time=c.records.filter(r=>r.patientId===c.patient.id&&r.program==="BHI"&&r.kind==="time"&&r.status==="committed"
      &&Number.isFinite(r.value)&&r.value>0&&localDay(r.date,c.patient.timezone).startsWith(a.period)
      &&!!bhi&&localDay(r.date,c.patient.timezone)>=bhi.startedOn&&(!bhi.endedOn||localDay(r.date,c.patient.timezone)<=bhi.endedOn)
      &&localDay(r.date,c.patient.timezone)<=day&&Date.parse(r.date)<=c.now.getTime()
      &&(a.behavioralRoute==="g0323"?r.createdBy===a.practitionerId:cocm?r.createdBy===bhi.managerId:true)
      &&r.metadata.enrollmentId===bhi.enrollmentId
      &&behavioralPolicy?.time_rules.activities.includes(String(r.metadata.activity))
      &&[...behavioralPolicy.time_rules.counts_for_management.clinical_staff_general_supervision,...behavioralPolicy.time_rules.counts_for_management.practitioner_only].includes(String(r.metadata.credential)))
      .filter(r=>{
        const start=Date.parse(String(r.metadata.startedAt)),end=Date.parse(String(r.metadata.endedAt));
        return Number.isFinite(start)&&Number.isFinite(end)&&end>start&&end<=c.now.getTime()&&start>=consentAt
          &&localDay(new Date(start).toISOString(),c.patient.timezone).startsWith(a.period)
          &&localDay(new Date(end-1).toISOString(),c.patient.timezone).startsWith(a.period)
          &&Math.abs(r.value-(end-start)/60000)<0.000001;
      });
    const minutes=time.reduce((n,r)=>n+r.value,0);
    const inputs:BillingInputs={program:"BHI",minutes,practitionerMinutes:minutes,deviceDays:0,liveInteractions:0,
      consent:!!bhi&&c.records.some(r=>r.id===bhi.consentId&&r.status==="captured"),activePlan:!!bhi&&c.records.some(r=>r.id===bhi.carePlanId&&!!r.metadata.signedAt),setup:false,
      conditionCount:c.patient.conditions.length,assessment:hasAssessment,scoreInPeriod:bhiInstrumentKeys.length>0,
      instrumentsInPeriod:bhiInstrumentKeys,cocm,initialMonth:!!bhi?.startedOn.startsWith(a.period),
      hasConsultant:!!bhi?.consultantId&&qualify(bhi.consultantId,"psychiatric_prescriber"),complexity:false};
    const evaluated=behavioralPolicy?evaluateBilling(inputs,behavioralPolicy):[];
    const targets=a.behavioralRoute==="g0323"?["G0323"]:cocm?["99492","99493","99494","G2214"]:["99484"];
    for(const cpt of targets) {
      const ev=evaluated.find(r=>r.cpt===cpt);
      push(cpt,a.behavioralRoute,[...behavioral,...(ev?.blockers??["An approved time-based code policy is required"])],behavioralPolicy,minutes,ev?.units??0,time.map(t=>t.id));
    }
  }
  return result;
}
