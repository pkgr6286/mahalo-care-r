import { test } from "node:test";
import assert from "node:assert/strict";
import type { RecordRow } from "@workspace/db";
import { AI_PROGRAMS, buildAiContext } from "./ai-context";
import { AI_ACTION_LABELS, clinicalDraftResponseSchema, clinicalInstructions, presentClinicalDraft } from "./ai-presentation";
import { assessNumericText, buildNumericEvidence } from "./ai-quality";

const now = new Date("2026-11-25T12:00:00Z");
const row = (id: string, kind: string, program: string | null = "RTM", patch: Partial<RecordRow> = {}): RecordRow => ({
  id, kind, patientId: "synthetic", program, title: `${kind} source`, status: "completed",
  severity: "low", description: "", assignee: "Care team", date: "2026-11-20T12:00:00Z",
  value: 0, unit: "", metadata: {}, createdBy: "test", createdAt: now, updatedAt: now, ...patch,
});

for (const program of AI_PROGRAMS) {
  test(`${program} context uses its own evidence and shared notes, not other program measurements`, () => {
    const other = AI_PROGRAMS.filter(p => p !== program);
    const records = [
      row("selected", "observations", program, { value: 5, unit: "points" }),
      row("plan", "careplans", program, { status: "signed", date: "2026-01-01T12:00:00Z", metadata: { goals: ["Walk 15 minutes"], interventions: ["Review with care team"] } }),
      row("shared", "notes", null, { status: "signed" }),
      row("unassigned-reading", "observations", null),
      ...other.map(p => row(`excluded-${p}`, "observations", p)),
    ];
    const result = buildAiContext(records, program, 30, now);
    assert.deepEqual(new Set(result.sources.map(r => r.id)), new Set(["plan", "shared", "selected"]));
    assert.equal(result.coverage.program, program);
    assert.ok(result.references.find(r => r.sourceId === "plan")?.excerpt.includes("Walk 15 minutes"));
  });
}

test("dense measurements do not crowd out plan, symptoms, contacts, tasks and recorded time", () => {
  const records = Array.from({ length: 60 }, (_, i) => row(`reading-${i}`, "observations", "RTM", {
    date: new Date(now.getTime() - (i + 1) * 3600000).toISOString(), value: i % 10, unit: "points",
  }));
  records.push(row("plan", "careplans", "RTM", { status: "signed" }), row("note", "notes", "RTM", { status: "signed" }),
    row("contact", "interactions"), row("time", "time", "RTM", { status: "committed", value: 12, unit: "min" }),
    row("exercise", "tasks", "RTM", { status: "missed" }), row("function", "responses", "RTM", { metadata: { instrument: "function" } }));
  const result = buildAiContext(records, "RTM", 30, now);
  for (const id of ["plan", "note", "contact", "time", "exercise", "function", "reading-0", "reading-59"]) {
    assert.ok(result.sources.some(r => r.id === id), id);
  }
  assert.ok(result.sources.length < records.length);
  assert.equal(result.measurementGroups[0].isCompleteSeries, false);
  assert.ok(result.coverage.omittedCount > 0);
});

test("review windows exclude old routine data, invalid readings, future observations and voided time", () => {
  const result = buildAiContext([
    row("old", "observations", "RPM", { date: "2026-09-01T00:00:00Z" }),
    row("future", "observations", "RPM", { date: "2026-12-01T00:00:00Z" }),
    row("invalid", "observations", "RPM", { metadata: { valid: false } }),
    row("void", "time", "RPM", { status: "voided" }), row("running", "time", "RPM", { status: "running" }),
    row("recent", "observations", "RPM"),
  ], "RPM", 7, now);
  assert.deepEqual(result.sources.map(r => r.id), ["recent"]);
  assert.equal(result.coverage.from, "2026-11-18");
  assert.equal(result.coverage.to, "2026-11-25");
});

