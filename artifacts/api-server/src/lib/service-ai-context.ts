import type {RecordRow} from "@workspace/db";
import {safetyRoot,type ServiceContext} from "./service-readiness";
import {localHourInstant} from "./task-schedules";

/** Read-only projections, never inserted as notes, contacts, signatures or performed services. */
export function serviceAiRecords(c:ServiceContext):RecordRow[] {
  const row=(id:string,kind:string,program:string,date:string,title:string,status:string,description:string,
    metadata:Record<string,unknown>,createdBy:string,createdAt:Date,updatedAt:Date):RecordRow=>({
    id,kind,program,patientId:c.patient.id,date,title,status,description,metadata:{...metadata,serviceSource:true},
    severity:"low",assignee:"Recorded clinical source",value:0,unit:"",createdBy,createdAt,updatedAt,
  });
  const program=(episodeId:string)=>c.episodes.find(e=>e.id===episodeId)?.program;
  const openSafety=new Set(c.reviews.filter(r=>r.kind==="safety"&&!r.relatedReviewId).filter(root=>{
    const latest=c.reviews.filter(r=>safetyRoot(c.reviews,r.id)?.id===root.id)
      .sort((a,b)=>b.occurredAt.getTime()-a.occurredAt.getTime()||b.createdAt.getTime()-a.createdAt.getTime())[0];
    return latest?.outcome!=="resolved";
  }).map(r=>r.id));
  return [
    ...c.episodes.map(e=>row(e.id,"service_episodes",e.program,localHourInstant(e.startedOn,0,c.patient.timezone),
      `${e.program} ${e.pathway} clinical episode`,e.status,
      `Recorded clinical episode: ${e.pathway}; starts ${e.startedOn}; ends ${e.endedOn??"not discharged"}. `
      +"This establishes neither qualified staffing nor payer eligibility.",
      {serviceEpisodeId:e.id,enrollmentId:e.enrollmentId,day:e.startedOn},e.createdBy,e.createdAt,e.updatedAt)),
    ...c.reviews.filter(r=>program(r.episodeId)).map(r=>row(r.id,"service_reviews",program(r.episodeId)!,
      r.occurredAt.toISOString(),r.kind==="safety"&&!r.relatedReviewId&&r.responseId?"Safety response requiring clinical review":`Human-authored ${r.kind.replaceAll("_"," ")}`,openSafety.has(r.id)?"open":"recorded",
      `Recorded service evidence, not an automatically signed note or proof of qualified clinical review. Outcome: ${r.outcome}. ${r.summary}`,
      {serviceEpisodeId:r.episodeId,goals:r.patientGoals,interventions:[r.treatmentPlan,r.nonresponseAction].filter(Boolean),
        reviewDate:r.nextReviewOn,eventKind:r.kind,relatedReviewId:r.relatedReviewId,responseId:r.responseId},
      r.createdBy,r.createdAt,r.updatedAt)),
    ...c.transitions.filter(t=>program(t.episodeId)).map(t=>row(t.id,"service_followups",program(t.episodeId)!,
      localHourInstant(t.dischargedOn,0,c.patient.timezone),"Transition follow-up",t.followupIndicated==="no"?"not_indicated":t.completedAt?"completed":"open",
      `${t.provenance==="import"?"Imported":"Manually recorded"} ${t.setting} discharge on ${t.dischargedOn}. `
      +`Follow-up indicated: ${t.followupIndicated}; due ${t.dueOn}; attempt ${t.attemptedAt?.toISOString()??"not recorded"}; `
      +`completed contact ${t.completedAt?.toISOString()??"not recorded"}. ${t.summary}`,
      {serviceEpisodeId:t.episodeId,completedAt:t.completedAt?.toISOString()??null,day:t.dueOn},
      t.createdBy,t.createdAt,t.updatedAt)),
    ...c.referrals.filter(r=>program(r.episodeId)).map(r=>row(r.id,"service_followups",program(r.episodeId)!,
      (r.completedAt??r.createdAt).toISOString(),r.title,r.status,
      `Recorded ${r.kind.replaceAll("_"," ")}; due ${r.dueOn}. ${r.summary}\n`
      +`Outcome: ${r.outcomeEvidence||"not recorded"}. Actual completion: ${r.completedAt?.toISOString()??"not recorded"}.`,
      {serviceEpisodeId:r.episodeId,completedAt:r.completedAt?.toISOString()??null,day:r.dueOn},
      r.createdBy,r.createdAt,r.updatedAt)),
  ];
}
