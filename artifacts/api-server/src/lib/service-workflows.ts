import { and, eq, sql } from "drizzle-orm";
import { patients,records, serviceEpisodes,serviceReviews, users } from "@workspace/db";
import { addRecord, patchRecord, type Actor, type Store } from "./store";
import { localDay } from "./periods";
import { localHourInstant } from "./task-schedules";
import { addCalendarDays } from "./service-readiness";
import {completesTreatmentResponse} from "./service-review-lifecycle";

/** Link typed events to the existing staff queue. Never schedule duplicate patient prompts. */
export async function projectServiceWork(s:Store,actor:Actor,patientId:string,entity:string,input:Record<string,unknown>,sourceId:string,timezone:string) {
  if(!["reviews","transitions","referrals"].includes(entity)) return;
  const episode=(await s.select().from(serviceEpisodes).where(eq(serviceEpisodes.id,String(input.episodeId))))[0];
  if(!episode) return;
  const patientRecords=await s.select().from(records).where(eq(records.patientId,patientId));
  const isTreatmentTask=(r:(typeof patientRecords)[number])=>r.metadata.serviceWorkKind==="treatment_response"
    ||!r.metadata.serviceWorkKind&&r.title==="Behavioral treatment-response follow-up";
  const taskFor=(id:string,purpose?:string)=>patientRecords.find(r=>{
    const treatment=isTreatmentTask(r);
    return r.kind==="tasks"&&r.metadata.serviceSourceId===id&&(purpose==="treatment_response"?treatment:!treatment);
  });
  const ownerName=async(userId:string|null)=>userId?(await s.select({name:users.name}).from(users).where(eq(users.id,userId)))[0]?.name??"Unassigned":"Unassigned";
  const upsert=async(title:string,ownerId:string|null,dueOn:string,status:string,summary:string,key=sourceId,severity="medium",purpose?:string)=>{
    const old=taskFor(key,purpose),dueAt=new Date(Date.parse(localHourInstant(addCalendarDays(dueOn,1),0,timezone))-1).toISOString();
    const values={title,patientId,program:episode.program,status,description:summary,assignee:await ownerName(ownerId),severity,
      metadata:{...old?.metadata,audience:"staff",serviceSourceId:key,serviceEntity:entity,serviceEpisodeId:episode.id,
        assignedUserId:ownerId,dueAt,...(purpose?{serviceWorkKind:purpose}:{}),...(status==="completed"?{completedAt:new Date().toISOString()}: {})}};
    if(old) return patchRecord(s,old,values,actor,"project_service_work");
    return addRecord(s,"tasks",values,actor);
  };
  if(entity==="transitions") {
    await upsert("Transition follow-up",String(input.ownerId),String(input.dueOn),
      input.completedAt?"completed":input.followupIndicated==="no"?"cancelled":"open",
      `${input.provenance==="import"?"Imported":"Manually recorded"} discharge; ${input.completedAt?"completed contact documented":input.attemptedAt?"attempt documented; contact not completed":"follow-up needs review"}. Open care coordination for the restricted clinical narrative.`);
  }
  if(entity==="referrals") await upsert(String(input.title),String(input.ownerId),String(input.dueOn),
    input.status==="completed"?"completed":["declined","cancelled"].includes(String(input.status))?"cancelled":"open",
    "Open care coordination for the source narrative and any recorded outcome. Queue assignment alone does not establish completed service.");
  if(entity!=="reviews") return;
  const day=localDay((input.occurredAt as Date).toISOString(),timezone);
  if(["caseload","recommendation"].includes(String(input.kind))) {
    // An authored, human-entered event, not a claim that a notification or staff
    // account supplied psychiatric consultation.
    await addRecord(s,"interactions",{patientId,program:"BHI",title:"Recorded CoCM consultant review",status:"completed",
      description:"Episode-linked consultant review recorded. The clinical narrative is in the authorized care-coordination workspace.",date:(input.occurredAt as Date).toISOString(),
      metadata:{kind:"consultant_review",enrollmentId:episode.enrollmentId,serviceEpisodeId:episode.id,serviceReviewId:sourceId,
        reviewedById:actor.id,reviewedAt:(input.occurredAt as Date).toISOString(),
        nextReviewAt:localHourInstant(String(input.nextReviewOn??addCalendarDays(day,7)),17,timezone),provisional:true}},actor);
    if(input.kind==="recommendation") await upsert("Review consultant recommendation",episode.practitionerId,
      String(input.nextReviewOn??addCalendarDays(day,7)),"open","The treating practitioner must accept or decline the consultant recommendation with rationale in care coordination.");
  }
  if(input.kind==="disposition"&&input.relatedReviewId) {
    const task=taskFor(String(input.relatedReviewId));
    if(task) await patchRecord(s,task,{status:"completed",metadata:{...task.metadata,completedAt:(input.occurredAt as Date).toISOString(),completionRecordedAt:new Date().toISOString(),
      dispositionReviewId:sourceId,decidedById:actor.id}},actor,"practitioner_disposition");
  }
  if(["not_improving","relapse"].includes(String(input.outcome))) await upsert("Behavioral treatment-response follow-up",
    String(input.assignedToId),String(input.nextReviewOn),"open","Review the documented nonresponse/relapse action in the authorized clinical workspace.",sourceId,"medium","treatment_response");
  if(input.relatedReviewId&&["followup","intervention"].includes(String(input.kind))) {
    const prior=(await s.select().from(serviceReviews).where(eq(serviceReviews.id,String(input.relatedReviewId))))[0];
    const task=taskFor(String(input.relatedReviewId),"treatment_response");
    if(task&&!["completed","cancelled"].includes(task.status)&&completesTreatmentResponse(input,prior))await patchRecord(s,task,{status:"completed",
      metadata:{...task.metadata,completedAt:(input.occurredAt as Date).toISOString(),
        completionRecordedAt:new Date().toISOString(),completedByReviewId:sourceId,completedById:actor.id}},
      actor,"treatment_response_followup");
  }
  if(input.kind==="safety"&&!input.relatedReviewId) {
    const task=await upsert(input.assignedToId?"Acknowledge behavioral safety follow-up":"Urgent: safety review has no staffed route",input.assignedToId?String(input.assignedToId):null,
      localDay(new Date().toISOString(),timezone),"open",`${input.assignedToId?"":"NO verified staffed route; immediate practice follow-up is required. "}Safety acknowledgement and clinical follow-up are required. Open the authorized care-coordination workspace for the clinical narrative.`,sourceId,"critical");
    await patchRecord(s,task,{metadata:{...task.metadata,dueAt:input.acknowledgementDueAt
      ?(input.acknowledgementDueAt as Date).toISOString():new Date().toISOString()}},actor,"schedule_safety_acknowledgement");
  }
  if(input.rootSafetyReviewId&&["acknowledged","resolved","handed_off"].includes(String(input.outcome))) {
    const rootId=input.rootSafetyReviewId??input.relatedReviewId;
    const task=patientRecords.find(r=>r.kind==="tasks"&&!isTreatmentTask(r)&&(r.metadata.serviceSourceId===rootId||r.metadata.serviceReviewId===rootId));
    if(task) await patchRecord(s,task,{status:input.outcome==="resolved"?"completed":"open",
      assignee:input.outcome==="handed_off"?await ownerName(String(input.assignedToId)):actor.name,
      metadata:{...task.metadata,acknowledgedById:actor.id,acknowledgedAt:new Date().toISOString(),followupReviewId:sourceId,
        handoffAcknowledgementRequired:input.outcome==="handed_off",
        acknowledgementStillRequired:input.outcome==="handed_off",
        assignedUserId:input.outcome==="handed_off"?input.assignedToId:actor.id,
        ...(input.outcome==="handed_off"?{assignedUserId:input.assignedToId,safetyEscalatedAt:null,
          ...(input.acknowledgementDueAt?{dueAt:(input.acknowledgementDueAt as Date).toISOString()}:{}),acknowledgementStillRequired:true}:{}),
        ...(input.outcome==="resolved"?{completedAt:new Date().toISOString()}: {})}},actor,"service_safety_followup");
    if(input.rootSafetyResponseId&&["acknowledged","resolved"].includes(String(input.outcome)))
      for(const concern of patientRecords.filter(r=>r.kind==="exceptions"&&r.metadata.responseId===input.rootSafetyResponseId
        &&r.metadata.ruleKey==="score_phq9"&&["open","acknowledged","pending"].includes(r.status)))
        await patchRecord(s,concern,{status:input.outcome==="resolved"?"resolved":"acknowledged",
          metadata:{...concern.metadata,serviceSafetyReviewId:sourceId,reviewedById:actor.id,
            ...(input.outcome==="resolved"?{resolvedAt:(input.occurredAt as Date).toISOString()}: {})}},actor,"service_safety_followup");
  }
}

/** Existing enrollment controls and the typed service workspace share one lifecycle. */
export async function syncServiceEpisodeLifecycle(s:Store,actor:Actor,patientId:string,action:string) {
  if(!["pauseEnrollment","resumeEnrollment","discharge","revokeConsent"].includes(action)) return;
  const patient=(await s.select({timezone:patients.timezone}).from(patients).where(eq(patients.id,patientId)))[0];
  const episodes=await s.select().from(serviceEpisodes).where(and(eq(serviceEpisodes.patientId,patientId),sql`${serviceEpisodes.status}<>'discharged'`));
  for(const episode of episodes) {
    const enrollment=(await s.select().from(records).where(eq(records.id,episode.enrollmentId)))[0];
    if(!enrollment||!["active","paused","discharged"].includes(enrollment.status)||enrollment.status===episode.status) continue;
    const next=enrollment.status as "active"|"paused"|"discharged";
    const endedOn=next==="discharged"?localDay(String(enrollment.metadata.endedAt??new Date().toISOString()),patient?.timezone??"UTC"):null;
    await s.update(serviceEpisodes).set({status:next,endedOn,version:episode.version+1,updatedAt:new Date()}).where(eq(serviceEpisodes.id,episode.id));
  }
}
