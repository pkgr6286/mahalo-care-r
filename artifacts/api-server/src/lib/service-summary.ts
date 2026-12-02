import {inArray} from "drizzle-orm";
import {users,type RecordRow} from "@workspace/db";
import type {Store} from "./store";
import {documentSourceHash,renderClinicalPdf} from "./document-renderer";
import {localDay} from "./periods";
import {evaluateServiceArrangement,type ServiceContext} from "./service-readiness";
import {AppError} from "./errors";

export function serviceDisclosure(c:ServiceContext) {
  const entities=new Set([...c.arrangements.map(a=>a.billingEntity),...c.episodes.map(e=>e.billingEntity)]);
  const capabilities=c.capabilities.filter(x=>entities.has(x.billingEntity));
  const ids=new Set([...c.episodes.flatMap(e=>[e.practitionerId,e.managerId,e.consultantId]),
    ...capabilities.flatMap(e=>[e.clinicalOwnerId,e.backupOwnerId])]);
  return {
    notice:"SENSITIVE INTERNAL CLINICAL REVIEW. Not automatically released to a patient, caregiver, EHR or payer. Review scope and authorization before manual disclosure.",
    asOf:c.now.toISOString(),arrangements:c.arrangements,attributions:c.attributions,qmbEvidence:c.qmbEvidence,
    episodes:c.episodes,reviews:c.reviews,transitions:c.transitions,referrals:c.referrals,capabilities,
    qualifications:c.qualifications.filter(q=>ids.has(q.userId)),
    policies:c.policies.filter(p=>c.arrangements.some(a=>a.primaryPolicyId===p.id||a.behavioralPolicyId===p.id)),
    readiness:c.arrangements.flatMap(a=>evaluateServiceArrangement(a,c)),
  };
}
export async function coordinationStaffNames(s:Store,c:ServiceContext) {
  const d=serviceDisclosure(c);
  const ids=[...new Set([...d.episodes.flatMap(e=>[e.practitionerId,e.managerId,e.consultantId]),
    ...d.reviews.flatMap(r=>[r.createdBy,r.assignedToId]),...d.capabilities.flatMap(r=>[r.clinicalOwnerId,r.backupOwnerId]),
    ...d.transitions.map(t=>t.ownerId),...d.referrals.map(t=>t.ownerId)].filter((x):x is string=>!!x))];
  return new Map((ids.length?await s.select({id:users.id,name:users.name}).from(users).where(inArray(users.id,ids)):[]).map(u=>[u.id,u.name]));
}
export function coordinationSummaryRecord(c:ServiceContext,names:ReadonlyMap<string,string>):RecordRow {
  const d=serviceDisclosure(c),staff=(id:string|null)=>id?names.get(id)??"Staff record unavailable":"Not assigned";
  const when=(date:Date|string|null)=>date?new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeStyle:"short",timeZone:c.patient.timezone}).format(new Date(date)):"Not recorded";
  const lines=(rows:string[])=>rows.length?rows:["No corresponding evidence recorded. Unknown is not completed or verified."];
  const sections:Record<string,string[]>={
    "Payment choices and payer verification":lines(d.arrangements.map(a=>
      `${a.period} · primary route ${a.primaryRoute}; behavioral route ${a.behavioralRoute}; treating practitioner ${staff(a.practitionerId)}; entity ${a.billingEntity}; tier ${a.tier}.\nCoverage source: ${a.payerEvidence||"UNVERIFIED. No eligibility feed connected."}\nChoice rationale: ${a.reason}`)),
    "Clinical episodes":lines(d.episodes.map(e=>
      `${e.program} / ${e.pathway} · ${e.status}; ${e.startedOn} to ${e.endedOn??"not discharged"}.\nTreating practitioner: ${staff(e.practitionerId)}; manager: ${staff(e.managerId)}; consultant: ${staff(e.consultantId)}.\nInitiating basis: ${e.initiatingVisitBasis}; actual date: ${e.initiatingVisitOn??"unverified"}; source: ${e.initiatingVisitSource||"unverified"}.`)),
    "Primary-care responsibility and QMB evidence":lines([
      ...d.attributions.map(a=>`${staff(a.practitionerId)} · ${a.billingEntity} · home ${a.billingHome}; responsibility ${a.responsibility}; external conflict ${a.externalConflict}; ${a.effectiveFrom}–${a.effectiveUntil}.\nSource: ${a.source}`),
      ...d.qmbEvidence.map(q=>`QMB ${q.status}; ${q.effectiveFrom}–${q.effectiveUntil}; verification ${when(q.verifiedAt)}.\nSource: ${q.source}`)]),
    "Human-authored clinical reviews":lines([...d.reviews].sort((a,b)=>a.occurredAt.getTime()-b.occurredAt.getTime()).map(r=>
      `${when(r.occurredAt)} · ${r.kind} · author ${staff(r.createdBy)} · outcome ${r.outcome}.\n${r.summary}`
      +`${r.patientGoals?`\nPatient goals: ${r.patientGoals}`:""}${r.treatmentPlan?`\nTreatment plan: ${r.treatmentPlan}`:""}`
      +`${r.nonresponseAction?`\nNonresponse/relapse action: ${r.nonresponseAction}`:""}`
      +`${r.assignedToId?`\nAssigned: ${staff(r.assignedToId)}`:""}${r.nextReviewOn?`\nNext review due: ${r.nextReviewOn}`:""}`
      +`${r.kind==="monthly_needs"?`\nIndividual needs: ${Object.entries(r.applicableNeeds).map(([k,v])=>`${k.replaceAll("_"," ")}: ${v}`).join("; ")}`:""}`
      +`${r.acknowledgementDueAt?`\nAcknowledgement due: ${when(r.acknowledgementDueAt)}; a deadline is not proof of acknowledgement.`:""}`)),
    "Transitions and follow-up":lines(d.transitions.map(t=>
      `${t.provenance==="import"?"Imported":"Manually recorded"} ${t.setting} discharge ${t.dischargedOn}; follow-up indicated: ${t.followupIndicated}; due ${t.dueOn}; owner ${staff(t.ownerId)}.\nAttempt: ${when(t.attemptedAt)}; completed contact: ${when(t.completedAt)}.\nSource: ${t.source}\n${t.summary}`)),
    "Referrals, medications, prevention and continuity":lines(d.referrals.map(r=>
      `${r.title} · ${r.kind} · ${r.status}; due ${r.dueOn}; owner ${staff(r.ownerId)}; actual completion ${when(r.completedAt)}.\n${r.summary}\nOutcome evidence: ${r.outcomeEvidence||"Not recorded"}`)),
    "Practice capability and qualification evidence":lines([
      ...d.capabilities.map(r=>`${r.billingEntity} · ${r.scope==="apcm"?"APCM":"Clinical"} profile · ${r.status} · ${r.scope==="apcm"?"APCM":"shared clinical/safety"} approval ${r.scope==="apcm"?r.apcmPolicyApproval:r.policyApproval}; ${r.effectiveFrom}–${r.effectiveUntil}.\nRecorded owner ${staff(r.clinicalOwnerId)}; backup ${staff(r.backupOwnerId)}; acknowledgement target ${r.acknowledgementMinutes} minutes.\nStaffing evidence: ${r.staffingEvidence}\nSafety protocol: ${r.safetyProtocol}\nReporting pathway: ${r.reportingPathway}\nPolicy source: ${r.scope==="apcm"?r.apcmPolicySource:r.policySource}`),
      ...d.qualifications.map(q=>`${staff(q.userId)} · ${q.kind} · ${q.status}; ${q.effectiveFrom}–${q.effectiveUntil}.\nScope: ${q.scope}\nVerification source: ${q.source}`)]),
    "Provisional billing checks":lines(d.readiness.map(r=>`${r.cpt} · ${r.route} · ${r.met?"Software checks met; human billing review still required":"BLOCKED"}.\n${r.blockers.join("; ")||"Not payer approval, claim submission or payment."}`)),
    "Manual EHR handoff and disclosure review":[
      "No live OmniMD, discharge, eligibility or claims connection is implied. An authorized clinician must verify the content and enter or attach the appropriate reviewed material using the vendor-specific manual workflow.",
      "Keep this full internal summary separate from a patient-facing plan or caregiver packet. Behavioral narratives, drafts and staffing evidence require minimum-necessary review before disclosure.",
      "APCM base and linked behavioral services are not minute-based. A staff account, queue assignment, notification or attempted contact is not proof of qualified clinical service, completed contact or 24/7 coverage.",
      `Patient-local dates use ${c.patient.timezone}; generated ${localDay(c.now.toISOString(),c.patient.timezone)}. Source identifiers and exact versions are retained in the accompanying internal JSON.`],
  };
  return {id:`internal-coordination:${c.patient.id}`,kind:"notes",patientId:c.patient.id,program:null,
    title:"Care coordination · internal review",status:"draft",severity:"low",description:
      "UNSIGNED CURRENT-STATE SUMMARY — SYNTHETIC DATA ONLY. This readable presentation does not sign, publish, approve, submit or automatically release any record.",
    assignee:"Internal clinical review",date:c.now.toISOString(),value:0,unit:"",
    metadata:{templateSections:Object.keys(sections).map((label,i)=>({key:`section_${i}`,label})),
      sectionValues:Object.fromEntries(Object.values(sections).map((rows,i)=>[`section_${i}`,rows.join("\n\n")])),version:1},
    createdBy:"presentation_only",createdAt:c.now,updatedAt:c.now};
}
export async function renderCoordinationSummary(c:ServiceContext,names:ReadonlyMap<string,string>) {
  if(c.reviews.length+c.transitions.length+c.referrals.length>1500)
    throw new AppError(413,"This clinical history needs a coordinated practice export. No partial summary has been created.");
  return renderClinicalPdf({record:coordinationSummaryRecord(c,names),patient:c.patient,
    sourceHash:documentSourceHash(serviceDisclosure(c)),origin:"unretained_preview",capturedAt:c.now});
}
