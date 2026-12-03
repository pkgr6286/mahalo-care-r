import {careManagementEligibilityErrors} from "./care-management-eligibility";

export const BILLING_SAFEGUARDS_VERSION="integrated-care.3";
type Line={id:string;patientId:string|null;program:string|null;status:string;metadata:Record<string,unknown>};
const monitoring=(program:string|null)=>program==="RPM"||program==="RTM";
const setupCodes=new Set(["99453","98975"]);
const apcmBase=new Set(["G0556","G0557","G0558"]);
const generalBhi=new Set(["99484","G0323","G0570"]);
const cocmCodes=new Set(["99492","99493","99494","G2214","G0568","G0569"]);
const linkedBhi=new Set(["G0568","G0569","G0570"]);
const bundledByApcm=new Set(["99424","99425","99426","99427","99487","99489","99490","99491","99437","99439","99495","99496","99446","99447","99448","99449","99451","99452","G2250","G2251","G2252","98970","98971","98972","99421","99422","99423"]);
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
    if(other.patientId===line.patientId) {
      const code=String(line.metadata.cpt),peer=String(other.metadata.cpt);
      const sameEntity=!line.metadata.billingEntity||!other.metadata.billingEntity||line.metadata.billingEntity===other.metadata.billingEntity;
      if(apcmBase.has(code)&&apcmBase.has(peer)) errors.add("Only one APCM base may be billed for this patient and calendar month");
      if(sameEntity&&(apcmBase.has(code)&&bundledByApcm.has(peer)||apcmBase.has(peer)&&bundledByApcm.has(code)))
        errors.add("APCM and its bundled CCM/PCM/TCM/communication services cannot be billed additively for this entity and month");
      if(generalBhi.has(code)&&cocmCodes.has(peer)||generalBhi.has(peer)&&cocmCodes.has(code))
        errors.add("General BHI and CoCM cannot be billed for the same patient and month");
      if(generalBhi.has(code)&&generalBhi.has(peer)&&code!==peer)
        errors.add("Choose one general BHI reporting route for this patient month; a different entity does not establish a distinct service");
      if(linkedBhi.has(code)&&[...generalBhi,...cocmCodes].includes(peer)&&!linkedBhi.has(peer)
        ||linkedBhi.has(peer)&&[...generalBhi,...cocmCodes].includes(code)&&!linkedBhi.has(code))
        errors.add("Do not bill the same behavioral service through standalone and APCM-linked routes");
      if(/^(?:\d{5}|G\d{4})$/.test(code)&&code===peer&&(sameEntity||generalBhi.has(code)||cocmCodes.has(code)))
        errors.add("A duplicate same-code monthly service exists for this patient; another billing entity does not establish a distinct behavioral service");
      if(["99492","99493","G2214"].includes(code)&&["99492","99493","G2214"].includes(peer))
        errors.add("Select one initial, subsequent or shorter-month CoCM base for the patient month");
      const service=line.metadata.arrangementId?line:other.metadata.arrangementId?other:null;
      const monitor=monitoring(line.program)?line:monitoring(other.program)?other:null;
      // Missing compatibility review is not an APCM prerequisite for other programs.
      // Honor an explicit restriction in the selected policy; each program still
      // needs its own eligibility and may not reuse another program's time.
      if(service&&monitor&&service.metadata.monitoringCompatibility==="not_permitted")
        errors.add("The selected service policy explicitly prohibits monitoring alongside this monthly route; review the policy or select a permitted route");
    }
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
