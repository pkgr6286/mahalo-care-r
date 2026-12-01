import { useMemo, useState } from "react";
import { Ban, ChevronRight, FileSearch, Search } from "lucide-react";
import type { GetPracticeReportsParams, PracticeReport, PracticeReportRow } from "@workspace/api-client-react";
import { EmptyState, Panel, Pill, StatusPill, inputCls } from "@/components/kit";
import { KV, Pager, usePaged } from "@/components/list-tools";
import { RowDetailDialog } from "./row-detail-dialog";
import { DownloadBtn, useDownload } from "./report-exports";
import { fmtMeasure, totalLabel } from "./report-format";

export function exportPath(reportId: string, format: "csv" | "xlsx", start: string, end: string, applied?: GetPracticeReportsParams) {
  const q = new URLSearchParams({ start, end, report: reportId, format });
  if (applied?.program) q.set("program", applied.program);
  if (applied?.location) q.set("location", applied.location);
  if (applied?.staff) q.set("staff", applied.staff);
  return `/api/reports/practice/export?${q.toString()}`;
}

export function ReportView({ report, start, end, applied, scopeLabel }: { report: PracticeReport; start: string; end: string; applied?: GetPracticeReportsParams; scopeLabel: string }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<PracticeReportRow | null>(null);
  const dl = useDownload();
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return report.rows;
    return report.rows.filter((r) => [r.patientName, r.mrn, r.program, r.location, r.staff, r.status, r.detail, r.date].some((v) => (v ?? "").toLowerCase().includes(t)));
  }, [report.rows, q]);
  const pg = usePaged(rows, 25);
  const unsupported = report.availability === "unsupported";

  return (
    <Panel
      title={report.title}
      sub={report.description}
      className="min-w-0 overflow-hidden"
      action={<span className="tnum font-serif text-lg" data-testid={`text-report-total-${report.id}`}>{totalLabel(report)}</span>}
      bodyClass="p-0"
    >
      <div className="grid gap-3 border-b border-border px-5 py-4 text-sm md:grid-cols-2">
        <KV label="Definition and denominator"><span data-testid="text-report-definition">{report.definition}</span></KV>
        <KV label="Time basis"><span data-testid="text-report-timebasis">{report.timeBasis}</span></KV>
      </div>

      {!unsupported && (
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3 md:flex-row md:items-center">
          <label className="relative block flex-1">
            <span className="sr-only">Search rows in this report</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
            <input type="search" className={`${inputCls} pl-8`} placeholder="Search loaded rows" value={q} onChange={(e) => setQ(e.target.value)} data-testid="input-report-search" />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <DownloadBtn label="CSV" busy={dl.busy === "csv"} disabled={!!dl.busy} onClick={() => dl.run("csv", exportPath(report.id, "csv", start, end, applied), `${report.id}.csv`)} testid="button-export-report-csv" />
            <DownloadBtn label="XLSX" busy={dl.busy === "xlsx"} disabled={!!dl.busy} onClick={() => dl.run("xlsx", exportPath(report.id, "xlsx", start, end, applied), `${report.id}.xlsx`)} testid="button-export-report-xlsx" />
          </div>
        </div>
      )}
      {!unsupported && (
        <p className="border-b border-border px-5 py-2 text-xs text-muted-foreground" data-testid="text-report-export-note">
          Exports re-run this report with the latest data for {start} to {end} ({scopeLabel}) and include all filtered rows{q.trim() ? `, not only the ${rows.length} search matches shown` : ""}.
        </p>
      )}
      {dl.error && <p role="alert" className="border-b border-border px-5 py-2 text-xs text-destructive" data-testid="text-report-export-error">Export failed: {dl.error}</p>}

      {unsupported ? (
        <div className="p-5"><EmptyState icon={<Ban className="h-4 w-4" strokeWidth={1.75} />} title="Not available for your access" desc="This report is unsupported for the current role or data source, for example without billing permission. It is not a zero result." /></div>
      ) : report.availability === "no_evidence" || report.rows.length === 0 ? (
        <div className="p-5"><EmptyState icon={<FileSearch className="h-4 w-4" strokeWidth={1.75} />} title={report.availability === "no_evidence" ? "No evidence recorded" : "No rows in this period"} desc={report.availability === "no_evidence" ? "No source records exist for these filters, so there is nothing to count." : "Evidence was evaluated and nothing matched these filters."} /></div>
      ) : rows.length === 0 ? (
        <div className="p-5"><EmptyState icon={<Search className="h-4 w-4" strokeWidth={1.75} />} title="No rows match your search" desc="Clear the search to see all rows in this report." /></div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm" data-testid={`table-report-${report.id}`}>
              <caption className="sr-only">{report.title} rows</caption>
              <thead><tr className="border-b border-border text-left text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
                {["Patient", "Program", "Site", "Staff", "Date", "Status", "Measure", ""].map((h, i) => <th key={i} scope="col" className="px-4 py-2 font-medium">{h || <span className="sr-only">Open</span>}</th>)}
              </tr></thead>
              <tbody>
                {pg.slice.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-b-0 hover:bg-muted/50" data-testid={`row-report-${r.id}`}>
                    <td className="wl-cell px-4"><div className="font-medium">{r.patientName || (report.id === "codes" ? r.detail.split(";")[0] : r.location || r.program || "Practice")}</div>{r.mrn && <div className="font-mono text-xs text-muted-foreground">{r.mrn}</div>}<p className="mt-1 line-clamp-2 max-w-64 text-xs font-normal text-muted-foreground" title={r.detail}>{r.detail}</p></td>
                    <td className="wl-cell px-4">{r.program || "—"}</td>
                    <td className="wl-cell px-4">{r.location || "—"}</td>
                    <td className="wl-cell px-4">{r.staff || "—"}</td>
                    <td className="wl-cell tnum px-4">{r.date || "—"}</td>
                    <td className="wl-cell px-4"><StatusPill value={r.status} /></td>
                    <td className="wl-cell tnum px-4">{r.measure === null ? <Pill>Not recorded</Pill> : fmtMeasure(r.measure, r.unit)}</td>
                    <td className="wl-cell px-4 text-right">
                      <button type="button" onClick={() => setOpen(r)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-muted" aria-label={`View details for ${r.patientName || "row"} ${r.date}`} data-testid={`button-row-detail-${r.id}`}>
                        Details<ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...pg} noun={q.trim() ? "matching rows" : "rows"} testid="pager-report-rows" />
        </>
      )}
      <RowDetailDialog report={report} row={open} onClose={() => setOpen(null)} />
    </Panel>
  );
}
