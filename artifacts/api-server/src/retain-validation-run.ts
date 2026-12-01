import { db, pool } from "@workspace/db";
import { config } from "./lib/config";
import {retainValidationRun} from "./lib/retain-validation";

const run=process.argv[2];
if(config.NODE_ENV!=="development"||config.DATA_CLASS!=="synthetic"||!run||!/^[0-9a-f-]{36}$/.test(run))throw new Error("Provide a local synthetic validation-run UUID.");
try{
  await db.transaction(async s=>{
    const count=await retainValidationRun(s,run);
    console.log(`Retained ${count} browser validation fixtures outside clinical presentation; no records were deleted.`);
  });
}finally{await pool.end();}
