import { Plus, Trash2 } from "lucide-react";
import { Btn, IconBtn, inputCls } from "@/components/kit";
import { cn } from "@/lib/utils";
import type { Body } from "@/lib/policy";

type Code = { cpt?: string; kind?: string; period?: string; max_units?: number; parent?: string; parent_family?: string; basis?: "time" | "service"; base_minutes_by_phase?: { initial?: number; subsequent?: number }; first_addon_minutes_by_phase?: { initial?: number; subsequent?: number }; disabled?: boolean; requires?: Record<string, unknown>; [k: string]: unknown };
const PERIOD: Record<string, string> = { setup: "episode", supply: "rolling_30", management: "calendar_month", addon: "calendar_month" };
const NUM_COLS: { key: string; label: string; hint: string }[] = [
  { key: "minutes_min", label: "Min minutes", hint: "Minimum minutes in the period" },
  { key: "device_days_min", label: "Min days", hint: "Minimum counted device days (1 to 30)" },
  { key: "live_interactive_min", label: "Live interactions", hint: "Minimum live interactive contacts" },
  { key: "minutes_per_unit", label: "Min / unit", hint: "Add-on minutes per extra unit" },
];
const MINUTE_KEYS = ["minutes_min", "minutes_per_unit", "device_days_min", "live_interactive_min"];
const SERVICE_CODES = ["G0556", "G0557", "G0558", "G0568", "G0569", "G0570"];
const PARENT_FAMILIES: Record<string, string> = { apcm_base: "APCM base family (G0556, G0557, G0558)" };
type CodingReview = { source?: string; time_convention?: string; unit_limits_reviewed?: boolean; professional_scope_reviewed?: boolean; effective_until?: string; monitoring_compatibility?: string };
const TIME_CONVENTIONS = [["full_threshold", "Full threshold must be met"], ["payer_defined", "Payer-defined convention"], ["not_time_based", "Not time based"]];
const MONITORING = [["unreviewed", "No additional restriction recorded; independent eligibility still required"], ["independent_requirements_permit", "Permitted when each program's requirements are met independently"], ["not_permitted", "Explicit policy restriction: not permitted"]];
const CONSENTS = ["program", "device_sharing"];
const SOURCES = ["device", "patient_reported", "clinician"];

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
const splitList = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

