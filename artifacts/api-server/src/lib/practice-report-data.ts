import type {PatientRow, RecordRow, ProgramPolicyRow} from "@workspace/db";
import type {PracticeReport, PracticeReportBundle, PracticeReportRow} from "@workspace/api-zod";
import {AppError} from "./errors";
import {localDay} from "./periods";
import {latestPatientContact} from "./patient-contact";
import {hasPermission, scopedPatients, scopedRecords} from "./access";
import type {Actor} from "./store";
import {evaluateBillingRecords} from "./billing";
import {selectRulepack, bundledPolicyId} from "./program-policies";
import {isCountedMonitoring} from "./counted-monitoring";
import {isStaffCareTask} from "./worklist-filters";

export type ReportFilters = {start?:string; end?:string; program?:string; location?:string; staff?:string};
export type ReportInputs = {patients:PatientRow[]; records:RecordRow[]; policies:ProgramPolicyRow[]; timeZone:string;
  serviceContexts?:Parameters<typeof evaluateBillingRecords>[5]};
const DAY=86_400_000;
const active=(r:RecordRow)=>["active","paused"].includes(r.status);
const open=(r:RecordRow)=>["open","acknowledged"].includes(r.status);
const strings=(v:unknown):string[]=>Array.isArray(v)?v.filter((x):x is string=>typeof x==="string"):[];
const round=(n:number)=>Number(n.toFixed(2));
const epoch=(day:string)=>Date.parse(`${day}T12:00:00Z`);
export function reportDay(value:string|Date,timeZone:string):string {
  if(typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
  return Number.isFinite(new Date(value).getTime())?localDay(value,timeZone):"";
}
export function reportRange(filters:ReportFilters,timeZone:string,now:Date) {
  try{new Intl.DateTimeFormat("en",{timeZone}).format(now);}catch{throw new AppError(409,"The practice report timezone is invalid. Ask an administrator to correct it.");}
  const today=localDay(now,timeZone),end=filters.end??today,start=filters.start??`${end.slice(0,7)}-01`;
  for(const date of [start,end]) {
    if(!/^20\d{2}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(epoch(date))||new Date(epoch(date)).toISOString().slice(0,10)!==date)throw new AppError(400,"Choose real start and end dates.");
  }
  if(start>end||end>today||epoch(end)-epoch(start)>92*DAY)throw new AppError(400,"Choose a range of up to 93 days ending no later than today.");
  return {start,end,today};
}
const supportedBilling=new Set(["RPM","RTM","CCM","PCM","BHI","APCM"]);

/** Pure aggregation: never changes clinical records, billing snapshots or time locks. */
export function buildPracticeReports(input:ReportInputs,actor:Actor,filters:ReportFilters,now=new Date()):PracticeReportBundle {
  const {start,end,today}=reportRange(filters,input.timeZone,now),tz=input.timeZone;
  const basePatients=scopedPatients(actor,input.patients);
  const baseRecords=scopedRecords(actor,input.records,input.patients);
  const options=(values:string[])=>[...new Set(values.filter(Boolean))].sort().map(value=>({value,label:value}));
  const programs=options([...baseRecords.filter(r=>r.kind==="programs"||r.kind==="enrollments").map(r=>r.program??""),"RPM","RTM","CCM","PCM","BHI","TCM","APCM"]);
  const locations=options([...basePatients.map(p=>p.location),...baseRecords.filter(r=>r.kind==="locations"&&r.status==="active").map(r=>r.title)]);
  const staff=options(basePatients.map(p=>p.careManager));
  for(const [value,allowed,label] of [[filters.program,programs,"program"],[filters.location,locations,"location"],[filters.staff,staff,"care manager"]] as const) {
    if(value&&!allowed.some(o=>o.value===value))throw new AppError(400,`Choose an available ${label} within your scope.`);
  }
  const cohortIds=new Set(baseRecords.filter(r=>r.kind==="enrollments"&&(!filters.program||r.program===filters.program)).map(r=>r.patientId));
  const ps=basePatients.filter(p=>(!filters.location||p.location===filters.location)&&(!filters.staff||p.careManager===filters.staff)&&(!filters.program||cohortIds.has(p.id)));
  const pmap=new Map(ps.map(p=>[p.id,p]));
  // Keep complete patient evidence for cross-program billing conflict detection.
  const evidence=baseRecords.filter(r=>!r.patientId||pmap.has(r.patientId));
  const rs=evidence.filter(r=>(!filters.program||r.program===filters.program));
  const day=(date:string|Date)=>reportDay(date,tz);
  const inRange=(date:string|Date)=>{const d=day(date);return !!d&&d>=start&&d<=end&&(typeof date!=="string"||date.length<=10||Date.parse(date)<=now.getTime());};
  const byKind=(kind:string)=>rs.filter(r=>r.kind===kind&&!!r.patientId&&pmap.has(r.patientId));
  const mine=(id:string)=>rs.filter(r=>r.patientId===id);
  const enrolled=byKind("enrollments").filter(active);
  const reports:PracticeReport[]=[];
  const row=(id:string,p:PatientRow|undefined,values:Partial<PracticeReportRow>={}):PracticeReportRow=>({
    id,patientId:p?.id??null,patientName:p?`${p.firstName} ${p.lastName}`:"",mrn:p?.mrn??"",program:"",location:p?.location??"",staff:p?.careManager??"",date:"",status:"",measure:null,unit:"",detail:"",sourceIds:[],...values,
  });
  const sourceRow=(r:RecordRow,values:Partial<PracticeReportRow>={})=>row(r.id,pmap.get(r.patientId??""),{program:r.program??"",staff:r.assignee,date:r.date,status:r.status,detail:r.title,sourceIds:[r.id],...values});
  function add(id:string,title:string,description:string,definition:string,timeBasis:string,rows:PracticeReportRow[],unit="rows",total=rows.length,availability?:PracticeReport["availability"]) {
    if(rows.length>50_000)throw new AppError(413,"This report exceeds 50,000 evidence rows. Narrow the report filters; no partial report was returned.");
    reports.push({id,title,description,definition,timeBasis,availability:availability??(rows.length?"available":"no_evidence"),total:round(total),unit,rows});
  }
  const eventBasis=`Events from ${start} through ${end}, inclusive, in ${tz}.`;
  const snapshotBasis=`Current state at generation (${today}); date selection does not reconstruct historical status.`;
  add("enrollments","Enrollment and retention","Enrollment episodes and their current status.",
    "One row per episode started by range end. Status is current; date is episode start. Starts in range and known end dates are identified. A retention percentage is not inferred without historical status transitions.",
    snapshotBasis,byKind("enrollments").filter(r=>day(r.date)<=end).map(r=>sourceRow(r,{measure:1,unit:"episode",detail:`${inRange(r.date)?"Started in selected range":"Started before selected range"}; ${r.metadata.endedAt?`recorded end ${String(r.metadata.endedAt)}`:"no episode end recorded"}${r.metadata.cocm===true?"; CoCM pathway":""}`})));

  const monitoringRows:PracticeReportRow[]=[];
  for(const e of enrolled.filter(r=>["RPM","RTM"].includes(r.program??""))) {
    const p=pmap.get(e.patientId!)!,observations=mine(p.id).filter(r=>r.program===e.program&&inRange(r.date)&&Date.parse(r.date)>=Date.parse(e.date)&&(!r.metadata.enrollmentId||r.metadata.enrollmentId===e.id));
    const selected=selectRulepack(input.policies,e.program!,String(e.metadata.rulepackId??bundledPolicyId(e.program!)),p.payer,today);
    const counted=observations.filter(r=>isCountedMonitoring(r,e.program!,selected.body));
    const days=new Set(counted.map(r=>reportDay(r.date,p.timezone))).size;
    monitoringRows.push(row(e.id,p,{program:e.program!,date:end,status:days?"evidence recorded":"no counted evidence",measure:days,unit:"patient-local days",sourceIds:[e.id,...counted.map(r=>r.id)],detail:`${counted.length} counted records; ${days} distinct days in patient timezone ${p.timezone}. Selection uses practice calendar ${tz}. Policy ${selected.body.version}. This selected-range count is NOT the rolling 30-day billing supply window.`}));
  }
  add("monitoring","Monitoring and transmissions","Policy-counted RPM and RTM days for active episodes.",
    "One row per currently active or paused RPM/RTM enrollment. Zero means no policy-counted evidence in range, not a device failure. Shared monitoring predicate matches billing; day totals here use the selected dates, not billing windows.",
    `${eventBasis} Cohort: current active/paused enrollments.`,monitoringRows,"monitoring days",monitoringRows.reduce((n,r)=>n+(r.measure??0),0));

  const rtm=byKind("tasks").filter(r=>r.program==="RTM"&&(r.metadata.adherenceKind==="exercise"||String(r.metadata.taskKind??r.metadata.type??r.metadata.kind)==="exercise")&&inRange(String(r.metadata.dueAt??r.date)));
  add("rtm","RTM participation","Scheduled therapeutic participation and its recorded outcome.",
    "One row per explicitly identified adherence/exercise task due in range. Completed, skipped and pending are distinct; no task means missing schedule evidence, not 0% adherence. Readings and learning tasks are not substituted for exercise.",
    eventBasis,rtm.map(r=>sourceRow(r,{date:String(r.metadata.dueAt??r.date),measure:r.status==="completed"?1:0,unit:"completed task",detail:`${r.title}; participation kind ${String(r.metadata.adherenceKind??r.metadata.taskKind??r.metadata.type??r.metadata.kind)}; recorded outcome ${r.status}`})),"completed tasks",rtm.filter(r=>r.status==="completed").length);

  const activeIds=new Set(enrolled.map(e=>e.patientId));
  const contacts=ps.filter(p=>activeIds.has(p.id)).map(p=>{
    const recent=latestPatientContact(mine(p.id).filter(r=>Date.parse(r.date)<=now.getTime()));
    const age=recent?Math.max(0,Math.floor((epoch(today)-epoch(day(recent)))/DAY)):null;
    return row(p.id,p,{date:recent,status:age===null?"no documented contact":age>=14?"14+ days since contact":"contact within 14 days",measure:age,unit:"days",sourceIds:mine(p.id).filter(r=>r.kind==="interactions"&&r.date===recent).map(r=>r.id),detail:"Most recent completed patient contact using the existing contact predicate. 14 days is an operational review flag, not a program or payer requirement. Never-documented contact has no numeric age."});
  });
  add("contacts","Contact and follow-up gaps","Patients whose contact history needs review.",
    "One row per patient with a current active/paused enrollment. Null age means no documented completed contact. Uses all available contact history in selected program, not just events in range.",
    snapshotBasis,contacts,"patients needing review",contacts.filter(r=>r.measure===null||r.measure>=14).length);
  const due=byKind("tasks").filter(r=>isStaffCareTask(r.metadata)&&["pending","overdue","in_progress"].includes(r.status)&&day(String(r.metadata.dueAt??r.date))<=end);
  add("tasks","Due and overdue staff tasks","Open staff work due by the selected end date, including carryover.",
    "One row per open staff task due on/before range end; includes tasks before range start. Days overdue is measured against generation day; patient exercise/reading tasks are excluded.",
    snapshotBasis,due.map(r=>sourceRow(r,{date:String(r.metadata.dueAt??r.date),measure:Math.max(0,Math.floor((epoch(today)-epoch(day(String(r.metadata.dueAt??r.date))))/DAY)),unit:"days overdue"})));
  const exceptions=byKind("exceptions").filter(r=>open(r)&&day(r.date)<=end);
  add("exceptions","Exception aging and risk","Open and acknowledged alerts, including carryover.",
    "One row per currently unresolved exception raised on/before range end, even if before start. Age is days since raised; multiple alerts may belong to one patient. Severity is recorded, not inferred.",
    snapshotBasis,exceptions.map(r=>sourceRow(r,{status:`${r.severity} · ${r.status}`,measure:Math.max(0,Math.floor((epoch(today)-epoch(day(r.date)))/DAY)),unit:"days open"})));
  const documentation:PracticeReportRow[]=[];
  for(const e of enrolled) {
    const all=mine(e.patientId!).filter(r=>r.program===e.program&&Date.parse(r.date)<=now.getTime()&&(!r.metadata.enrollmentId||r.metadata.enrollmentId===e.id));
    const p=pmap.get(e.patientId!)!;
    const plan=all.some(r=>r.kind==="careplans"&&["active","superseded","closed"].includes(r.status)&&!!r.metadata.signedAt);
    const consent=all.some(r=>r.kind==="consents"&&r.status==="captured");
    if(!plan||!consent)documentation.push(row(e.id,p,{program:e.program!,status:"documentation gap",measure:Number(!plan)+Number(!consent),unit:"missing elements",sourceIds:[e.id],detail:[!plan?"No recorded signed plan in this episode":"",!consent?"No captured current program consent":""].filter(Boolean).join("; ")}));
  }
  documentation.push(...byKind("notes").filter(r=>["draft","unsigned","pending_review"].includes(r.status)&&inRange(r.date)).map(r=>sourceRow(r,{measure:1,unit:"unsigned note",detail:`Unsigned note: ${r.title}`})));
  add("documentation","Care documentation gaps","Consent, signed-plan and unsigned-note review.",
    "One gap row per current active/paused enrollment missing a recorded signature or captured consent, plus one row per unsigned note dated in range. This presence check is not clinical sufficiency, version-lineage validation or billing qualification.",
    `${snapshotBasis} Unsigned notes use selected event dates.`,documentation);
  const time=byKind("time").filter(r=>r.status==="committed"&&inRange(r.date));
  add("staff","Staff time and workload","Committed time with attributable patient evidence.",
    "One row per committed time entry; measure is recorded minutes, NOT billing-eligible minutes. Voided, running and draft time are excluded. Staff identity uses recorded user ID where available; assignee label is retained.",
    eventBasis,time.map(r=>sourceRow(r,{measure:r.value,unit:"min",detail:`${r.title}; activity ${String(r.metadata.activity??"not recorded")}; staff ID ${String(r.metadata.userId??"not recorded")}`})),"min",time.reduce((n,r)=>n+r.value,0));
  add("devices","Devices and connectivity","Current assigned devices and recorded transmission freshness.",
    "One row per non-retired device belonging to the filtered patient cohort. Last transmission comes from observations explicitly linked by device ID. Missing linkage means unknown connectivity, never an assumed offline device.",
    snapshotBasis,byKind("devices").filter(r=>!["retired","inactive","unassigned"].includes(r.status)).map(r=>{
      const linked=mine(r.patientId!).filter(o=>o.kind==="observations"&&o.metadata.deviceId===r.id&&Date.parse(o.date)<=now.getTime()).sort((a,b)=>b.date.localeCompare(a.date));
      const last=linked[0]?.date??(typeof r.metadata.lastSyncAt==="string"?r.metadata.lastSyncAt:"");
      return sourceRow(r,{date:last,status:last?r.status:"connectivity unknown",measure:last&&day(last)?Math.max(0,Math.floor((epoch(today)-epoch(day(last)))/DAY)):null,unit:"days since transmission",sourceIds:[r.id,...linked.slice(0,1).map(o=>o.id)],detail:`${r.title}; recorded device status ${r.status}; ${last?"last linked transmission/sync":"no linked transmission timestamp"}. A missing timestamp is not proof of failure.`});
    }));
  const months=[...new Set(Array.from({length:Math.floor((epoch(end)-epoch(start))/DAY)+1},(_,i)=>new Date(epoch(start)+i*DAY).toISOString().slice(0,7)))];
  const billingAllowed=hasPermission(actor,"billing.read");
  let readiness:PracticeReportRow[]=[];
  if(billingAllowed) {
    const safe=evidence.filter(r=>r.kind!=="enrollments"||supportedBilling.has(r.program??""));
    readiness=months.flatMap(period=>evaluateBillingRecords(safe,ps,input.policies,period,now,
      input.serviceContexts?.filter(c=>pmap.has(c.patient.id)))
      .filter(r=>(!filters.program||r.program===filters.program)&&pmap.has(r.patientId??""))
      .map(r=>sourceRow(r,{id:`${period}:${r.id}`,date:period,measure:Number(r.metadata.units??r.value),unit:"units",sourceIds:[...new Set(Object.entries(r.metadata).filter(([k])=>k.startsWith("source")&&k.endsWith("Ids")).flatMap(([,v])=>strings(v)))],detail:`${String(r.metadata.cpt??r.title)}; ${r.status==="approved"?"Retained approved history, not reevaluated":strings(r.metadata.blockers).join("; ")||r.description}; period ${period}`})));
  }
  add("readiness","Billing readiness and blockers","Non-persisting evaluation using the existing billing engine.",
    "One row per evaluated patient/enrollment/code/month, not one per billable patient. Full patient evidence and cross-program conflicts are evaluated before program display filtering. Candidate means software checks met, not payer approval. Approved history is retained, not reevaluated.",
    `WHOLE billing months overlapping ${start}–${end}: ${months.join(", ")}; patient-local billing periods and rolling supply windows, not partial-day totals. Evaluation uses current chart evidence.`,
    readiness,"evaluated code lines",readiness.length,!billingAllowed?"unsupported":filters.program&&!supportedBilling.has(filters.program)?"unsupported":undefined);
  const saved=billingAllowed?byKind("billing").filter(r=>months.includes(String(r.metadata.period))):[];
  add("billing","Saved billing evidence","Actual saved lines and review state, without recalculation.",
    "One row per saved billing line in overlapping whole months. No lines means not calculated/saved in this scope; it does NOT mean no eligible care, failed billing, a submitted claim or paid revenue.",
    `Whole saved billing months: ${months.join(", ")}. Status is current saved state.`,saved.map(r=>sourceRow(r,{date:String(r.metadata.period),measure:Number(r.metadata.units??r.value),unit:"units",detail:`${String(r.metadata.cpt??r.title)}; ${strings(r.metadata.blockers).join("; ")||r.description}; ${r.metadata.closed?"frozen period":"not frozen"}`})),
    "saved lines",saved.length,!billingAllowed?"unsupported":undefined);
  const approved=saved.filter(r=>r.status==="approved");
  const codeRows=options(approved.map(r=>`${r.program??""} · ${String(r.metadata.cpt??"unrecorded")}`)).map(o=>{
    const group=approved.filter(r=>`${r.program??""} · ${String(r.metadata.cpt??"unrecorded")}`===o.value);
    return row(o.value,undefined,{program:group[0]?.program??"",status:"approved",measure:group.reduce((n,r)=>n+Number(r.metadata.units??r.value),0),unit:"approved units",sourceIds:group.map(r=>r.id),detail:`${o.value}; ${group.length} approved saved lines. No claim submission, reimbursement or payment is implied.`});
  });
  add("codes","Approved code distribution","Approved saved units by program and code.",
    "Groups approved saved billing lines by recorded program/CPT code. Rows contain source line IDs; total is units, not dollars or claims.",
    `Whole saved billing months: ${months.join(", ")}.`,codeRows,"approved units",codeRows.reduce((n,r)=>n+(r.measure??0),0),!billingAllowed?"unsupported":undefined);
  const locationRows=locations.filter(o=>!filters.location||o.value===filters.location).map(o=>{
    const patients=ps.filter(p=>p.location===o.value),ids=new Set(patients.map(p=>p.id));
    return row(o.value,undefined,{location:o.value,measure:patients.length,unit:"patients",status:"current cohort",detail:`${enrolled.filter(r=>ids.has(r.patientId!)).length} active/paused enrollments; ${exceptions.filter(r=>ids.has(r.patientId!)).length} unresolved alerts; ${round(time.filter(r=>ids.has(r.patientId!)).reduce((n,r)=>n+r.value,0))} committed minutes in selected dates. Patient location is current, not historical.`});
  });
  add("locations","Location comparison","Patient panel, open work and documented time by current site.",
    "One row per current patient location in filtered scope; measure is unique patients, not visits or billing-home claims. Patient program filter includes any recorded episode.",snapshotBasis,locationRows,"patients",ps.length);
  const programRows=programs.filter(o=>!filters.program||o.value===filters.program).map(o=>{
    const eps=enrolled.filter(r=>r.program===o.value),ids=new Set(eps.map(r=>r.patientId));
    const risk=new Set(exceptions.filter(r=>r.program===o.value).map(r=>r.patientId));
    return row(o.value,undefined,{program:o.value,measure:ids.size,unit:"patients",status:eps.length?"current enrollments":supportedBilling.has(o.value)?"no enrollments":"program not implemented",sourceIds:eps.map(r=>r.id),detail:`${eps.length} active/paused episodes; ${risk.size} patients with unresolved alerts (${exceptions.filter(r=>r.program===o.value).length} alerts); ${round(time.filter(r=>r.program===o.value).reduce((n,r)=>n+r.value,0))} committed minutes in range. ${supportedBilling.has(o.value)?"Includes standard/BHI-CoCM as documented.":"No supported billing policy in this build; configuration labels do not establish implementation."}`});
  });
  add("programs","Program comparison","Distinct enrolled patients, risk and time by care program.",
    "One row per program. Count is distinct patients with currently active/paused episodes, not alert counts. Patients enrolled in multiple programs appear in each; totals are not unique across programs.",snapshotBasis,programRows,"program-patient memberships",programRows.reduce((n,r)=>n+(r.measure??0),0));
  const trend=Array.from({length:Math.floor((epoch(end)-epoch(start))/DAY)+1},(_,i)=>{
    const d=new Date(epoch(start)+i*DAY).toISOString().slice(0,10);
    return {day:d,readings:byKind("observations").filter(r=>r.metadata.valid!==false&&day(r.date)===d&&Date.parse(r.date)<=now.getTime()).length,
      completed:byKind("tasks").filter(r=>r.status==="completed"&&typeof r.metadata.completedAt==="string"&&day(r.metadata.completedAt)===d&&Date.parse(r.metadata.completedAt)<=now.getTime()).length,
      enrolled:byKind("enrollments").filter(r=>day(r.date)===d).length};
  });
  const scope=[actor.locationScopes?.length?`Authorized sites: ${actor.locationScopes.join(", ")}`:"All authorized practice locations",
    filters.program?`Program: ${filters.program}`:"",filters.location?`Selected site: ${filters.location}`:"",filters.staff?`Care manager: ${filters.staff}`:""].filter(Boolean).join(" · ");
  return {generatedAt:now.toISOString(),timeZone:tz,start,end,scopeLabel:scope,
    notices:["Event dates use the practice timezone; monitoring days are distinct patient-local calendar days. Ranges include both end dates.",
      "Current-state reports include carryover and are not historical reconstructions. See each report's definition and period basis.",
      "Care-manager filter selects the patient's current care manager. Staff-time rows retain every contributor to that filtered patient cohort.",
      "Billing reports cover whole overlapping months, not partial selected dates. Candidates are provisional software evidence, never approval, claims or revenue.",
      "TCM billing is not implemented. APCM and behavioral routes require explicit monthly arrangements, reviewed effective policies and clinical evidence; availability is not payer approval.",
      "Trend: readings are valid recorded observation rows (not device days); completed tasks require an explicit completion timestamp; starts count all recorded enrollment starts."],
    options:{programs,locations,staff},reports,trend};
}
