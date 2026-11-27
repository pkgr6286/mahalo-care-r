# Page header

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/kit.tsx:1-500`.
- Export set: `PageHeader`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 14 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/worklist/page-bits.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/account.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/admin.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/billing.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/devices.tsx`.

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

### src/components/ui/page-header.tsx

```tsx
import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
/* ---------- Layout ---------- */
export function PageHeader({ eyebrow, title, desc, actions }: { eyebrow?: string; title: string; desc?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="rise mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--brand-orange))]" />{eyebrow}</div>}
        <h1 className="text-[30px] leading-[1.1] text-foreground md:text-[36px]" data-testid="text-page-title">{title}</h1>
        {desc && <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted-foreground">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
```

## Representative source composition


- artifacts/mahalo-care/src/pages/account.tsx:22

```tsx
      {patient && <Link href="/patient" className="mb-5 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground" data-testid="link-back-patient"><ArrowLeft className="h-4 w-4" />Back to my care</Link>}
      <PageHeader eyebrow="Your account" title={patient ? "Sign-in and security" : "Account and sessions"} desc={patient ? "Only you can see this page. Changes here affect how you sign in, never your care record." : "Your own password and where you're signed in."} />
      <div className={patient ? "space-y-5" : "grid gap-5 lg:grid-cols-[1fr_1.15fr]"}>
        <div className="space-y-5">
          <Panel title="Profile">
            <div className="flex items-center gap-3">
```

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/page-header.tsx`: PageHeader. SHA-256: 5b6124caad69b237aecffd8bfc522f6b643a5b32e27d04ba09abd0428e78fe4b.

One family story: `src/preview/demos/page-header.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
