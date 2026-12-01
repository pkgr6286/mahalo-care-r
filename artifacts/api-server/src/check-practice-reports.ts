import assert from "node:assert/strict";
import {db} from "@workspace/db";
import {GetPracticeReportsResponse} from "@workspace/api-zod";
import {practiceReports} from "./lib/practice-reports";
import {config} from "./lib/config";
import {logger} from "./lib/logger";
import {reportExportRows} from "./lib/practice-report-export";
import type {Actor} from "./lib/store";

if(config.NODE_ENV!=="development"||config.DATA_CLASS!=="synthetic")throw new Error("Report integration checks are restricted to synthetic development.");
const actor:Actor={id:"report-verification",name:"Report verification",email:"",role:"admin",credential:"RN"};
let checks=0;
try{
  await db.transaction(async s=>{
    const writesForbidden=()=>{throw new Error("Report data attempted a mutation");};
    const readOnly={select:s.select.bind(s),execute:s.execute.bind(s),insert:writesForbidden,update:writesForbidden,delete:writesForbidden};
    const all=GetPracticeReportsResponse.parse(await practiceReports(readOnly,actor,{}));
    assert.equal(all.reports.length,14);checks++;
    assert.ok(all.reports.every(r=>r.rows.length<=50_000));checks++;
    for(const r of all.reports){
      assert.equal(reportExportRows(all,r).length,r.rows.length);checks++;
      assert.ok(r.definition&&r.timeBasis);checks++;
    }
    const site=all.options.locations[0]?.value;
    if(site){
      const scopedActor={...actor,role:"clinical_admin",locationScopes:[site]};
      const scoped=await practiceReports(readOnly,scopedActor,{});
      assert.ok(scoped.options.locations.every(o=>o.value===site));checks++;
      assert.ok(scoped.reports.flatMap(r=>r.rows).filter(r=>r.patientId).every(r=>r.location===site));checks++;
      const different=all.options.locations.find(o=>o.value!==site)?.value;
      if(different){await assert.rejects(()=>practiceReports(readOnly,scopedActor,{location:different}));checks++;}
    }
    for(const program of ["RPM","RTM"]){
      const b=await practiceReports(readOnly,actor,{program});
      assert.ok(b.reports.flatMap(r=>r.rows).filter(r=>r.program).every(r=>r.program===program));checks++;
    }
    const care=await practiceReports(readOnly,{...actor,role:"care_manager"},{});
    for(const id of ["readiness","billing","codes"]){
      const r=care.reports.find(r=>r.id===id)!;assert.equal(r.availability,"unsupported");assert.equal(r.rows.length,0);checks++;
    }
    for(const role of ["front_desk","patient","caregiver"]) {
      await assert.rejects(()=>practiceReports(readOnly,{...actor,role},{}));checks++;
    }
    await assert.rejects(()=>practiceReports(readOnly,actor,{start:"2026-02-30"}));checks++;
  },{isolationLevel:"repeatable read",accessMode:"read only"});
  logger.info({checks,createdFixtures:0},"Practice reporting integration checks passed in a database-enforced read-only transaction");
}finally{await db.$client.end();}
