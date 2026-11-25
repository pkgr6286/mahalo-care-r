import { useState } from "react";
import { ChevronDown, ChevronRight, FileSearch } from "lucide-react";
import type { CareRecord } from "@workspace/api-client-react";
import { fmtDate, mArr, mNum, mStr } from "@/lib/api";
import { aiProviderLabel } from "@/lib/ai-provider";
import { cn } from "@/lib/utils";

export type EvidenceRef = { sourceId: string; label: string; date: string; kind: string; program: string; status: string; excerpt: string };
export type SectionEvidence = { heading: string; sourceIds: string[] };
export type Coverage = { program: string | null; days: number; from: string; to: string; selectedCount: number; availableCount: number; omittedCount: number; scope: string };

type Obj = Record<string, unknown>;
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

const KIND_LABEL: Record<string, string> = {
  observations: "Reading", notes: "Note", messages: "Message", tasks: "Task", exceptions: "Exception",
  careplans: "Care plan", time: "Time entry", timeEntries: "Time entry", enrollments: "Enrollment", calls: "Call",
};
export const kindLabel = (k: string) => KIND_LABEL[k] ?? (k ? k.charAt(0).toUpperCase() + k.slice(1).replace(/[_-]/g, " ") : "Record");

/** Reads new evidenceReferences, falling back to legacy sourceSnapshot.sourceRecords. Never mutates the record. */
export function evidenceOf(d: CareRecord): { refs: EvidenceRef[]; legacy: boolean } {
  const md = (d.metadata ?? {}) as Obj;
  const er = md.evidenceReferences;
  if (Array.isArray(er) && er.length) {
    return { legacy: false, refs: er.filter(isObj).map((r) => ({ sourceId: s(r.sourceId), label: s(r.label), date: s(r.date), kind: s(r.kind), program: s(r.program), status: s(r.status), excerpt: excerptOf(r) })) };
  }
  const snap = md.sourceSnapshot;
  const legacy = isObj(snap) && Array.isArray(snap.sourceRecords) ? snap.sourceRecords : [];
  return {
    legacy: legacy.length > 0,
    refs: legacy.filter(isObj).map((r) => ({
      sourceId: s(r.id ?? r.sourceId),
      label: s(r.label ?? r.title ?? r.summary) || kindLabel(s(r.kind)),
      date: s(r.date ?? r.createdAt),
      kind: s(r.kind),
      program: s(r.program),
      status: s(r.status),
      excerpt: excerptOf(r),
    })),
  };
}

const EXCERPT_MAX = 1200;
function excerptOf(r: Obj): string {
  const raw = [s(r.excerpt ?? r.content ?? r.text ?? r.description), s(r.measurement)].filter(Boolean).join("\n");
  const t = raw.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return t.length > EXCERPT_MAX ? t.slice(0, EXCERPT_MAX).trimEnd() + "…" : t;
}

export function sectionsOf(d: CareRecord): SectionEvidence[] {
  const v = (d.metadata as Obj | undefined)?.sectionEvidence;
  return Array.isArray(v) ? v.filter(isObj).map((x) => ({ heading: s(x.heading), sourceIds: Array.isArray(x.sourceIds) ? x.sourceIds.map(String) : [] })) : [];
}

export function coverageOf(d: CareRecord): Coverage | null {
  const v = (d.metadata as Obj | undefined)?.contextCoverage;
  if (!isObj(v)) return null;
  const n = (x: unknown) => (typeof x === "number" ? x : Number(x) || 0);
  return { program: v.program ? s(v.program) : null, days: n(v.days), from: s(v.from), to: s(v.to), selectedCount: n(v.selectedCount), availableCount: n(v.availableCount), omittedCount: n(v.omittedCount), scope: s(v.scope) };
}

export function coverageLine(c: Coverage | null) {
  if (!c) return "";
  return [c.program ?? "All programs", c.days ? "last " + c.days + " days" : "", c.from && c.to ? fmtDate(c.from, "MMM d") + " to " + fmtDate(c.to, "MMM d") : ""].filter(Boolean).join(" · ");
}

/** Unique, trimmed, case-insensitive warnings. */
export function warningsOf(d: CareRecord): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of mArr(d, "reviewWarnings")) {
    const t = w.trim();
    const k = t.toLowerCase().replace(/[.\s]+$/, "");
    if (t && !seen.has(k)) { seen.add(k); out.push(t); }
  }
  return out;
}

/** Removes bracketed record IDs / ISO timestamps that legacy drafts may contain. Display only. */
export function cleanNoteText(t?: string | null) {
  return (t ?? "")
    .replace(/\s*\[(?:src|source|id|ref)?:?\s*[A-Za-z0-9_-]{6,}(?:\s*,\s*[A-Za-z0-9_-]{6,})*\]/gi, "")
    .replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z?\b/g, (m) => fmtDate(m, "MMM d, yyyy"));
}

export function sourceCount(d: CareRecord) {
  const { refs } = evidenceOf(d);
  return refs.length || mArr(d, "sourceIds").length;
}

