const text=(value:unknown)=>typeof value==="string"?value.trim():"";

/** Clinical documentation checks, not an automated diagnosis or coverage decision. */
export function careManagementEligibilityErrors(program:string,raw:unknown={}) {
  const metadata=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
  const errors:string[]=[];
  if(!["CCM","PCM"].includes(program)) return errors;
  if(text(metadata.riskRationale).length<20) errors.push(`${program}: document patient-specific significant-risk and management rationale (at least 20 characters)`);
  if(text(metadata.initiatingVisitReview).length<20) errors.push(`${program}: document the initiating visit or the applicable established-patient exception`);
  if(program==="CCM") {
    if(!Array.isArray(metadata.problems)||metadata.problems.filter(p=>text(p)).length<2) errors.push("CCM: document at least two qualifying chronic conditions");
    if(!["12_months","until_death"].includes(String(metadata.eligibilityDurationBasis))) errors.push("CCM: confirm the conditions are expected to last at least 12 months or until death");
  } else {
    if(!text(metadata.qualifyingCondition)) errors.push("PCM: document the qualifying high-risk condition");
    if(!Number.isInteger(metadata.expectedDurationMonths)||Number(metadata.expectedDurationMonths)<3) errors.push("PCM: document an expected condition duration of at least 3 months");
  }
  return errors;
}
