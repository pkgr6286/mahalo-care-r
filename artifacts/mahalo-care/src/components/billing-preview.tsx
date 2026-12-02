import { useState } from "react";
import { AlertTriangle, CircleCheck, CircleMinus, Eye, FileSearch, History, Lock, RotateCw, ShieldAlert } from "lucide-react";
import { useListPatients, useGetPatientBillingPreview, getGetPatientBillingPreviewQueryKey } from "@workspace/api-client-react";
import type { BillingPreviewLine, BillingPreviewEvidence } from "@workspace/api-client-react";
import { Btn, EmptyState, ErrorState, Field, Pill, ProgramTag, SkeletonRows, inputCls } from "@/components/kit";
import { cn } from "@/lib/utils";
import { billingGuidance } from "@/lib/billing-guidance";

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const thisMonth = () => new Date().toISOString().slice(0, 7);
const monthLabel = (m: string) => { const [y, mo] = m.split("-").map(Number); return new Date(y, mo - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" }); };
const day = (d: string | null) => (d ? d.slice(0, 10) : "no date");
const quantity = (value: number) => new Intl.NumberFormat(undefined, {maximumFractionDigits: 2}).format(value);

const STATUS: Record<string, { label: string; tone: "green" | "red" | "indigo"; desc: string }> = {
  requirements_met: { label: "Requirements met", tone: "green", desc: "The calculation found enough documented activity. This is not a paid or submitted claim." },
  blocked: { label: "Blocked", tone: "red", desc: "One or more requirements are not satisfied. See every blocker below." },
  approved_history: { label: "Approved history", tone: "indigo", desc: "A retained saved decision from earlier review. It was not newly evaluated or reapproved by this preview." },
};

const kindMeaning = (k: string) => {
  const s = k.toLowerCase();
  if (s.includes("rolling")) return "Rolling window: a device supply period counted from its own start day, not the calendar month.";
  if (s.includes("episode")) return "Episode: counted once per treatment episode, independent of month boundaries.";
  if (s.includes("calendar")) return "Calendar month: activity dated within " + "the selected month only.";
  return "Period type reported by the server: " + k + ".";
};

export function BillingPreviewPanel({ program }: { program: string }) {
  const max = thisMonth();
  const patients = useListPatients(undefined, { query: { queryKey: ["/api/patients"] } });
  const [patientId, setPatientId] = useState("");
  const [period, setPeriod] = useState(max);
  const [submitted, setSubmitted] = useState<{ id: string; period: string } | null>(null);
  const periodValid = MONTH_RE.test(period) && period >= "2000-01" && period <= max;
  const canRun = !!patientId && periodValid;
  const sid = submitted?.id ?? "";
  const sp = { period: submitted?.period ?? max };
  const preview = useGetPatientBillingPreview(sid, sp, { query: { enabled: !!submitted, queryKey: getGetPatientBillingPreviewQueryKey(sid, sp), refetchOnWindowFocus: false, refetchOnReconnect: false } });
  const isCurrent = !!submitted && submitted.id === patientId && submitted.period === period;
  const run = () => { if (!canRun) return; if (isCurrent) preview.refetch(); else setSubmitted({ id: patientId, period }); };
  const data = preview.data;
  const lines = (data?.lines ?? []).filter((l) => !program || l.program === program);
  const list = [...(patients.data ?? [])].sort((a, b) => a.lastName.localeCompare(b.lastName));

  return (
    <div data-testid="panel-billing-preview">
      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[hsl(189_50%_82%)] bg-[hsl(189_60%_96%)] p-3 text-xs text-[hsl(192_80%_22%)]" data-testid="notice-preview-readonly">
        <Eye className="mt-px h-4 w-4 shrink-0" strokeWidth={1.6} />
        <div><span className="font-semibold">Read-only preview.</span> Evaluates one patient and month on demand using chart records and the selected program/payer policies. Approved history is retained, not reevaluated. Nothing is saved, approved, exported, locked or sent to a payer. Saved billing lines, period status and time locks are unchanged. Thresholds are provisional demo defaults, not payer approval.</div>
      </div>
      <form className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-border bg-secondary/40 p-3" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <Field label="Patient" className="min-w-[220px] flex-1 sm:max-w-sm">
          <select className={inputCls} value={patientId} onChange={(e) => setPatientId(e.target.value)} disabled={patients.isLoading} data-testid="select-preview-patient">
            <option value="">{patients.isLoading ? "Loading patients…" : patients.isError ? "Patients unavailable" : "Choose a patient"}</option>
            {list.map((p) => <option key={p.id} value={p.id}>{p.lastName}, {p.firstName} · {p.mrn}</option>)}
          </select>
        </Field>
        <Field label="Month" className="w-44" hint={!periodValid ? "Choose a month from 2000-01 to now" : undefined}>
          <input type="month" className={inputCls} value={period} min="2000-01" max={max} onChange={(e) => setPeriod(e.target.value)} data-testid="input-preview-period" />
        </Field>
        <Btn type="submit" variant="primary" disabled={!canRun || preview.isFetching} data-testid="button-run-preview">
          {isCurrent ? <RotateCw className={cn("h-4 w-4", preview.isFetching && "animate-spin")} strokeWidth={1.75} /> : <FileSearch className="h-4 w-4" strokeWidth={1.75} />}
          {preview.isFetching ? "Evaluating…" : isCurrent ? "Refresh preview" : "View preview"}
        </Btn>
        {program && <span className="text-[11px] text-muted-foreground" data-testid="text-preview-program-filter">Showing {program} only. The server still evaluates all programs.</span>}
      </form>
      {patients.isError && <div className="mb-4"><ErrorState error={patients.error} onRetry={() => patients.refetch()} /></div>}

      {!submitted ? (
        <EmptyState icon={<FileSearch className="h-4 w-4" strokeWidth={1.75} />} title="Pick a patient and month" desc="Any patient in your scope can be previewed, including those with no saved billing lines. Choose View preview to evaluate." />
      ) : preview.isLoading ? <SkeletonRows rows={4} /> : preview.isError ? <ErrorState error={preview.error} onRetry={() => preview.refetch()} /> : data ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-card-border bg-card p-4" data-testid="header-preview">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Preview · {monthLabel(data.period)}</div>
              <div className="mt-1 font-serif text-xl" data-testid="text-preview-patient">{data.patientName} <span className="font-sans text-sm text-muted-foreground">MRN {data.mrn}</span></div>
              <div className="mt-1 text-xs text-muted-foreground" data-testid="text-preview-generated">Generated {new Date(data.generatedAt).toLocaleString()} · not saved</div>
            </div>
            {!isCurrent && <span className="text-[11px] text-[hsl(30_80%_34%)]">Selection changed. Choose View preview to evaluate it.</span>}
          </div>
          {data.savedPeriodClosed && <div className="flex items-start gap-2 rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground" data-testid="notice-preview-closed"><Lock className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />The saved period for {monthLabel(data.period)} is closed and remains closed. This preview does not reopen it, change frozen evidence or unlock time entries.</div>}
          {!lines.length ? (
            <EmptyState title={data.lines.length ? "No " + program + " lines" : "Nothing to evaluate"} desc={data.lines.length ? data.lines.length + " line(s) in other programs were evaluated. Clear the program filter to see them." : "No enrolled program produced a billing line for this patient and month."} />
          ) : lines.map((l) => <PreviewLine key={l.key} l={l} />)}
        </div>
      ) : null}
    </div>
  );
}

function PreviewLine({ l }: { l: BillingPreviewLine }) {
  const st = STATUS[l.status] ?? { label: l.status, tone: "indigo" as const, desc: "" };
  const counted = l.evidence.filter((e) => e.disposition === "counted");
  const excluded = l.evidence.filter((e) => e.disposition === "excluded");
  const referenced=l.evidence.filter(e=>e.disposition==="referenced");
  const nonTimeBased=["G0556","G0557","G0558","G0568","G0569","G0570"].includes(l.cpt);
  return (
    <article className="overflow-hidden rounded-xl border border-card-border bg-card" data-testid={"card-preview-line-" + l.key}>
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <span className="rounded bg-foreground px-1.5 font-mono text-[11px] font-medium text-background">{l.cpt || "—"}</span>
        <ProgramTag p={l.program} />
        <Pill tone={st.tone} dot>{st.label}</Pill>
        <Pill tone="teal">preview</Pill>
        <span className="ml-auto tnum text-xs text-muted-foreground" title={nonTimeBased?"Service-based eligibility; no minute threshold":"Exact eligible minutes: " + l.minutes}>{nonTimeBased?`${l.units} service unit(s) · not time-based`:<>{quantity(l.minutes)} min · {l.deviceDays} device days · {l.units} unit(s)</>}</span>
      </header>
      <div className="space-y-3 px-4 py-3 text-xs">
        <p className="text-muted-foreground" data-testid={"text-preview-status-" + l.key}>{st.desc}</p>
        {l.blockers.length > 0 && (
          <ul className="space-y-1" data-testid={"list-preview-blockers-" + l.key}>
            {l.blockers.map((b, i) => {
              const guidance = billingGuidance(b);
              return <li key={i} className="rounded border border-destructive/25 bg-[hsl(356_80%_98%)] px-2 py-1.5">
                <div className="flex items-start gap-1.5 text-destructive"><ShieldAlert className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />{b}</div>
                <p className="mt-1 text-foreground">{guidance.category}</p>
                <p className="mt-0.5 text-muted-foreground">{guidance.text}</p>
              </li>;
            })}
          </ul>
        )}
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          <Meta k="Period meaning" v={kindMeaning(l.periodKind)} />
          <Meta k="Supply window" v={l.supplyWindow ? l.supplyWindow.startDay + " up to, not including, " + l.supplyWindow.endDayExclusive + (l.supplyWindow.complete ? " (complete)" : " (incomplete)") : "Not applicable"} testid={"text-preview-window-" + l.key} />
          <Meta k="Billing home / provider" v={(l.location || "—") + " · " + (l.billingProvider || "no provider")} />
          <Meta k="Payer" v={l.payer || "—"} />
          <Meta k="Policy" v={l.policy.id + " v" + l.policy.version + " · hash " + l.policy.hash + " · safeguards " + l.policy.safeguardsVersion} testid={"text-preview-policy-" + l.key} />
          <Meta k="Payer override" v={l.policy.payerPolicyId ? l.policy.payerPolicyId + (l.policy.payerVersion ? " v" + l.policy.payerVersion : "") : "None, practice rulepack applies"} />
        </dl>
        <SavedCompare l={l} />
        <EvidenceTable title={"Counted evidence (" + counted.length + ")"} rows={counted} icon={<CircleCheck className="h-3.5 w-3.5 text-[hsl(152_60%_28%)]" strokeWidth={1.6} />} testid={"table-counted-" + l.key} />
        <EvidenceTable title={"Referenced service evidence ("+referenced.length+")"} rows={referenced} icon={<CircleCheck className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.6}/>} testid={"table-referenced-"+l.key}/>
        <EvidenceTable title={"Excluded evidence (" + excluded.length + ")"} rows={excluded} icon={<CircleMinus className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.6} />} testid={"table-excluded-" + l.key} />
      </div>
    </article>
  );
}

