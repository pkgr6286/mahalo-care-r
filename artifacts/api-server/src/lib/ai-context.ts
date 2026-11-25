import type { RecordRow } from "@workspace/db";

export const AI_PROGRAMS = ["RPM", "RTM", "CCM", "PCM", "BHI"] as const;
const day = 86_400_000;
const stamp = (r: RecordRow) => Date.parse(r.date);
const recentFirst = (a: RecordRow, b: RecordRow) => stamp(b) - stamp(a) || a.id.localeCompare(b.id);
const open = (r: RecordRow) => ["open", "acknowledged", "pending", "overdue", "in_progress"].includes(r.status);
const relevantKinds = new Set(["careplans", "observations", "exceptions", "interactions", "responses", "time", "notes", "tasks"]);
const labels: Record<string, string> = {
  careplans: "Care plan", observations: "Reading", exceptions: "Concern",
  interactions: "Contact", responses: "Check-in", time: "Recorded time",
  notes: "Clinical note", tasks: "Care activity",
};

function clinicalFields(r: RecordRow) {
  const fields = ["goals", "interventions", "expectedOutcome", "monitoredParameters", "readingSchedule", "careTeam"];
  return fields.flatMap(key => {
    const value = r.metadata[key];
    const text = typeof value === "string" ? value
      : Array.isArray(value) ? value.filter(v => typeof v === "string").join("; ") : "";
    return text ? [`${key.replace(/([A-Z])/g, " $1")}: ${text}`] : [];
  });
}

export function buildAiContext(records: RecordRow[], program: string | undefined, days = 30, now = new Date()) {
  const end = now.getTime(), start = end - days * day;
  const shared = (r: RecordRow) => !r.program && ["notes", "interactions"].includes(r.kind);
  const all = records.filter(r => relevantKinds.has(r.kind) && Number.isFinite(stamp(r))
    && (!program || r.program === program || shared(r))
    && r.metadata.valid !== false
    && !["voided", "cancelled", "entered_in_error", "superseded"].includes(r.status));
  const within = (r: RecordRow) => stamp(r) >= start && stamp(r) <= end;
  // Retain a signed plan and unresolved concerns even if older than the window.
  // Future tasks are labelled with their dates, never presented as completed care.
  const available = all.filter(r => within(r)
    || r.kind === "careplans" && ["signed", "active"].includes(r.status) && stamp(r) <= end
    || ["exceptions", "tasks"].includes(r.kind) && open(r) && stamp(r) <= end + 14 * day);
  const chosen = new Map<string, RecordRow>();
  const take = (rows: RecordRow[], count: number) => rows.slice(0, count).forEach(r => chosen.set(r.id, r));
  const kind = (k: string) => available.filter(r => r.kind === k).sort(recentFirst);
  const plans = kind("careplans").filter(r => ["signed", "active"].includes(r.status));
  const latestPlanByProgram = [...new Map([...plans].reverse().map(r => [r.program, r])).values()];
  take(program ? plans : latestPlanByProgram, program ? 1 : 5);
  take(kind("careplans").filter(r => r.status === "draft"), 1);
  const severity: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
  take(kind("exceptions").filter(open).sort((a, b) =>
    (severity[a.severity] ?? 4) - (severity[b.severity] ?? 4) || stamp(a) - stamp(b)), 8);
  take(kind("exceptions").filter(r => !open(r)), 2);
  take(kind("notes").filter(r => r.status === "signed"), 5);
  take(kind("notes").filter(r => r.status === "draft"), 1);
  take(kind("interactions"), 8);
  take(kind("time").filter(r => ["committed", "draft", "stopped"].includes(r.status)), 10);
  take(kind("tasks").filter(open), 5);
  take(kind("tasks").filter(r => !open(r)), 5);
  // Balance measurement series instead of allowing a dense feed of one type to
  // crowd out the signed plan, contacts, functional check-ins, and open concerns.
  const series = new Map<string, RecordRow[]>();
  for (const r of [...kind("observations"), ...kind("responses")]) {
    const key = JSON.stringify([r.program, r.kind, r.unit, r.metadata.instrument ?? r.title]);
    series.set(key, [...(series.get(key) ?? []), r]);
  }
  for (const rows of [...series.values()].slice(0, 6)) {
    take(rows, 1);
    take(rows.slice(-1), 1);
  }
  const sources = [...chosen.values()];
  const references = sources.map(r => ({
    sourceId: r.id, kind: r.kind, program: r.program, status: r.status,
    date: new Date(r.date).toISOString().slice(0, 10),
    label: `${labels[r.kind] ?? "Chart entry"} · ${r.title}`,
    excerpt: [
      ...(["observations", "responses", "time"].includes(r.kind)
        ? [`${r.value}${typeof r.metadata.diastolic === "number" ? `/${r.metadata.diastolic}` : ""} ${r.unit}`] : []),
      r.description, ...clinicalFields(r),
    ].filter(Boolean).join("\n").slice(0, 1800),
  }));
  const coverage = {
    program: program ?? null, days, from: new Date(start).toISOString().slice(0, 10),
    to: now.toISOString().slice(0, 10), selectedCount: sources.length,
    availableCount: available.length, omittedCount: available.length - sources.length,
    scope: "Selected chart evidence, not the complete chart. Older signed plans and unresolved concerns may be included; future tasks are not completed care.",
  };
  const timeline = sources.map(r => {
    const details = Object.fromEntries([
      "goals", "interventions", "expectedOutcome", "monitoredParameters", "readingSchedule",
      "careTeam", "reviewDate", "items", "scheduledItems", "sectionValues", "assessment", "reconciliationDate",
      "instrument", "answers", "diastolic", "startedAt", "endedAt", "activity", "taskKind",
      "adherenceKind", "barrier", "completedAt", "day", "cocm", "interactionId", "contactId",
    ].filter(key => r.metadata[key] !== undefined).map(key => [key, r.metadata[key]]));
    return {
      sourceId: r.id, kind: r.kind, title: r.title, program: r.program ?? "Shared chart",
      status: r.status, severity: r.kind === "exceptions" ? r.severity : undefined,
      date: new Date(r.date).toISOString().slice(0, 10),
      outsideReviewWindow: !within(r), description: r.description.slice(0, 2200),
      // Zero is a valid measurement, but default zero on other record kinds is not evidence.
      ...(["observations", "responses", "time"].includes(r.kind) ? { value: r.value, unit: r.unit } : {}),
      details,
    };
  });
  const measurementGroups = [...series.values()].slice(0, 6).map(rows => {
    const selected = rows.filter(r => chosen.has(r.id));
    const ordered = [...selected].sort((a, b) => stamp(a) - stamp(b));
    return {
      label: rows[0].title, program: rows[0].program, unit: rows[0].unit,
      availableReadings: rows.length, displayedReadings: selected.length,
      isCompleteSeries: rows.length === selected.length,
      samples: ordered.map(r => ({ sourceId: r.id, date: new Date(r.date).toISOString().slice(0, 10),
        value: r.value, ...(typeof r.metadata.diastolic === "number" ? { diastolic: r.metadata.diastolic } : {}) })),
    };
  });
  const pathway = (!program || program === "BHI") && records.some(r => r.kind === "enrollments" && r.program === "BHI"
    && r.status === "active" && r.metadata.cocm === true) ? "CoCM" : null;
  return { sources, references, coverage, timeline, measurementGroups, pathway };
}
