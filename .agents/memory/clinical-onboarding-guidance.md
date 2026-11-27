---
name: Clinical onboarding guidance
description: The owner's intended audience and operating principle for practice setup and user guidance.
---
Write the user guide for someone unfamiliar with the system who starts with no patient data: every patient must be registered/imported and then enrolled. Document everything that comes out of the box.

**Why:** The owner said, “The idea is clinician etc does least amount of work to manage patients not the system.”

**How to apply:** Separate one-time administrator/operator setup from daily clinical care. Explain what is automated versus what requires a clinical decision, consent or signature. An empty-practice documentation scenario is not permission to clear an existing database.

Shipped clinical templates are documentation starters, not practice approval or attestations of patient care. Review and activate the reusable content once at the practice level; retain the specific version whenever it starts a patient draft.

**Why:** The goal is less documentation work per patient, not default prescriptions, findings, or claims that a clinician completed an action. Existing patients must benefit without re-enrollment or changes to signed history.

**How to apply:** Keep prescribing decisions, reconciliation dates, completed care, and patient-specific findings out of starter content. Preview additions and preserve existing chart data and clinician-entered text.

Keep the customer-facing sandbox limited to the curated demo practice, without
extra rehearsal charts. Preserve protected signed history when retiring extras.

**Why:** The owner asked to remove “synthetic junk” and keep the customer sandbox
“pristine,” then chose to keep curated demo patients and retire the extra charts.

**How to apply:** Do not introduce new rehearsal patients into customer-facing
production. Use isolated development or rollback fixtures for write-heavy
verification. Do not erase genuine curated demo work, audit evidence or signed
history merely to make the lists look clean.
