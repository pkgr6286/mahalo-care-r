import { useState, type FormEvent } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import type { GetPracticeReportsParams, PracticeReportBundle, PracticeReportOption } from "@workspace/api-client-react";
import { Btn, Field, inputCls } from "@/components/kit";

export type ReportDraft = { start: string; end: string; program: string; location: string; staff: string };
export const draftFrom = (b: PracticeReportBundle, applied?: GetPracticeReportsParams): ReportDraft => ({
  start: b.start, end: b.end, program: applied?.program ?? "", location: applied?.location ?? "", staff: applied?.staff ?? "",
});

const DAY = 86_400_000;
function validate(d: ReportDraft, today: string): string | null {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(d.start) || !re.test(d.end)) return "Enter both a start and end date.";
  const s = Date.parse(`${d.start}T00:00:00Z`), e = Date.parse(`${d.end}T00:00:00Z`);
  if (Number.isNaN(s) || Number.isNaN(e)) return "Enter valid dates.";
  if (e < s) return "End date must be on or after the start date.";
  if (d.end > today) return "End date must be no later than today in the practice timezone.";
  if ((e - s) / DAY + 1 > 93) return "Choose a period of 93 days or fewer.";
  return null;
}

function OptionSelect({ id, label, value, options, onChange, all }: { id: string; label: string; value: string; options: PracticeReportOption[]; onChange: (v: string) => void; all: string }) {
  return (
    <Field label={label}>
      <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} data-testid={`select-report-${id}`}>
        <option value="">{all}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function ReportFilters({ initial, bundle, busy, onApply, onReset }: { initial: ReportDraft; bundle: PracticeReportBundle; busy: boolean; onApply: (p: GetPracticeReportsParams) => void; onReset: () => void }) {
  const [d, setD] = useState<ReportDraft>(initial);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof ReportDraft) => (v: string) => setD((p) => ({ ...p, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: bundle.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(bundle.generatedAt));
    const m = validate(d, today);
    setErr(m);
    if (m) return;
    const p: GetPracticeReportsParams = { start: d.start, end: d.end };
    if (d.program) p.program = d.program;
    if (d.location) p.location = d.location;
    if (d.staff) p.staff = d.staff;
    onApply(p);
  };
  return (
    <form onSubmit={submit} aria-label="Report filters" className="rounded-2xl border border-card-border bg-card p-4 shadow-sm" data-testid="form-report-filters">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Start date"><input type="date" className={inputCls} value={d.start} max={d.end || undefined} onChange={(e) => set("start")(e.target.value)} data-testid="input-report-start" /></Field>
        <Field label="End date"><input type="date" className={inputCls} value={d.end} min={d.start || undefined} onChange={(e) => set("end")(e.target.value)} data-testid="input-report-end" /></Field>
        <OptionSelect id="program" label="Program" value={d.program} options={bundle.options.programs} onChange={set("program")} all="All programs" />
        <OptionSelect id="location" label="Site" value={d.location} options={bundle.options.locations} onChange={set("location")} all="All permitted sites" />
        <OptionSelect id="staff" label="Care manager" value={d.staff} options={bundle.options.staff} onChange={set("staff")} all="All care managers" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Btn type="submit" variant="primary" size="sm" disabled={busy} data-testid="button-apply-report-filters"><SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />Apply filters</Btn>
        <Btn type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { setErr(null); onReset(); }} data-testid="button-reset-report-filters"><RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />Reset</Btn>
        <span className="text-xs text-muted-foreground">Dates are inclusive practice-calendar days ({bundle.timeZone}), up to 93 days. Changes apply only when you select Apply.</span>
      </div>
      {err && <p role="alert" className="mt-2 text-xs text-destructive" data-testid="text-report-filter-error">{err}</p>}
    </form>
  );
}
