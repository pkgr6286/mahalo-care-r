import { useExportData, getExportDataQueryKey } from "@workspace/api-client-react";
import { useState } from "react";
import { Eye } from "lucide-react";
import { Btn, ErrorState, Panel } from "@/components/kit";
import { usePermission } from "@/components/access";
import { DownloadBtn, useDownload } from "./report-exports";

type ExportKind = "billing" | "patients" | "audit" | "configuration";
const KINDS: { k: ExportKind; label: string; perm: string; formats: ("csv" | "xlsx" | "json")[] }[] = [
  { k: "patients", label: "Patients", perm: "patients.read", formats: ["csv", "xlsx"] },
  { k: "billing", label: "Billing", perm: "billing.read", formats: ["csv", "xlsx"] },
  { k: "audit", label: "Audit", perm: "audit.read", formats: ["csv", "xlsx"] },
  { k: "configuration", label: "Configuration", perm: "admin", formats: ["json"] },
];

/** Broad practice exports. Independent of the report filters above. */
export function LegacyExports() {
  const { allow } = usePermission();
  const kinds = KINDS.filter((x) => allow(x.perm));
  const [preview, setPreview] = useState<ExportKind | null>(null);
  const exp = useExportData(preview ?? "patients", undefined, { query: { enabled: !!preview, queryKey: getExportDataQueryKey(preview ?? "patients") } });
  const dl = useDownload();
  if (!kinds.length) return null;
  return (
    <Panel title="Practice data exports" sub="Broad spreadsheet downloads across your permitted practice data. Not affected by the report filters above." className="min-w-0 overflow-hidden">
      <div className="space-y-2">
        {kinds.map(({ k, label, formats }) => (
          <div key={k} className="flex flex-wrap items-center gap-2">
            <span className="flex-1 text-sm">{label}</span>
            {k !== "configuration" && <Btn size="sm" variant="ghost" aria-pressed={preview === k} onClick={() => setPreview(preview === k ? null : k)} data-testid={`button-preview-${k}`}><Eye className="h-3.5 w-3.5" strokeWidth={1.75} />Preview</Btn>}
            {formats.map((f) => (
              <DownloadBtn key={f} label={f.toUpperCase()} busy={dl.busy === `${k}-${f}`} disabled={!!dl.busy}
                onClick={() => dl.run(`${k}-${f}`, f === "xlsx" ? `/api/exports/${k}?format=xlsx` : `/api/exports/${k}`, `${k}.${f}`)}
                testid={f === "xlsx" ? `link-export-${k}-xlsx` : `link-export-${k}`} />
            ))}
          </div>
        ))}
      </div>
      {dl.error && <p role="alert" className="mt-2 text-xs text-destructive" data-testid="text-legacy-export-error">Export failed: {dl.error}</p>}
      {preview && (
        <div className="mt-3">
          {exp.isLoading ? <div className="h-32 animate-pulse rounded bg-muted" /> : exp.isError ? <ErrorState error={exp.error} onRetry={() => exp.refetch()} /> : <CsvPreview data={exp.data} />}
        </div>
      )}
    </Panel>
  );
}

function CsvPreview({ data }: { data: unknown }) {
  if (typeof data !== "string") return <p className="text-xs text-muted-foreground" data-testid="text-export-preview">Preview is available for CSV exports. Use the download buttons for this file.</p>;
  const lines = data.split(/\r?\n/).filter(Boolean);
  const parse = (l: string) => { const out: string[] = []; let cur = ""; let q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (q) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ",") { out.push(cur); cur = ""; } else cur += c; } out.push(cur); return out; };
  if (!lines.length) return <p className="text-xs text-muted-foreground" data-testid="text-export-preview">This export has no rows.</p>;
  const head = parse(lines[0]); const rows = lines.slice(1, 9).map(parse);
  return (
    <div data-testid="text-export-preview">
      <div className="max-h-64 overflow-auto rounded-md border border-border">
        <table className="w-full text-[11.5px]"><thead className="sticky top-0 bg-muted"><tr>{head.map((h, i) => <th key={i} className="whitespace-nowrap px-2 py-1.5 text-left font-medium">{h.replace(/_/g, " ")}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-border">{r.map((c, j) => <td key={j} className="max-w-[200px] truncate whitespace-nowrap px-2 py-1">{c}</td>)}</tr>)}</tbody></table>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">{Math.max(0, lines.length - 1)} rows total; showing {rows.length}.</p>
    </div>
  );
}
