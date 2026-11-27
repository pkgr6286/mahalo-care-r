# Mahalo Care Design System

The approved product interface, extracted from actual source code—not a marketing-site imitation.

## Start here

1. Open **public/handbook.html** for the illustrated, offline-readable guide, or run the living component browser.
2. Upload this entire package to the destination Replit project. Paste **prompts/00-APPLY-EVERYWHERE.md** into that project's Agent.
3. Agent should audit the existing app, apply the system to every reachable screen and state, and verify behavior—not replace the app with this reference browser.

## Included

- **68 source-backed component families / 69 modules**, with one lazy-loaded family story each.
- The 15 product-kit families are the primary visual authority; 53 source-shipped primitive families retain their original APIs and are explicitly distinguished.
- **32 core color roles in both source modes**, genuine Mahalo logos, four font files, embedded portable fonts, typography, spacing, density, motion and responsive patterns.
- Source provenance, complete per-family implementation contracts, export inventory, hashes and documented import/type adaptations.
- Six copy/paste prompts, adoption and migration instructions, application coverage and acceptance criteria.
- A standalone package: no care-app API, customer-specific Groth assets, patient records, credentials or backend dependencies.

## Run the reference

    pnpm install --ignore-workspace
    pnpm tokens
    pnpm typecheck
    pnpm build
    pnpm dev

Node 22.16+ or 24+; pnpm 10+. The default standalone URL uses port 5173 and base /. PORT and BASE_PATH may override these for managed previews. No environment secrets are required.

## What to give another Agent

Keep the whole folder together. Read docs/AGENTS.md, docs/consuming-web.md, docs/PATTERNS.md and prompts/00-APPLY-EVERYWHERE.md. The React entrypoints are JSX/TypeScript source, not precompiled CommonJS; the consumer needs a compatible web bundler.

## Important fidelity facts

- Product primary action **Btn** is charcoal with an orange inset rule. It is not the orange auxiliary **Button** primitive.
- The original .dark theme repeats the light colors. This package does not pretend a real dark theme exists.
- Canonical artwork colors differ slightly from the observed UI HSL approximations. Both are retained and explained.
- The source product Tabs helper does not implement full ARIA keyboard tabs. Radix primitive-tabs is available for that behavior.
- React 19 + Tailwind 4 web is the verified implementation. Native mobile, Vue, Angular, older React and slide/PDF outputs need explicit adapters and their own verification.
- Mahalo identity and font usage remain subject to the owner's rights. This package grants no independent font resale license or endorsement.

See docs/VERIFICATION.md for measured verification, and docs/RIGHTS-AND-LIMITS.md for boundaries. The original care app has not been migrated.
