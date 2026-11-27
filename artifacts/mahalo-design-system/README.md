# Mahalo Care Design System

**Status: five-family fidelity pilot. Not yet the complete reusable bundle.**

A separate, source-backed design-system artifact extracted from the current
Mahalo Care product. The care app and its data have not been changed or migrated.

## Available now

- 32 observed color roles in both source modes. The product's `.dark` mode
  intentionally repeats its light theme; this is documented, not hidden.
- Actual Noto Sans Mahalo and Victor Serif Smooth assets, embedded into the
  generated stylesheet for portability.
- Genuine sanitized Mahalo Care lockups and marks; no customer-specific artwork.
- Five source-ported families with interactive stories: Buttons, Form fields,
  Badges, Feedback states and Radix Dialog.
- An inventory of 68 source families, 63 still pending approval/continuation,
  with per-family source contracts and an ordered chunk plan.

## Review before continuation

Open the design-system preview, inspect the five pilot families and approve
source fidelity. Later chunks, full composition coverage, prompt pack, final
dependency-independent archive and workspace-template save follow approval.
Do not call the pilot complete or use the stock scaffold consumption guides as
proof that pending component paths already exist.

## Local commands

```sh
pnpm install
pnpm tokens
pnpm typecheck
pnpm build
pnpm dev
```

Managed preview supplies its own `PORT` and `BASE_PATH`; standalone defaults are
5173 and `/`. No API, database, secret or authentication setup is needed.

## Maintenance

Read `docs/AGENTS.md`, `docs/references/runtime-contract.md` and the relevant
family contract before editing. Change `tokens.json`, the theme template or
product-runtime source, never generated CSS or generated token objects.
