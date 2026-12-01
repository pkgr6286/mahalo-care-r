export type BillingGuidance = { category: string; text: string; tab?: string };

/** Guidance never changes the blocker or claims that a UI action makes a code payable. */
export function billingGuidance(blocker: string): BillingGuidance {
  const text = blocker.toLowerCase();
  if (/window.*(incomplete|complete)|monitoring days|device days|counted.*days|eligible.*days/.test(text)) return {
    category: "Requires elapsed time and eligible data",
    text: "Continue the documented monitoring schedule. Only actual eligible dates count; do not backdate readings or shorten the policy window.",
    tab: "readings",
  };
  if (/setup|education/.test(text)) return {
    category: "Setup evidence needed",
    text: "Review the assigned device and actual setup/education documentation. Assignment or a test reading alone is not completed setup. Do not attest to work that did not occur.",
  };
  if (/live|two-way|interactive/.test(text)) return {
    category: "Actual communication evidence needed",
    text: "Review completed contact records. Demonstration contacts and messages do not establish an actual qualifying live conversation.",
    tab: "messages",
  };
  if (/minute|credential|bucket|activity/.test(text)) return {
    category: "Review time eligibility",
    text: "Compare recorded and excluded entries for this code. Activity, author credential, period and minutes bucket matter; a saved timer is not automatically billable.",
    tab: "time",
  };
  if (/consent|enroll/.test(text)) return {
    category: "Enrollment or consent review",
    text: "Review current enrollment and the required documented consent. Do not invent consent to satisfy a calculation.",
    tab: "enrollment",
  };
  if (/plan|assessment|condition|visit|consultant|registry|score|significant.risk|rationale|expected.duration/.test(text)) return {
    category: "Clinical review required",
    text: "Have the appropriately qualified clinician review the patient-specific evidence. Diagnosis labels or a questionnaire score alone do not establish qualification.",
    tab: "careplans",
  };
  return { category: "Evidence review required", text: "Review the source evidence and selected policy for this requirement. Do not change thresholds or historical decisions merely to clear a blocker." };
}
