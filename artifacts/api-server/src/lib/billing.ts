import { eq } from "drizzle-orm";
import { records, patients, serviceMonthlyEvidence, type RecordRow, type PatientRow, type ProgramPolicyRow } from "@workspace/db";
import { allRecords, addRecord, patchRecord, now, id, type Store, type Actor } from "./store";
import { evaluateBilling,type BillingInputs } from "./billing-engine";
import { AppError } from "./errors";
import { rollingSupplyWindow, localDay, countDeviceDays } from "./periods";
import { localHourInstant } from "./task-schedules";
import {policyCatalog,selectRulepack,bundledPolicyId,policyHash} from "./program-policies";
import {isCountedMonitoring} from "./counted-monitoring";
import {timeEvidence} from "./time-evidence";
import {BILLING_SAFEGUARDS_VERSION,billingConflictErrors,billingApprovalErrors} from "./billing-safeguards";
import {enrollmentEvidence} from "./enrollment-evidence";
import {loadServiceContext,loadServiceContexts} from "./care-coordination";
import {evaluateServiceArrangement,serviceEvidenceFingerprint,serviceEvidenceSnapshot,arrangementQmbStatus,type ServiceContext} from "./service-readiness";

export const billingPeriod=()=>now().slice(0,7);
export function validatePeriod(value:unknown) {
  const period=value===undefined?billingPeriod():String(value);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||period<"2000-01"||period>localDay(now(),"Pacific/Kiritimati").slice(0,7)) throw new AppError(400,"Choose a valid current or historical month");
  return period;
}
export async function assertBillingApprovalSafety(s:Store,lines:Awaited<ReturnType<typeof allRecords>>) {
  const peers=await allRecords(s,"billing");
  for(const line of lines) {
    const errors=billingApprovalErrors(line,peers);
    if(["G0568","G0569","G0570"].includes(String(line.metadata.cpt))
      &&!peers.some(p=>p.patientId===line.patientId&&p.metadata.period===line.metadata.period
        &&p.metadata.billingProviderId===line.metadata.billingProviderId&&["G0556","G0557","G0558"].includes(String(p.metadata.cpt))
        &&(p.status==="approved"||lines.some(chosen=>chosen.id===p.id)&&p.status==="candidate"&&p.metadata.met===true)))
      errors.push("Approve the eligible APCM parent first or in this same review batch");
    if(line.metadata.arrangementId&&line.patientId) {
      const patient=(await s.select().from(patients).where(eq(patients.id,line.patientId)))[0];
      if(!patient) throw new AppError(409,"Billing patient is unavailable");
      const context=await loadServiceContext(s,patient);
      const arrangement=context.arrangements.find(a=>a.id===line.metadata.arrangementId);
      const current=arrangement?evaluateServiceArrangement(arrangement,context).find(r=>r.cpt===line.metadata.cpt):undefined;
      if(!current?.met) errors.push(...(current?.blockers??["Monthly service evidence is no longer available"]));
      else if(serviceEvidenceFingerprint(current,context)!==line.metadata.serviceFingerprint)
        errors.push("Service evidence changed after calculation. Reopen and recalculate before approval");
    }
    if(errors.length) throw new AppError(409,errors.join("; "));
  }
}
/** Shared, side-effect-free evaluation. Approved history is retained, never reinterpreted. */
export function evaluateBillingRecords(rs:RecordRow[],ps:PatientRow[],policies:ProgramPolicyRow[],requestedPeriod:string,asOf=new Date(),serviceContexts:ServiceContext[] = []) {
  const period=validatePeriod(requestedPeriod);
  const existing=rs.filter(r=>r.kind==="billing" && r.metadata.period===period);
  const output:RecordRow[]=[];
  const proposal=(previous:RecordRow|undefined,input:import("./store").RecordInput,key:string):RecordRow=>({
    id:key,kind:"billing",patientId:null,program:null,status:"active",severity:"low",description:"",
    assignee:"Unassigned",date:asOf.toISOString(),value:0,unit:"",metadata:{},createdBy:"preview",
    createdAt:asOf,updatedAt:asOf,...previous,...input,title:input.title,
  });
  for(const enrollment of rs.filter(r=>r.kind==="enrollments"&&localDay(r.date,ps.find(p=>p.id===r.patientId)?.timezone??"UTC").slice(0,7)<=period&&(!r.metadata.endedAt||String(r.metadata.endedAt).slice(0,7)>=period)&&["active","paused","discharged"].includes(r.status))) {
    const p=ps.find(p=>p.id===enrollment.patientId);if(!p) continue;
    if(p.status!=="active") continue;
    const serviceContext=serviceContexts.find(c=>c.patient.id===p.id);
    const monthly=serviceContext?.arrangements.filter(a=>a.period===period)??[];
    if(monthly.length&&["BHI","APCM"].includes(enrollment.program??"")) continue;
    const endDay=new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7)),0)).toISOString().slice(0,10);
    const afterEnd=new Date(Date.parse(`${endDay}T00:00:00Z`)+86400000).toISOString().slice(0,10);
    const clock=new Date(Math.min(asOf.getTime(),new Date(localHourInstant(afterEnd,0,p.timezone)).getTime()-1));
    const priorSnapshot=existing.find(r=>r.metadata.enrollmentId===enrollment.id);
    const periodPayer=typeof priorSnapshot?.metadata.payer==="string"?priorSnapshot.metadata.payer:p.payer;
    const selected=selectRulepack(policies,enrollment.program!,String(enrollment.metadata.rulepackId??bundledPolicyId(enrollment.program!)),periodPayer,localDay(clock,p.timezone),priorSnapshot&&"payerPolicyId" in priorSnapshot.metadata?priorSnapshot.metadata.payerPolicyId as string|null:undefined);
    const mine=enrollmentEvidence(rs,enrollment,clock);
    const inPeriod=mine.filter(r=>localDay(r.date,p.timezone).startsWith(period)&&Date.parse(r.date)<=clock.getTime());
    const allTime=inPeriod.filter(r=>r.kind==="time");
    const time=allTime.filter(r=>r.status==="committed" && !["admin","billing"].includes(String(r.metadata.credential)));
    const eligibleActivities=selected.body.time_rules.activities,credentials=selected.body.time_rules.counts_for_management;
    const eligible=time.filter(r=>eligibleActivities.includes(String(r.metadata.activity))&&[...credentials.clinical_staff_general_supervision,...credentials.practitioner_only].includes(String(r.metadata.credential)));
    const practitioner=eligible.filter(r=>credentials.practitioner_only.includes(String(r.metadata.credential)));
    const staff=eligible.filter(r=>!credentials.practitioner_only.includes(String(r.metadata.credential)));
    const supplyWindow=rollingSupplyWindow(String(enrollment.metadata.supplyAnchor||enrollment.date),clock,p.timezone);
    const obs=mine.filter(r=>{
      if(r.metadata.valid===false||Date.parse(r.date)>clock.getTime()||localDay(r.date,p.timezone)<supplyWindow.startDay||localDay(r.date,p.timezone)>=supplyWindow.endDayExclusive) return false;
      return isCountedMonitoring(r,enrollment.program!,selected.body);
    });
    const days=countDeviceDays(obs,p.timezone);
    const setupObservations=mine.filter(r=>isCountedMonitoring(r,enrollment.program!,selected.body));
    const setupDays=countDeviceDays(setupObservations,p.timezone);
    const priorApproved=rs.filter(r=>r.kind==="billing"&&r.status==="approved"&&r.metadata.enrollmentId===enrollment.id);
    const plan=mine.filter(r=>r.kind==="careplans"&&["active","superseded","closed"].includes(r.status)&&Date.parse(String(r.metadata.signedAt??r.date))<=clock.getTime()).sort((a,b)=>String(b.metadata.signedAt??b.date).localeCompare(String(a.metadata.signedAt??a.date)))[0];
    const consents=mine.filter(r=>r.kind==="consents"&&Date.parse(r.date)<=clock.getTime()&&(r.status==="captured"||r.status==="revoked"&&Date.parse(String(r.metadata.revokedAt))>clock.getTime()));
    const liveInteractions=inPeriod.filter(r=>r.kind==="interactions"&&r.status==="completed"&&r.metadata.isLiveTwoWay===true&&!["stub","console","simulated"].includes(String(r.metadata.driver)));
    const clinicalEligibility=Object.fromEntries(["problems","qualifyingCondition","expectedDurationMonths","eligibilityDurationBasis","riskRationale","initiatingVisitReview"].map(key=>[key,plan?.metadata[key]]));
    const inputs:BillingInputs={
      program:enrollment.program!,minutes:(["RPM","RTM"].includes(enrollment.program||"")?eligible:staff).reduce((n,r)=>n+r.value,0),practitionerMinutes:practitioner.reduce((n,r)=>n+r.value,0),
      rtmVariant:enrollment.metadata.variant==="respiratory"?"respiratory":"msk",
      deviceDays:days,liveInteractions:liveInteractions.length,
      supplyWindowComplete:supplyWindow.complete,
      setupAlreadyBilled:priorApproved.some(r=>["99453","98975"].includes(String(r.metadata.cpt))),
      supplyAlreadyBilled:priorApproved.some(r=>["99445","99454","98985","98977","98984","98976"].includes(String(r.metadata.cpt))&&(r.metadata.supplyWindow as Record<string,unknown>|undefined)?.startDay===supplyWindow.startDay),
      consent:consents.length>0,activePlan:!!plan,
      consentTypes:consents.flatMap(r=>Array.isArray(r.metadata.consentTypes)?r.metadata.consentTypes.map(String):/device-sharing consent/i.test(r.title)?["program","device_sharing"]:["program"]),
      setup:mine.some(r=>r.kind==="devices" && r.metadata.setupCompleted===true),conditionCount:p.conditions.length,
      assessment:enrollment.metadata.assessment===true&&Date.parse(String(enrollment.metadata.assessedAt??enrollment.date))<=clock.getTime(),scoreInPeriod:inPeriod.some(r=>r.kind==="responses"),
      instrumentsInPeriod:inPeriod.filter(r=>r.kind==="responses").map(r=>String(r.metadata.instrument)),
      eligibleDevice:mine.some(r=>r.kind==="devices"&&Date.parse(r.date)<=clock.getTime()&&(selected.body.eligibility.device_requirement!=="fda_cleared"||r.metadata.fdaCleared===true||r.metadata.deviceCleared===true))||obs.some(r=>r.metadata.deviceCleared===true||enrollment.program==="RTM"),
      cocm:enrollment.metadata.cocm===true,hasConsultant:!!enrollment.metadata.consultant&&Date.parse(String(enrollment.metadata.consultantAssignedAt??enrollment.date))<=clock.getTime(),
      initialMonth:localDay(enrollment.date,p.timezone).startsWith(period),complexity:plan?.metadata.complexity==="moderate_or_high",
      conditionDurationMonths:Number(plan?.metadata.qualifyingConditionMonths??-1),
      initiatingVisitAt:typeof enrollment.metadata.initiatingVisitAt==="string"?enrollment.metadata.initiatingVisitAt:undefined,asOfDay:localDay(clock,p.timezone),
      clinicalEligibility,
    };
    const results=evaluateBilling(inputs,selected.body);
    if(["CCM","PCM"].includes(enrollment.program??"")&&monthly.some(a=>a.primaryRoute==="apcm"))
      for(const result of results) {
        result.met=false;result.units=0;result.blockers.push(serviceContext?.apcmEnabled!==true
          ?"APCM is off, but this month retains an APCM payment selection. Reopen the billing period first if closed. In Care coordination, edit Monthly arrangement and explicitly select standalone primary billing; change any APCM-linked behavioral route to standalone or none. Save and recalculate. History is retained; billing is not switched automatically."
          :"This month selects APCM instead of standalone CCM/PCM billing. Edit Monthly arrangement to choose standalone primary billing if appropriate, then recalculate. APCM and its bundled services cannot be billed additively.");
      }
    if(enrollment.program==="BHI") for(const result of results) {
      result.met=false;result.units=0;result.blockers.push("Choose an evidence-backed monthly BHI/CoCM arrangement. A legacy enrollment or named consultant alone cannot establish qualification.");
    }
    for(const evidence of results) {
      const code=selected.body.codes.find(c=>c.cpt===evidence.cpt),supply=code?.kind==="supply";
      // Setup uses episode monitoring evidence, not whichever rolling supply window is latest.
      if(code?.kind==="setup") {
        const setupEvidence=evaluateBilling({...inputs,deviceDays:setupDays},selected.body).find(row=>row.cpt===evidence.cpt);
        if(setupEvidence) Object.assign(evidence,setupEvidence);
      }
      if(period>localDay(asOf,p.timezone).slice(0,7)) {
        evidence.met=false;evidence.units=0;evidence.blockers.push("This billing month has not begun in the patient's timezone");
      }
      const counted=timeEvidence(enrollment.program!,code,{eligible,staff,practitioner});
      const metadata={...evidence,period,enrollmentId:enrollment.id,closed:false,periodStatus:"open",provisional:true,periodKind:code?.kind==="setup"?"episode":supply?"rolling_30_days":"calendar_month",supplyWindow:supply?supplyWindow:null,location:priorSnapshot?.metadata.location??p.location,payer:periodPayer,billingProvider:priorSnapshot?.metadata.billingProvider??enrollment.metadata.billingProvider??"",rulepackId:selected.id,rulepackVersion:selected.body.version,rulepackHash:selected.hash,payerPolicyId:selected.payerPolicyId,payerPolicyVersion:selected.payerVersion,policySnapshot:selected.body,codeKind:code?.kind,requirements:code?.requires,minutesBucket:code?.minutes_bucket,
        sourceTimeIds:counted.map(r=>r.id),excludedTime:(code?.requires.minutes_min===undefined&&code?.requires.minutes_per_unit===undefined?[]:allTime.filter(r=>!counted.some(e=>e.id===r.id))).map(r=>({id:r.id,reason:r.status!=="committed"?"Time is not committed":eligible.some(e=>e.id===r.id)?"Credential belongs to a different code's minutes bucket":"Activity or credential is not counted by this program policy"})),
        safeguardsVersion:BILLING_SAFEGUARDS_VERSION,clinicalEligibility,nonTimeBased:code?.basis==="service",
        sourceObservationIds:supply?obs.map(r=>r.id):code?.kind==="setup"?setupObservations.map(r=>r.id):[],sourceSupplyIds:supply?obs.map(r=>r.id):[],sourceInteractionIds:code?.requires.live_interactive_min?liveInteractions.map(r=>r.id):[],sourceResponseIds:code?.requires.current_score?inPeriod.filter(r=>r.kind==="responses").map(r=>r.id):[],
        sourceEnrollmentIds:[enrollment.id],sourcePlanIds:plan?[plan.id]:[],sourceConsentIds:consents.map(r=>r.id),sourceDeviceIds:mine.filter(r=>r.kind==="devices"&&Date.parse(r.date)<=clock.getTime()).map(r=>r.id)};
      const previous=existing.find(r=>r.metadata.enrollmentId===enrollment.id && r.metadata.cpt===evidence.cpt);
      if(previous?.status==="approved") {output.push(previous);continue;}
      const input={title:`${evidence.cpt} · ${enrollment.program}`,patientId:p.id,program:enrollment.program,status:evidence.met?"candidate":"blocked",description:evidence.met?"Evidence thresholds met. Human billing review required.":evidence.blockers.join("; "),value:evidence.units,unit:"units",metadata};
      output.push(proposal(previous,input,`preview:${enrollment.id}:${evidence.cpt}`));
    }
  }
  for(const c of serviceContexts) for(const a of c.arrangements.filter(r=>r.period===period)) {
    const context={...c,now:asOf};
    for(const result of evaluateServiceArrangement(a,context)) {
      const previous=existing.find(r=>r.metadata.arrangementId===a.id&&r.metadata.cpt===result.cpt);
      if(previous?.status==="approved") {output.push(previous);continue;}
      const sourceIds=(kind:string)=>c.records.filter(r=>r.kind===kind&&result.sourceIds.includes(r.id)).map(r=>r.id);
      const qmbStatus=arrangementQmbStatus(a,context);
      const input={title:`${result.cpt} · ${result.route}`,patientId:c.patient.id,program:result.route==="apcm"?"APCM":"BHI",
        status:result.met?"candidate":"blocked",value:result.units,unit:"units",description:result.met?"Service evidence met; human billing review required.":result.blockers.join("; "),
        metadata:{...result,period,closed:false,periodStatus:"open",provisional:true,periodKind:"calendar_month",deviceDays:0,
          billingProvider:a.practitionerId,billingProviderId:a.practitionerId,billingEntity:a.billingEntity,location:c.patient.location,payer:a.payer,
          rulepackId:result.policyId,rulepackVersion:result.policySnapshot?.version??"",rulepackHash:result.policySnapshot?policyHash(result.policySnapshot):"",
          sourceServiceIds:result.sourceIds.filter(id=>!c.records.some(r=>r.id===id)),sourceEnrollmentIds:sourceIds("enrollments"),sourcePlanIds:sourceIds("careplans"),
          sourceConsentIds:sourceIds("consents"),sourceObservationIds:sourceIds("observations"),sourceInteractionIds:sourceIds("interactions"),
          safeguardsVersion:BILLING_SAFEGUARDS_VERSION,serviceFingerprint:serviceEvidenceFingerprint(result,context),
          codeKind:["G0568","G0569","G0570","99494"].includes(result.cpt)?"addon":"management",
          nonTimeBased:["G0556","G0557","G0558","G0568","G0569","G0570"].includes(result.cpt),
          monitoringCompatibility:result.policySnapshot?.coding_review?.monitoring_compatibility??"unreviewed",
          qmbStatus,qmbCostSharingProhibited:qmbStatus==="verified_qmb",
          costSharingDisposition:qmbStatus==="verified_qmb"?"do_not_collect_qmb":qmbStatus==="unknown"?"do_not_collect_unverified":"review_payer_coverage",
        }};
      output.push(proposal(previous,input,`preview:service:${a.id}:${result.cpt}`));
    }
  }
  for(const historical of existing.filter(r=>r.status==="approved"&&!output.some(o=>o.id===r.id))) output.push(historical);
  // Evaluate against one immutable candidate set so both sides of a conflict are blocked.
  // Include approved historical lines: rolling supply windows can cross calendar months.
  const outputIds=new Set(output.map(r=>r.id));
  for(const stale of existing.filter(r=>!outputIds.has(r.id)&&r.status!=="approved")) {
    output.push({...stale,status:"blocked",value:0,description:"No eligible enrollment remains for this recalculation",metadata:{...stale.metadata,met:false,units:0,blockers:["No eligible enrollment remains for this recalculation"],safeguardsVersion:BILLING_SAFEGUARDS_VERSION}});
    outputIds.add(stale.id);
  }
  const peers=[...rs.filter(r=>r.kind==="billing"&&!outputIds.has(r.id)),...output];
  const guarded=[];
  for(const line of output) {
    const blockers=line.status==="candidate"?billingConflictErrors(line,peers):[];
    guarded.push(blockers.length?{...line,status:"blocked",description:blockers.join("; "),value:0,metadata:{...line.metadata,met:false,units:0,blockers:[...(line.metadata.blockers as string[]??[]),...blockers]}}:line);
  }
  return guarded;
}

