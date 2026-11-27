# Product tabs

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/kit.tsx:1-500`.
- Export set: `Tabs`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 9 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/clinical-profile.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/policy/policy-detail.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/policy/policy-editor.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/rules/rule-editor.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ui/tabs.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: `react`, `lucide-react`, `@workspace/api-client-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Preserve controlled API. Record source keyboard/ARIA limitations separately; do not claim a full WAI-ARIA tabs implementation.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Retained implementation evidence

### src/components/ui/product-tabs.tsx

```tsx
import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: NoInfer<T>; label: string; count?: number }[]; value: T; onChange: (v: NoInfer<T>) => void; className?: string }) {
  return (
    <div className={cn("flex gap-1 overflow-x-auto border-b border-border", className)} role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          data-testid={`tab-${t.id}`}
          className={cn(
            "relative -mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
            value === t.id ? "border-[hsl(var(--brand-orange))] text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className={cn("tnum rounded-full px-1.5 text-[10px] font-semibold", value === t.id ? "bg-[hsl(var(--brand-charcoal))] text-[hsl(var(--background))]" : "bg-muted text-muted-foreground")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
```

## Representative source composition

- artifacts/mahalo-care/src/components/clinical-profile.tsx:292

```tsx
          <DialogDescription>Changes are saved together and audited. Only edited sections are sent.</DialogDescription>
          <Tabs className="mt-3" value={sec} onChange={setSec} tabs={(Object.keys(TITLES) as Section[]).map((k) => ({ id: k, label: TITLES[k] + (changed.includes(k) ? " ·" : ""), count: draft[k].length }))} />
        </DialogHeader>
        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4">
          {conflict && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[hsl(38_80%_75%)] bg-[hsl(38_95%_96%)] px-3 py-2 text-xs text-[hsl(30_70%_25%)]" data-testid="notice-profile-conflict">
```
- artifacts/mahalo-care/src/components/policy/policy-detail.tsx:67

```tsx
        <div>
          <Tabs className="mb-3" value={view} onChange={setView} tabs={[{ id: "summary" as const, label: "Summary" }, { id: "json" as const, label: "Advanced: raw body" }]} />
          {view === "json" ? (
            <pre tabIndex={0} aria-label="Policy body JSON" className="max-h-[480px] overflow-auto rounded-xl border border-border bg-[hsl(var(--brand-charcoal))] p-3 font-mono text-[11.5px] leading-relaxed text-[hsl(var(--background))]">{JSON.stringify(p.body, null, 2)}</pre>
          ) : <BodySummary kind={p.kind} body={p.body} />}
        </div>
```

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/product-tabs.tsx`: Tabs. SHA-256: 4051aff357e61d98fb227ff6113fbd7378a09ecc670d788c0fbda80b4664c88b.

One family story: `src/preview/demos/product-tabs.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
