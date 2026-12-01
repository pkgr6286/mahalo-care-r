import {AppError} from "./errors";
import type {PracticeSettings} from "@workspace/api-zod";
export function validatedPracticeSettings(input:PracticeSettings):PracticeSettings{
  const value={...input,name:input.name.trim(),supportEmail:input.supportEmail.trim(),supportPhone:input.supportPhone.trim(),timezone:input.timezone.trim(),patientAppName:input.patientAppName.trim(),quietHours:input.quietHours.trim().replace(/[–—]/g,"-"),accentColor:input.accentColor.trim()};
  if(!value.name||value.name.length>160||!value.patientAppName||value.patientAppName.length>160)throw new AppError(400,"Practice and patient app names must contain 1–160 characters.");
  if(value.supportEmail&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.supportEmail)||value.supportEmail.length>254))throw new AppError(400,"Enter a valid support email or leave it blank.");
  if(value.supportPhone.length>80)throw new AppError(400,"Support phone must be at most 80 characters.");
  if(!/^#[0-9a-f]{6}$/i.test(value.accentColor))throw new AppError(400,"Accent color must be a six-digit hex color.");
  if(value.quietHours&&!/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(value.quietHours))throw new AppError(400,"Quiet hours must use HH:MM-HH:MM in 24-hour time, or be blank.");
  if(value.quietHours&&value.quietHours.slice(0,5)===value.quietHours.slice(6))throw new AppError(400,"Quiet hours must have different start and end times.");
  try{if(!value.timezone)throw new Error();new Intl.DateTimeFormat("en",{timeZone:value.timezone});}catch{throw new AppError(400,"Invalid IANA timezone");}
  return value;
}
/** Patient-specific quiet hours, including explicit disabled, override the practice default. */
export function patientNotificationPolicy(practice:{notifications?:unknown;quietHours?:unknown},preferences:{quietHours?:{enabled:boolean;start:string;end:string}}){
  const text=typeof practice.quietHours==="string"?practice.quietHours.trim().replace(/[–—]/g,"-"):"";
  if(!preferences.quietHours&&text&&(!/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(text)||text.slice(0,5)===text.slice(6)))throw new AppError(409,"Fix the practice quiet-hours setting before processing patient notifications.");
  return {disabled:practice.notifications===false,quiet:preferences.quietHours??(text?{enabled:true,start:text.slice(0,5),end:text.slice(6)}:undefined)};
}
