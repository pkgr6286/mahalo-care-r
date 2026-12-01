import {config} from "./lib/config";
import {db,datasetMemberships,users} from "@workspace/db";
import {eq} from "drizzle-orm";
if(config.NODE_ENV!=="development"||config.DATA_CLASS!=="synthetic")throw new Error("Write-heavy validation refuses non-development or non-synthetic targets.");
export const validationRunId=process.argv.find(a=>a.startsWith("--validation-run="))?.split("=")[1]??"";
if(!/^[0-9a-f-]{36}$/.test(validationRunId))throw new Error("Use the test:* validation wrapper so fixture ownership and finally-cleanup are guaranteed.");
export async function ownValidationUser(id:string){
  if(!/^(worklist|ai-review|workflow)-[0-9a-f]{8}$/.test(id))throw new Error("Direct validation ownership requires a generated harness ID, never a genuine account ID.");
  const [existing]=await db.select({id:users.id}).from(users).where(eq(users.id,id));
  if(existing)throw new Error("Validation cannot take ownership of an existing account.");
  const claimed=await db.insert(datasetMemberships).values({entityType:"user",entityId:id,dataset:"validation_pending",reason:`Local validation ${validationRunId}`}).onConflictDoNothing().returning();
  if(!claimed.length)throw new Error("This validation identity was already claimed. Generate a fresh fixture ID.");
}
const originalFetch=globalThis.fetch;
globalThis.fetch=(input,init)=>{
  const url=new URL(typeof input==="string"?input:input instanceof URL?input:input.url);
  if(url.pathname.startsWith("/api/")&&!["localhost","127.0.0.1"].includes(url.hostname))throw new Error("Write-heavy validation refuses a published API target.");
  if(["localhost","127.0.0.1"].includes(url.hostname)&&url.pathname.startsWith("/api/")) {
    const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
    headers.set("x-mahalo-validation-run",validationRunId);
    return originalFetch(input,{...init,headers});
  }
  return originalFetch(input,init);
};
