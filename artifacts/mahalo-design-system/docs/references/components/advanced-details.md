# Advanced details

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/list-tools.tsx:1-76`.
- Export set: `AdvancedDetails`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 3 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/operations-admin.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/patient-detail.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/reports.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: `react`, `lucide-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Port the recorded implementation and original public API. Read the full implementation, consumers and CSS at the start of this chunk; do not invent replacements from the family name.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Retained implementation evidence

### src/components/ui/advanced-details.tsx

```tsx
import {useEffect,useMemo,useState,type ReactNode} from "react";
import {ChevronDown,ChevronLeft,ChevronRight,SlidersHorizontal} from "lucide-react";
import {cn} from "../../lib/utils";
/** Explicit disclosure for technical/audit detail. Closed by default. */
export function AdvancedDetails({ label = "Technical details", children, className, testid = "details-advanced" }: { label?: string; children: ReactNode; className?: string; testid?: string }) {
  return (
    <details className={cn("group rounded-lg border border-border bg-muted/30 text-xs", className)} data-testid={testid}>
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-muted-foreground hover:text-foreground">
        <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.6} />{label}
        <ChevronDown className="ml-auto h-3.5 w-3.5 transition-transform group-open:rotate-180" strokeWidth={1.6} />
      </summary>
      <div className="border-t border-border px-3 py-2">{children}</div>
    </details>
  );
}
```

## Representative source composition

- artifacts/mahalo-care/src/components/operations-admin.tsx:50

```tsx
      <Jobs />
      <AdvancedDetails label="Simulator and demonstration tools" testid="details-ops-tools">
        <div className="space-y-5 py-2">
          <DeviceSimulator />
          <DemonstrationPrep />
          <RehearsalRetirement />
```
- artifacts/mahalo-care/src/pages/patient-detail.tsx:650

```tsx
          </div>
          {videoUrl && <AdvancedDetails label="Demo visit link created" className="mt-3"><span className="break-all font-mono" data-testid="text-video-url">{videoUrl}</span></AdvancedDetails>}
        </Panel>
        <Panel title="Interactions" sub="Calls, visits, EHR exchanges" action={allow("clinical.write")?<Btn size="sm" onClick={()=>setContactOpen(true)} data-testid="button-record-contact"><Plus className="h-3.5 w-3.5"/>Record contact</Btn>:undefined}>
          {interactions.length ? [...interactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12).map((i) => (
            <div key={i.id} className="flex gap-3 border-b border-border py-2 last:border-b-0">
```

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/advanced-details.tsx`: AdvancedDetails. SHA-256: 7b83204a8d485bd11b7508b90ae6869b4fe90fe933d192d50279721233cc7068.

One family story: `src/preview/demos/advanced-details.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
