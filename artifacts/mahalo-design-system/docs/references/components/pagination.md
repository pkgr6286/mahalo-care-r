# Pagination and progressive lists

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/list-tools.tsx:1-76`.
- Export set: `Pager`, `PagedList`, `usePaged`, `ShowMore`, `useShowMore`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 10 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/operations-admin.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/rules/rules-manager.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/admin.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/billing.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/pages/devices.tsx`.

## Dependencies and boundaries
- Families: buttons.
- Source import specifiers: `react`, `lucide-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Port the recorded implementation and original public API. Read the full implementation, consumers and CSS at the start of this chunk; do not invent replacements from the family name.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Retained implementation evidence

### src/components/ui/pagination.tsx

```tsx
import {useEffect,useMemo,useState,type ReactNode} from "react";
import {ChevronDown,ChevronLeft,ChevronRight,SlidersHorizontal} from "lucide-react";
import {cn} from "../../lib/utils";
/** Client-side pagination over an already-loaded list. Resets to page 1 when the list identity/length changes. */
export function usePaged<T>(items: T[], pageSize = 20) {
  const [page, setPage] = useState(1);
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => { setPage(1); }, [total]);
  const current = Math.min(page, pages);
  const slice = useMemo(() => items.slice((current - 1) * pageSize, current * pageSize), [items, current, pageSize]);
  return { page: current, pages, total, pageSize, slice, setPage };
}


export function Pager({ page, pages, total, pageSize, setPage, noun = "items", className, testid = "pager" }: { page: number; pages: number; total: number; pageSize: number; setPage: (p: number) => void; noun?: string; className?: string; testid?: string }) {
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className={cn("flex items-center justify-between gap-3 border-t border-border px-4 py-2 text-xs text-muted-foreground", className)} data-testid={testid}>
      <span className="tnum">{from}–{to} of {total} {noun}</span>
      <div className="flex items-center gap-1">
        <button type="button" className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-input bg-card transition-colors hover:bg-muted disabled:opacity-40" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page" data-testid={`${testid}-prev`}><ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} /></button>
        <span className="tnum min-w-[3.5rem] text-center">{page} / {pages}</span>
        <button type="button" className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-input bg-card transition-colors hover:bg-muted disabled:opacity-40" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page" data-testid={`${testid}-next`}><ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} /></button>
      </div>
    </div>
  );
}


/** Progressive "show more" for feeds where paging feels wrong (timelines, activity). */
export function useShowMore<T>(items: T[], step = 15) {
  const [n, setN] = useState(step);
  useEffect(() => { setN(step); }, [items.length, step]);
  return { visible: items.slice(0, n), hasMore: items.length > n, remaining: Math.max(0, items.length - n), more: () => setN((x) => x + step) };
}


export function ShowMore({ hasMore, remaining, more, noun = "more", testid = "button-show-more" }: { hasMore: boolean; remaining: number; more: () => void; noun?: string; testid?: string }) {
  if (!hasMore) return null;
  return (
    <button type="button" onClick={more} className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground" data-testid={testid}>
      <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />Show {Math.min(remaining, 15)} {noun} <span className="tnum text-muted-foreground/70">({remaining} remaining)</span>
    </button>
  );
}


/** Render-prop paginated list; safe to drop into conditional branches. */
export function PagedList<T>({ items, pageSize = 20, noun, render, testid, pagerClassName }: { items: T[]; pageSize?: number; noun?: string; render: (item: T) => ReactNode; testid?: string; pagerClassName?: string }) {
  const pg = usePaged(items, pageSize);
  return <>{pg.slice.map(render)}<Pager {...pg} noun={noun} testid={testid} className={pagerClassName} /></>;
}
```

## Representative source composition

- artifacts/mahalo-care/src/components/operations-admin.tsx:118

```tsx
        <ul aria-live="polite">
          <PagedList items={jobs} pageSize={10} noun="jobs" testid="pager-jobs" render={(j) => {
            const failed = j.status.toLowerCase() === "failed";
            const summary = typeof j.result?.message === "string" ? j.result.message : Object.entries(j.result ?? {}).filter(([, v]) => typeof v === "number").map(([k, v]) => `${k} ${v}`).join(" · ");
            return (
              <li key={j.id} className="border-b border-border px-4 py-2.5" data-testid={`row-job-${j.id}`}>
```
- artifacts/mahalo-care/src/components/rules/rules-manager.tsx:65

```tsx
        <ul className="rise overflow-hidden rounded-xl border border-card-border bg-card" aria-label="Clinical rules">
          <PagedList items={list} pageSize={20} noun="rules" testid="pager-rules" render={({ r, rule }) => (
            <li key={r.id} className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-b-0 sm:flex-row sm:items-center" data-testid={`row-rules-${r.id}`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium">{r.title}<Pill tone="neutral">{kindLabel(rule.rule.kind)}</Pill><ProgramTag p={r.program} />{r.severity && <Pill tone={toneFor(r.severity)}>{r.severity}</Pill>}<StatusPill value={r.status} />{rule.aliases.length > 0 && <Pill tone="amber">legacy fields</Pill>}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{describeRule(rule.rule)}</div>
```

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/pagination.tsx`: usePaged, Pager, useShowMore, ShowMore, PagedList. SHA-256: be8d5df019587a9b9b82bdf30706e7cdd282ac07b3f8d591b87c903eee85b899.

One family story: `src/preview/demos/pagination.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
