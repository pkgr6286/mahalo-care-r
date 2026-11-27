# Statistics

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/kit.tsx:1-500`.
- Export set: `Stat`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 3 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/ai/ai-review-metrics.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/billing.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/today.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: `react`, `lucide-react`, `@workspace/api-client-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Port the recorded implementation and original public API. Read the full implementation, consumers and CSS at the start of this chunk; do not invent replacements from the family name.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Retained implementation evidence

### src/components/ui/statistics.tsx

```tsx
import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
export function Stat({ label, value, hint, tone, icon, testid }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "red" | "indigo" | "amber" | "green"; icon?: ReactNode; testid?: string }) {
  return (
    <div className="rise lift rounded-2xl border border-card-border bg-card p-4 shadow-[var(--shadow-sm)]" data-testid={testid}>
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <span>{label}</span>
        <span className={cn(tone === "red" && "text-destructive", tone === "indigo" && "text-[hsl(192_80%_30%)]", tone === "amber" && "text-[hsl(30_80%_36%)]", tone === "green" && "text-[hsl(162_60%_30%)]")}>{icon}</span>
      </div>
      <div className="tnum mt-3 text-[30px] font-medium leading-none tracking-tight">{value}</div>
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
```

## Representative source composition

- artifacts/mahalo-care/src/components/ai/ai-review-metrics.tsx:16

```tsx
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            <Stat k="Drafts" v={m.total} d={m.pending + " pending · " + m.accepted + " accepted · " + m.rejected + " rejected"} />
            <Stat k="Acceptance rate" v={pct(m.acceptanceRate)} d="Accepted ÷ (accepted + rejected)" />
            <Stat k="Edited before accepting" v={m.acceptedWithEditMetrics ? m.editedAccepted + " of " + m.acceptedWithEditMetrics : "Not measured"} d={"Mean edit ratio " + (m.meanEditRatio == null ? "not measured" : m.meanEditRatio.toFixed(3)) + ". Older acceptances have no edit data."} />
            <Stat k="Numeric match rate" v={pct(m.supportedClaimRate)} d={m.supportedClaims + " of " + m.recognizedClaims + " recognized quantities matched frozen source values. Not accuracy."} />
            <Stat k="Drafts source-checked" v={m.sourceCheckedDrafts} d={m.unsupportedDrafts + " with unmatched quantities"} />
```
- artifacts/mahalo-care/src/pages/billing.tsx:86

```tsx
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Lines" value={scoped.length} />
            <Stat label="Requirements met" value={scoped.filter((l) => mBool(l, "met")).length} tone="green" />
            <Stat label="Blocked" value={scoped.filter((l) => mArr(l, "blockers").length).length} tone="red" />
            <Stat label="Approved" value={scoped.filter((l) => l.status === "approved").length} tone="indigo" />
          </div>
```

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/statistics.tsx`: Stat. SHA-256: c5d55370b5ae786a46017874d4fd112dbe4a002ac6afe0999d6c13d803dfbb19.

One family story: `src/preview/demos/statistics.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
