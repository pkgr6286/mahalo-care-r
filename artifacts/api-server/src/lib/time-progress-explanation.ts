type TimeRow = { value: number; metadata: Record<string, unknown> };
type Rules = {
  activities: string[];
  counts_for_management: {
    clinical_staff_general_supervision: string[];
    practitioner_only: string[];
  };
};
const minutes = (n: number) => Number(n.toFixed(2));

/** Describe the existing progress bucket; do not change its clinical rules. */
export function timeProgressExplanation(program: string, rows: TimeRow[], rules: Rules): string[] {
  const total = rows.reduce((n, r) => n + r.value, 0);
  if (!rows.length) return [];
  const bothBuckets = program === "RPM" || program === "RTM";
  const credentials = rules.counts_for_management;
  const excluded = { activity: 0, credential: 0, practitioner: 0 };
  for (const row of rows) {
    const credential = String(row.metadata.credential ?? "");
    if (!rules.activities.includes(String(row.metadata.activity))) excluded.activity += row.value;
    else if (["admin", "billing"].includes(credential) || ![...credentials.clinical_staff_general_supervision, ...credentials.practitioner_only].includes(credential)) excluded.credential += row.value;
    else if (!bothBuckets && credentials.practitioner_only.includes(credential)) excluded.practitioner += row.value;
  }
  const omitted = excluded.activity + excluded.credential + excluded.practitioner;
  const result = [`${minutes(total)} recorded minutes for this enrollment this month; ${minutes(total - omitted)} count toward this displayed management bucket. Voided entries are excluded.`];
  if (excluded.activity) result.push(`${minutes(excluded.activity)} minutes excluded: the activity is not counted by this program policy.`);
  if (excluded.credential) result.push(`${minutes(excluded.credential)} minutes excluded: the recorded credential is not in this policy's counted credential groups.`);
  if (excluded.practitioner) result.push(`${minutes(excluded.practitioner)} practitioner minutes are separate from this staff-management bucket. Check the applicable code's evidence in Billing; they are not silently converted to staff minutes.`);
  return result;
}
