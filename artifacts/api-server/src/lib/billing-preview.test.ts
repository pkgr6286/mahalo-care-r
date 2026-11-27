import {test} from "node:test";
import assert from "node:assert/strict";
import type {PatientRow,RecordRow} from "@workspace/db";
import {evaluateBillingRecords} from "./billing";
import {billingPreviewEvidence} from "./billing-preview";

const date="2002-01-31T23:59:59.000Z";
const patient={id:"synthetic-preview",firstName:"Synthetic",lastName:"Preview",status:"active",dataset:"clinical",timezone:"UTC",conditions:["Hypertension","Chronic pain"],location:"Billing home",payer:"Medicare"} as PatientRow;
function record(id:string,kind:string,program="RPM",metadata:Record<string,unknown>={},day="01",status="active",value=0):RecordRow {
  return {id,kind,patientId:patient.id,program,title:`Synthetic ${kind}`,status,severity:"low",description:"",assignee:"Unassigned",date:`2002-01-${day}T12:00:00.000Z`,value,unit:kind==="time"?"min":"",metadata,createdBy:"synthetic",createdAt:new Date(date),updatedAt:new Date(date)};
}
function rpmRecords() {
  return [
    record("enrollment","enrollments"),
    record("consent","consents","RPM",{consentTypes:["program","device_sharing"]},"01","captured"),
    record("device","devices","RPM",{setupCompleted:true,fdaCleared:true}),
    record("plan","careplans","RPM",{signedAt:"2002-01-01T12:00:00Z"}),
    record("day1","observations","RPM",{source:"device",deviceCleared:true,valid:true},"02"),
    record("day2","observations","RPM",{source:"device",deviceCleared:true,valid:true},"03"),
    record("time","time","RPM",{activity:"review_data",credential:"RN"},"10","committed",45),
    record("contact","interactions","RPM",{isLiveTwoWay:true,driver:"manual"},"10","completed"),
  ];
}
const evaluate=(rs:RecordRow[])=>evaluateBillingRecords(rs,[patient],[],"2002-01",new Date(date));

test("pure billing evaluation does not mutate its sources and produces source-linked eligible lines",()=>{
  const rs=rpmRecords(),before=JSON.stringify(rs);
  const rows=evaluate(rs);
  assert.equal(JSON.stringify(rs),before);
  assert.equal(rows.find(r=>r.metadata.cpt==="99453")?.status,"candidate");
  assert.equal(rows.find(r=>r.metadata.cpt==="99458")?.status,"candidate");
  assert.deepEqual(rows.find(r=>r.metadata.cpt==="99458")?.metadata.sourceTimeIds,["time"]);
});
test("preview distinguishes setup episode evidence from the rolling supply window",()=>{
  const rows=evaluate(rpmRecords());
  const setup=rows.find(r=>r.metadata.cpt==="99453")!,supply=rows.find(r=>r.metadata.cpt==="99445")!;
  assert.equal(setup.metadata.periodKind,"episode");
  assert.equal(setup.metadata.deviceDays,2);
  assert.equal(supply.metadata.periodKind,"rolling_30_days");
  assert.deepEqual(supply.metadata.supplyWindow,{startDay:"2002-01-01",endDayExclusive:"2002-01-31",complete:true});
});
test("pure evaluation uses closed snapshots as provenance without changing their frozen state",()=>{
  const rs=rpmRecords();
  rs.push(record("saved","billing","RPM",{period:"2002-01",cpt:"99453",enrollmentId:"enrollment",closed:true,location:"Original billing home",billingProvider:"Original provider",payer:"Medicare"},"31","blocked"));
  const before=JSON.stringify(rs),fresh=evaluate(rs).find(r=>r.id==="saved")!;
  assert.equal(fresh.status,"candidate");
  assert.equal(fresh.metadata.closed,false);
  assert.equal(fresh.metadata.location,"Original billing home");
  assert.equal(fresh.metadata.billingProvider,"Original provider");
  assert.equal(JSON.stringify(rs),before);
});
test("approved history is retained exactly, not freshly reapproved or rewritten",()=>{
  const rs=rpmRecords(),approved=record("approved","billing","RPM",{period:"2002-01",cpt:"99453",enrollmentId:"enrollment",closed:true,safeguardsVersion:"historical"},"31","approved");
  rs.push(approved);
  assert.deepEqual(evaluate(rs).find(r=>r.id==="approved"),approved);
});
test("preview's shared evaluation blocks simultaneous monitoring symmetrically",()=>{
  const rs=rpmRecords();
  rs.push(record("rtm","enrollments","RTM"),record("rtmc","consents","RTM",{consentTypes:["program","device_sharing"]},"01","captured"),record("rtmd","devices","RTM",{setupCompleted:true}),record("rtmp","careplans","RTM",{signedAt:"2002-01-01T12:00:00Z"}));
  for(const day of ["02","03"])rs.push(record(`rtm${day}`,"responses","RTM",{instrument:"pain_nrs",source:"patient_reported"},day,"completed",4));
  const rows=evaluate(rs);
  for(const cpt of ["99453","98975"]) {
    const row=rows.find(r=>r.metadata.cpt===cpt)!;
    assert.equal(row.status,"blocked");
    assert.ok((row.metadata.blockers as string[]).some(b=>b.includes("overlap")));
  }
});
test("historical rolling supply peers in another month still block monitoring previews",()=>{
  const rs=rpmRecords();
  rs.push(record("prior","billing","RTM",{period:"2001-12",cpt:"98977",codeKind:"supply",supplyWindow:{startDay:"2001-12-20",endDayExclusive:"2002-01-19"},met:true},"01","approved"));
  assert.ok((evaluate(rs).find(r=>r.metadata.cpt==="99453")!.metadata.blockers as string[]).some(b=>b.includes("overlap")));
});
test("preview preserves shared-time conflict checks with approved peer services",()=>{
  const rs=rpmRecords();
  rs.push(record("prior","billing","CCM",{period:"2002-01",cpt:"99490",met:true,sourceTimeIds:["time"]},"31","approved"));
  const result=evaluate(rs).find(r=>r.metadata.cpt==="99457")!;
  assert.equal(result.status,"blocked");
  assert.ok((result.metadata.blockers as string[]).some(b=>b.includes("same time evidence")));
});
test("preview evidence explains excluded time and never returns another chart's details",()=>{
  const rs=rpmRecords();
  rs.push(record("excluded","time","RPM",{activity:"not_counted",credential:"RN"},"11","committed",10));
  const line=evaluate(rs).find(r=>r.metadata.cpt==="99457")!;
  const e=billingPreviewEvidence(line,rs);
  assert.ok(e.some(r=>r.id==="time"&&r.disposition==="counted"&&r.value===45));
  assert.ok(e.some(r=>r.id==="excluded"&&r.disposition==="excluded"&&r.reason.includes("not counted")));
  assert.equal(e.find(r=>r.id==="plan")?.value,null,"A signed plan is not a zero-valued measurement");
  const other={...rs[0]!,id:"unavailable",patientId:"other",title:"Do not expose other chart"};
  const projected=billingPreviewEvidence({...line,metadata:{sourceTimeIds:["unavailable"]}},[other]);
  assert.equal(projected[0]?.available,false);
  assert.equal(JSON.stringify(projected).includes("Do not expose"),false);
});
