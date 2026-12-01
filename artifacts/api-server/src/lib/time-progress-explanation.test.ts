import test from "node:test";
import assert from "node:assert/strict";
import { timeProgressExplanation } from "./time-progress-explanation";
const rules = { activities: ["documentation"], counts_for_management: { clinical_staff_general_supervision: ["rn"], practitioner_only: ["md"] } };
const row = (credential: string, activity = "documentation", value = 1.5) => ({ value, metadata: { credential, activity } });
test("practitioner time remains separate for CCM/PCM/BHI, with an explanation", () => {
  for (const program of ["CCM", "PCM", "BHI"]) {
    const result = timeProgressExplanation(program, [row("md")], rules);
    assert.match(result[0], /1.5 recorded minutes.*0 count/);
    assert.match(result[1], /practitioner minutes are separate/);
  }
});
test("RPM/RTM include both permitted credential groups", () => {
  for (const program of ["RPM", "RTM"]) assert.match(timeProgressExplanation(program, [row("md"), row("rn")], rules)[0], /3 recorded minutes.*3 count/);
});
test("activity and unknown credential exclusions are explicit without double counting", () => {
  const result = timeProgressExplanation("CCM", [row("rn"), row("unknown"), row("unknown", "unsupported")], rules);
  assert.match(result[0], /4.5 recorded minutes.*1.5 count/);
  assert.equal(result.length, 3);
  assert.deepEqual(timeProgressExplanation("CCM", [], rules), []);
});
test("administrative credentials never become clinical time even if misconfigured into a list", () => {
  const permissive = { ...rules, counts_for_management: { clinical_staff_general_supervision: ["rn", "admin", "billing"], practitioner_only: ["md"] } };
  assert.match(timeProgressExplanation("RPM", [row("admin"), row("billing")], permissive)[0], /3 recorded minutes.*0 count/);
});
