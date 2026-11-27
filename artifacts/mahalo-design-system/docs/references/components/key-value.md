# Key-value display

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/list-tools.tsx:1-76`.
- Export set: `KV`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 1 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/pages/patient-detail.tsx`.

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

### src/components/ui/key-value.tsx

```tsx
import {useEffect,useMemo,useState,type ReactNode} from "react";
import {ChevronDown,ChevronLeft,ChevronRight,SlidersHorizontal} from "lucide-react";
import {cn} from "../../lib/utils";
/** Small labelled key/value used in summaries. */
export function KV({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm text-foreground">{children}</div>
    </div>
  );
}
```

## Representative source composition

- artifacts/mahalo-care/src/pages/patient-detail.tsx:853

```tsx
          <ClinicalProfileSummary patientId={p.id} onOpen={() => go("profile")} />
          {prefs && <div className="mt-4 border-t border-border pt-3"><KV label="Contact preferences"><span className="text-[13px]">{[prefs.email && "Email", prefs.sms && "SMS", prefs.push && "App push"].filter(Boolean).join(", ") || "No channels enabled"}{prefs.quietHours?.enabled && <span className="text-muted-foreground"> · quiet {prefs.quietHours.start}–{prefs.quietHours.end}</span>}</span></KV></div>}
        </Panel>
        <Panel title="Recent readings" action={readings.length ? <button className="text-xs font-medium text-primary hover:underline" onClick={() => go("readings")} data-testid="link-overview-readings">Trend</button> : undefined} bodyClass="py-1">
          {readings.length ? readings.map((r) => (
            <div key={r.id} className="flex items-center justify-between border-b border-border py-2 text-sm last:border-b-0">
```

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/key-value.tsx`: KV. SHA-256: 617ea68a374986a6920e442b92a78f2c412687244822d62b24872339c0db331e.

One family story: `src/preview/demos/key-value.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
