import {and,eq,inArray,sql} from "drizzle-orm";
import {datasetMemberships,patients,records,users,sessions,passwordTokens} from "@workspace/db";
import {config} from "./config";
import type {Store} from "./store";

/** Retire precisely this run's owned identities, including directory rows made later by synchronization. */
export async function retainValidationRun(s:Store,run:string){
  if(config.NODE_ENV!=="development"||config.DATA_CLASS!=="synthetic"||!/^[0-9a-f-]{36}$/.test(run))throw new Error("Validation retention requires a synthetic development run UUID");
  const reason=`Local validation ${run}`;
  const rows=await s.select().from(datasetMemberships).where(eq(datasetMemberships.reason,reason));
  const userIds=rows.filter(r=>r.entityType==="user").map(r=>r.entityId);
  for(const row of rows.filter(r=>r.entityType==="patient"))await s.update(patients).set({dataset:"validation"}).where(eq(patients.id,row.entityId));
  if(userIds.length){
    const directory=await s.select({id:records.id}).from(records).where(and(eq(records.kind,"staff"),sql`${records.metadata}->>'userId' IN (${sql.join(userIds.map(id=>sql`${id}`),sql`,`)})`));
    if(directory.length)await s.insert(datasetMemberships).values(directory.map(r=>({entityType:"record",entityId:r.id,dataset:"validation",reason})))
      .onConflictDoUpdate({target:[datasetMemberships.entityType,datasetMemberships.entityId],set:{dataset:"validation",reason}});
    await s.update(users).set({status:"inactive"}).where(inArray(users.id,userIds));
    await s.delete(sessions).where(inArray(sessions.userId,userIds));
    await s.update(passwordTokens).set({usedAt:new Date()}).where(inArray(passwordTokens.userId,userIds));
  }
  await s.update(datasetMemberships).set({dataset:"validation"}).where(eq(datasetMemberships.reason,reason));
  return rows.length;
}
