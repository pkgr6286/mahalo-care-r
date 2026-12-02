import {GetCareCoordinationResponse,type CareCoordinationWorkspace} from "@workspace/api-zod";
import {AppError} from "./errors";
import {isIsoInstant} from "./service-dates";

const calendarFields=new Set(["effectiveFrom","effectiveUntil","startedOn","endedOn","initiatingVisitOn","nextReviewOn","dischargedOn","dueOn"]);
/** Validate the actual wire shape, stripping unknown fields without changing date-only calendars. */
export function coordinationResponse(input:unknown):CareCoordinationWorkspace {
  const wire=JSON.parse(JSON.stringify(input));
  for(const key of ["arrangements","attributions","qmbEvidence","capabilities","episodes","qualifications","reviews","transitions","referrals"])
    if(Array.isArray(wire[key]))for(const row of wire[key])
      if(!row||!isIsoInstant(row.createdAt)||!isIsoInstant(row.updatedAt))
        throw new AppError(500,"The care-coordination response could not be prepared. No new changes were saved.");
  const parsed=GetCareCoordinationResponse.safeParse(wire);
  if(!parsed.success)throw new AppError(500,"The care-coordination response could not be prepared. No new changes were saved.");
  return JSON.parse(JSON.stringify(parsed.data,function(key,value){
    const original=key===""?parsed.data:(this as Record<string,unknown>)[key];
    if(original instanceof Date)return calendarFields.has(key)?original.toISOString().slice(0,10):original.toISOString();
    return value;
  })) as CareCoordinationWorkspace;
}