/** Guided editor for the most-edited rulepack fields. Everything else stays untouched in the JSON. */
export function RulepackGuided({ body, onChange, readOnly }: { body: Body; onChange?: (b: Body) => void; readOnly?: boolean }) {
  const codes = (Array.isArray(body.codes) ? body.codes : []) as Code[];
  const elig = obj(body.eligibility);
  const tr = obj(body.time_rules);
  const cfm = obj(tr.counts_for_management);
  const set = (patch: Body) => onChange?.({ ...body, ...patch });
  const setCode = (i: number, c: Code) => set({ codes: codes.map((x, j) => (j === i ? c : x)) });
  const setReq = (i: number, k: string, raw: string) => {
    const req = { ...obj(codes[i].requires) };
    if (raw === "") delete req[k];
    else req[k] = Number(raw);
    setCode(i, { ...codes[i], requires: req });
  };
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const dis = readOnly || !onChange;
  const cell = cn(inputCls, "h-8 px-2 text-xs tnum");

  return (
    <div className="space-y-4">
      <section aria-labelledby="rp-codes">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 id="rp-codes" className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Code rules (CPT and HCPCS)</h3>
          {!dis && <Btn size="sm" onClick={() => set({ codes: [...codes, { cpt: "", kind: "management", period: "calendar_month", max_units: 1, requires: { minutes_min: 20 } }] })} data-testid="button-add-code"><Plus className="h-3.5 w-3.5" />Code</Btn>}
        </div>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[760px] text-sm">
            <caption className="sr-only">CPT and HCPCS code rules for this rulepack</caption>
            <thead>
              <tr className="border-b border-border bg-secondary/40 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                <th scope="col" className="px-2 py-2">CPT</th><th scope="col" className="px-2 py-2">Kind</th><th scope="col" className="px-2 py-2" title="Time-based codes count minutes; service-based codes qualify by required service elements">Basis</th><th scope="col" className="px-2 py-2">Max units</th>
                {NUM_COLS.map((c) => <th key={c.key} scope="col" className="px-2 py-2" title={c.hint}>{c.label}</th>)}
                <th scope="col" className="px-2 py-2">Parent link</th><th scope="col" className="px-2 py-2">Off</th>{!dis && <th scope="col" className="sr-only">Remove</th>}
              </tr>
            </thead>
            <tbody>
              {codes.map((c, i) => {
                const req = obj(c.requires);
                const lbl = `code ${c.cpt || i + 1}`;
                const service = c.basis === "service";
                const linkMode = c.parent_family ? "family" : c.parent !== undefined ? "exact" : "";
                return (
                  <tr key={i} className={cn("border-b border-border last:border-b-0", c.disabled && "opacity-55")} data-testid={`row-code-${i}`}>
                    <td className="px-2 py-1.5"><input aria-label={`CPT for row ${i + 1}`} className={cn(cell, "w-20 font-mono")} value={c.cpt ?? ""} disabled={dis} onChange={(e) => setCode(i, { ...c, cpt: e.target.value.trim() })} /></td>
                    <td className="px-2 py-1.5">
                      <select aria-label={`Kind for ${lbl}`} className={cn(cell, "w-28")} value={c.kind ?? "management"} disabled={dis} onChange={(e) => setCode(i, { ...c, kind: e.target.value, period: PERIOD[e.target.value] })}>
                        {Object.keys(PERIOD).map((k) => <option key={k} value={k}>{k}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-1.5">
                      <select aria-label={`Basis for ${lbl}`} className={cn(cell, "w-24")} value={c.basis ?? "time"} disabled={dis} onChange={(e) => {
                        const n: Code = { ...c, basis: e.target.value as "time" | "service" };
                        if (e.target.value === "service") { const rq = { ...obj(c.requires) }; [...MINUTE_KEYS,"minutes_max","device_days_max"].forEach((k) => delete rq[k]); n.requires = rq; delete n.base_minutes; delete n.base_minutes_by_phase; delete n.first_addon_minutes_by_phase; }
                        setCode(i, n);
                      }} data-testid={`select-basis-${i}`}>
                        <option value="time">Time</option>{(service || SERVICE_CODES.includes((c.cpt ?? "").toUpperCase())) && <option value="service">Service</option>}
                      </select>
                    </td>
                    <td className="px-2 py-1.5"><input type="number" min={1} aria-label={`Max units for ${lbl}`} className={cn(cell, "w-16")} value={c.max_units ?? ""} disabled={dis} onChange={(e) => setCode(i, { ...c, max_units: Number(e.target.value) })} /></td>
                    {NUM_COLS.map((col) => service && MINUTE_KEYS.includes(col.key) ? (
                      <td key={col.key} className="px-2 py-1.5 text-[11px] text-muted-foreground" title="Service-based code: time, device-day and live-contact thresholds do not qualify this service">Not applicable</td>
                    ) : (
                      <td key={col.key} className="px-2 py-1.5"><input type="number" min={0} aria-label={`${col.hint} for ${lbl}`} placeholder="—" className={cn(cell, "w-16")} value={req[col.key] === undefined ? "" : String(req[col.key])} disabled={dis} onChange={(e) => setReq(i, col.key, e.target.value)} /></td>
                    ))}
                    <td className="px-2 py-1.5">
                      <div className="flex items-center gap-1">
                        <select aria-label={`Parent link type for ${lbl}`} className={cn(cell, "w-28")} value={linkMode} disabled={dis} onChange={(e) => {
                          const n = { ...c }; delete n.parent; delete n.parent_family;
                          if (e.target.value === "exact") n.parent = "";
                          if (e.target.value === "family") n.parent_family = "apcm_base";
                          setCode(i, n);
                        }} data-testid={`select-parent-link-${i}`}>
                          <option value="">None</option><option value="exact">Exact code</option><option value="family">Code family</option>
                        </select>
                        {linkMode === "exact" && <input aria-label={`Parent code for ${lbl}`} placeholder="CPT" className={cn(cell, "w-20 font-mono")} value={c.parent ?? ""} disabled={dis} onChange={(e) => setCode(i, { ...c, parent: e.target.value.trim() })} />}
                        {linkMode === "family" && <span className="text-[11px] text-muted-foreground" title={PARENT_FAMILIES[c.parent_family!] ?? c.parent_family}>{c.parent_family === "apcm_base" ? "Any APCM base" : c.parent_family}</span>}
                      </div>
                    </td>
                    <td className="px-2 py-1.5"><input type="checkbox" aria-label={`Disable ${lbl}`} className="h-4 w-4 accent-[hsl(var(--brand-orange))]" checked={!!c.disabled} disabled={dis} onChange={(e) => setCode(i, { ...c, disabled: e.target.checked })} /></td>
                    {!dis && <td className="px-1 py-1.5"><IconBtn label={`Remove ${lbl}`} onClick={() => set({ codes: codes.filter((_, j) => j !== i) })}><Trash2 className="h-3.5 w-3.5" /></IconBtn></td>}
                  </tr>
                );
              })}
              {!codes.length && <tr><td colSpan={12} className="px-3 py-4 text-center text-xs text-muted-foreground">No codes. A rulepack needs at least one.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-1.5 text-[11px] text-muted-foreground">Period follows kind (setup: episode, supply: rolling 30 days, management and add-on: calendar month). Blank cells are omitted. Excludes, buckets and families are edited in JSON.</p>
        <p className="mt-1 text-[11px] text-muted-foreground">Service-based codes (for example APCM G0556, G0557, G0558 and BHI add-ons G0568, G0569, G0570) qualify by required service elements, not minutes, device days or live contacts; Service basis is offered only for those codes. A code-family link (for example any APCM base) means the add-on follows whichever base in that family is billed that month.</p>
        {codes.map((c, i) => c.cpt !== "99494" ? null : (
          <fieldset key={`phase-${i}`} className="mt-3 rounded-xl border border-border p-3" disabled={dis} data-testid={`fieldset-99494-phase-${i}`}>
            <legend className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">99494 add-on base minutes by phase</legend>
            <p className="mb-2 text-[11px] text-muted-foreground">All optional. Base minutes blank: use the reviewed 99492 (initial month) and 99493 (subsequent month) thresholds. First add-on threshold is TOTAL qualifying minutes, not extra minutes beyond the base. Blank keeps full-block calculation; a set value starts the first unit at that total, then each further unit requires the configured minutes per unit. Overrides require a coding review with the payer-defined convention and a reviewed source. These fields apply only to 99494. Bundled values are provisional; Mahalo Care supplies no licensed coding approval.</p>
            <div className="grid grid-cols-2 gap-2 sm:max-w-md">
              {([["base_minutes_by_phase", "initial", "Initial month base minutes"], ["base_minutes_by_phase", "subsequent", "Subsequent month base minutes"], ["first_addon_minutes_by_phase", "initial", "First add-on threshold (initial)"], ["first_addon_minutes_by_phase", "subsequent", "First add-on threshold (subsequent)"]] as const).map(([field, ph, label]) => {
                const cur = obj(c[field]);
                return (
                  <label key={field + ph} className="text-xs">{label}
                    <input type="number" min={1} step={1} placeholder={field === "base_minutes_by_phase" ? "Use parent threshold" : "Full block"} className={cn(inputCls, "mt-1 h-8")} value={cur[ph] === undefined ? "" : String(cur[ph])} data-testid={`input-99494-${field}-${ph}-${i}`}
                      onChange={(e) => {
                        const nb = { ...cur } as Record<string, unknown>;
                        if (e.target.value === "") delete nb[ph]; else nb[ph] = Number(e.target.value);
                        const n = { ...c };
                        if (Object.keys(nb).length) n[field] = nb as Code["base_minutes_by_phase"]; else delete n[field];
                        setCode(i, n);
                      }} />
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
        {codes.map((c,i)=>c.cpt!=="G2214"?null:(
          <fieldset key={`shorter-phase-${i}`} className="mt-3 rounded-xl border border-border p-3" disabled={dis}>
            <legend className="px-1 text-xs font-semibold text-muted-foreground">G2214 reviewed phase limits</legend>
            <p className="mb-2 text-[11px] text-muted-foreground">Optional exclusive upper limits: work at or above this many minutes does not qualify for G2214. Blank inherits the general maximum. These replace the general maximum for that phase; review the licensed coding source and the matching base code before activation.</p>
            <div className="grid grid-cols-2 gap-2 sm:max-w-md">
              {(["initial","subsequent"] as const).map(ph=>{
                const limits=obj(c.minutes_max_exclusive_by_phase);
                return <label key={ph} className="text-xs">{ph==="initial"?"Initial month, below minutes":"Subsequent month, below minutes"}
                  <input type="number" min={0} step="any" className={cn(inputCls,"mt-1 h-8")} value={limits[ph]===undefined?"":String(limits[ph])}
                    onChange={e=>{const next={...limits};if(e.target.value==="")delete next[ph];else next[ph]=Number(e.target.value);
                      const row={...c};if(Object.keys(next).length)row.minutes_max_exclusive_by_phase=next;else delete row.minutes_max_exclusive_by_phase;setCode(i,row);}}/>
                </label>;
              })}
            </div>
          </fieldset>
        ))}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <fieldset className="rounded-xl border border-border p-3" disabled={dis}>
          <legend className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Eligibility</legend>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs">Min chronic conditions<input type="number" min={0} max={20} className={cn(inputCls, "mt-1 h-8")} value={String(elig.min_chronic_conditions ?? 0)} onChange={(e) => set({ eligibility: { ...elig, min_chronic_conditions: Number(e.target.value) } })} /></label>
            <label className="text-xs">Device requirement
              <select className={cn(inputCls, "mt-1 h-8")} value={String(elig.device_requirement ?? "none")} onChange={(e) => set({ eligibility: { ...elig, device_requirement: e.target.value } })}>
                <option value="none">None</option><option value="supported">Supported</option><option value="fda_cleared">FDA cleared</option>
              </select>
            </label>
          </div>
          <div className="mt-3 text-xs">Required consents</div>
          <div className="mt-1 flex flex-wrap gap-3">{CONSENTS.map((c) => <Check key={c} label={c.replace("_", " ")} checked={list(elig.required_consents).includes(c)} onChange={() => set({ eligibility: { ...elig, required_consents: toggle(list(elig.required_consents), c) } })} />)}</div>
        </fieldset>
        <fieldset className="rounded-xl border border-border p-3" disabled={dis}>
          <legend className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Counted sources and credentials</legend>
          <div className="text-xs">Data counted</div>
          <div className="mt-1 flex flex-wrap gap-3">{SOURCES.map((s) => <Check key={s} label={s.replace("_", " ")} checked={list(body.data_counted).includes(s)} onChange={() => set({ data_counted: toggle(list(body.data_counted), s) })} />)}</div>
          <ListInput label="Clinical staff credentials (general supervision)" value={list(cfm.clinical_staff_general_supervision)} onChange={(v) => set({ time_rules: { ...tr, counts_for_management: { ...cfm, clinical_staff_general_supervision: v } } })} />
          <ListInput label="Practitioner-only credentials" value={list(cfm.practitioner_only)} onChange={(v) => set({ time_rules: { ...tr, counts_for_management: { ...cfm, practitioner_only: v } } })} />
          <ListInput label="Counted activities" value={list(tr.activities)} onChange={(v) => set({ time_rules: { ...tr, activities: v } })} />
        </fieldset>
      </div>
      <CodingReviewSection value={body.coding_review === undefined ? undefined : (obj(body.coding_review) as CodingReview)} dis={dis}
        onChange={(v) => { const n = { ...body }; if (v === undefined) delete n.coding_review; else n.coding_review = v; onChange?.(n); }} />
    </div>
  );
}

function CodingReviewSection({ value, dis, onChange }: { value: CodingReview | undefined; dis: boolean; onChange: (v: CodingReview | undefined) => void }) {
  const set = (patch: CodingReview) => onChange({ ...value, ...patch });
  return (
    <section aria-labelledby="rp-coding-review" className="rounded-xl border border-dashed border-border bg-secondary/30 p-3" data-testid="section-coding-review">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="rp-coding-review" className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Reviewed coding record</h3>
        {!dis && (value === undefined
          ? <Btn size="sm" onClick={() => onChange({ source: "", time_convention: "", unit_limits_reviewed: false, professional_scope_reviewed: false, effective_until: "", monitoring_compatibility: "unreviewed" })} data-testid="button-add-coding-review"><Plus className="h-3.5 w-3.5" />Add coding review</Btn>
          : <Btn size="sm" variant="ghost" onClick={() => onChange(undefined)} data-testid="button-remove-coding-review"><Trash2 className="h-3.5 w-3.5" />Remove coding review</Btn>)}
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">Documents an external review by qualified coding and clinical reviewers. Recording it is not an approval, and it does not establish payer coverage or approval. Leave it absent until that review has actually happened.</p>
      {value === undefined ? <p className="mt-2 text-xs text-muted-foreground" data-testid="text-no-coding-review">No coding review recorded.</p> : (
        <fieldset className="mt-3 grid gap-3 sm:grid-cols-2" disabled={dis}>
          <label className="text-xs sm:col-span-2">Review source (required, at least 20 characters)
            <textarea className={cn(inputCls, "mt-1 h-20 py-2")} minLength={20} value={value.source ?? ""} onChange={(e) => set({ source: e.target.value })} placeholder="Reviewer, credential, document and date" data-testid="input-coding-source" />
          </label>
          <label className="text-xs">Time convention
            <select className={cn(inputCls, "mt-1 h-8")} value={value.time_convention ?? ""} onChange={(e) => set({ time_convention: e.target.value })} data-testid="select-coding-time-convention">
              <option value="" disabled>Select…</option>
              {TIME_CONVENTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="text-xs">Review effective until
            <input type="date" className={cn(inputCls, "mt-1 h-8")} value={value.effective_until ?? ""} onChange={(e) => set({ effective_until: e.target.value })} data-testid="input-coding-effective-until" />
          </label>
          <label className="text-xs sm:col-span-2">Compatibility with monitoring programs (RPM/RTM)
            <select className={cn(inputCls, "mt-1 h-8")} value={value.monitoring_compatibility ?? "unreviewed"} onChange={(e) => set({ monitoring_compatibility: e.target.value })} data-testid="select-coding-monitoring">
              {MONITORING.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <span className="mt-1 block text-[11px] text-muted-foreground">An unreviewed compatibility field alone does not block combinations. Each program still needs its own evidence; shared time and duplicate billing remain prohibited. Record an explicit restriction only when the selected policy requires it.</span>
          </label>
          <div className="flex flex-wrap gap-4 sm:col-span-2">
            <label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" className="h-4 w-4 accent-[hsl(var(--brand-orange))]" checked={!!value.unit_limits_reviewed} onChange={(e) => set({ unit_limits_reviewed: e.target.checked })} data-testid="check-coding-unit-limits" />Unit limits reviewed</label>
            <label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" className="h-4 w-4 accent-[hsl(var(--brand-orange))]" checked={!!value.professional_scope_reviewed} onChange={(e) => set({ professional_scope_reviewed: e.target.checked })} data-testid="check-coding-scope" />Professional scope reviewed</label>
          </div>
        </fieldset>
      )}
    </section>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return <label className="inline-flex items-center gap-1.5 text-xs capitalize"><input type="checkbox" className="h-4 w-4 accent-[hsl(var(--brand-orange))]" checked={checked} onChange={onChange} />{label}</label>;
}
function ListInput({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <label className="mt-3 block text-xs">{label}
      <input className={cn(inputCls, "mt-1 h-8 font-mono text-xs")} defaultValue={value.join(", ")} key={value.join(",")} onBlur={(e) => onChange(splitList(e.target.value))} placeholder="comma separated" />
    </label>
  );
}
