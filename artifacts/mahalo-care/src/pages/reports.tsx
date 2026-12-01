import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import { useGetPracticeReports, getGetPracticeReportsQueryKey, useGetReports, getGetReportsQueryKey, type GetPracticeReportsParams } from "@workspace/api-client-react";
import { Btn, ErrorState, PageHeader, Panel, SimLabel, SkeletonRows, StatusPill } from "@/components/kit";
import { AdvancedDetails } from "@/components/list-tools";
import { fmtDateTime, fmtRel, mStr } from "@/lib/api";
import { cn } from "@/lib/utils";
import { PermissionOnly, usePermission } from "@/components/access";
import { AiReviewMetricsPanel } from "@/components/ai/ai-review-metrics";
import { GovernanceReports, useGovernanceRole } from "@/components/security-reports";
import { ReportFilters, draftFrom } from "@/components/reports/report-filters";
import { ReportView } from "@/components/reports/report-view";
import { TrendPanel } from "@/components/reports/trend-panel";
import { LegacyExports } from "@/components/reports/legacy-exports";
import { totalLabel } from "@/components/reports/report-format";

const TITLE = "Reports · Mahalo Care";
const DESC = "Filtered practice evidence reports with definitions, source rows and exports.";

export default function ReportsPage() {
  useEffect(() => {
    const prev = document.title;
    document.title = TITLE;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = meta?.content;
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    meta.content = DESC;
    return () => { document.title = prev; if (meta && prevDesc !== undefined) meta.content = prevDesc; };
  }, []);

  const { allow } = usePermission();
  const gov = useGovernanceRole();
  const [applied, setApplied] = useState<GetPracticeReportsParams | undefined>(undefined);
  const [formKey, setFormKey] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const r = useGetPracticeReports(applied, { query: { queryKey: getGetPracticeReportsQueryKey(applied), staleTime: 30000, refetchOnMount: "always", refetchOnWindowFocus: true } });
  const canClinical = allow("clinical.read");
  const diag = useGetReports({ query: { enabled: canClinical, queryKey: getGetReportsQueryKey() } });

  const data = r.data;
  const reports = data?.reports ?? [];
  const active = reports.find((x) => x.id === selected) ?? reports[0];
  const apply = (p: GetPracticeReportsParams | undefined) => { setApplied(p); setFormKey((k) => k + 1); };

  return (
    <div>
      <PageHeader eyebrow="Reports" title="Practice performance" desc="Evidence reports for enrollment, monitoring, contacts, staff time, sites and more. Counts reflect recorded evidence; they are not clinical or payer approval." />

      {r.isLoading && !data ? <SkeletonRows rows={6} /> : r.isError && !data ? <div className="space-y-3"><ErrorState error={r.error} onRetry={() => r.refetch()} /><Btn onClick={() => apply(undefined)} data-testid="button-reset-failed-report">Reset report filters</Btn></div> : data && (
        <div className="space-y-5">
          <ReportFilters key={`${formKey}-${data.start}-${data.end}`} initial={draftFrom(data, applied)} bundle={data} busy={r.isFetching} onApply={apply} onReset={() => apply(undefined)} />
          {r.isError && <ErrorState error={r.error} onRetry={() => r.refetch()} />}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" data-testid="text-report-scope" aria-live="polite">
            <span><span className="font-medium text-foreground">{data.start} to {data.end}</span> · {data.scopeLabel}</span>
            <span>Generated {fmtDateTime(data.generatedAt)} ({data.timeZone})</span>
            {r.isFetching && <span className="pulse-dot">Updating…</span>}
          </div>
          {data.notices.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-border bg-secondary/60 px-4 py-3 text-xs" data-testid="list-report-notices">
              {data.notices.map((n, i) => <li key={i} className="flex gap-2"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />{n}</li>)}
            </ul>
          )}

          {reports.length === 0 ? <Panel title="Reports"><p className="text-sm text-muted-foreground">No report families are available for your access.</p></Panel> : (
            <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
              <nav aria-label="Report families" className="min-w-0">
                <label className="block lg:hidden">
                  <span className="mb-1 block text-xs font-medium text-foreground/80">Report</span>
                  <select className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm" value={active?.id} onChange={(e) => setSelected(e.target.value)} data-testid="select-report-family">
                    {reports.map((x) => <option key={x.id} value={x.id}>{x.title} — {totalLabel(x)}</option>)}
                  </select>
                </label>
                <ul className="hidden overflow-hidden rounded-2xl border border-card-border bg-card shadow-sm lg:block">
                  {reports.map((x) => (
                    <li key={x.id} className="border-b border-border last:border-b-0">
                      <button type="button" onClick={() => setSelected(x.id)} aria-current={x.id === active?.id ? "true" : undefined}
                        className={cn("flex w-full items-center gap-2 border-l-[3px] px-4 py-2.5 text-left text-sm transition-colors hover:bg-muted", x.id === active?.id ? "border-l-[hsl(var(--brand-orange))] bg-accent/60 font-medium" : "border-l-transparent")}
                        data-testid={`button-report-${x.id}`}>
                        <span className="flex-1">{x.title}</span>
                        <span className={cn("tnum text-xs", x.availability === "available" ? "text-foreground" : "text-muted-foreground")}>{totalLabel(x)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="min-w-0">
                {active && <ReportView key={`${active.id}-${data.generatedAt}`} report={active} start={data.start} end={data.end} applied={applied} scopeLabel={data.scopeLabel} />}
              </div>
            </div>
          )}

          <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
            <TrendPanel trend={data.trend} />
            <LegacyExports />
          </div>
        </div>
      )}

      {canClinical && (
        <AdvancedDetails label="Integration and AI diagnostics" className="mt-5" testid="details-report-diagnostics">
          <p className="mb-3 text-muted-foreground">EHR, video and outbound delivery use simulated adapters. Optional live AI drafts still require clinical review.</p>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Integration health" action={<SimLabel text="EHR / delivery simulated" />} bodyClass="p-0">
              {diag.isLoading ? <SkeletonRows rows={3} className="p-3" /> : diag.isError ? <div className="p-3"><ErrorState error={diag.error} onRetry={() => diag.refetch()} /></div> : (diag.data?.integrationHealth ?? []).map((s) => (
                <div key={s.id} className="flex items-center gap-3 border-b border-border px-4 py-2 text-sm last:border-b-0">
                  <span className="flex-1">{s.title}</span><span className="text-xs text-muted-foreground">{mStr(s, "lastTestedAt") ? `tested ${fmtRel(mStr(s, "lastTestedAt"))}` : ""}</span><StatusPill value={s.status} />
                </div>
              ))}
            </Panel>
            <PermissionOnly any={["clinical.read"]}><AiReviewMetricsPanel /></PermissionOnly>
          </div>
        </AdvancedDetails>
      )}
      {gov.role === "clinical_admin" && <div className="mt-8"><GovernanceReports mode="clinical" /></div>}
    </div>
  );
}
