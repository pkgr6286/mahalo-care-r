import {test} from "node:test";
import assert from "node:assert/strict";
import {persistHeartbeat,serialBackgroundTask} from "./worker-runtime";

const connectionFailure=()=>new Error("Failed private SQL",{cause:new Error("timeout exceeded when trying to connect")});
const deferred=()=>{
  let resolve!:()=>void;
  const promise=new Promise<void>(r=>{resolve=r;});
  return {promise,resolve};
};
const turn=()=>new Promise<void>(r=>setImmediate(r));

test("heartbeat succeeds without waiting or retrying",async()=>{
  let writes=0;
  assert.equal(await persistHeartbeat(async()=>{writes++;},{onRetry:()=>assert.fail(),wait:async()=>assert.fail()}),1);
  assert.equal(writes,1);
});

test("heartbeat recovers from a wrapped pool timeout with bounded backoff",async()=>{
  let writes=0;
  const waits:number[]=[],retries:number[]=[];
  const attempts=await persistHeartbeat(async()=>{if(++writes<3)throw connectionFailure();},{
    onRetry:(_error,attempt)=>{retries.push(attempt);},wait:async ms=>{waits.push(ms);},
  });
  assert.equal(attempts,3);assert.equal(writes,3);
  assert.deepEqual(waits,[250,750]);assert.deepEqual(retries,[1,2]);
});

test("persistent heartbeat failure is surfaced after exactly three attempts",async()=>{
  let writes=0,retries=0;
  await assert.rejects(persistHeartbeat(async()=>{writes++;throw connectionFailure();},{
    onRetry:()=>{retries++;},wait:async()=>{},
  }));
  assert.equal(writes,3);assert.equal(retries,2);
});

test("permission, schema, unknown, and programming failures are not retried",async()=>{
  for(const error of [
    Object.assign(new Error("private"),{code:"42501"}),
    Object.assign(new Error("private"),{code:"42P01"}),
    new Error("unknown private failure"),new TypeError("private"),
  ]){
    let writes=0;
    await assert.rejects(persistHeartbeat(async()=>{writes++;throw error;},{
      onRetry:()=>assert.fail(),wait:async()=>assert.fail(),
    }),e=>e===error);
    assert.equal(writes,1);
  }
});

test("heartbeat retries allowlisted transient database and network failures",async()=>{
  for(const code of ["40001","40P01","55P03","53300","57014","57P01","ECONNRESET"]){
    let writes=0;
    assert.equal(await persistHeartbeat(async()=>{
      if(++writes===1)throw Object.assign(new Error("private"),{code});
    },{onRetry:()=>{},wait:async()=>{}}),2);
  }
});

test("busy timer calls never overlap and shutdown waits for the original operation",async()=>{
  const work=deferred();let calls=0,stopped=false;
  const task=serialBackgroundTask(async()=>{calls++;await work.promise;},()=>assert.fail());
  task.run();await turn();
  task.run();task.run();
  const stop=task.stop().then(()=>{stopped=true;});
  await turn();assert.equal(calls,1);assert.equal(stopped,false);
  work.resolve();await stop;
  assert.equal(stopped,true);
  task.run();await turn();assert.equal(calls,1);
});

test("a failed operation reports once and the next scheduled run can recover",async()=>{
  let calls=0,errors=0;
  const task=serialBackgroundTask(async()=>{if(++calls===1)throw new Error("private");},()=>{errors++;});
  task.run();await turn();task.run();await turn();await task.stop();
  assert.equal(calls,2);assert.equal(errors,1);
});

test("stopping before the first run prevents work",async()=>{
  const task=serialBackgroundTask(async()=>assert.fail(),()=>assert.fail());
  await task.stop();task.run();await turn();
});

test("shutdown also waits for heartbeat recovery backoff",async()=>{
  const wait=deferred();let writes=0,stopped=false;
  const task=serialBackgroundTask(async()=>{
    await persistHeartbeat(async()=>{if(++writes===1)throw connectionFailure();},{
      onRetry:()=>{},wait:()=>wait.promise,
    });
  },()=>assert.fail());
  task.run();await turn();task.run();
  const stop=task.stop().then(()=>{stopped=true;});
  await turn();assert.equal(stopped,false);
  wait.resolve();await stop;assert.equal(writes,2);
});
