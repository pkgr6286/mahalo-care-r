import test from "node:test";
import assert from "node:assert/strict";
import { enrollmentTransitionErrors } from "./enrollment-lifecycle";
const enrollment = { id: "e", kind: "enrollments", patientId: "p", program: "CCM", status: "paused", date: "2026-12-01T12:00:00Z", metadata: {} };
const consent = { ...enrollment, id: "c", kind: "consents", status: "captured", metadata: { enrollmentId: "e" } };
test("resume keeps the original episode only with current consent and active patient", () => {
  assert.deepEqual(enrollmentTransitionErrors("resumeEnrollment", enrollment, "active", [enrollment, consent]), []);
  assert.match(enrollmentTransitionErrors("resumeEnrollment", enrollment, "inactive", [consent])[0], /Reactivate/);
  assert.match(enrollmentTransitionErrors("resumeEnrollment", { ...enrollment, status: "discharged" }, "active", [consent])[0], /paused/);
});
test("resume cannot bypass revoked consent, prior-episode consent or duplicate active enrollment", () => {
  assert.match(enrollmentTransitionErrors("resumeEnrollment", enrollment, "active", [{ ...consent, status: "revoked" }])[0], /consent/);
  assert.match(enrollmentTransitionErrors("resumeEnrollment", enrollment, "active", [{ ...consent, metadata: { enrollmentId: "prior" } }])[0], /consent/);
  assert.match(enrollmentTransitionErrors("resumeEnrollment", enrollment, "active", [consent, { ...enrollment, id: "other", status: "active" }])[0], /already exists/);
});
test("pausing requires an active enrollment and no running program timer", () => {
  assert.match(enrollmentTransitionErrors("pauseEnrollment", enrollment, "active", [])[0], /active/);
  const active = { ...enrollment, status: "active" };
  assert.match(enrollmentTransitionErrors("pauseEnrollment", active, "active", [{ ...enrollment, kind: "time", status: "running" }])[0], /running timers/);
  assert.deepEqual(enrollmentTransitionErrors("pauseEnrollment", active, "active", [{ ...enrollment, kind: "time", status: "committed" }]), []);
});
