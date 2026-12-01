import {records,patients,users} from "@workspace/db";
import {and,eq} from "drizzle-orm";
import {clinicalAccount,clinicalPatient,clinicalRecord} from "./datasets";
import type {Store} from "./store";
import {AppError} from "./errors";
export function checkedLocationTitle(title:string,oldTitle:string|undefined,otherTitles:string[],referenced:boolean){
  const name=title.trim();
  if(!name||name.length>160)throw new AppError(400,"Site name must contain 1–160 characters.");
  if(otherTitles.some(t=>t.toLowerCase()===name.toLowerCase()))throw new AppError(409,"A site with this name already exists.");
  if(oldTitle&&oldTitle!==name&&referenced)throw new AppError(409,"This site is referenced by patients or staff access. Its name cannot change here; edit its address, phone or notes instead.");
  return name;
}
/** Site names are existing access keys. Never rename them out from under patient/account scope references. */
export async function validateLocationIdentity(s:Store,title:string,id?:string){
  const sites=await s.select().from(records).where(and(eq(records.kind,"locations"),clinicalRecord));
  const old=sites.find(r=>r.id===id);
  let referenced=false;
  if(old&&old.title!==title.trim()){
    const ps=await s.select({location:patients.location}).from(patients).where(clinicalPatient);
    const us=await s.select({scopes:users.locationScopes,roles:users.siteRoles}).from(users).where(clinicalAccount);
    const staff=await s.select({metadata:records.metadata}).from(records).where(and(eq(records.kind,"staff"),clinicalRecord));
    referenced=ps.some(p=>p.location===old.title)||us.some(u=>u.scopes.includes(old.title)||Object.hasOwn(u.roles,old.title))||staff.some(r=>r.metadata.location===old.title);
  }
  return checkedLocationTitle(title,old?.title,sites.filter(r=>r.id!==id).map(r=>r.title),referenced);
}
