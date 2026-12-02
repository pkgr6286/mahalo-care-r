import {inArray} from "drizzle-orm";
import {patients, records, settings, datasetMemberships} from "@workspace/db";
import {clinicalPatient, clinicalRecord} from "./datasets";
import {policyCatalog} from "./program-policies";
import {authorize} from "./access";
import type {Actor, Store} from "./store";
import {buildPracticeReports, type ReportFilters} from "./practice-report-data";
import {AppError} from "./errors";
import {loadServiceContexts} from "./care-coordination";

export async function practiceReports(s:Store,actor:Actor,filters:ReportFilters) {
  authorize(actor,"clinical.read");
  // A read-only snapshot uses one pg connection; do not queue parallel queries on it.
  const ps=await s.select().from(patients).where(clinicalPatient).limit(10_001);
  const rs=await s.select().from(records).where(clinicalRecord).limit(50_001);
  const policies=await policyCatalog(s);
  const practice=await s.select().from(settings);
  const excluded=await s.select().from(datasetMemberships).where(inArray(datasetMemberships.dataset,["legacy","validation","validation_pending"]));
  if(ps.length>10_000||rs.length>50_000)throw new AppError(413,"The reporting source exceeds this build's safe limit (10,000 patients / 50,000 records). No partial totals were returned.");
  const excludedIds=(kind:string)=>new Set(excluded.filter(r=>r.entityType===kind).map(r=>r.entityId));
  const ep=excludedIds("patient"),er=excludedIds("record"),eu=excludedIds("user");
  const configuration=practice.find(s=>s.id==="practice")?.value??{};
  return buildPracticeReports({
    patients:ps.filter(p=>!ep.has(p.id)),
    records:rs.filter(r=>!er.has(r.id)&&(!r.patientId||!ep.has(r.patientId))&&
      !(r.kind==="staff"&&eu.has(String(r.metadata.userId??"")))),
    policies,serviceContexts:await loadServiceContexts(s,ps.filter(p=>!ep.has(p.id)),rs.filter(r=>!er.has(r.id)),policies),
    timeZone:typeof configuration.timezone==="string"?configuration.timezone:"America/New_York",
  },actor,filters);
}