export async function calculateBilling(s:Store, actor:Actor, requestedPeriod=billingPeriod()) {
  const rs=await allRecords(s), ps=await s.select().from(patients),policies=await policyCatalog(s);
  const period=validatePeriod(requestedPeriod);
  if(rs.some(r=>r.kind==="billing"&&r.metadata.period===period&&r.metadata.closed===true)) throw new AppError(409,"This period is closed. Reopen it with a reason before recalculating.");
  const contexts=await loadServiceContexts(s,ps,rs,policies);
  const evaluated=evaluateBillingRecords(rs,ps,policies,period,new Date(),contexts);
  const output:RecordRow[]=[];
  for(const line of evaluated) {
    if(line.status==="approved"){output.push(line);continue;}
    const {title,patientId,program,status,description,value,unit,metadata}=line;
    const snapshotId=typeof metadata.arrangementId==="string"&&patientId?id():null;
    const input={title,patientId,program,status,description,value,unit,metadata:{...metadata,...(snapshotId?{serviceEvidenceSnapshotId:snapshotId}:{})}};
    const previous=rs.find(r=>r.kind==="billing"&&r.id===line.id);
    const saved=previous?await patchRecord(s,previous,input,actor,"recalculate"):await addRecord(s,"billing",input,actor);
    output.push(saved);
    const context=contexts.find(c=>c.patient.id===patientId);
    if(snapshotId&&typeof metadata.arrangementId==="string"&&patientId&&context) await s.insert(serviceMonthlyEvidence).values({
      id:snapshotId,patientId,arrangementId:metadata.arrangementId,period,createdBy:actor.id,
      blockers:Array.isArray(metadata.blockers)?metadata.blockers.map(String):[],
      sourceIds:Array.isArray(metadata.sourceIds)?metadata.sourceIds.map(String):[],
      evidence:{billingLineId:saved.id,cpt:metadata.cpt,units:metadata.units,minutes:metadata.minutes,
        policyId:metadata.rulepackId,fingerprint:metadata.serviceFingerprint,met:metadata.met,
        sourceSnapshot:serviceEvidenceSnapshot({cpt:String(metadata.cpt),units:Number(metadata.units),minutes:Number(metadata.minutes),
          sourceIds:Array.isArray(metadata.sourceIds)?metadata.sourceIds.map(String):[]},context)},researchOnly:true,
    });
  }
  return output;
}

