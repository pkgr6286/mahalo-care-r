import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { db, pool } from "@workspace/db";
import { config } from "./lib/config";
import {retainValidationRun} from "./lib/retain-validation";

if(config.NODE_ENV!=="development"||config.DATA_CLASS!=="synthetic")throw new Error("Local validation runs require synthetic development data.");
const supported=["api","access","policies","clinical-starters","rules","worklists","documents","ai","workflow-operations","contact-ehr","attachments","clinical","caregivers","site-access","emergency-access","security-reports","patient-import"];
const selected=process.argv.slice(2);
const tests=selected.length?selected:supported;
if(tests.some(t=>!supported.includes(t)))throw new Error("Unknown validation suite.");
let failed=false;
try {
  for(const suite of tests) {
    const run=randomUUID();
    try {
      const exit=await new Promise<number>(resolve=>{
        const child=spawn("pnpm",["exec","tsx",`src/check-${suite}.ts`,`--validation-run=${run}`],{stdio:"inherit"});
        child.on("error",()=>resolve(1));child.on("exit",code=>resolve(code??1));
      });
      if(exit)failed=true;
    } finally {
      await db.transaction(async s=>{
        const count=await retainValidationRun(s,run);
        console.log(`${suite}: retained ${count} validation fixtures outside clinical presentation`);
      });
    }
  }
} finally { await pool.end(); }
if(failed)process.exitCode=1;
