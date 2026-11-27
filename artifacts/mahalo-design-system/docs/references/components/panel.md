# Panel

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/kit.tsx:1-500`.
- Export set: `Panel`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 21 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/admin/config-transfer.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ai/ai-review-metrics.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/attachments/patient-attachments.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/caregiver-access.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/careplan-editor.tsx`.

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

### src/components/ui/panel.tsx

```tsx
import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
export function Panel({ title, sub, action, children, className, bodyClass }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={cn("rise rounded-2xl border border-card-border bg-card shadow-[var(--shadow-sm)]", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-[17px] leading-tight text-foreground">{title}</h2>
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={cn("px-5 py-4", bodyClass)}>{children}</div>
    </section>
  );
}
```

## Representative source composition

- artifacts/mahalo-care/src/components/admin/config-transfer.tsx:21

```tsx
  return (
    <Panel title="Configuration backup" sub="Reference records and versioned policies">
      <a href="/api/exports/configuration" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-input px-3.5 text-sm font-medium hover:bg-muted" data-testid="link-export-config"><Download className="h-4 w-4" strokeWidth={1.6} />Export backup</a>
      <p className="mt-2 text-[11px] text-muted-foreground">Includes references and versioned policies (with bundled baselines) and a SHA-256 checksum. No secrets, accounts or patient data. The checksum detects accidental changes; it does not prove who made the file.</p>
      <Field label="Import backup JSON" className="mt-4"><textarea className={inputCls + " h-32 py-2 font-mono text-xs"} value={json} onChange={(e) => { setJson(e.target.value); setParseErr(null); }} data-testid="input-import-json" /></Field>
      {parseErr && <p role="alert" className="mt-1 text-xs text-destructive">{parseErr}</p>}
```
- artifacts/mahalo-care/src/components/ai/ai-review-metrics.tsx:12

```tsx
  return (
    <Panel className="lg:col-span-2" title={<span className="flex items-center gap-2"><Sparkles className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />AI draft review</span>} sub={m ? "Drafts created since " + fmtDate(m.since) + " · " + m.scope : "Drafts created in the last 30 days"}>
      {q.isLoading ? <SkeletonRows rows={3} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : m ? (
        <div className="space-y-4" data-testid="panel-ai-metrics">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            <Stat k="Drafts" v={m.total} d={m.pending + " pending · " + m.accepted + " accepted · " + m.rejected + " rejected"} />
```

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/panel.tsx`: Panel. SHA-256: 4271ea96d27066f2042e66aa290b859ea2809be1f1d05ad961878523ac23e753.

One family story: `src/preview/demos/panel.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