export async function closeBilling(s:Store,actor:Actor,requestedPeriod=billingPeriod()) {
  const period=validatePeriod(requestedPeriod);
  const current=(await allRecords(s,"billing")).filter(r=>r.metadata.period===period);
  if(current.length && current.every(r=>r.metadata.closed)) return current;
  // Inactive/discharged patients can retain evidence from an earlier calculation.
  // Close the entire period snapshot, not just the currently active panel. Also finish
  // a previously partial close without modifying evidence that was already frozen.
  const recalculated=current.some(r=>r.metadata.closed)?[]:await calculateBilling(s,actor,period);
  const refreshedIds=new Set(recalculated.map(r=>r.id));
  const lines=[...recalculated,...current.filter(r=>!refreshedIds.has(r.id))];
  const closedLines=[];
  for(const line of lines) closedLines.push(line.metadata.closed?line:await patchRecord(s,line,{metadata:{...line.metadata,closed:true,periodStatus:"closed",closedAt:now(),closedBy:actor.name}},actor,"close"));
  const eligibleIds=new Set(lines.flatMap(l=>(l.metadata.sourceTimeIds as string[])||[]));
  for(const t of await allRecords(s,"time")) if(eligibleIds.has(t.id)) await s.update(records).set({metadata:{...t.metadata,locked:true,period}}).where(eq(records.id,t.id));
  return closedLines;
}
