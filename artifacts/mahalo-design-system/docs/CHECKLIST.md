# Application coverage and acceptance checklist

Build a table: Route / role / viewport / states / components replaced / behavior checked / evidence / unresolved gap.

- [ ] All routes and role-specific navigation; deep links and not-found/access-denied screens.
- [ ] Desktop/tablet/phone shell, selected nav, mobile menu, account controls, search and keyboard shortcuts.
- [ ] Typography, actual loaded fonts, source semantic colors, spacing, radius, borders, shadows and density.
- [ ] Every button variant, icon-only label, disabled/loading state and destructive confirmation.
- [ ] Native and compound inputs, selects, date pickers, validation hints/errors, required/read-only/disabled states.
- [ ] Forms keep registration, validation, focus, submit callbacks, in-progress input and successful-save feedback.
- [ ] Dialogs/sheets/drawers/menus/tooltips: closed initially, keyboard/focus, dismissal and return focus.
- [ ] Lists/tables: long content, selection, sort/filter/search, empty/loading/error states, bulk actions, paging and horizontal overflow.
- [ ] Tabs, cards, stats, badges, disclosures and key/value summaries use their actual API.
- [ ] Charts retain real units, gaps and labels; statuses are not color-only; no invented production metrics.
- [ ] Toast provider and theme behavior match the selected implementation; avoid duplicate notification systems.
- [ ] Remaining feature-specific UIs, settings, onboarding, uploads, messages and account screens.
- [ ] Existing sign-in/permissions/payment/data-saving flows remain functional and unchanged in meaning.
- [ ] Real values persist and reappear after navigation/reload where expected.
- [ ] Reduced motion, keyboard-only use, focus visibility, contrast, zoom and 390/768/wide layouts.
- [ ] Hardcoded old styling and local duplicate components audited; only truly unused presentation code removed.
- [ ] Target build/type checks pass; console/runtime errors checked; screenshots reviewed.
- [ ] No copied source users, account examples, credentials, patient data, co-branding or backend controllers.
- [ ] Finish report lists actual covered routes/states, checks, intentional adapters and unverified gaps.
