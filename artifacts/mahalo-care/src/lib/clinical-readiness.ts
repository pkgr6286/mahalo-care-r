export function planListFieldMissing(key:string,value:unknown) {
  // "No medications" is a reconciled empty list, never a fabricated medication.
  if(key==="medications") return !Array.isArray(value);
  return Array.isArray(value)?!value.some(item=>String(item).trim()):typeof value!=="string"||!value.trim();
}

type Instrument={title:string;program?:string|null;patientId?:string|null;status:string;metadata?:Record<string,unknown>|null};
const keyOf=(instrument:Instrument)=>String(instrument.metadata?.key??"");
export function patientCheckinProgram(instrument:Instrument,programs:string[]) {
  const key=keyOf(instrument);
  const configured=instrument.program||(["phq9","gad7"].includes(key)?"BHI":["odi","pgic"].includes(key)?"RTM":undefined);
  if(configured) return programs.includes(configured)?configured:undefined;
  return key==="pain_nrs"&&programs.includes("RTM")?"RTM":programs[0];
}
export function availablePatientCheckins<T extends Instrument>(instruments:T[],patientId:string,programs:string[]) {
  return instruments.filter(i=>i.status==="active"&&(!i.patientId||i.patientId===patientId)&&patientCheckinProgram(i,programs))
    .sort((a,b)=>{
      const rank=(i:T)=>programs.includes("RTM")?(keyOf(i)==="pain_nrs"?0:patientCheckinProgram(i,programs)==="RTM"?1:2):0;
      return rank(a)-rank(b);
    });
}
export function patientCheckinLabel(instrument:Instrument) {
  if(instrument.metadata?.nonValidatedDemo!==true) return instrument.title;
  const purpose:Record<string,string>={pain_nrs:"Pain level",odi:"Daily function",pgic:"Change in daily function",phq9:"Mood",gad7:"Worry and stress"};
  return `${purpose[keyOf(instrument)]??instrument.title} · practice check-in`;
}
