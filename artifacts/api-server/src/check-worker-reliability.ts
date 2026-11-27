import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {db,pool,settings} from "@workspace/db";
import {eq,sql} from "drizzle-orm";
import {writeWorkerHeartbeat} from "./lib/worker-heartbeat";
import {persistHeartbeat} from "./lib/worker-runtime";
import {backgroundErrorEvidence} from "./lib/background-error";

if(process.env.NODE_ENV==="production")throw new Error("Worker probe is development-only");
const key=`test.worker.heartbeat.${randomUUID()}`;
const rollback=new Error("Rollback-only worker probe");
let checks=0;
try {
  await db.transaction(async store=>{
    const value={seenAt:"2026-01-02T00:00:00.000Z",instanceId:"rollback-probe",mode:"embedded" as const};
    let writes=0;const categories:string[]=[];
    const attempts=await persistHeartbeat(async()=>{
      await store.transaction(async attempt=>{
        await attempt.execute(sql`SET LOCAL statement_timeout='20ms'`);
        if(++writes===1)await attempt.execute(sql`SELECT pg_sleep(0.1)`);
        await attempt.execute(sql`SET LOCAL statement_timeout='15000ms'`);
        await writeWorkerHeartbeat(attempt,value,key);
      });
    },{onRetry:error=>{categories.push(backgroundErrorEvidence(error).errorCategory);},wait:async()=>{}});
    assert.equal(attempts,2);checks++;
    assert.deepEqual(categories,["database_query_cancelled"]);checks++;
    let [saved]=await store.select().from(settings).where(eq(settings.id,key));
    assert.deepEqual(saved?.value,value);checks++;
    await writeWorkerHeartbeat(store,{...value,seenAt:"2026-01-01T00:00:00.000Z"},key);
    [saved]=await store.select().from(settings).where(eq(settings.id,key));
    assert.equal((saved?.value as typeof value).seenAt,value.seenAt);checks++;
    const newer={...value,seenAt:"2026-01-03T00:00:00.000Z",instanceId:"next-replica"};
    await writeWorkerHeartbeat(store,newer,key);
    [saved]=await store.select().from(settings).where(eq(settings.id,key));
    assert.deepEqual(saved?.value,newer);checks++;
    throw rollback;
  }).catch(error=>{if(error!==rollback)throw error;});
  assert.equal((await db.select().from(settings).where(eq(settings.id,key))).length,0);checks++;
  process.stdout.write(`Passed ${checks} rollback-only worker database checks; no retained fixture or clinical changes.\n`);
} finally {await pool.end();}
