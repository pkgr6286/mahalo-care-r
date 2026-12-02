import test from "node:test";
import assert from "node:assert/strict";
import { clinicalStarters } from "./clinical-starters";

test("each core program has reusable plan and initiation/follow-up prompts", () => {
  for (const program of ["RPM", "RTM", "CCM", "PCM", "BHI", "APCM"]) {
    const plans = clinicalStarters.filter(s => s.program === program && s.kind === "careplan_template");
    const notes = clinicalStarters.filter(s => s.program === program && s.kind === "note_template");
    assert.ok(plans.length >= 1, program);
    assert.ok(notes.length >= 2, program);
  }
  assert.equal(new Set(clinicalStarters.map(s => s.body.key)).size, clinicalStarters.length);
});
test("starters do not supply patient-specific scheduled work or reviewed clinical facts", () => {
  for (const starter of clinicalStarters) {
    assert.equal("reviewedAt" in starter, false);
    assert.equal("publishedAt" in starter, false);
    if (starter.kind === "careplan_template") {
      assert.deepEqual(starter.body.items, []);
      for (const key of ["reconciledAt", "signedAt", "qualifyingCondition", "riskRationale"]) {
        assert.equal(key in starter.body.sections, false);
      }
    }
  }
});
