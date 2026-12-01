import { Link } from "wouter";
import { ExternalLink } from "lucide-react";
import type { PracticeReport, PracticeReportRow } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusPill } from "@/components/kit";
import { KV } from "@/components/list-tools";
import { PermissionOnly } from "@/components/access";
import { fmtMeasure } from "./report-format";

export function RowDetailDialog({ report, row, onClose }: { report: PracticeReport; row: PracticeReportRow | null; onClose: () => void }) {
  return (
    <Dialog open={!!row} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" data-testid="dialog-report-row">
        {row && (
          <>
            <DialogHeader>
              <DialogTitle>{row.patientName || "Practice-level row"}</DialogTitle>
              <DialogDescription>{report.title} evidence row. Software checks are not clinical or payer approval.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <KV label="Patient">{row.patientName || "—"}</KV>
              <KV label="MRN"><span className="font-mono">{row.mrn || "—"}</span></KV>
              <KV label="Program">{row.program || "—"}</KV>
              <KV label="Site">{row.location || "—"}</KV>
              <KV label="Staff">{row.staff || "—"}</KV>
              <KV label="Date">{row.date || "—"}</KV>
              <KV label="Status"><StatusPill value={row.status} /></KV>
              <KV label="Measure"><span className="tnum">{fmtMeasure(row.measure, row.unit)}</span></KV>
              <KV label="Detail" className="sm:col-span-2"><p className="whitespace-pre-wrap break-words" data-testid="text-row-detail">{row.detail || "—"}</p></KV>
              <KV label="Source records" className="sm:col-span-2">
                {row.sourceIds.length ? (
                  <ul className="space-y-1" data-testid="list-row-sources">{row.sourceIds.map((s) => <li key={s} className="break-all font-mono text-xs">{s}</li>)}</ul>
                ) : <span className="text-muted-foreground">No source IDs listed</span>}
              </KV>
              <KV label="Row ID" className="sm:col-span-2"><span className="break-all font-mono text-xs">{row.id}</span></KV>
            </div>
            {row.patientId && (
              <PermissionOnly any={["clinical.read"]}>
                <Link href={`/patients/${row.patientId}`} className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary hover:underline" data-testid="link-row-patient-chart">
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />Open patient chart
                </Link>
              </PermissionOnly>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
