# Brand identity

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/brand.tsx:1-21`.
- Export set: `Logo`, `Mark`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 8 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/auth-frame.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/clinical-profile.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/records.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/session-lock.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/shell.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: local source only.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Port the recorded implementation and original public API. Read the full implementation, consumers and CSS at the start of this chunk; do not invent replacements from the family name.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Retained implementation evidence

### src/components/ui/brand-identity.tsx

```tsx
const BASE = import.meta.env.BASE_URL;

/** Approved artwork only; preserve aspect ratio and the 140px minimum lockup width. */
export function Logo({ light, height = 28 }: { light?: boolean; height?: number }) {
  return (
    <img
      src={`${BASE}brand/${light ? "mahalo-care-white.svg" : "mahalo-care-color.svg"}`}
      alt="Mahalo Care"
      style={{ height: Math.max(height, 28), width: "auto" }}
      className="block select-none"
      draggable={false}
      data-testid="img-logo"
    />
  );
}

export function Mark({ light, size = 28 }: { light?: boolean; size?: number }) {
  const dimension = Math.max(size, 24);
  return <img src={`${BASE}brand/${light ? "mahalo-mark-white.svg" : "mahalo-mark-color.svg"}`} alt="" aria-hidden style={{ width: dimension, height: dimension }} className="block object-contain" draggable={false} />;
}
```

## Representative source composition

- artifacts/mahalo-care/src/components/auth-frame.tsx:18

```tsx
        <div className="rise relative w-full max-w-[420px]">
          <div className="mb-8"><Logo height={30} /></div>
          <div className="overflow-hidden rounded-2xl border border-card-border bg-card shadow-[var(--shadow-md)]">
            <div className="h-[3px] brand-rule" />
            <div className="p-7">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{eyebrow}</div>
```


Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/brand-identity.tsx`: Logo, Mark. SHA-256: 72d334541c413ac030fa8d00e06a53ddff175388ebea699a1540ed9ea959b166.

One family story: `src/preview/demos/brand-identity.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
