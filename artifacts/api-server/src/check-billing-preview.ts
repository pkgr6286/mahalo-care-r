import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {eq,sql} from "drizzle-orm";
import {db,pool,patients,users,records,audit} from "@workspace/db";
import {GetPatientBillingPreviewResponse} from "@workspace/api-zod";
import {calculateBilling,evaluateBillingRecords} from "./lib/billing";
import {previewPatientBilling} from "./lib/billing-preview";
import {addRecord,allRecords,type Actor,type Store} from "./lib/store";
import {policyCatalog} from "./lib/program-policies";
import {config} from "./lib/config";
import {logger} from "./lib/logger";

if(config.NODE_ENV!=="development"||config.DATA_CLASS!=="synthetic")throw new Error("Billing-preview checks require synthetic development.");
const rollback=new Error("EXPECTED_PREVIEW_ROLLBACK");
let checks=0;
const hash=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
async function run() {
  try {
    await db.transaction(async s=>{
      await s.execute(sql`select pg_advisory_xact_lock(7348202)`);
      const [user]=await s.select().from(users).where(eq(users.email,"demo@mahalo.care"));
      assert.ok(user);
      const actor:Actor={id:user.id,name:"Synthetic preview verification",email:user.email,role:"admin",credential:"RN"};
      const pid=randomUUID(),period="2002-01";
      await s.insert(patients).values({id:pid,mrn:`PREVIEW-${pid}`,firstName:"Synthetic",lastName:"Preview rollback",dob:"1950-01-01",location:"Preview billing home",timezone:"UTC",conditions:["Hypertension","Chronic low-back pain"]});
      const record=(kind:string,program:string,day:string,metadata:Record<string,unknown>={},status="active",value=0)=>addRecord(s,kind,{patientId:pid,program,title:`Synthetic ${kind}`,date:`2002-01-${day}T12:00:00Z`,metadata,status,value},actor);
      const enrollment=await record("enrollments","RPM","01");
      await record("consents","RPM","01",{consentTypes:["program","device_sharing"]},"captured");
      await record("devices","RPM","01",{setupCompleted:true,fdaCleared:true});
      await record("careplans","RPM","01",{signedAt:"2002-01-01T12:00:00Z"});
      for(const day of ["02","03"])await record("observations","RPM",day,{valid:true,source:"device",deviceCleared:true},"recorded",130);
      await record("time","RPM","10",{activity:"review_data",credential:"RN",userId:actor.id,startedAt:"2002-01-10T12:00:00Z",endedAt:"2002-01-10T12:45:00Z"},"committed",45);
      await record("interactions","RPM","10",{isLiveTwoWay:true,driver:"manual"},"completed");
      const forbidden=()=>{throw new Error("Preview attempted a write or execute");};
      const readOnly:Store={select:s.select.bind(s),insert:forbidden,update:forbidden,delete:forbidden,execute:forbidden};
      const before=hash({records:await s.select().from(records).where(eq(records.patientId,pid)),audit:await s.select().from(audit).where(eq(audit.patientId,pid))});
      const preview=GetPatientBillingPreviewResponse.parse(await previewPatientBilling(readOnly,actor,pid,period));
      const after=hash({records:await s.select().from(records).where(eq(records.patientId,pid)),audit:await s.select().from(audit).where(eq(audit.patientId,pid))});
      assert.equal(before,after);assert.ok(preview.previewOnly);checks++;
      assert.equal(preview.lines.find(r=>r.cpt==="99453")?.status,"requirements_met");checks++;
      assert.ok(preview.lines.every(r=>r.savedRecordId===null));checks++;
      const calculated=(await calculateBilling(s,actor,period)).filter(r=>r.patientId===pid);
      assert.deepEqual(preview.lines.map(r=>[r.cpt,r.status,r.minutes,r.deviceDays,r.units,r.blockers]),calculated.map(r=>[r.metadata.cpt,r.status==="candidate"?"requirements_met":"blocked",r.metadata.minutes,r.metadata.deviceDays,r.metadata.units,r.metadata.blockers]));checks++;
      const source=(await allRecords(s)).filter(r=>r.patientId===pid);
      const [p]=await s.select().from(patients).where(eq(patients.id,pid));
      const pure=evaluateBillingRecords(source,[p!],await policyCatalog(s),period).find(r=>r.metadata.cpt==="99453")!;
      assert.equal(pure.metadata.enrollmentId,enrollment.id);checks++;
      const time=source.find(r=>r.kind==="time")!;
      await s.update(records).set({metadata:{...time.metadata,locked:true,period}}).where(eq(records.id,time.id));
      const approved=calculated.find(r=>r.metadata.cpt==="99453")!;
      await s.update(records).set({status:"approved",metadata:{...approved.metadata,closed:true,safeguardsVersion:"historical",location:"Original frozen home"}}).where(eq(records.id,approved.id));
      const locked=calculated.find(r=>r.metadata.cpt==="99457")!;
      await s.update(records).set({metadata:{...locked.metadata,closed:true,safeguardsVersion:"historical"}}).where(eq(records.id,locked.id));
      const frozenBefore=hash(await s.select().from(records).where(eq(records.patientId,pid)));
      const closed=GetPatientBillingPreviewResponse.parse(await previewPatientBilling(readOnly,actor,pid,period));
      assert.equal(closed.savedPeriodClosed,true);checks++;
      assert.equal(closed.lines.find(r=>r.cpt==="99453")?.status,"approved_history");
      assert.equal(closed.lines.find(r=>r.cpt==="99453")?.location,"Original frozen home");checks++;
      assert.equal(closed.lines.find(r=>r.cpt==="99457")?.savedClosed,true);
      assert.equal(closed.lines.find(r=>r.cpt==="99457")?.savedSafeguardsCurrent,false);checks++;
      assert.equal(hash(await s.select().from(records).where(eq(records.patientId,pid))),frozenBefore);checks++;
      await assert.rejects(()=>calculateBilling(s,actor,period),/period is closed/);checks++;
      await assert.rejects(()=>previewPatientBilling(readOnly,{...actor,role:"care_manager"},pid,period),e=>e instanceof Error&&"status" in e&&e.status===403);checks++;
      for(const role of ["patient","caregiver","emergency_read_only"]) {
        await assert.rejects(()=>previewPatientBilling(readOnly,{...actor,role,patientId:pid},pid,period),e=>e instanceof Error&&"status" in e&&e.status===403);checks++;
      }
      await assert.rejects(()=>previewPatientBilling(readOnly,{...actor,role:"billing",locationScopes:["Not this home"]},pid,period),e=>e instanceof Error&&"status" in e&&e.status===403);checks++;
      const allowed=await previewPatientBilling(readOnly,{...actor,role:"read_only",locationScopes:["Preview billing home"]},pid,period);
      assert.equal(allowed.patientId,pid);checks++;
      await assert.rejects(()=>previewPatientBilling(readOnly,actor,pid,"2099-01"),/valid current or historical/);checks++;
      await assert.rejects(()=>previewPatientBilling(readOnly,actor,pid,"2002-13"),/valid current or historical/);checks++;
      await s.update(patients).set({dataset:"validation"}).where(eq(patients.id,pid));
      await assert.rejects(()=>previewPatientBilling(readOnly,actor,pid,period),/Clinical patient not found/);checks++;
      throw rollback;
    });
  } catch(error){if(error!==rollback)throw error;}

  // These retained synthetic cases are inspected in a PostgreSQL-enforced read-only transaction.
  // No eligibility, time, contact, plans, snapshots, periods or audit records are invented.
  await db.transaction(async s=>{
    const [user]=await s.select().from(users).where(eq(users.email,"demo@mahalo.care"));
    assert.ok(user);
    const actor:Actor={id:user.id,name:user.name,email:user.email,role:"admin",credential:"RN"};
    for(const pid of ["b4ab1f12-5ebe-49f7-beac-2d26a5ac6dd6","1473eb90-c7f3-4cb2-a833-c57db2dcf9af"]) {
      const preview=GetPatientBillingPreviewResponse.parse(await previewPatientBilling(s,actor,pid,new Date().toISOString().slice(0,7)));
      assert.ok(preview.lines.length,"Retained case must have evaluable program lines");
      assert.ok(preview.lines.every(l=>l.status!=="requirements_met"),"Short real timers and limited demo days must not be silently inflated into eligibility");
      checks++;
      logger.info({mrn:preview.mrn,period:preview.period,savedPeriodClosed:preview.savedPeriodClosed,lines:preview.lines.map(l=>({program:l.program,cpt:l.cpt,status:l.status,minutes:l.minutes,deviceDays:l.deviceDays,blockers:l.blockers,evidence:l.evidence.length}))},"Synthetic retained-case read-only preview");
    }
  },{isolationLevel:"repeatable read",accessMode:"read only"});
  logger.info({checks},"Billing preview verification passed; fixture changes rolled back and retained cases inspected read-only");
}
run().catch(error=>{logger.error({err:error},"Billing preview verification failed");process.exitCode=1;}).finally(()=>pool.end());
