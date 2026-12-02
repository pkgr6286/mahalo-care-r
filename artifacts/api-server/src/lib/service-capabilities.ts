import type {serviceCapabilities} from "@workspace/db";

export const APCM_CAPABILITY_FIELDS=[
  "accessAndContinuity","comprehensiveManagement","transitionsAndCommunity",
  "enhancedCommunication","populationManagement","reportingPathway",
] as const;
export function apcmCapabilityErrors(cap:typeof serviceCapabilities.$inferSelect|undefined) {
  if(!cap||cap.scope!=="apcm"||cap.status!=="reviewed")return ["Current reviewed APCM practice capabilities are required"];
  const errors:string[]=[];
  if(cap.apcmPolicyApproval!=="approved"||cap.apcmPolicySource.trim().length<10)
    errors.push("Separate APCM clinical/coding approval and its actual source are required; synthetic-only evidence does not activate billing");
  for(const field of APCM_CAPABILITY_FIELDS)if(cap[field].trim().length<10)
    errors.push(`Verify APCM ${field.replace(/([A-Z])/g," $1").toLowerCase()} with actual practice evidence`);
  return errors;
}