function SavedCompare({ l }: { l: BillingPreviewLine }) {
  if (!l.savedRecordId) return <p className="rounded-lg border border-dashed border-border px-2.5 py-1.5 text-muted-foreground" data-testid={"text-preview-saved-" + l.key}>No saved billing line exists for this result. Saved billing only changes through Recalculate in Saved billing.</p>;
  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 px-2.5 py-1.5" data-testid={"text-preview-saved-" + l.key}>
      <div className="flex flex-wrap items-center gap-2"><History className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.6} /><span className="text-muted-foreground">Saved line <span className="font-mono">{l.savedRecordId}</span></span>{l.savedStatus && <Pill tone="neutral">{l.savedStatus.replace(/_/g, " ")}</Pill>}{l.savedClosed && <Pill tone="neutral">frozen</Pill>}</div>
      {!l.savedSafeguardsCurrent && <div className="flex items-start gap-1.5 text-[hsl(30_80%_34%)]" data-testid={"warning-preview-stale-" + l.key}><AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />{l.savedStatus==="approved"?"This approved historical decision predates the current safety checks. It remains unchanged and is not newly evaluated or reapproved here.":"The saved line used older safety checks. The period must be explicitly reopened and recalculated in Saved billing before a future approval; this preview does not update it."}</div>}
    </div>
  );
}

