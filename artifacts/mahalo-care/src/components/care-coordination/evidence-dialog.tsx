import { useState } from "react";
import type { CoordinationMutationInput } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Btn, Field, inputCls } from "@/components/kit";
import { cn } from "@/lib/utils";
import { ENTITY, NEED_KEYS, NEED_VALUES, humanize, type Entity, type FieldSpec, type RecordSource } from "./config";

export type Opt = { id: string; label: string; program?: string | null };
export type Lookups = { staff: Opt[]; records: Record<RecordSource, Opt[]>; chart: Opt[] };
type Values = Record<string, unknown>;
type Existing = Record<string, unknown> & { id: string; version: number };

const toLocalInput = (iso: unknown) => {
  if (typeof iso !== "string" || !iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

function initValues(entity: Entity, existing: Existing | null, prefill: Values, period: string): Values {
  const v: Values = {};
  for (const f of ENTITY[entity].fields) {
    const raw = existing ? existing[f.key] : prefill[f.key];
    if (f.kind === "period") v[f.key] = existing ? String(raw ?? period) : period;
    else if (f.kind === "sourceIds") v[f.key] = Array.isArray(raw) ? raw.map(String) : [];
    else if (f.kind === "needs") {
      const src = raw && typeof raw === "object" ? (raw as Record<string, string>) : {};
      v[f.key] = Object.fromEntries(NEED_KEYS.map((k) => [k, src[k] ?? "missing"]));
    } else if (f.kind === "datetime") v[f.key] = toLocalInput(raw);
    else if (f.kind === "date") v[f.key] = typeof raw === "string" ? raw.slice(0, 10) : "";
    else if (raw === null || raw === undefined) v[f.key] = f.initial ?? "";
    else v[f.key] = String(raw);
  }
  return v;
}

function buildPayload(entity: Entity, v: Values, existing: Existing | null) {
  const out: Record<string, unknown> = {};
  if (existing) { out.id = existing.id; out.expectedVersion = existing.version; }
  for (const f of ENTITY[entity].fields) {
    const val = v[f.key];
    if (f.kind === "sourceIds") out[f.key] = val;
    else if (f.kind === "needs") out[f.key] = v.kind === "monthly_needs" ? val : {};
    else if (f.kind === "number") out[f.key] = val === "" ? null : Number(val);
    else if (f.kind === "datetime") out[f.key] = val ? new Date(String(val)).toISOString() : null;
    else {
      const s = typeof val === "string" ? (f.kind === "textarea" || f.kind === "text" ? val.trim() : val) : "";
      out[f.key] = s === "" && f.nullable ? null : s;
    }
  }
  return out as unknown as CoordinationMutationInput["evidence"];
}

export function EvidenceDialog({ open, onOpenChange, entity, existing, prefill, period, lookups, pending, onSave, blocked, blockedNote }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entity: Entity;
  existing: Existing | null;
  prefill?: Values;
  period: string;
  lookups: Lookups;
  pending: boolean;
  onSave: (entity: Entity, period: string, evidence: CoordinationMutationInput["evidence"]) => Promise<{ ok: boolean; error?: string }>;
  /** Option values not offered for new choices; a value already saved on the record stays selectable and visible. */
  blocked?: Record<string, readonly string[]>;
  blockedNote?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!pending) onOpenChange(o); }}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        {open && <EvidenceForm entity={entity} existing={existing} prefill={prefill ?? {}} period={period} lookups={lookups} pending={pending} onSave={onSave} blocked={blocked ?? {}} blockedNote={blockedNote} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function EvidenceForm({ entity, existing, prefill, period, lookups, pending, onSave, onDone, blocked, blockedNote }: {
  entity: Entity; existing: Existing | null; prefill: Values; period: string; lookups: Lookups; pending: boolean; blocked: Record<string, readonly string[]>; blockedNote?: string;
  onSave: (entity: Entity, period: string, evidence: CoordinationMutationInput["evidence"]) => Promise<{ ok: boolean; error?: string }>;
  onDone: () => void;
}) {
  const cfg = ENTITY[entity];
  // Captured once per open: edits carry the version shown when the dialog opened.
  const [v, setV] = useState<Values>(() => initValues(entity, existing, prefill, period));
  const [saved] = useState<Values>(() => (existing ? initValues(entity, existing, prefill, period) : {}));
  const [error, setError] = useState<string | null>(null);
  const set = (k: string, val: unknown) => setV((s) => ({ ...s, [k]: val }));
  const savePeriod = entity === "arrangements" ? String(v.period) : period;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const r = await onSave(entity, savePeriod, buildPayload(entity, v, existing));
    if (r.ok) onDone();
    else setError(r.error ?? "Not saved");
  };

  const visible = cfg.fields.filter((f) => !(f.kind === "needs" && v.kind !== "monthly_needs"));

  return (
    <form onSubmit={submit} className="space-y-4" data-testid={`form-coordination-${entity}`}>
      <DialogHeader>
        <DialogTitle>{existing ? `Edit ${cfg.noun}` : `Add ${cfg.noun}`}</DialogTitle>
        <DialogDescription>{cfg.desc} {existing ? `Saving checks version ${existing.version}; if someone else changed it, reopen to load the latest.` : "All changes are audited."}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        {entity === "episodes" && existing && <p className="text-xs text-muted-foreground sm:col-span-2" data-testid="text-episode-identity-locked">Program, pathway, start date, enrollment, billing practitioner and billing entity are fixed for this episode. To change the practitioner or pathway, discharge this episode and start a new one with a current consent; history is kept.</p>}
        {blockedNote && cfg.fields.some((f) => blocked[f.key]?.length) && <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:col-span-2" data-testid="text-blocked-options">{blockedNote}</p>}
        {visible.map((f) => <FieldInput key={f.key} f={f} v={v} set={set} lookups={lookups} selfId={existing?.id} locked={!!existing && !!f.locked} blocked={blocked[f.key]} savedVal={saved[f.key]} />)}
      </div>
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" data-testid="error-coordination-save">{error}</p>}
      <DialogFooter>
        <Btn type="button" variant="ghost" disabled={pending} onClick={onDone}>Cancel</Btn>
        <Btn type="submit" variant="primary" disabled={pending} data-testid="button-save-coordination">{pending ? "Saving…" : existing ? "Save changes" : "Create"}</Btn>
      </DialogFooter>
    </form>
  );
}

const KIND_HINT: Record<string, string> = {
  disposition: "Requires the designated treating practitioner and a related recommendation review.",
  caseload: "Requires the designated psychiatric consultant on the episode.",
  recommendation: "Requires the designated psychiatric consultant on the episode.",
};

function FieldInput({ f, v, set, lookups, selfId, locked, blocked, savedVal }: { f: FieldSpec; v: Values; set: (k: string, val: unknown) => void; lookups: Lookups; selfId?: string; locked?: boolean; blocked?: readonly string[]; savedVal?: unknown }) {
  const tid = `input-cc-${f.key}`;
  const str = String(v[f.key] ?? "");
  const label = f.required ? `${f.label} (required)` : f.label;
  const wrap = cn(f.wide && "sm:col-span-2");

  if (f.kind === "needs") {
    const needs = v[f.key] as Record<string, string>;
    return (
      <fieldset className={cn(wrap, "rounded-lg border border-border p-3")} data-testid="fieldset-needs">
        <legend className="px-1 text-xs font-medium text-foreground/80">{f.label}</legend>
        <p className="mb-2 text-[11px] text-muted-foreground">Mark each need from the clinician's own assessment. Record narrative and evidence in the summary.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {NEED_KEYS.map((k) => (
            <Field key={k} label={humanize(k)}>
              <select className={inputCls} value={needs[k]} onChange={(e) => set(f.key, { ...needs, [k]: e.target.value })} data-testid={`select-need-${k}`}>
                {NEED_VALUES.map((o) => <option key={o} value={o}>{humanize(o)}</option>)}
              </select>
            </Field>
          ))}
        </div>
      </fieldset>
    );
  }
  if (f.kind === "sourceIds") {
    const sel = v[f.key] as string[];
    return (
      <fieldset className={cn(wrap, "rounded-lg border border-border p-3")} data-testid="fieldset-source-records">
        <legend className="px-1 text-xs font-medium text-foreground/80">{f.label}</legend>
        {lookups.chart.length ? (
          <div className="max-h-40 space-y-1 overflow-y-auto">
            {lookups.chart.map((o) => (
              <label key={o.id} className="flex items-start gap-2 text-xs">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" checked={sel.includes(o.id)} onChange={(e) => set(f.key, e.target.checked ? [...sel, o.id] : sel.filter((x) => x !== o.id))} data-testid={`check-source-${o.id}`} />
                <span>{o.label}</span>
              </label>
            ))}
          </div>
        ) : <p className="text-xs text-muted-foreground">No chart records to link yet.</p>}
      </fieldset>
    );
  }
  if (f.kind === "period") {
    return <Field label={f.label} className={wrap} hint="Arrangements apply to the selected month."><input className={cn(inputCls, "bg-muted/50")} value={str} readOnly data-testid={tid} /></Field>;
  }
  if (locked) {
    const all: Opt[] = f.kind === "staff" ? lookups.staff : f.kind === "record" ? lookups.records[f.source!] ?? [] : [];
    const shown = all.find((o) => o.id === str)?.label ?? (f.kind === "select" ? humanize(str) : str);
    return <Field label={`${f.label} (fixed)`} className={wrap}><input className={cn(inputCls, "cursor-not-allowed bg-muted/50")} value={shown} readOnly aria-readonly="true" data-testid={tid} /></Field>;
  }
  if (f.kind === "select" || f.kind === "staff" || f.kind === "record") {
    let opts: Opt[] = [];
    if (f.kind === "select") {
      const base = f.options ?? [];
      const avail = base.filter((o) => !blocked?.includes(o) || o === savedVal);
      const filtered = f.key === "pathway" && v.program ? avail.filter((o) => (v.program === "APCM" ? o === "apcm" : o !== "apcm")) : avail;
      opts = filtered.map((o) => ({ id: o, label: blocked?.includes(o) ? `${humanize(o)} (saved; not available for new choices)` : humanize(o) }));
    } else if (f.kind === "staff") opts = lookups.staff;
    else {
      const prog = f.program === "episode" ? String(v.program ?? "") : f.program;
      opts = (lookups.records[f.source!] ?? []).filter((o) => o.id !== selfId && (!f.program || (!!prog && o.program === prog)));
    }
    const missing = str && !opts.some((o) => o.id === str);
    const emptyLabel = f.nullable ? "None" : "Select…";
    return (
      <Field label={label} className={wrap} hint={f.kind === "record" && f.program === "episode" && !v.program ? `Choose a program first. ${f.hint ?? ""}` : f.kind === "record" && !opts.length ? `No eligible records yet. ${f.hint ?? ""}` : f.key === "kind" && KIND_HINT[str] ? KIND_HINT[str] : f.hint}>
        <select className={inputCls} value={str} required={f.required} onChange={(e) => set(f.key, e.target.value)} data-testid={tid}>
          {(!f.initial || f.nullable) && <option value="" disabled={!f.nullable}>{emptyLabel}</option>}
          {missing && <option value={str}>Unavailable record ({str})</option>}
          {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </Field>
    );
  }
  if (f.kind === "textarea") {
    return (
      <Field label={label} className={wrap} hint={f.hint}>
        <textarea className={cn(inputCls, "h-20 py-2")} value={str} required={f.required} minLength={f.minLength} maxLength={f.maxLength} onChange={(e) => set(f.key, e.target.value)} data-testid={tid} />
      </Field>
    );
  }
  const type = f.kind === "date" ? "date" : f.kind === "datetime" ? "datetime-local" : f.kind === "number" ? "number" : "text";
  return (
    <Field label={label} className={wrap} hint={f.kind === "datetime" ? `${f.hint ? f.hint + " " : ""}Device local time (${Intl.DateTimeFormat().resolvedOptions().timeZone}), to the second. The patient's local day still governs month and readiness.` : f.hint}>
      <input type={type} className={inputCls} value={str} required={f.required} min={f.min} max={f.max} step={f.kind === "number" || f.kind === "datetime" ? 1 : undefined} minLength={f.minLength} maxLength={f.maxLength} onChange={(e) => set(f.key, e.target.value)} data-testid={tid} />
    </Field>
  );
}
