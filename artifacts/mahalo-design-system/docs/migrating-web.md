# End-to-end restyling without breaking the application

1. Read START-HERE and the source catalog. Inventory every reachable route, role, responsive shell, feature, modal, menu, form, validation branch, table, chart, loading/error/empty state and notification.
2. Record what must not change: routes, auth, permissions, APIs, payloads, identifiers, schemas, persistence, workflow states and existing content.
3. Establish a reversible checkpoint. Run current build/type checks so pre-existing failures are distinguishable.
4. Integrate tokens, fonts, brand assets and the shared component package. Check real computed styles and font loading; do not merely add a palette file.
5. Adapt the target shell first: navigation, selected state, main width, responsive menu, page hierarchy and global density. The source care shell's permission/session logic does not belong in this package.
6. Replace shared local presentational controls with actual package imports. Preserve callback signatures, form registration, loading/disabled states, focus and keyboard behavior. Maintain thin app adapters for its router, validation, upload and domain-specific semantics.
7. Continue through every route and role, not only the landing page. Use the route/state matrix in CHECKLIST.md. Keep a feature's data handling intact while replacing its presentation.
8. Inspect hardcoded colors, fonts, radii, shadows, duplicated button classes, icon styles and stale library components. Map meaningful semantic differences; do not flatten warning/destructive/status meaning to orange.
9. Check 390 px, 768 px and wide desktop layouts, overflowing tables, long labels and zoom. Keep actual content and role-specific actions visible.
10. Verify changed interactions, validation errors, dialog focus return, disabled controls, notifications, sorting/filtering/pagination and persistence. Critically verify sign-in, payment and data-saving paths with appropriate browser testing when changed.
11. Remove only now-unused presentation duplicates. Never delete a local component until its required behaviors are covered by the imported library or an explicit adapter.
12. Report completed routes/states, measured checks and remaining gaps honestly. Never call a token-only recolor an end-to-end migration.

No migration of the original Mahalo Care app is authorized by the creation or approval of this donor.
