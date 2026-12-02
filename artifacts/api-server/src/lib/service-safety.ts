import { and, asc, eq, isNull, lte, sql } from "drizzle-orm";
import { patients, records, serviceCapabilities, serviceEpisodes, serviceReviews, users } from "@workspace/db";
import {clinicalAccount,clinicalPatient} from "./datasets";
import {staffRoleAt} from "./staff-identity";
import {hasPermission} from "./access";
import {localDay} from "./periods";
import {coversDay,unacknowledgedSafety} from "./service-readiness";
import {patchRecord,writeAudit,type Store,type Actor} from "./store";

export const serviceSafetyDeadlineSql=()=>sql`COALESCE(care_safe_timestamp(${records.metadata}->>'dueAt'),${serviceReviews.acknowledgementDueAt},${serviceReviews.occurredAt})`;

/** In-app backup assignment only. Does not assert contact, clinical response or SMS delivery. */
export async function escalateServiceSafety(s:Store,actor:Actor) {
  const now=new Date();
  const due=await s.select({review:serviceReviews,episode:serviceEpisodes,patient:patients,task:records})
    .from(serviceReviews).innerJoin(serviceEpisodes,eq(serviceReviews.episodeId,serviceEpisodes.id))
    .innerJoin(patients,eq(serviceReviews.patientId,patients.id))
    .innerJoin(records,and(eq(records.patientId,patients.id),eq(records.kind,"tasks"),
      sql`(${records.metadata}->>'serviceReviewId'=${serviceReviews.id} OR ${records.metadata}->>'serviceSourceId'=${serviceReviews.id})`))
    .where(and(eq(serviceReviews.kind,"safety"),isNull(serviceReviews.relatedReviewId),
      sql`${serviceSafetyDeadlineSql()}<=${now}`,
      eq(patients.status,"active"),clinicalPatient,sql`${records.status} NOT IN ('completed','cancelled')`,
      sql`COALESCE(${records.metadata}->>'safetyEscalatedAt','')=''`,
      sql`(COALESCE(${records.metadata}->>'acknowledgedAt','')='' OR ${records.metadata}->>'handoffAcknowledgementRequired'='true')`))
    .orderBy(asc(serviceReviews.acknowledgementDueAt),asc(serviceReviews.id)).limit(200);
  if(!due.length) return {escalated:0,unroutable:0,delivery:"in_app_tasks_only"};
  const capabilities=await s.select().from(serviceCapabilities);
  const staff=await s.select({id:users.id,name:users.name,role:users.role,locationScopes:users.locationScopes,siteRoles:users.siteRoles})
    .from(users).where(and(eq(users.status,"active"),clinicalAccount));
  let escalated=0,unroutable=0;
  for(const item of due) {
    const day=localDay(now.toISOString(),item.patient.timezone);
    const cap=capabilities.filter(c=>c.scope==="clinical"&&c.billingEntity===item.episode.billingEntity&&coversDay(c,day))
      .sort((a,b)=>b.updatedAt.getTime()-a.updatedAt.getTime())[0];
    const episodeReviews=await s.select().from(serviceReviews).where(eq(serviceReviews.episodeId,item.episode.id));
    if(!unacknowledgedSafety(episodeReviews,cap?.backupOwnerId).some(r=>r.id===item.review.id)) continue;
    const backup=cap?.status==="reviewed"?staff.find(u=>u.id===cap.backupOwnerId):undefined;
    const role=backup?staffRoleAt(backup,item.patient.location):null;
    const routable=!!backup&&!!role&&hasPermission({...actor,role},"clinical.write");
    await patchRecord(s,item.task,{status:"open",severity:"critical",assignee:routable?backup.name:item.task.assignee||"Unassigned",
      description:`${item.task.description}\n${routable?"Acknowledgement overdue: assigned to the named backup in the staff queue.":"Acknowledgement overdue: NO active, authorized backup route. Immediate practice follow-up required."} No external notification or clinical response is implied.`,
      metadata:{...item.task.metadata,safetyEscalatedAt:now.toISOString(),originalAssignedUserId:item.review.assignedToId,
        assignedUserId:routable?backup.id:item.task.metadata.assignedUserId??null,escalationDelivery:"in_app_tasks_only",
        escalationState:routable?"backup_assignment":"unroutable",acknowledgementStillRequired:true}},
      actor,"escalate_behavioral_safety");
    await writeAudit(s,actor,"behavioral_safety_escalation",item.review.id,item.patient.id,
      {routing:routable?"named_backup":"unroutable",delivery:"in_app_tasks_only"});
    if(routable)escalated++;else unroutable++;
  }
  return {escalated,unroutable,delivery:"in_app_tasks_only"};
}