test("unresolved concerns remain dated and use configured severity then age, not model-generated acuity", () => {
  const result = buildAiContext([
    row("low", "exceptions", "RTM", { status: "open", severity: "low" }),
    row("new-high", "exceptions", "RTM", { status: "open", severity: "high" }),
    row("old-high", "exceptions", "RTM", { status: "acknowledged", severity: "high", date: "2026-01-01T00:00:00Z" }),
    row("old-closed", "exceptions", "RTM", { status: "resolved", date: "2026-01-01T00:00:00Z" }),
  ], "RTM", 7, now);
  assert.deepEqual(result.sources.map(r => r.id), ["old-high", "new-high", "low"]);
  assert.equal(result.timeline[0].outsideReviewWindow, true);
});

test("CoCM is a BHI enrollment pathway, never inferred for another program", () => {
  const records = [row("enrollment", "enrollments", "BHI", { status: "active", metadata: { cocm: true } })];
  assert.equal(buildAiContext(records, "BHI", 30, now).pathway, "CoCM");
  assert.equal(buildAiContext(records, "RTM", 30, now).pathway, null);
  assert.equal(buildAiContext([], "BHI", 30, now).pathway, null);
});

test("all-program context keeps the latest signed plan for each program, not several versions of one", () => {
  const records = AI_PROGRAMS.flatMap(program => [
    row(`${program}-old`, "careplans", program, { status: "signed", date: "2026-01-01T00:00:00Z" }),
    row(`${program}-current`, "careplans", program, { status: "signed" }),
  ]);
  const result = buildAiContext(records, undefined, 30, now);
  assert.equal(result.sources.length, AI_PROGRAMS.length);
  assert.ok(result.sources.every(r => r.id.endsWith("-current")));
  assert.equal(result.coverage.program, null);
});

for (const action of Object.keys(AI_ACTION_LABELS)) {
  test(`${action} has task-specific instructions and creates clean text with evidence separate`, () => {
    const raw = { title: "Review", sections: [{ heading: "Documented care", body: "A care-team contact is recorded.", sourceIds: ["contact-source"] }], reviewWarnings: [] };
    const draft = presentClinicalDraft(raw, action, new Set(["contact-source"]));
    assert.ok(!draft.text.includes("contact-source"));
    assert.deepEqual(draft.sections[0].sourceIds, ["contact-source"]);
    assert.ok(clinicalInstructions(action).includes("RPM:"));
    assert.ok(clinicalInstructions(action).includes("CCM:"));
    assert.equal(draft.text.startsWith("Documented care"), action !== "draftMessage");
  });
}

test("structured drafts reject unknown sources, UUID dumps, raw timestamps and excessive output", () => {
  const draft = (body: string, source = "known") => ({ title: "Review", sections: [{ heading: "Findings", body, sourceIds: [source] }], reviewWarnings: [] });
  assert.throws(() => presentClinicalDraft(draft("Recorded.", "invented"), "draftSummary", new Set(["known"])), /unavailable source/);
  assert.throws(() => presentClinicalDraft(draft("Source: dcf1776c-1afd-485a-b6eb-1988f5d5ff80"), "draftSummary", new Set(["known"])), /technical identifiers/);
  assert.throws(() => presentClinicalDraft(draft("Recorded at 2026-11-20T12:00:00Z"), "draftNote", new Set(["known"])), /technical identifiers/);
  assert.throws(() => presentClinicalDraft(draft("x".repeat(1100)), "draftMessage", new Set(["known"])), /too long/);
});

test("provider response schema restricts citations to actual records and explicit chart-fact sources", () => {
  const ids=["record-one","patient:medication_list","patient:condition_list"];
  const schema=clinicalDraftResponseSchema(ids);
  assert.deepEqual(schema.properties.sections.items.properties.sourceIds.items.enum,ids);
});

test("literal quantities from source narratives and signed plan goals no longer cause false alarms", () => {
  const evidence = buildNumericEvidence([
    row("exception", "exceptions", "RTM", { status: "open", description: "3 due items; 0.0% complete; 2 consecutive misses" }),
    row("plan", "careplans", "RTM", { status: "signed", metadata: { goals: ["Walk for 15 minutes"] } }),
  ]);
  assert.equal(assessNumericText("Recorded exercise completion: 0.0%. Documented goal: 15 minutes.", evidence).unsupported.length, 0);
  assert.ok(assessNumericText("Exercise completion: 80%. Walk for 90 minutes.", evidence).unsupported.length > 0);
});
