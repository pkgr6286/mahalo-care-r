import {test} from "node:test";
import assert from "node:assert/strict";
import type {PatientRow,RecordRow} from "@workspace/db";
import {buildPracticeReports,reportDay,reportRange,type ReportInputs} from "./practice-report-data";
import {practiceReportCsv,practiceReportXlsx,reportExportRows,safeReportCell} from "./practice-report-export";
import ExcelJS from "exceljs";
import {evaluateBillingRecords} from "./billing";
import type {Actor} from "./store";

const now=new Date("2026-11-20T18:00:00Z");
const actor:Actor={id:"a",name:"Reviewer",email:"",role:"admin",credential:"RN"};
const p=(id:string,location="North",dataset="clinical"):PatientRow=>({
  id,mrn:`MRN-${id}`,firstName:id,lastName:"Example",dob:"1960-01-01",sex:"",email:"",phone:"",location,
  timezone:"America/New_York",status:"active",dataset,conditions:[],medications:[],payer:"Medicare",careManager:"Manager",
  communicationPreferences:{email:false,sms:false,push:false},createdAt:now,updatedAt:now,
});
const rec=(id:string,kind:string,extra:Partial<RecordRow>={}):RecordRow=>({
  id,kind,patientId:"one",program:"RPM",title:id,status:"active",severity:"low",description:"",assignee:"Clinician",
  date:"2026-11-10T12:00:00Z",value:0,unit:"",metadata:{},createdBy:"a",createdAt:now,updatedAt:now,...extra,
});
const input=(rs:RecordRow[]=[]):ReportInputs=>({patients:[p("one"),p("two","South"),p("excluded","North","validation")],records:rs,policies:[],timeZone:"America/New_York"});
const build=(rs:RecordRow[]=[],filters={},a=actor)=>buildPracticeReports(input(rs),a,filters,now);
const report=(bundle:ReturnType<typeof build>,id:string)=>bundle.reports.find(r=>r.id===id)!;
const en=rec("en","enrollments");

