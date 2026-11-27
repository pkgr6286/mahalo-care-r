# Primitive: card

Status: **implemented** · Chunk: **3**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/ui/card.tsx:1-83`.
- Export set: retain the complete source module export set when this chunk is ported.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 1 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/pages/not-found.tsx`.

## Dependencies and boundaries
- Families: none beyond shared theme and cn utility.
- Source import specifiers: `react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Port the recorded implementation and original public API. Read the full implementation, consumers and CSS at the start of this chunk; do not invent replacements from the family name.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Retained implementation evidence

### src/components/ui/primitive-card.tsx

```tsx
import * as React from 'react';
import { cn } from '../../lib/utils';

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-xl border bg-card text-card-foreground shadow',
      className,
    )}
    {...props}
  />
));
Card.displayName = 'Card';

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col space-y-1.5 p-6', className)}
    {...props}
  />
));
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('font-semibold leading-none tracking-tight', className)}
    {...props}
  />
));
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
));
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
));
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex items-center p-6 pt-0', className)}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
};
```

## Representative source composition

No direct product consumer; this is a source-shipped auxiliary primitive, not the primary product visual authority.

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/primitive-card.tsx`: Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent. SHA-256: 30df3945837ff03de5c7c874b19fbee23055c5433f4394db6ac203c8f996fc75.

One family story: `src/preview/demos/primitive-card.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
