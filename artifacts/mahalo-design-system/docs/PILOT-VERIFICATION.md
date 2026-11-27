# Historical checkpoint

This report records the approved first-five-family pilot. It is superseded by
[`VERIFICATION.md`](VERIFICATION.md), which covers the completed 68-family catalog.

# Pilot verification

Verified by the main agent on 2026-11-27. The running care app was not modified or migrated.

- 42 source/catalog/token checks passed.
- All 32 core roles mapped to exact source HSL channels in both identical source modes.
- Five implementation bodies matched their source definitions; Dialog differed only in the cn import path.
- No application API client or source alias remains in the ported family modules.
- Family modules, stories and registered component pages agree: exactly five.
- Package typecheck and production build passed.
- 34 direct Chromium browser checks passed: real fonts, genuine logo loading, exact source variables, source-compatible .dark, enabled/disabled buttons, native controlled input state, labels, read-only/disabled fields, badges, error retry, loading/empty states, modal focus trap/Escape/Cancel/overlay dismissal/focus return, reduced motion, mobile navigation, five component pages and Overview without 390 px overflow.
- Desktop (1440 px) and phone (390 px) screenshots inspected. No browser runtime/resource errors in the successful pass.

## Scope limits

This validates the pilot, not the 63 pending families or a completed transferable donor. There is no claimed full WCAG certification, native component library, real dark theme, cross-framework migration, isolated clean-project install or completed workspace-template save.
No data/API writes were performed by the design-system preview or its checks. The browser check reports are generated output; the durable source references are retained under docs/references.
