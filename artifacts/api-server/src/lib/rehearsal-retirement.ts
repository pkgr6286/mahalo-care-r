import {createHash} from "node:crypto";
import {and,eq,inArray,sql} from "drizzle-orm";
import {patients,records,settings,users,sessions,documents,datasetMemberships,caregiverGrants} from "@workspace/db";
import type {RehearsalRetirementInput,RehearsalRetirementPreview,RehearsalRetirementResult} from "@workspace/api-zod";
import {authorize} from "./access";
import {AppError} from "./errors";
import {writeAudit,type Actor,type Store} from "./store";

// Owner-approved, exact identities. Never infer deletion/retirement from names,
// a "Synthetic" prefix, age, or absence from the demonstration manifest.
export const approvedRehearsalCharts = [
  {id:"b4ab1f12-5ebe-49f7-beac-2d26a5ac6dd6",mrn:"MC-MWY8AZX8",firstName:"Synthetic",lastName:"RTMgy8azw8"},
  {id:"1473eb90-c7f3-4cb2-a833-c57db2dcf9af",mrn:"MC-MWY8YBQU",firstName:"Synthetic",lastName:"RPMCCMccekhtv"},
] as const;
export const retirementPhrase="RETIRE REHEARSAL CHARTS";
const reason="Owner-approved customer sandbox rehearsal retirement; signed evidence retained";

export async function rehearsalRetirementPreview(s:Store,actor:Actor):Promise<RehearsalRetirementPreview> {
  authorize(actor,"admin");
  const [state]=await s.select().from(settings).where(eq(settings.id,"clinical-demonstration-v1"));
  const ids=state?.value.patientIds;
  const curatedIds=Array.isArray(ids)&&ids.every(x=>typeof x==="string")?ids as string[]:[];
  const ps=await s.select().from(patients);
  const curated=ps.filter(p=>curatedIds.includes(p.id));
  const blockers:string[]=[];
  if(state?.value.synthetic!==true||curatedIds.length!==30||new Set(curatedIds).size!==30||
    curated.length!==30||curated.some(p=>p.dataset!=="clinical"))
    blockers.push("The prepared 30-patient curated roster could not be verified. No charts can be retired.");
  const targetIds:string[]=approvedRehearsalCharts.map(p=>p.id);
  const rs=await s.select().from(records).where(inArray(records.patientId,targetIds));
  const docs=await s.select({id:documents.id,patientId:documents.patientId,sha256:documents.sha256}).from(documents).where(inArray(documents.patientId,targetIds));
  const accounts=await s.select({id:users.id,patientId:users.patientId,status:users.status,role:users.role,email:users.email}).from(users).where(inArray(users.patientId,targetIds));
  const candidates=approvedRehearsalCharts.map(expected=>{
    const p=ps.find(row=>row.id===expected.id);
    const linked=rs.filter(r=>r.patientId===expected.id),portals=accounts.filter(u=>u.patientId===expected.id);
    let state:"ready"|"retired"|"missing"|"blocked"=!p?"missing":
      p.dataset==="validation"&&p.status==="inactive"?"retired":p.dataset==="clinical"?"ready":"blocked";
    if(p&&(p.mrn!==expected.mrn||p.firstName!==expected.firstName||p.lastName!==expected.lastName||
      curatedIds.includes(p.id)||portals.some(u=>u.role!=="patient"||!u.email.endsWith("@example.test"))))state="blocked";
    if(state==="blocked")blockers.push(`Identity or retention checks failed for ${expected.mrn}. Nothing will be changed.`);
    return {id:expected.id,mrn:expected.mrn,name:`${expected.firstName} ${expected.lastName}`,state,
      recordCount:linked.length,signedRecordCount:linked.filter(r=>r.status==="signed"||!!r.metadata.signedAt).length,
      documentCount:docs.filter(d=>d.patientId===expected.id).length,portalAccounts:portals.length};
  });
  const fingerprint=createHash("sha256").update(JSON.stringify({
    curatedIds:[...curatedIds].sort(),candidates,
    targets:ps.filter(p=>targetIds.includes(p.id)).map(p=>[p.id,p.updatedAt.toISOString(),p.status,p.dataset]).sort(),
    records:rs.map(r=>r.id).sort(),documents:docs.map(d=>[d.id,d.sha256]).sort(),
    accounts:accounts.map(u=>[u.id,u.status]).sort(),blockers,
  })).digest("hex");
  return {fingerprint,curatedPatients:curated.filter(p=>p.dataset==="clinical").length,
    readyToRetire:candidates.filter(c=>c.state==="ready").length,blockers,candidates};
}

/** Caller supplies one database transaction; no deletes of clinical/audit data. */
export async function retireRehearsalCharts(s:Store,actor:Actor,input:RehearsalRetirementInput):Promise<RehearsalRetirementResult> {
  authorize(actor,"admin");
  if(input.confirmation!==retirementPhrase)throw new AppError(400,"Type the exact retirement confirmation");
  await s.execute(sql`select pg_advisory_xact_lock(7348202)`);
  await s.select().from(settings).where(eq(settings.id,"clinical-demonstration-v1")).for("update");
  await s.select({id:patients.id}).from(patients).where(inArray(patients.id,approvedRehearsalCharts.map(p=>p.id))).for("update");
  await s.select({id:users.id}).from(users).where(inArray(users.patientId,approvedRehearsalCharts.map(p=>p.id))).for("update");
  const preview=await rehearsalRetirementPreview(s,actor);
  if(preview.blockers.length)throw new AppError(409,preview.blockers.join(" "));
  if(preview.readyToRetire&&input.fingerprint!==preview.fingerprint)
    throw new AppError(409,"The retirement preview changed. Refresh and review it before confirming.");
  let retiredPatients=0,disabledPortalAccounts=0,retainedRecords=0;
  for(const candidate of preview.candidates.filter(c=>c.state==="ready")) {
    const at=new Date();
    const rs=await s.select({id:records.id}).from(records).where(eq(records.patientId,candidate.id));
    const portals=await s.select({id:users.id,status:users.status}).from(users).where(eq(users.patientId,candidate.id)).for("update");
    await s.update(patients).set({dataset:"validation",status:"inactive",updatedAt:at}).where(eq(patients.id,candidate.id));
    const memberships=[
      {entityType:"patient",entityId:candidate.id,dataset:"validation",reason},
      ...rs.map(r=>({entityType:"record",entityId:r.id,dataset:"validation",reason})),
      ...portals.map(u=>({entityType:"user",entityId:u.id,dataset:"validation",reason})),
    ];
    await s.insert(datasetMemberships).values(memberships).onConflictDoUpdate({
      target:[datasetMemberships.entityType,datasetMemberships.entityId],set:{dataset:"validation",reason,classifiedAt:at},
    });
    if(portals.length){
      const ids=portals.map(u=>u.id);
      await s.update(users).set({status:"inactive"}).where(inArray(users.id,ids));
      await s.delete(sessions).where(inArray(sessions.userId,ids));
      disabledPortalAccounts+=portals.filter(u=>u.status!=="inactive").length;
    }
    await s.update(caregiverGrants).set({status:"revoked",revokedAt:at,reason})
      .where(and(eq(caregiverGrants.patientId,candidate.id),eq(caregiverGrants.status,"active")));
    await writeAudit(s,actor,"retire_customer_rehearsal",candidate.id,candidate.id,{
      dataset:"validation",retainedRecords:rs.length,retainedDocuments:candidate.documentCount,preservesSignedHistory:true,
    });
    retiredPatients++;retainedRecords+=rs.length;
  }
  return {retiredPatients,disabledPortalAccounts,retainedRecords};
}
