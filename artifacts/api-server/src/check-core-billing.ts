import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {eq,sql} from "drizzle-orm";
import {db,pool,patients,users} from "@workspace/db";
import {calculateBilling,assertBillingApprovalSafety} from "./lib/billing";
import {addRecord,patchRecord,type Actor,type Store} from "./lib/store";
import {billingApprovalErrors,BILLING_SAFEGUARDS_VERSION} from "./lib/billing-safeguards";

// All records, snapshots and audit rows are rolled back, even on assertion failure.
const rollback=new Error("EXPECTED_CORE_BILLING_ROLLBACK");
let checks=0;
async function run() {
  try {
    await db.transaction(async tx=>{
      await tx.execute(sql`select pg_advisory_xact_lock(7348202)`);
      const [user]=await tx.select().from(users).where(eq(users.email,"demo@mahalo.care"));
      assert.ok(user,"Public synthetic demo administrator must exist");
      const actor:Actor={id:user.id,name:"Synthetic billing verification",email:user.email,role:"admin",credential:"RN"};
      const pid=randomUUID();
      await tx.insert(patients).values({id:pid,mrn:`CORE-${randomUUID()}`,firstName:"Synthetic",lastName:"Core billing verification",dob:"1950-01-01",location:"Test billing home",timezone:"UTC",conditions:["Essential hypertension","Chronic low-back pain"]});
      const record=(kind:string,program:string,title:string,date:string,metadata:Record<string,unknown>={},status="active",value=0)=>
        addRecord(tx,kind,{patientId:pid,program,title,date:`2001-01-${date}T12:00:00.000Z`,status,metadata,value},actor);
      const enrollment=await record("enrollments","RPM","Synthetic RPM","01");
      await record("consents","RPM","Synthetic informed consent","01",{consentTypes:["program","device_sharing"]},"captured");
      await record("devices","RPM","Synthetic BP device","01",{setupCompleted:true,fdaCleared:true},"assigned");
      await record("careplans","RPM","Synthetic signed RPM plan","01",{signedAt:"2001-01-01T13:00:00Z"});
      const calculate=async()=>{
        const rows=(await calculateBilling(tx as Store,actor,"2001-01")).filter(r=>r.patientId===pid);
        checks++;return rows;
      };
      let rows=await calculate();
      const get=(code:string)=>rows.find(r=>r.metadata.cpt===code)!;
      assert.equal(get("99453").status,"blocked");
      await record("observations","RPM","Synthetic device BP","02",{source:"device",deviceCleared:true,valid:true},"recorded",130);
      rows=await calculate();assert.equal(get("99453").status,"blocked");
      await record("observations","RPM","Synthetic device BP","03",{source:"device",deviceCleared:true,valid:true},"recorded",128);
      rows=await calculate();
      assert.equal(get("99453").status,"candidate");
      assert.equal(get("99453").metadata.deviceDays,2);
      assert.equal((get("99453").metadata.sourceObservationIds as string[]).length,2);
      assert.equal(get("99445").status,"candidate");
      assert.equal(get("99454").status,"blocked");
      assert.equal(get("99453").metadata.safeguardsVersion,BILLING_SAFEGUARDS_VERSION);
      assert.deepEqual(billingApprovalErrors(get("99453"),rows),[]);
      await record("time","RPM","Synthetic management time","10",{activity:"review_data",credential:"RN",userId:actor.id,startedAt:"2001-01-10T12:00:00Z",endedAt:"2001-01-10T12:45:00Z"},"committed",45);
      await record("interactions","RPM","Synthetic completed two-way contact","10",{isLiveTwoWay:true,driver:"manual"},"completed");
      rows=await calculate();
      assert.equal(get("99458").status,"candidate");
      assert.equal((get("99458").metadata.sourceTimeIds as string[]).length,1,"Add-on lines need frozen source-time evidence too");
      await tx.update(patients).set({location:"Different visit office"}).where(eq(patients.id,pid));
      rows=await calculate();
      assert.equal(get("99453").metadata.location,"Test billing home","Recalculation must not silently change the period's billing home");
      await record("enrollments","CCM","Synthetic CCM","01");
      await record("consents","CCM","Synthetic CCM consent","01",{consentTypes:["program"]},"captured");
      await record("careplans","CCM","Legacy synthetic CCM plan","01",{signedAt:"2001-01-01T14:00:00Z"});
      await record("time","CCM","Actual synthetic care-management time","05",{activity:"care_coordination",credential:"RN",userId:actor.id,startedAt:"2001-01-05T12:00:00Z",endedAt:"2001-01-05T12:25:00Z"},"committed",25);
      rows=await calculate();assert.equal(get("99490").status,"blocked");
      assert.ok((get("99490").metadata.blockers as string[]).some(b=>b.includes("CCM:")));
      await record("careplans","CCM","Reviewed synthetic CCM qualification","06",{
        signedAt:"2001-01-06T12:00:00Z",problems:["Essential hypertension","Chronic low-back pain"],
        eligibilityDurationBasis:"12_months",riskRationale:"Documented risk of blood-pressure decompensation and functional decline requires coordinated management.",initiatingVisitReview:"Synthetic initiating visit completed on 2001-01-01 before starting care-management services.",
      });
      rows=await calculate();assert.equal(get("99490").status,"candidate");
      // Sequential rather than simultaneous activation must not bypass period exclusions.
      await patchRecord(tx,enrollment,{status:"discharged",metadata:{...enrollment.metadata,endedAt:"2001-01-19T23:59:59Z"}},actor,"synthetic_discharge");
      await record("enrollments","RTM","Synthetic RTM after RPM","20",{variant:"msk"});
      await record("consents","RTM","Synthetic RTM consent","20",{consentTypes:["program","device_sharing"]},"captured");
      await record("devices","RTM","Synthetic therapy app","20",{setupCompleted:true},"assigned");
      await record("careplans","RTM","Synthetic signed lumbar plan","20",{signedAt:"2001-01-20T13:00:00Z"});
      for(const date of ["21","22"]) await record("responses","RTM","Synthetic pain response",date,{instrument:"pain_nrs",source:"patient_reported"},"completed",4);
      rows=await calculate();
      for(const code of ["99453","98975"]) {
        assert.equal(get(code).status,"blocked",`${code}: overlapping monitoring must be blocked`);
        assert.ok((get(code).metadata.blockers as string[]).some(b=>b.includes("overlap")));
      }
      assert.equal(get("99490").status,"candidate","Distinct CCM services must remain available");
      assert.equal((get("98975").metadata.sourceObservationIds as string[]).length,2,"RTM must not borrow RPM readings");
      await tx.update(patients).set({status:"inactive"}).where(eq(patients.id,pid));
      rows=await calculate();
      assert.ok(rows.every(row=>row.status!=="candidate"),"Inactive patients must not retain stale approvable candidates");
      // Both production approval paths call this exact database-backed safety guard.
      const approvalPatient=randomUUID();
      await tx.insert(patients).values({id:approvalPatient,mrn:`CORE-${randomUUID()}`,firstName:"Synthetic",lastName:"Approval verification",dob:"1950-01-01",location:"Test billing home"});
      const approvalLine=(program:string,cpt:string,extra:Record<string,unknown>={})=>addRecord(tx,"billing",{patientId:approvalPatient,program,title:"Synthetic frozen approval fixture",status:"candidate",date:"2001-01-25T12:00:00Z",metadata:{period:"2001-01",cpt,closed:true,met:true,units:1,deviceDays:2,safeguardsVersion:BILLING_SAFEGUARDS_VERSION,...extra}},actor);
      const stale=await approvalLine("RPM","99453",{safeguardsVersion:null});
      await assert.rejects(()=>assertBillingApprovalSafety(tx,[stale]),/Reopen and recalculate/);checks++;
      const zero=await approvalLine("RPM","99453",{deviceDays:0});
      await assert.rejects(()=>assertBillingApprovalSafety(tx,[zero]),/2 counted/);checks++;
      const rpm=await approvalLine("RPM","99457"),rtm=await approvalLine("RTM","98980");
      await assert.rejects(()=>assertBillingApprovalSafety(tx,[rtm]),/overlap/);checks++;
      await assert.rejects(()=>assertBillingApprovalSafety(tx,[rpm,rtm]),/overlap/);checks++;
      const isolatedPatient=randomUUID();
      await tx.insert(patients).values({id:isolatedPatient,mrn:`CORE-${randomUUID()}`,firstName:"Synthetic",lastName:"Independent approval",dob:"1950-01-01",location:"Test billing home"});
      const independent=await addRecord(tx,"billing",{patientId:isolatedPatient,program:"RTM",title:"Synthetic independent frozen fixture",status:"candidate",metadata:{period:"2001-01",cpt:"98975",closed:true,met:true,deviceDays:2,safeguardsVersion:BILLING_SAFEGUARDS_VERSION}},actor);
      await assertBillingApprovalSafety(tx,[independent]);checks++;
      throw rollback;
    });
  } catch(error) {if(error!==rollback)throw error;}
  console.log(`PASS ${checks} real database checks: setup 0/1/2-day gates, base/add-on frozen evidence, billing home, CCM qualification, sequential RPM/RTM conflict, stale candidates and shared single/bulk approval safety. All changes rolled back.`);
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>pool.end());
