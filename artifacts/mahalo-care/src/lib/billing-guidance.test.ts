import assert from "node:assert/strict";
import test from "node:test";
import { billingGuidance } from "./billing-guidance.ts";
test("billing guidance distinguishes elapsed time from document review", () => {
  assert.equal(billingGuidance("30-day supply window incomplete").category, "Requires elapsed time and eligible data");
  assert.equal(billingGuidance("At least 2 counted monitoring days required").tab, "readings");
  assert.equal(billingGuidance("Device setup and education incomplete").category, "Setup evidence needed");
  assert.equal(billingGuidance("19 more eligible minutes needed").tab, "time");
  assert.equal(billingGuidance("Live two-way interaction required").tab, "messages");
  assert.equal(billingGuidance("CoCM registry and consultant required").category, "Clinical review required");
  assert.equal(billingGuidance("CCM: document patient-specific significant-risk and management rationale").category, "Clinical review required");
});
