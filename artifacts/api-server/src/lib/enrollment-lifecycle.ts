type Row = { id: string; kind: string; patientId: string | null; program: string | null; status: string; date: string; metadata: Record<string, unknown> };
/** Transition checks preserve the enrollment episode and its original evidence. */
export function enrollmentTransitionErrors(action: "pauseEnrollment" | "resumeEnrollment", enrollment: Row, patientStatus: string, rows: Row[]) {
  if (action === "pauseEnrollment") {
    if (enrollment.status !== "active") return ["Only an active enrollment can be paused"];
    return rows.some(r => r.kind === "time" && r.patientId === enrollment.patientId && r.program === enrollment.program && r.status === "running")
      ? ["Stop or discard all running timers for this patient and program before pausing"] : [];
  }
  if (enrollment.status !== "paused") return ["Only a paused enrollment can be resumed"];
  if (patientStatus !== "active") return ["Reactivate the patient before resuming enrollment"];
  const mine = rows.filter(r => r.patientId === enrollment.patientId && r.program === enrollment.program);
  if (mine.some(r => r.kind === "enrollments" && r.id !== enrollment.id && r.status === "active")) return ["Another active enrollment already exists for this program"];
  if (!mine.some(r => r.kind === "consents" && r.status === "captured" &&
    (r.metadata.enrollmentId === enrollment.id || !r.metadata.enrollmentId && Date.parse(r.date) >= Date.parse(enrollment.date)))) {
    return ["Current captured consent is required. Discharge this paused episode and re-enroll with renewed consent if consent was revoked."];
  }
  return [];
}
