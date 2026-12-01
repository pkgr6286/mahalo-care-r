import assert from "node:assert/strict";
import test from "node:test";
import { enrollmentEvidence } from "./enrollment-evidence";
const enrollment = { id: "current", patientId: "p", program: "CCM", date: "2026-12-01T12:00:00Z", metadata: {} as Record<string, unknown> };
const row = (id: string, date: string, metadata: Record<string, unknown> = {}) => ({ id, patientId: "p", program: "CCM", date, metadata });
test("current enrollment excludes pre-enrollment, future, other-patient and other-episode evidence", () => {
  const rows = [row("before", "2026-12-01T11:59:59Z"), row("at-start", enrollment.date),
    row("current", "2026-12-01T13:00:00Z", { enrollmentId: "current" }),
    row("prior-episode", "2026-12-01T13:00:00Z", { enrollmentId: "previous" }),
    row("future", "2026-12-02T01:00:00Z"),
    { ...row("other-person", enrollment.date), patientId: "other" },
    { ...row("other-program", enrollment.date), program: "PCM" }];
  assert.deepEqual(enrollmentEvidence(rows, enrollment, new Date("2026-12-01T14:00:00Z")).map(r => r.id), ["at-start", "current"]);
});
test("ended episodes do not count evidence after their end", () => {
  const ended = { ...enrollment, metadata: { endedAt: "2026-12-01T13:00:00Z" } };
  assert.equal(enrollmentEvidence([row("later", "2026-12-01T13:00:01Z")], ended, new Date("2026-12-01T14:00:00Z")).length, 0);
});
