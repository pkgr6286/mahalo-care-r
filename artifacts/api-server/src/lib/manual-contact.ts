import {AppError} from "./errors";

/** A retrospective attestation, not a telephone/video integration or time entry. */
export function prepareManualContact(input:{program?:unknown;description?:unknown;date?:unknown;metadata?:Record<string,unknown>},actor:{id:string;name:string},now=new Date()) {
  const m=input.metadata??{},method=m.contactMethod,outcome=m.outcome;
  if(!input.program||!["phone","video"].includes(String(method))||!["completed","attempted","voicemail"].includes(String(outcome)))
    throw new AppError(400,"Select a program, contact method and outcome");
  if(typeof input.description!=="string"||input.description.trim().length<20)
    throw new AppError(400,"Document a patient-specific contact summary of at least 20 characters");
  const date=input.date instanceof Date?input.date:new Date(String(input.date??""));
  if(!Number.isFinite(date.getTime())||date.getTime()>now.getTime())
    throw new AppError(400,"Enter the actual contact date and time; future contacts cannot be recorded");
  if(m.attested!==true||typeof m.simulated!=="boolean")
    throw new AppError(400,"Review the contact details and explicitly identify a demonstration or an actual contact");
  return {
    title:`${input.program} ${method} contact · ${outcome}${m.simulated?" (demonstration)":""}`,
    status:outcome==="completed"?"completed":"attempted",date,
    metadata:{kind:"manual_contact",contactMethod:method,outcome,attested:true,simulated:m.simulated,
      isLiveTwoWay:outcome==="completed"&&!m.simulated,driver:m.simulated?"stub":"manual",
      recordedById:actor.id,recordedBy:actor.name,recordedAt:now.toISOString()},
  };
}
