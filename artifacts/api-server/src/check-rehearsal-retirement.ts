import assert from "node:assert/strict";
import {createHash,randomUUID} from "node:crypto";
import {and,eq,inArray,sql} from "drizzle-orm";
import {db,pool,patients,records,documents,audit,settings,users,sessions,datasetMemberships} from "@workspace/db";
import {approvedRehearsalCharts,rehearsalRetirementPreview,retireRehearsalCharts,retirementPhrase} from "./lib/rehearsal-retirement";
import {allRecords,type Actor} from "./lib/store";
import {assertPatientAccess,scopedPatients} from "./lib/access";
import {config} from "./lib/config";

if(config.NODE_ENV!=="development"||config.DATA_CLASS!=="synthetic")throw new Error("Retirement checks require synthetic development");
const rollback=new Error("EXPECTED_RETIREMENT_ROLLBACK");
const hash=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const targetIds=approvedRehearsalCharts.map(p=>p.id);
const actor:Actor={id:"demo-admin",name:"Sarah Mitchell",email:"demo@mahalo.care",role:"admin",credential:"RN"};
let checks=0;
try {
  const originalPreview=await rehearsalRetirementPreview(db,actor);
  await db.transaction(async s=>{
    await s.execute(sql`select pg_advisory_xact_lock(7348202)`);
    // Repeatable after development retirement: make only the two exact owned
    // fixtures clinical inside this uncommitted transaction. Other sessions
    // never see them reactivated, and the outer rollback restores every row.
    if(originalPreview.readyToRetire===0&&originalPreview.blockers.length===0&&originalPreview.candidates.every(c=>c.state==="retired")){
      await s.update(patients).set({dataset:"clinical",status:"active"}).where(inArray(patients.id,targetIds));
      await s.update(users).set({status:"active"}).where(and(eq(users.role,"patient"),inArray(users.patientId,targetIds)));
      await s.update(datasetMemberships).set({dataset:"clinical"}).where(and(eq(datasetMemberships.entityType,"record"),
        inArray(datasetMemberships.entityId,s.select({id:records.id}).from(records).where(inArray(records.patientId,targetIds)))));
    }
    const before=await rehearsalRetirementPreview(s,actor);
    assert.equal(before.curatedPatients,30);assert.deepEqual(before.blockers,[]);checks++;
    assert.equal(before.readyToRetire,2,"The two exact approved rehearsal fixtures are required in development");checks++;
    const request={confirmation:retirementPhrase,fingerprint:before.fingerprint};
    for(const role of ["clinical_admin","care_manager","billing","read_only","patient","caregiver"]) {
      await assert.rejects(rehearsalRetirementPreview(s,{...actor,role}),/role does not permit/);
      await assert.rejects(retireRehearsalCharts(s,{...actor,role},request),/role does not permit/);checks++;
    }
    await assert.rejects(retireRehearsalCharts(s,actor,{...request,confirmation:"yes"}),/exact retirement confirmation/);checks++;
    await assert.rejects(retireRehearsalCharts(s,actor,{...request,fingerprint:"stale"}),/preview changed/);checks++;
    // Refuse even the exact approved ID when its identity no longer matches.
    await s.update(patients).set({lastName:"NOT THE APPROVED REHEARSAL IDENTITY"}).where(eq(patients.id,targetIds[0]!));
    assert.ok((await rehearsalRetirementPreview(s,actor)).blockers.length);checks++;
    await assert.rejects(retireRehearsalCharts(s,actor,request),/Identity or retention/);checks++;
    await s.update(patients).set({lastName:approvedRehearsalCharts[0].lastName}).where(eq(patients.id,targetIds[0]!));
    const [manifest]=await s.select().from(settings).where(eq(settings.id,"clinical-demonstration-v1"));
    const originalManifest=manifest!.value;
    await s.update(settings).set({value:{...originalManifest,patientIds:[...(originalManifest.patientIds as string[]).slice(0,29),targetIds[0]]}}).where(eq(settings.id,manifest!.id));
    await assert.rejects(retireRehearsalCharts(s,actor,request),/Nothing will be changed/);checks++;
    await s.update(settings).set({value:originalManifest}).where(eq(settings.id,manifest!.id));
    const psBefore=await s.select().from(patients).orderBy(patients.id);
    const rsBefore=await s.select().from(records).orderBy(records.id);
    const docsBefore=await s.select().from(documents).orderBy(documents.id);
    const auditBefore=await s.select().from(audit).orderBy(audit.id);
    const accounts=await s.select({id:users.id}).from(users).where(inArray(users.patientId,targetIds));
    assert.equal(accounts.length,2);checks++;
    const fakeSession=randomUUID();
    await s.insert(sessions).values({tokenHash:fakeSession,userId:accounts[0]!.id,expiresAt:new Date(Date.now()+60000)});
    const result=await retireRehearsalCharts(s,actor,{
      confirmation:retirementPhrase,fingerprint:(await rehearsalRetirementPreview(s,actor)).fingerprint,
    });
    assert.equal(result.retiredPatients,2);assert.equal(result.disabledPortalAccounts,2);checks++;
    const after=await rehearsalRetirementPreview(s,actor);
    assert.equal(after.readyToRetire,0);assert.ok(after.candidates.every(c=>c.state==="retired"));checks++;
    const psAfter=await s.select().from(patients).orderBy(patients.id);
    assert.ok(psAfter.filter(p=>targetIds.includes(p.id as typeof targetIds[number])).every(p=>p.dataset==="validation"&&p.status==="inactive"));checks++;
    assert.equal(hash(psBefore.filter(p=>!targetIds.includes(p.id as typeof targetIds[number]))),hash(psAfter.filter(p=>!targetIds.includes(p.id as typeof targetIds[number]))));checks++;
    assert.equal(hash(rsBefore),hash(await s.select().from(records).orderBy(records.id)));checks++;
    assert.equal(hash(docsBefore),hash(await s.select().from(documents).orderBy(documents.id)));checks++;
    const auditAfter=await s.select().from(audit).orderBy(audit.id),newIds=new Set(auditBefore.map(a=>a.id));
    assert.equal(hash(auditBefore),hash(auditAfter.filter(a=>newIds.has(a.id))));checks++;
    assert.equal(auditAfter.length-auditBefore.length,2);checks++;
    assert.equal((await s.select().from(sessions).where(eq(sessions.tokenHash,fakeSession))).length,0);checks++;
    const inactive=await s.select({status:users.status}).from(users).where(inArray(users.id,accounts.map(u=>u.id)));
    assert.ok(inactive.every(u=>u.status==="inactive"));checks++;
    assert.equal((await allRecords(s)).filter(r=>r.patientId&&targetIds.includes(r.patientId as typeof targetIds[number])).length,0);checks++;
    assert.equal(scopedPatients(actor,psAfter).filter(p=>targetIds.includes(p.id as typeof targetIds[number])).length,0);checks++;
    await assert.rejects(assertPatientAccess(actor,targetIds[0]!,s),/not in the active clinical dataset/);checks++;
    const membership=await s.select().from(datasetMemberships).where(and(eq(datasetMemberships.entityType,"patient"),inArray(datasetMemberships.entityId,targetIds)));
    assert.equal(membership.length,2);checks++;
    assert.deepEqual(await retireRehearsalCharts(s,actor,request),{retiredPatients:0,disabledPortalAccounts:0,retainedRecords:0});checks++;
    assert.equal((await s.select().from(audit)).length,auditAfter.length);checks++;
    throw rollback;
  }).catch(error=>{if(error!==rollback)throw error;});
  const final=await rehearsalRetirementPreview(db,actor);
  assert.equal(final.fingerprint,originalPreview.fingerprint);checks++;
  process.stdout.write(`Passed ${checks} rollback-only rehearsal-retirement checks. Development retirement and test session rolled back; no production writes.\n`);
} finally {await pool.end();}
