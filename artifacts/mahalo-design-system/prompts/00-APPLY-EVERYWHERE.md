# Master prompt — apply the complete system to an existing app

Apply the uploaded Mahalo Care Design System end to end to this existing application. This is an implementation request, not just an audit or palette change. Preserve all existing product functionality, content, routes, API contracts, data, authentication, authorization, integrations and analytics.

Locate the extracted donor folder. Read START-HERE.md, docs/AGENTS.md, docs/consuming-web.md, docs/migrating-web.md, docs/PATTERNS.md, docs/RIGHTS-AND-LIMITS.md and docs/references/component-inventory.md. Inspect the real component source, live examples and per-family contracts. The source product UI is the authority; do not invent a similar-looking theme.

First inventory the target's framework, package manager, routes, roles, shared controls, layouts, forms, tables, charts, overlays and loading/empty/error/disabled states. Record existing check failures. Make a route/role/state coverage matrix using the donor CHECKLIST.md. If a major framework/library replacement or any data/auth/payment behavior change is necessary, explain that consequence and obtain approval before doing it. Do not silently replace the application with the donor documentation site.

For a compatible React 19/Tailwind 4 app, integrate the actual package and real public/brand assets, import its global stylesheet once, deduplicate React for local links and verify font loading. Use the shipped Btn, Field/inputCls, Panel, PageHeader, Stat, Pill and related product-kit APIs for the familiar product experience. Use the retained Radix/other primitives when their specific behavior is required. Keep shared imports as one source of truth, not copied lookalikes on every page.

Apply shell, navigation, responsive structure, main width, page hierarchy, cards, density, controls, forms, filters, tables, badges, menus, dialogs, notifications, icons and feature-specific screens. Preserve the target's real handlers and form validation. Connect presentation to its actual backend; never replace working data flows with example fixtures.

Keep the charcoal pill-shaped product primary action and its orange inset rule; do not turn all controls orange. Retain genuine fonts and marks. Use restrained Lucide outlines. Preserve semantic warning/destructive/status distinctions. No decorative gradients, invented lockups or unrelated illustrations.

The original .dark mode is light-compatible, not a designed dark theme. Preserve that honesty. Source product Tabs and a few legacy labels have documented limitations; choose appropriate accessible primitives or explicitly documented adapters. Keep the target domain's language; do not copy patient-search labels, care-program claims, demo accounts, customers or clinical workflows.

Continue across every reachable route and role, including settings, account screens, secondary dialogs, loading/empty/error and mobile states. Audit hardcoded old styles and duplicates; delete only presentation code proven unused after equivalent behavior exists.

For other frameworks, follow prompts/05-OTHER-FRAMEWORKS.md and implement a faithful native/framework adapter without a silent rewrite.

Verify build/types, actual loaded fonts/computed theme values, keyboard/focus/disabled/validation behavior, source-appropriate theme handling, responsive 390/768/wide views and relevant stateful flows. Use proportionate testing; changed sign-in/payment/data-saving behavior needs appropriate end-to-end confirmation. Inspect screenshots, logs and real interactions, not just a successful compile.

Return a concise coverage report: completed routes/roles/states, actual checks and evidence, intentional adapters, remaining gaps and anything unverified. Do not call a token-only recolor or a single restyled landing page complete. Do not publish, migrate databases or change secrets unless separately requested.
