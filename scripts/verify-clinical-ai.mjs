// Explicit opt-in smoke test: makes up to nine chargeable OpenAI calls through the
// local synthetic app. Never run as part of the default test suite.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";

if (!process.argv.includes("--live")) throw new Error("Pass --live to authorize synthetic live-AI requests.");
const selectedActions = process.argv.find(a => a.startsWith("--actions="))?.split("=")[1].split(",");
const selectedProgram = process.argv.find(a => a.startsWith("--program="))?.split("=")[1];
const base = "http://localhost:80/api";
const run = randomUUID();
const output = new URL("../generated-artifacts/clinical-ai-verification/", import.meta.url);
let cookie = "", previousStart = 0;
const results = [];

async function request(path, body) {
  const response = await fetch(base + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", "x-mahalo-validation-run": run, ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.headers.getSetCookie().some(c => c.startsWith("mahalo_session="))) {
    cookie = response.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
  }
  const data = await response.json();
  assert.equal(response.status, 200, `${path}: ${JSON.stringify(data).slice(0, 400)}`);
  return data;
}

try {
  await request("/auth/login", { email: "demo@mahalo.care", password: "MahaloDemo2026!" });
  const roster = await request("/patients");
  const enrollments = await request("/records/enrollments");
  const programs = ["RPM", "RTM", "CCM", "PCM", "BHI"];
  const cases = programs.map(program => {
    const cocm = program === "BHI" ? enrollments.find(e => e.program === "BHI" && e.status === "active" && e.metadata?.cocm === true) : null;
    const patient = roster.find(p => p.id === cocm?.patientId)
      ?? roster.find(p => p.firstName !== "Synthetic" && p.programs.includes(program) && (program !== "RTM" || p.firstName === "Barbara"))
      ?? roster.find(p => p.firstName !== "Synthetic" && p.programs.includes(program));
    assert.ok(patient, `An existing synthetic ${program} patient is required`);
    return { action: "draftSummary", program, patient };
  });
  for (const action of ["draftNote", "draftMessage", "prioritizeQueue", "suggestTime"]) {
    cases.push({ ...cases.find(c => c.program === "RTM"), action });
  }
  const selectedCases=cases.filter(c => (!selectedActions || selectedActions.includes(c.action))
    && (!selectedProgram || c.program === selectedProgram));
  assert.ok(selectedCases.length, "No matching live verification cases");
  for (const { action, program, patient } of selectedCases) {
    await new Promise(resolve => setTimeout(resolve, Math.max(0, previousStart + 10300 - Date.now())));
    previousStart = Date.now();
    const { record: draft } = await request("/actions", {
      action, program, patientId: patient.id,
      payload: { driver: "live", syntheticConfirmed: true, lookbackDays: 30 },
    });
    try {
      assert.equal(draft.status, "pending");
      assert.equal(draft.metadata.promptVersion, "clinical-drafting.3");
      assert.equal(draft.metadata.provider, "openai");
      assert.equal(draft.metadata.reviewRequired, true);
      assert.ok(draft.metadata.evidenceReferences.length > 0);
      assert.ok(draft.metadata.sectionEvidence.length > 0);
      assert.equal(draft.metadata.contextCoverage.program, program);
      assert.equal(draft.metadata.contextCoverage.days, 30);
      assert.ok(!/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}|source id|bounded.context/i.test(draft.description));
      const saved = await request(`/records/drafts/${draft.id}`);
      assert.equal(saved.description, draft.description);
      const check = await request(`/ai/drafts/${draft.id}/check`, { finalText: draft.description });
      const result = {
        action, program, pathway: draft.metadata.sourceSnapshot.pathway,
        title: draft.title, text: draft.description, chars: draft.description.length,
        model: draft.metadata.model, generationMs: draft.metadata.generationMs,
        coverage: draft.metadata.contextCoverage, numericCheck: check,
        sections: draft.metadata.sectionEvidence, references: draft.metadata.evidenceReferences,
        warnings: draft.metadata.reviewWarnings,
      };
      results.push(result);
      console.log(JSON.stringify({ action, program, result: "PASS", chars: result.chars, ms: result.generationMs,
        numericStatus: check.status, unsupported: check.unsupported.length, pathway: result.pathway }));
    } finally {
      await request("/actions", { action: "rejectDraft", id: draft.id,
        reason: "Local synthetic verification of readable clinical drafting. No clinical action requested." });
    }
  }
  assert.equal(results.length, selectedCases.length);
} finally {
  await mkdir(output, { recursive: true });
  await writeFile(new URL(`${run}.json`, output), JSON.stringify({ run, results }, null, 2));
  await writeFile(new URL("results.json", output), JSON.stringify({ run, results }, null, 2));
  const cleanup = spawnSync("pnpm", ["--filter", "@workspace/api-server", "exec", "tsx", "src/retain-validation-run.ts", run], { stdio: "inherit" });
  if (cleanup.status !== 0) throw new Error(`Validation retention failed for ${run}; preserve the evidence and resolve before delivery.`);
}
console.log(`PASS: ${results.length} clinical AI cases; test drafts rejected and retained outside clinical views.`);
