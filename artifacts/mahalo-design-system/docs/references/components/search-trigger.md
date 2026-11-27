# Search trigger

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/command-palette.tsx:1-131`.
- Export set: `SearchTrigger`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 1 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/shell.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: `react`, `wouter`, `lucide-react`, `@workspace/api-client-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Extract the pure SearchTrigger, preserving its onOpen callback. Do not bring the permission-filtered remote clinical CommandPalette search controller into a generic donor.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Retained implementation evidence

### src/components/ui/search-trigger.tsx

```tsx
import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
import {Search} from "lucide-react";
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);


/** Search button. Opens the single shell-owned palette. */
export function SearchTrigger({ onOpen, compact }: { onOpen: () => void; compact?: boolean }) {
  return compact ? (
    <button onClick={onOpen} aria-label="Search patients and pages" aria-haspopup="dialog" className="rounded-full p-1.5 hover:bg-secondary" data-testid="button-search-mobile"><Search className="h-5 w-5" strokeWidth={1.5} /></button>
  ) : (
    <button onClick={onOpen} aria-haspopup="dialog" aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"} className="group flex h-9 w-full items-center gap-2 rounded-full border border-sidebar-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--brand-orange))]/50" data-testid="button-search">
      <Search className="h-4 w-4" strokeWidth={1.6} /><span className="flex-1 text-left">Search</span>
      <kbd className="rounded border border-border bg-secondary px-1.5 font-mono text-[10px] text-muted-foreground">{isMac ? "\u2318" : "Ctrl"} K</kbd>
    </button>
  );
}
```

## Representative source composition

- artifacts/mahalo-care/src/components/shell.tsx:149

```tsx
      {!emergencyOf(user) && <LocationContextSwitcher user={user} />}
      <div className="mx-3 mb-3"><SearchTrigger onOpen={openSearch} /></div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Primary">
        {NAV.filter((n) => !n.perms || can(user, ...n.perms)).map((n) => (
          <Link
            key={n.href}
```

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/search-trigger.tsx`: SearchTrigger. SHA-256: 38755906ae5efafe865830e7f763c14a38ab476720ddb8bb43a74eebaa66685a.

One family story: `src/preview/demos/search-trigger.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