test("range defaults follow practice timezone rather than UTC month",()=>{
  assert.deepEqual(reportRange({},"America/New_York",new Date("2026-12-01T01:00:00Z")),{start:"2026-11-01",end:"2026-11-30",today:"2026-11-30"});
});
test("range rejects invalid, future, reversed and over-limit dates",()=>{
  for(const f of [{start:"2026-02-30"},{end:"2026-11-21"},{start:"2026-11-20",end:"2026-11-01"},{start:"2026-08-01"}])
    assert.throws(()=>reportRange(f,"UTC",now));
  assert.throws(()=>reportRange({},"invalid/zone",now));
  assert.doesNotThrow(()=>reportRange({start:"2026-08-20",end:"2026-11-20"},"UTC",now));
});
test("date-only evidence stays on its calendar day and timezone timestamps are converted",()=>{
  assert.equal(reportDay("2026-11-01","America/New_York"),"2026-11-01");
  assert.equal(reportDay("2026-11-01T02:00:00Z","America/New_York"),"2026-10-31");
  assert.equal(reportDay("malformed","UTC"),"");
});
test("site scoped actors never see other-site or validation patients",()=>{
  const b=build([en,rec("south","enrollments",{patientId:"two"}),rec("hidden","enrollments",{patientId:"excluded"})],{}, {...actor,role:"clinical_admin",locationScopes:["North"]});
  assert.deepEqual(report(b,"enrollments").rows.map(r=>r.patientId),["one"]);
  assert.deepEqual(b.options.locations.map(o=>o.value),["North"]);
  assert.throws(()=>build([en],{location:"South"},{...actor,role:"care_manager",locationScopes:["North"]}));
});
test("program and care manager select a patient cohort without mutating evidence",()=>{
  const data=input([en,rec("rtm","enrollments",{patientId:"two",program:"RTM"})]);
  data.patients[1]!.careManager="Other";
  const before=JSON.stringify(data);
  const b=buildPracticeReports(data,actor,{program:"RPM",staff:"Manager"},now);
  assert.deepEqual(report(b,"enrollments").rows.map(r=>r.id),["en"]);
  assert.equal(JSON.stringify(data),before);
  assert.match(b.scopeLabel,/Program: RPM/);assert.match(b.scopeLabel,/Care manager: Manager/);
});
test("configured authorized sites with no selected patients remain visible as zero",()=>{
  const b=build([rec("site","locations",{patientId:null,program:null,title:"Empty site"})]);
  const r=report(b,"locations").rows.find(r=>r.location==="Empty site");
  assert.equal(r?.measure,0);assert.equal(r?.unit,"patients");
});
test("enrollment retention does not invent historical rates",()=>{
  const b=build([en,rec("ended","enrollments",{status:"discharged",metadata:{endedAt:"2026-11-15"}})]);
  assert.equal(report(b,"enrollments").total,2);
  assert.match(report(b,"enrollments").definition,/not inferred/);
});
test("monitoring deduplicates days and uses shared cleared-device predicate",()=>{
  const rs=[en,
    ...["2026-11-10T12:00:00Z","2026-11-10T15:00:00Z","2026-11-11T15:00:00Z"].map((date,i)=>rec(`o${i}`,"observations",{date,metadata:{source:"device",deviceCleared:true}})),
    rec("invalid","observations",{metadata:{source:"device",deviceCleared:true,valid:false}}),
    rec("manual","observations",{metadata:{source:"manual"}})];
  const r=report(build(rs),"monitoring");
  assert.equal(r.total,2);assert.equal(r.rows[0]?.measure,2);
  assert.ok(!r.rows[0]?.sourceIds.includes("invalid"));
  assert.match(r.definition,/not billing windows/);
});
test("active monitoring with no evidence is an actual zero not unsupported",()=>{
  const r=report(build([en]),"monitoring");
  assert.equal(r.availability,"available");assert.equal(r.total,0);assert.equal(r.rows[0]?.measure,0);
});
test("RTM exercise participation excludes education and medication tasks",()=>{
  const rs=["exercise","education","med"].map((adherenceKind,i)=>rec(`task${i}`,"tasks",{program:"RTM",status:"completed",metadata:{adherenceKind}}));
  const r=report(build(rs),"rtm");assert.equal(r.total,1);assert.equal(r.rows.length,1);
});
test("never-contacted and completed contact have distinct null versus age values",()=>{
  const b=build([en,rec("en2","enrollments",{patientId:"two"}),rec("contact","interactions",{status:"completed",date:"2026-11-19T12:00:00Z",metadata:{driver:"manual"}})]);
  const rows=report(b,"contacts").rows;
  assert.equal(rows.find(r=>r.patientId==="one")?.measure,1);
  assert.equal(rows.find(r=>r.patientId==="two")?.measure,null);
  assert.equal(report(b,"contacts").total,1);
});
test("overdue staff tasks and alerts include pre-range carryover, not patient tasks",()=>{
  const b=build([rec("old","tasks",{status:"pending",date:"2026-10-01",metadata:{audience:"staff"}}),
    rec("patient","tasks",{status:"pending",metadata:{audience:"patient"}}),
    rec("alert","exceptions",{status:"open",severity:"high",date:"2026-10-01"})]);
  assert.equal(report(b,"tasks").rows.length,1);assert.equal(report(b,"tasks").rows[0]?.measure,50);
  assert.equal(report(b,"exceptions").rows.length,1);
});
test("documentation counts missing elements separately from unsigned note rows",()=>{
  const b=build([en,rec("note","notes",{status:"draft"})]);
  const r=report(b,"documentation");assert.equal(r.rows.length,2);assert.equal(r.rows[0]?.measure,2);
});
test("staff minutes exclude draft and voided time and retain numeric precision",()=>{
  const b=build([rec("t","time",{status:"committed",value:12.345}),rec("v","time",{status:"void",value:100}),rec("d","time",{status:"draft",value:100})]);
  assert.equal(report(b,"staff").total,12.35);assert.equal(report(b,"staff").rows.length,1);
});
test("unlinked devices have unknown connectivity, not assumed failure",()=>{
  const r=report(build([rec("device","devices")]),"devices").rows[0]!;
  assert.equal(r.measure,null);assert.equal(r.status,"connectivity unknown");
});
test("care manager has no billing report evidence or exports to leak",()=>{
  const b=build([en,rec("approved","billing",{status:"approved",metadata:{period:"2026-11",cpt:"99453",units:1}})],{}, {...actor,role:"care_manager"});
  for(const id of ["readiness","billing","codes"]){assert.equal(report(b,id).availability,"unsupported");assert.equal(report(b,id).rows.length,0);}
});
test("empty saved billing is not interpreted as zero opportunity",()=>{
  const r=report(build([en]),"billing");
  assert.equal(r.availability,"no_evidence");assert.match(r.definition,/not calculated\/saved/);
});
test("saved billing selects whole overlapping months and code totals use units",()=>{
  const b=build([rec("bill","billing",{status:"approved",metadata:{period:"2026-11",cpt:"99490",units:2}})],{start:"2026-11-19",end:"2026-11-20"});
  assert.equal(report(b,"billing").total,1);
  assert.equal(report(b,"codes").total,2);assert.equal(report(b,"codes").rows[0]?.detail.startsWith("RPM · 99490"),true);
});
test("billing readiness is identical to the existing evaluator without altering approved snapshots",()=>{
  const data=input([en,rec("approved","billing",{status:"approved",value:2,metadata:{period:"2026-11",enrollmentId:en.id,cpt:"99453",units:2,safeguardsVersion:"retained-history"}})]);
  const before=JSON.stringify(data);
  const expected=evaluateBillingRecords(data.records,data.patients.filter(p=>p.dataset==="clinical"),[], "2026-11",now);
  const b=buildPracticeReports(data,actor,{},now);
  const actual=report(b,"readiness").rows;
  assert.equal(actual.length,expected.length);
  for(const r of expected){
    const result=actual.find(row=>row.id===`2026-11:${r.id}`)!;
    assert.equal(result.status,r.status);assert.equal(result.measure,Number(r.metadata.units??r.value));
  }
  assert.equal(JSON.stringify(data),before);
});
test("TCM is unsupported; APCM reports blocked prerequisites rather than zero eligibility",()=>{
  assert.equal(report(build([rec("new","enrollments",{program:"TCM"})],{program:"TCM"}),"readiness").availability,"unsupported");
  const apcm=report(build([rec("new","enrollments",{program:"APCM"})],{program:"APCM"}),"readiness");
  assert.equal(apcm.availability,"available");
  assert.ok(apcm.rows.length>0);
  assert.ok(apcm.rows.every(row=>row.status==="blocked"));
});
test("program counts are unique patients rather than unresolved alert counts",()=>{
  const b=build([en,rec("e2","enrollments"),rec("a","exceptions",{status:"open"}),rec("b","exceptions",{status:"open"})]);
  const rpm=report(b,"programs").rows.find(r=>r.program==="RPM")!;
  assert.equal(rpm.measure,1);assert.match(rpm.detail,/1 patients with unresolved alerts \(2 alerts\)/);
});
test("trend uses explicit completion timestamp, not bulk insertion or modification time",()=>{
  const b=build([rec("done","tasks",{status:"completed"}),rec("dated","tasks",{status:"completed",metadata:{completedAt:"2026-11-18T13:00:00Z"}})]);
  assert.equal(b.trend.reduce((n,r)=>n+r.completed,0),1);
  assert.equal(b.trend.find(r=>r.day==="2026-11-18")?.completed,1);
});
test("CSV and XLSX export exactly the displayed evidence with safe formula strings",async()=>{
  const b=build([rec("t","time",{status:"committed",value:20,title:"=danger",assignee:"+formula"})]);
  const r=report(b,"staff"),csv=practiceReportCsv(b,r);
  assert.equal(reportExportRows(b,r).length,r.rows.length);
  assert.match(csv,/'\+formula/);assert.equal(safeReportCell("@cmd"),"'@cmd");
  const book=new ExcelJS.Workbook();
  await book.xlsx.load(await practiceReportXlsx(b,r));
  const evidence=book.getWorksheet("Evidence")!;
  assert.equal(evidence.rowCount,r.rows.length+1);
  assert.equal(evidence.getRow(2).getCell(16).value,20);
  assert.equal(evidence.getRow(2).getCell(13).value,"'+formula");
  assert.equal(book.getWorksheet("Definition")?.getRow(2).getCell(2).value,r.title);
});
