import {careManagementEligibilityErrors} from "./care-management-eligibility";

export const BILLING_SAFEGUARDS_VERSION="core-billing.2";
type Line={id:string;patientId:string|null;program:string|null;status:string;metadata:Record<string,unknown>};
const monitoring=(program:string|null)=>program==="RPM"||program==="RTM";
const setupCodes=new Set(["99453","98975"]);
const validDay=(value:unknown):value is string=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
function windowOf(line:Line) {
  const period=String(line.metadata.period);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return null;
  const [year,month]=period.split("-").map(Number);
  const calendar={start:`${period}-01`,end:new Date(Date.UTC(year!,month!,1)).toISOString().slice(0,10)};
  const supply=line.metadata.supplyWindow as Record<string,unknown>|null;
  if(line.metadata.codeKind==="supply"&&supply&&validDay(supply.startDay)&&validDay(supply.endDayExclusive)&&supply.startDay<supply.endDayExclusive) return {start:supply.startDay,end:supply.endDayExclusive};
  return calendar;
}
function relevant(line:Line) {return line.status==="approved"||line.status==="candidate"&&line.metadata.met===true;}
export function billingConflictErrors(line:Line,peers:Line[]) {
  const errors=new Set<string>(),window=windowOf(line);
  if(!window) return ["A valid billing period is required"];
  for(const other of peers) {
    if(other.id===line.id||!relevant(other)) continue;
    const otherWindow=windowOf(other);
    // Missing historical bounds must not turn a same-month conflict into permission.
    const overlaps=otherWindow?window.start<otherWindow.end&&otherWindow.start<window.end:line.metadata.period===other.metadata.period;
    if(!overlaps) continue;
    if(other.patientId===line.patientId&&other.program!==line.program) {
      if(monitoring(line.program)&&monitoring(other.program)) errors.add("RPM and RTM billing periods overlap; review and remove the conflicting service before approval");
      if([line.program,other.program].every(p=>p==="CCM"||p==="PCM")) errors.add("Concurrent CCM/PCM billing requires a distinct-practitioner review not supported by this workflow");
    }
    if(other.program!==line.program) {
      const ids=new Set(Array.isArray(other.metadata.sourceTimeIds)?other.metadata.sourceTimeIds:[]);
      if(Array.isArray(line.metadata.sourceTimeIds)&&line.metadata.sourceTimeIds.some(id=>ids.has(id))) errors.add("The same time evidence cannot be billed to different programs");
    }
  }
  return [...errors];
}
/** Recheck frozen evidence at both single and bulk approval, including pre-fix snapshots. */
export function billingApprovalErrors(line:Line,peers:Line[]) {
  const errors:string[]=[];
  if(line.metadata.safeguardsVersion!==BILLING_SAFEGUARDS_VERSION) errors.push("Reopen and recalculate this period to apply the current billing safeguards");
  if(setupCodes.has(String(line.metadata.cpt))) {
    const requires=line.metadata.requirements as Record<string,unknown>|undefined;
    const days=Math.max(2,Number(requires?.device_days_min)||0);
    if(!Number.isFinite(line.metadata.deviceDays)||Number(line.metadata.deviceDays)<days) errors.push(`Setup requires at least ${days} counted monitoring days`);
  }
  if(["CCM","PCM"].includes(line.program??"")) errors.push(...careManagementEligibilityErrors(line.program!,line.metadata.clinicalEligibility as Record<string,unknown>|undefined));
  return [...errors,...billingConflictErrors(line,peers)];
}