export function EvidencePanel({ d, defaultOpen = false, className }: { d: CareRecord; defaultOpen?: boolean; className?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  const { refs, legacy } = evidenceOf(d);
  const sections = sectionsOf(d);
  const cov = coverageOf(d);
  const byId = new Map(refs.map((r) => [r.sourceId, r]));
  const fallbackCount = mArr(d, "sourceIds").length;
  const total = refs.length || fallbackCount;
  return (
    <section className={cn("rounded-lg border border-border bg-card", className)} data-testid={"panel-evidence-" + d.id}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 px-3 py-2 text-left" aria-expanded={open} data-testid={"button-toggle-evidence-" + d.id}>
        <FileSearch className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
        <span className="text-xs font-semibold">Sources used</span>
        <span className="text-[11px] text-muted-foreground">{total} record{total === 1 ? "" : "s"}{cov ? " · " + coverageLine(cov) : ""}</span>
        <ChevronDown className={cn("ml-auto h-3.5 w-3.5 text-muted-foreground transition-transform", open && "rotate-180")} strokeWidth={1.6} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-border px-3 py-2.5 text-xs">
          {cov && (
            <p className="text-[11px] text-muted-foreground" data-testid={"text-coverage-" + d.id}>
              {cov.selectedCount} of {cov.availableCount} eligible records were selected (recent activity plus current signed plans and open concerns){cov.omittedCount > 0 ? "; " + cov.omittedCount + " omitted for length" : ""}.{cov.scope ? " " + cov.scope : ""}
            </p>
          )}
          {legacy && <p className="text-[11px] text-muted-foreground">Older draft. Sources shown from its saved snapshot.</p>}
          {sections.length > 0 && (
            <div className="space-y-2">
              {sections.map((sec, i) => (
                <div key={i}>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{sec.heading || "Section"}</div>
                  {sec.sourceIds.length ? (
                    <ul className="mt-1 space-y-0.5">{sec.sourceIds.map((id) => { const r = byId.get(id); return <li key={id} className="text-foreground/80">{r ? <RefLine r={r} /> : <span className="text-muted-foreground">Source no longer in the snapshot</span>}</li>; })}</ul>
                  ) : <p className="mt-1 text-muted-foreground">No specific source cited.</p>}
                </div>
              ))}
            </div>
          )}
          {refs.length > 0 ? (
            <div>
              {sections.length > 0 && <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">All sources</div>}
              <ul className="divide-y divide-border">{refs.map((r, i) => <li key={r.sourceId || i} className="py-1"><RefLine r={r} /></li>)}</ul>
            </div>
          ) : fallbackCount ? (
            <p className="text-muted-foreground">{fallbackCount} source records were used. Detailed labels were not saved with this draft; check the chart tabs directly.</p>
          ) : <p className="text-muted-foreground">No source records were recorded with this draft.</p>}
        </div>
      )}
    </section>
  );
}

function RefLine({ r }: { r: EvidenceRef }) {
  const [open, setOpen] = useState(false);
  const head = (
    <>
      {r.excerpt && <ChevronRight className={cn("h-3 w-3 shrink-0 self-center text-muted-foreground transition-transform", open && "rotate-90")} strokeWidth={1.6} />}
      <span className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">{kindLabel(r.kind)}</span>
      <span>{r.label || kindLabel(r.kind)}</span>
      <span className="text-[11px] text-muted-foreground">{[r.date && fmtDate(r.date), r.program, r.status].filter(Boolean).join(" · ")}</span>
    </>
  );
  if (!r.excerpt) return <span className="flex flex-wrap items-baseline gap-x-2">{head}</span>;
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full flex-wrap items-baseline gap-x-2 text-left hover:text-foreground" data-testid={"button-source-excerpt-" + r.sourceId}>{head}</button>
      {open && <blockquote className="mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border-l-2 border-primary/30 bg-muted/40 px-2.5 py-1.5 text-[11.5px] leading-relaxed text-foreground/85" data-testid={"text-source-excerpt-" + r.sourceId}>{r.excerpt}</blockquote>}
    </div>
  );
}

export function TechnicalDetails({ d }: { d: CareRecord }) {
  const provider = mStr(d, "provider") || "deterministic";
  const ms = mNum(d, "generationMs");
  const parts = [
    aiProviderLabel(provider) + (mStr(d, "model") ? " · " + mStr(d, "model") : ""),
    mStr(d, "promptVersion") && "Prompt " + mStr(d, "promptVersion"),
    ms !== undefined ? (ms / 1000).toFixed(1) + "s" : "",
  ].filter(Boolean);
  return (
    <details className="text-[10.5px] text-muted-foreground" data-testid={"details-technical-" + d.id}>
      <summary className="cursor-pointer select-none hover:text-foreground">Technical details</summary>
      <div className="mt-1">{parts.join(" · ")}</div>
    </details>
  );
}

export function ReviewNotice({ d, extra }: { d: CareRecord; extra?: string }) {
  const w = warningsOf(d);
  const general = "AI-assisted draft. Confirm every statement and number against the sources before use.";
  return (
    <div className="rounded-md border border-[hsl(38_80%_78%)] bg-[hsl(38_95%_96%)] px-2.5 py-2 text-[11px] text-[hsl(30_70%_28%)]" data-testid={"warnings-" + d.id}>
      <span className="font-semibold">Check before accepting. </span>
      {[general, extra, ...w].filter(Boolean).join(" ")}
    </div>
  );
}
