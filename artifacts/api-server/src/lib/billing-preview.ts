import {and,desc,eq,sql} from "drizzle-orm";
import {records,type RecordRow} from "@workspace/db";
import type {PatientBillingPreview,BillingPreviewEvidence} from "@workspace/api-zod";
import {authorize,assertPatientAccess} from "./access";
import {type Actor,type Store} from "./store";
import {clinicalRecord} from "./datasets";
import {AppError} from "./errors";
import {policyCatalog} from "./program-policies";
import {evaluateBillingRecords,validatePeriod} from "./billing";
import {loadServiceContext} from "./care-coordination";
import {BILLING_SAFEGUARDS_VERSION} from "./billing-safeguards";
import type {ServiceContext} from "./service-readiness";

const sourceLabels:Record<string,string>={
  sourceTimeIds:"Eligible time in this code's minutes bucket",
  sourceObservationIds:"Counted monitoring evidence",
  sourceSupplyIds:"Counted supply-window monitoring evidence",
  sourceInteractionIds:"Completed live two-way contact evidence",
  sourceResponseIds:"Scored-response evidence",
  sourceEnrollmentIds:"Enrollment episode",
  sourcePlanIds:"Signed care-plan evidence",
  sourceConsentIds:"Documented consent evidence",
  sourceDeviceIds:"Monitoring setup/device evidence",
};
const strings=(value:unknown):string[]=>Array.isArray(value)?value.filter((s):s is string=>typeof s==="string"):[];
const number=(value:unknown)=>typeof value==="number"&&Number.isFinite(value)?value:0;
const text=(value:unknown)=>typeof value==="string"?value:"";

/** Projection never returns the unscoped chart, policy body, arbitrary metadata or billing peers. */
export function billingPreviewEvidence(line:RecordRow,rs:RecordRow[],context?:ServiceContext):BillingPreviewEvidence[] {
  const evidence=new Map<string,BillingPreviewEvidence>();
  const add=(id:string,disposition:"counted"|"excluded",reason:string)=>{
    const source=rs.find(r=>r.id===id&&r.patientId===line.patientId);
    const prior=evidence.get(id);
    if(prior){if(!prior.reason.includes(reason))prior.reason+=`; ${reason}`;return;}
    evidence.set(id,{id,kind:source?.kind??"unavailable",title:source?.title??"Source unavailable in this patient's current chart",
      date:source?.date??null,value:source&&["time","observations","responses"].includes(source.kind)?number(source.value):null,unit:source?.unit??"",
      disposition,reason,available:!!source});
  };
  for(const [key,label] of Object.entries(sourceLabels))for(const id of strings(line.metadata[key]))add(id,"counted",label);
  if(context) {
    const referenced=new Set(strings(line.metadata.sourceServiceIds));
    const addService=(id:string,kind:string,title:string,date:Date|string)=>{
      if(referenced.has(id))evidence.set(id,{id,kind,title,date:date instanceof Date?date.toISOString():date,value:null,unit:"",
        disposition:"referenced",reason:"Referenced by the monthly service checks. Not proof of performed care, verified eligibility or billing approval.",available:true});
    };
    context.arrangements.forEach(r=>addService(r.id,"monthly_choice",`${r.period} payment choice · ${r.primaryRoute} / ${r.behavioralRoute} · tier ${r.tier}`,r.updatedAt));
    context.attributions.forEach(r=>addService(r.id,"attribution",`Primary-care responsibility · ${r.responsibility} · conflict ${r.externalConflict}`,r.updatedAt));
    context.qmbEvidence.forEach(r=>addService(r.id,"qmb",`QMB source · ${r.status} · effective ${r.effectiveFrom}–${r.effectiveUntil}`,r.verifiedAt??r.updatedAt));
    context.capabilities.forEach(r=>addService(r.id,"capability",`Practice capability · ${r.status} · approval ${r.policyApproval}`,r.updatedAt));
    context.episodes.forEach(r=>addService(r.id,"clinical_episode",`${r.program} ${r.pathway} episode · ${r.status}`,r.startedOn));
    context.qualifications.forEach(r=>addService(r.id,"qualification",`Professional scope · ${r.kind} · ${r.status}`,r.updatedAt));
    context.reviews.forEach(r=>addService(r.id,"clinical_review",`Human-authored ${r.kind.replaceAll("_"," ")} · source version ${r.version}`,r.occurredAt));
    context.transitions.forEach(r=>addService(r.id,"transition",`Transition · follow-up ${r.followupIndicated} · ${r.completedAt?"completed contact recorded":"contact not completed"}`,r.dischargedOn));
    context.referrals.forEach(r=>addService(r.id,"care_followup",`Referral/care gap · ${r.kind} · ${r.status}`,r.completedAt??r.updatedAt));
    context.policies.forEach(r=>addService(r.id,"policy",`${r.program} policy v${r.version} · ${r.status}`,r.effectiveFrom));
  }
  const excluded=line.metadata.excludedTime;
  if(Array.isArray(excluded))for(const entry of excluded)if(entry&&typeof entry==="object"&&typeof entry.id==="string")add(entry.id,"excluded",text(entry.reason)||"Not counted by this code");
  return [...evidence.values()];
}

