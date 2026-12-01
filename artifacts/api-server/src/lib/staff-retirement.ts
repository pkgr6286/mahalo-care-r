import {createHash} from "node:crypto";
import {eq,sql} from "drizzle-orm";
import {datasetMemberships,patients,records,settings,users,sessions,passwordTokens} from "@workspace/db";
import {authorize} from "./access";
import {AppError} from "./errors";
import {writeAudit,type Actor,type Store} from "./store";
import type {StaffRetirementPreview,StaffRetirementResult,RehearsalRetirementInput} from "@workspace/api-zod";

export const staffRetirementPhrase="RETIRE VERIFIED TEST STAFF";
const reason="Verified legacy automated test account; retained outside customer lists";
type User=typeof users.$inferSelect;
/** These non-UUID IDs and exact labels are emitted only by the three checked-in harnesses. */
export function staffGenerator(u:Pick<User,"id"|"name"|"email"|"role"|"credential"|"patientId"|"npi">){
  const match=/^(worklist|ai-review|workflow)-([0-9a-f]{8})$/.exec(u.id);
  if(!match)return null;
  const expected=match[1]==="worklist"?`Scoped ${match[2]}`:match[1]==="ai-review"?`Synthetic scoped ${match[2]}`:`Synthetic workflow ${match[2]}`;
  return u.name===expected&&u.email===`${u.id}@example.test`&&u.role==="care_manager"&&u.credential==="RN"&&!u.patientId&&!u.npi
    ?`Exact ${match[1]} harness ID, email, label, role and credential match`:null;
}
export async function staffRetirementPreview(s:Store,actor:Actor):Promise<StaffRetirementPreview>{
  authorize(actor,"admin");
  const us=await s.select().from(users).orderBy(users.id);
  const rs=await s.select().from(records).orderBy(records.id);
  const ps=await s.select().from(patients);
  const ms=await s.select().from(datasetMemberships);
  const [manifest]=await s.select().from(settings).where(eq(settings.id,"clinical-demonstration-v1"));
  const curated=manifest?.value.patientIds;
  const blockers:string[]=[];
  if(manifest?.value.synthetic!==true||!Array.isArray(curated)||curated.length!==30||new Set(curated).size!==30||ps.filter(p=>curated.includes(p.id)&&p.dataset==="clinical").length!==30)
    blockers.push("The curated 30-patient practice could not be verified. Nothing can be retired.");
  const excluded=(type:string,id:string)=>ms.some(m=>m.entityType===type&&m.entityId===id&&["legacy","validation"].includes(m.dataset));
  const candidates=us.filter(u=>/^(worklist|ai-review|workflow)-/.test(u.id)||/^(worklist|ai-review|workflow)-[0-9a-f]{8}@example\.test$/.test(u.email)).map(u=>{
    const directory=rs.filter(r=>r.kind==="staff"&&r.metadata.userId===u.id);
    const errors:string[]=[];
    const provenance=staffGenerator(u);
    if(!provenance)errors.push("Identity does not exactly match the checked-in test generator.");
    if(u.status!=="inactive")errors.push("Account is not already inactive.");
    const references=rs.filter(r=>r.kind!=="staff"&&!excluded("record",r.id)&&(!r.patientId||ps.some(p=>p.id===r.patientId&&p.dataset==="clinical"))&&!["voided","discarded","inactive","superseded"].includes(r.status)&&
      (r.createdBy===u.id||r.assignee===u.name||Object.values(r.metadata).includes(u.id)));
    if(ps.some(p=>p.careManager===u.name)||references.length)errors.push(`Clinical ownership or retained evidence needs review (${references.length} record references).`);
    if(directory.some(r=>r.patientId||r.metadata.identitySource!=="staff_account"||r.title!==u.name||r.metadata.email!==u.email))errors.push("Linked directory identity is inconsistent.");
    const retired=excluded("user",u.id)&&directory.every(r=>excluded("record",r.id));
    return {id:u.id,name:u.name,email:u.email,state:retired?"retired" as const:errors.length?"blocked" as const:"ready" as const,directoryIds:directory.map(r=>r.id),blockers:errors,provenance:provenance??"Unconfirmed candidate — manual review required"};
  });
  // Bind every dependency and identity, not only row counts. Dates use epoch milliseconds consistently.
  const fingerprint=createHash("sha256").update(JSON.stringify({curated,candidates,users:us.map(u=>[u.id,u.status,u.locationScopes,u.siteRoles]),records:rs.map(r=>[r.id,r.updatedAt.toISOString(),r.createdBy,r.assignee,r.metadata]),patients:ps.map(p=>[p.id,p.dataset,p.careManager]),memberships:ms.map(m=>[m.entityType,m.entityId,m.dataset]).sort(),blockers})).digest("hex");
  return {fingerprint,candidates,blockers,curatedPatients:Array.isArray(curated)?ps.filter(p=>curated.includes(p.id)&&p.dataset==="clinical").length:0,ready:candidates.filter(c=>c.state==="ready").length,retired:candidates.filter(c=>c.state==="retired").length};
}
export async function retireTestStaff(s:Store,actor:Actor,input:RehearsalRetirementInput):Promise<StaffRetirementResult>{
  authorize(actor,"admin");
  if(input.confirmation!==staffRetirementPhrase)throw new AppError(400,"Type the exact staff retirement confirmation");
  await s.execute(sql`select pg_advisory_xact_lock(7348202)`);
  // Serialize dependencies with concurrent patient/record edits; preserve every row and audit attribution.
  await s.execute(sql`LOCK TABLE care_users,care_records,care_patients,care_dataset_memberships,care_settings IN SHARE ROW EXCLUSIVE MODE`);
  const p=await staffRetirementPreview(s,actor);
  if(p.blockers.length)throw new AppError(409,p.blockers.join(" "));
  if(p.ready&&input.fingerprint!==p.fingerprint)throw new AppError(409,"The staff preview changed. Refresh and review the exact candidates.");
  let retiredAccounts=0,retiredDirectoryEntries=0;
  for(const candidate of p.candidates.filter(c=>c.state==="ready")){
    const at=new Date(),ids=candidate.directoryIds;
    await s.insert(datasetMemberships).values([{entityType:"user",entityId:candidate.id,dataset:"validation",reason},...ids.map(id=>({entityType:"record",entityId:id,dataset:"validation",reason}))])
      .onConflictDoUpdate({target:[datasetMemberships.entityType,datasetMemberships.entityId],set:{dataset:"validation",reason,classifiedAt:at}});
    await s.delete(sessions).where(eq(sessions.userId,candidate.id));
    await s.update(passwordTokens).set({usedAt:at}).where(eq(passwordTokens.userId,candidate.id));
    await writeAudit(s,actor,"retire_verified_test_staff",candidate.id,null,{directoryIds:ids,provenance:candidate.provenance,preservesHistory:true,dataset:"validation"});
    retiredAccounts++;retiredDirectoryEntries+=ids.length;
  }
  return {retiredAccounts,retiredDirectoryEntries,remainingReady:0};
}