function Meta({ k, v, testid }: { k: string; v: string; testid?: string }) {
  return <div><dt className="text-[11px] font-medium text-foreground/70">{k}</dt><dd className="break-words text-muted-foreground" data-testid={testid}>{v}</dd></div>;
}

function EvidenceTable({ title, rows, icon, testid }: { title: string; rows: BillingPreviewEvidence[]; icon: React.ReactNode; testid: string }) {
  return (
    <div data-testid={testid}>
      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-foreground/80">{icon}{title}</div>
      {!rows.length ? <p className="text-muted-foreground">None.</p> : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[620px] text-left">
            <thead className="bg-secondary/60 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-2 py-1.5">Date</th><th className="px-2">Source</th><th className="px-2">Value</th><th className="px-2">Reason</th><th className="px-2">ID</th></tr></thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className="border-t border-border align-top" data-testid={"row-evidence-" + e.id}>
                  <td className="tnum whitespace-nowrap px-2 py-1.5">{day(e.date)}</td>
                  <td className="px-2 py-1.5"><span className="font-medium">{e.title}</span> <span className="text-muted-foreground">· {e.kind.replace(/_/g, " ")}</span>{!e.available && <span className="ml-1 text-[hsl(30_80%_34%)]">(source unavailable)</span>}</td>
                  <td className="tnum whitespace-nowrap px-2 py-1.5" title={e.value===null?undefined:String(e.value)}>{e.value === null ? "—" : quantity(e.value) + " " + e.unit}</td>
                  <td className="px-2 py-1.5 text-muted-foreground">{e.reason}</td>
                  <td className="px-2 py-1.5 font-mono text-[10px] text-muted-foreground">{e.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