/** Must be called in a read-only transaction by the HTTP route. No persistence or audit writes. */
export async function previewPatientBilling(s:Store,actor:Actor,patientId:string,requestedPeriod:string,at=new Date()):Promise<PatientBillingPreview> {
  authorize(actor,"billing.read");
  const p=await assertPatientAccess(actor,patientId,s);
  if(p.dataset!=="clinical")throw new AppError(404,"Clinical patient not found");
  const period=validatePeriod(requestedPeriod);
  const rs=await s.select().from(records).where(and(clinicalRecord,eq(records.patientId,p.id))).orderBy(desc(records.date));
  const policies=await policyCatalog(s);
  const closed=await s.select({id:records.id}).from(records).where(and(clinicalRecord,eq(records.kind,"billing"),
    sql`${records.metadata}->>'period'=${period}`,sql`${records.metadata}->>'closed'='true'`)).limit(1);
  const context=await loadServiceContext(s,p);
  const lines=evaluateBillingRecords(rs,[p],policies,period,at,[context]);
  return {
    previewOnly:true,generatedAt:at.toISOString(),patientId:p.id,patientName:`${p.firstName} ${p.lastName}`,mrn:p.mrn,period,
    savedPeriodClosed:closed.length>0,
    lines:lines.map(line=>{
      const m=line.metadata,saved=rs.find(r=>r.kind==="billing"&&r.id===line.id);
      const w=m.supplyWindow&&typeof m.supplyWindow==="object"?m.supplyWindow as Record<string,unknown>:null;
      return {
        key:line.id,program:line.program??"",cpt:text(m.cpt),
        status:line.status==="approved"?"approved_history":m.met===true&&line.status==="candidate"?"requirements_met":"blocked",
        units:number(m.units),minutes:number(m.minutes),deviceDays:number(m.deviceDays),
        periodKind:text(m.periodKind)||"calendar_month",
        supplyWindow:w?{startDay:text(w.startDay),endDayExclusive:text(w.endDayExclusive),complete:w.complete===true}:null,
        location:text(m.location),payer:text(m.payer),billingProvider:text(m.billingProvider),
        policy:{id:text(m.rulepackId),version:text(m.rulepackVersion),hash:text(m.rulepackHash),
          payerPolicyId:typeof m.payerPolicyId==="string"?m.payerPolicyId:null,payerVersion:typeof m.payerPolicyVersion==="string"?m.payerPolicyVersion:null,safeguardsVersion:text(m.safeguardsVersion)},
        blockers:strings(m.blockers),evidence:billingPreviewEvidence(line,rs,context),
        savedRecordId:saved?.id??null,savedStatus:saved?.status??null,savedClosed:saved?.metadata.closed===true,
        savedSafeguardsCurrent:saved?.metadata.safeguardsVersion===BILLING_SAFEGUARDS_VERSION,
      };
    }),
  };
}
