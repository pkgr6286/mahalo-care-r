# Source-traced application patterns

Source commit: 4bdb149b8455f39b34d886c1ea398834430d71f5. Original paths below identify provenance; the donor builds without them.

## Shell and navigation

Source: components/shell.tsx:139–217. Sidebar width 248 px; logo region height 72 px; warm sidebar, thin right border; workspace switcher is a bordered rounded-xl inset card. Navigation rows combine restrained 17 px outline icons with labels; the active item has a 3 px orange left marker. Account controls are secondary in the footer.

Main content uses width 100%, max-width 1320 px, px-4/py-6 on phone and md:px-10/md:py-10. Below md (768 px), sidebar navigation becomes an overlay and the phone top bar is h-14 (56 px). The 28 px synthetic-data ribbon is environment disclosure, not mandatory visual branding.

The source's auth, site-role resolution, sessions, locks, account and organization data stay in the target app. Do not copy the source shell controller.

## Page hierarchy and information density

Source: components/kit.tsx:81–147. PageHeader: 30 px title to 36 px at md, 1.1 line height; 11 px uppercase eyebrow with 0.16 em tracking and a tiny orange dot. Supporting text is 14 px with constrained measure. Actions wrap and move from stacked to horizontal at md.

Panel: 16 px corner radius; thin card border and source small shadow; optional bordered header px-5/py-3.5; serif 17 px heading; body px-5/py-4. Stat: 16 px corners, 16 px padding, 30 px tabular metric. Large values are not colored merely for decoration.

## Worklists, filters and bulk actions

Source: components/worklist/worklist-table.tsx:31–73 and worklist-filters.tsx. Search and filters live above the table; contextual bulk actions should appear for the target's real selected items. Source table has min-width 860 px inside local overflow-x-auto, not a squeezed phone layout. Header labels are 10.5 px uppercase, 0.1 em tracking. Row metadata is quieter than the primary label; state is text plus color.

Source CSS .wl-cell: comfortable 0.7 rem vertical padding and 13.5 px type; compact 0.3 rem and 12.5 px. Density is a data-density attribute, not a separate component tree. Keep selection/expansion keyboard labels, sorting/filtering/paging state and permissions.

## Main work plus evidence

Source: pages/patient-detail.tsx:506 and related two-column sections. Use min-w-0 with minmax(0,1.6fr)/minmax(0,1fr) at lg, gap 20 px, single column below. This is an information hierarchy, not authorization to copy patient records or clinical behavior.

Use AdvancedDetails for technical/audit material. Keep the meaningful summary and next action in primary reading order. Explain scope before an irreversible or data-writing action.

## Sign-in frame

Source: pages/login.tsx. Genuine brand artwork, serif-led introduction and a restrained form card use the same tokens. Keep the destination's real identity provider, error states, recovery links, password policies and redirect handling. Never copy sample accounts, passwords or source login logic.

## Charts and motion

Source chart.tsx is a retained Recharts presentation primitive, not an analytics engine. Preserve real units, gaps, time ranges, accessible descriptions and semantic series colors. Source CSS supplies restrained rise/fade/sheet/lift and a reduced-motion override; do not add decorative animation to every element.

The live applied examples are neutral, explicitly illustrative compositions. Their minor example-only size changes are labeled. They do not claim to be production routes.
