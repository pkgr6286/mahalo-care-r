import {coversDay,type ServiceContext} from "./service-readiness";
import {localDay} from "./periods";

/** A software queue route, never proof of acknowledgement, contact or clinical coverage. */
export function serviceSafetyRouting(c:ServiceContext,entity:string,occurredAt:Date) {
  const day=localDay(occurredAt.toISOString(),c.patient.timezone);
  const cap=c.capabilities.filter(r=>r.scope==="clinical"&&r.billingEntity===entity&&coversDay(r,day))
    .sort((a,b)=>b.updatedAt.getTime()-a.updatedAt.getTime())[0];
  const staffed=!!cap&&cap.status==="reviewed"&&cap.clinicalOwnerId!==cap.backupOwnerId
    &&[cap.clinicalOwnerId,cap.backupOwnerId].every(id=>c.eligibleStaffIds.includes(id));
  return {staffed,ownerId:staffed?cap.clinicalOwnerId:null,backupId:staffed?cap.backupOwnerId:null,
    // An unknown/unroutable incident needs immediate queue attention, not an invented clinical SLA.
    acknowledgementDueAt:new Date(occurredAt.getTime()+(staffed?cap.acknowledgementMinutes*60000:0))};
}
