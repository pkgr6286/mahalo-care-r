import {eq,getTableColumns,sql} from "drizzle-orm";
import {settings,serviceCapabilities,serviceQualifications,users} from "@workspace/db";
import {authorize,hasPermission} from "./access";
import {AppError} from "./errors";
import {localDay} from "./periods";
import {apcmCapabilityErrors} from "./service-capabilities";
import {id,writeAudit,type Actor,type Store} from "./store";

export function requirePracticeVerifier(actor:Actor) {
  if(!["admin","clinical_admin","billing_provider"].includes(actor.role))
    throw new AppError(403,"Clinical administration or the billing practitioner must verify this evidence");
  if(actor.role!=="admin"&&(actor.locationScopes?.length||Object.keys(actor.siteRoles??{}).length))
    throw new AppError(403,"Practice-level verification requires access to all locations");
}
export async function practiceAvailability(s:Store) {
  const [row]=await s.select().from(settings).where(eq(settings.id,"practice"));
  const value=row?.value??{};
  return {apcmEnabled:value.apcmEnabled===true,timezone:typeof value.timezone==="string"?value.timezone:"UTC"};
}
export async function practiceServiceSetup(s:Store,actor:Actor) {
  requirePracticeVerifier(actor);
  const [availability,capabilities,qualifications,staff]=await Promise.all([
    practiceAvailability(s),s.select().from(serviceCapabilities),s.select().from(serviceQualifications),s.select().from(users),
  ]);
  return {apcmEnabled:availability.apcmEnabled,localDay:localDay(new Date().toISOString(),availability.timezone),
    warning:"Availability is not eligibility or verification. Mahalo supplies software, not clinical staffing, primary care, certified-EHR status or payer approval. No clinical facts are automatically verified.",
    capabilities,qualifications,staff:staff.filter(u=>u.status==="active"&&hasPermission({...actor,role:u.role},"clinical.write"))
      .map(u=>({id:u.id,name:u.name,role:u.role,credential:u.credential}))};
}
export async function setApcmAvailability(s:Store,actor:Actor,enabled:boolean) {
  authorize(actor,"admin");
  await s.execute(sql`SELECT pg_advisory_xact_lock(7348202)`);
  const [row]=await s.update(settings).set({value:sql`jsonb_set(${settings.value},'{apcmEnabled}',${JSON.stringify(enabled)}::jsonb,true)`})
    .where(eq(settings.id,"practice")).returning();
  if(!row)throw new AppError(409,"Practice settings are missing; APCM availability was not changed");
  await writeAudit(s,actor,"set_apcm_availability","practice",null,{enabled});
}

/** Shared practice evidence has no dependency on the existence of a patient. */
export async function savePracticeServiceEvidence(s:Store,actor:Actor,entity:"capabilities"|"qualifications",raw:unknown) {
  requirePracticeVerifier(actor);
  // Loaded at call time to keep the existing per-entity validator the single source of truth.
  const {parseCoordinationEvidence}=await import("./care-coordination");
  const input=parseCoordinationEvidence(entity,raw);
  await s.execute(sql`SELECT pg_advisory_xact_lock(7348202)`);
  const table=entity==="capabilities"?serviceCapabilities:serviceQualifications;
  const existing=typeof input.id==="string"?(await s.select().from(table).where(eq(table.id,input.id)))[0]:undefined;
  if(input.id&&!existing)throw new AppError(404,"Evidence record not found");
  if(existing&&input.expectedVersion!==existing.version)throw new AppError(409,"Evidence changed. Refresh and reopen before saving");
  const availability=await practiceAvailability(s);
  if(String(input.effectiveUntil)<String(input.effectiveFrom))throw new AppError(400,"Effective end precedes start");
  if(String(input.effectiveFrom)>localDay(new Date().toISOString(),availability.timezone)&&["verified","reviewed"].includes(String(input.status)))
    throw new AppError(400,"Do not attest future verification as current evidence");
  const staff=await s.select().from(users);
  for(const key of entity==="capabilities"?["clinicalOwnerId","backupOwnerId"]:["userId"]) {
    if(!staff.some(u=>u.id===input[key]&&u.status==="active"&&hasPermission({...actor,role:u.role},"clinical.write")))
      throw new AppError(400,"Choose an active clinical staff member; patient-site authorization is checked separately");
  }
  if(entity==="capabilities") {
    if(input.clinicalOwnerId===input.backupOwnerId)throw new AppError(400,"Choose a different active backup clinician");
    if(existing&&"scope" in existing&&input.scope!==existing.scope)
      throw new AppError(409,"Retain this evidence scope; create a separate clinical or APCM profile");
    if(input.scope==="apcm"&&input.apcmPolicyApproval==="approved") {
      const errors=apcmCapabilityErrors(input as unknown as typeof serviceCapabilities.$inferSelect);
      if(errors.length)throw new AppError(400,errors.join("; "));
    }
    if(input.scope!=="apcm"&&input.apcmPolicyApproval==="approved")
      throw new AppError(400,"Record APCM approval on a separate APCM capability profile, not shared clinical evidence");
    if(input.scope==="clinical"&&input.policyApproval==="approved"&&(input.status!=="reviewed"
      ||["safetyProtocol","staffingEvidence","policySource"].some(key=>String(input[key]??"").trim().length<10)))
      throw new AppError(400,"Shared clinical approval requires reviewed status and actual safety, staffing and policy evidence");
  }
  const at=new Date(),columns=getTableColumns(table);
  const values:Record<string,unknown>=Object.fromEntries(Object.entries(input).filter(([k])=>k in columns&&!["id","expectedVersion"].includes(k)));
  Object.assign(values,{id:existing?.id??id(),version:Number(existing?.version??0)+1,
    createdBy:existing?.createdBy??actor.id,createdAt:existing?.createdAt??at,updatedAt:at});
  const parameter=(value:unknown)=>value instanceof Date?sql`${value.toISOString()}`:sql`${value}`;
  const entries=Object.entries(values);
  if(existing)await s.execute(sql`UPDATE ${table} SET ${sql.join(entries.map(([k,v])=>sql`${sql.identifier(columns[k as keyof typeof columns]!.name)}=${parameter(v)}`),sql`, `)} WHERE id=${existing.id} AND version=${existing.version}`);
  else await s.execute(sql`INSERT INTO ${table} (${sql.join(entries.map(([k])=>sql.identifier(columns[k as keyof typeof columns]!.name)),sql`, `)}) VALUES (${sql.join(entries.map(([,v])=>parameter(v)),sql`, `)})`);
  await writeAudit(s,actor,`service_${entity}_${existing?"updated":"created"}`,String(values.id),null,{entity,version:values.version});
}
