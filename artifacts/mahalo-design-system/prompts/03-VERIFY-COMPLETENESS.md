# Verification prompt — detect partial adoption and regressions

Audit the completed Mahalo restyle against the uploaded donor and its CHECKLIST.md. Do not assume prior completion claims are correct.

Enumerate reachable routes, roles and states and compare them with the implementation report. Locate remaining old fonts/colors/radii/shadows/icons, duplicate local controls, inconsistent primary actions, missing providers, broken asset/base paths, theme errors and unstyled secondary screens.

Run available type/build checks. Confirm real font loading, resolved theme variables and genuine marks. Exercise navigation, keyboard/focus, dialogs, disabled/loading controls, form validation, notifications, filters/sorting/pagination, long content and phone/tablet/desktop overflow. Verify changed data-saving flows retain real state after navigation/reload. Use appropriate browser testing for materially changed sign-in/payment/data-loss-sensitive flows.

Check source fidelity without pretending inherited limitations are accessibility compliance or an actual dark theme. Never create test data in production without specific approval; use development or isolated fixtures and clean up only your own verified test records.

Report exact defects and coverage. Fix presentation and behavior regressions within the requested scope, preserving APIs/auth/data. Show actual evidence and state what remains unverified; do not certify the entire app from a build or screenshot alone.
