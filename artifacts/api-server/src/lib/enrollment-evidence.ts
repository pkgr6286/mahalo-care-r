type EvidenceRow = { patientId: string | null; program: string | null; date: string; metadata: Record<string, unknown> };
/** Shared by billing and progress so a prior episode cannot inflate this one. */
export function enrollmentEvidence<T extends EvidenceRow>(rows: T[], enrollment: EvidenceRow & { id: string }, clock: Date): T[] {
  const start = Date.parse(enrollment.date);
  const end = Math.min(clock.getTime(), enrollment.metadata.endedAt ? Date.parse(String(enrollment.metadata.endedAt)) : Infinity);
  return rows.filter(r => r.patientId === enrollment.patientId && r.program === enrollment.program &&
    (!r.metadata.enrollmentId || r.metadata.enrollmentId === enrollment.id) &&
    Date.parse(r.date) >= start && Date.parse(r.date) <= end);
}
