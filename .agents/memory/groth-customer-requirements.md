---
name: Groth customer requirements
description: Customer-stated service priorities, operating model and EHR dependencies for Groth.
---

Groth's requested initial service lines are RTM for musculoskeletal pain/spine, RPM for hypertension, and CCM for pain plus another chronic condition such as hypertension, diabetes or CKD. The customer identifies RTM as Groth's core line; do not let generic RPM/CCM examples substitute for RTM in customer demonstrations.

Groth understands the offering is platform-only, without Mahalo-provided clinical support. Do not represent software roles or sample staff as employed or outsourced Mahalo clinical teams.

The BHI/APCM expansion is intended for Groth plus future primary-care practices,
includes both general BHI and CoCM, and uses Traditional Medicare as the initial
policy baseline. These scope choices are not confirmation of staffing, primary-care
responsibility or payer approval.

**Why:** The customer explicitly selected this operating model for the expansion.

APCM should be an optional choice for Groth, which can enable or disable it.
APCM-only verification requirements should not prevent otherwise eligible
standalone-program billing.

**Why:** The customer requested this operating choice rather than making APCM a
prerequisite for the practice's other billing.

Patients travel between clinical sites. Groth wants one stable home location for billing, not a new patient chart at every site. Whether this means one common home for all patients or a fixed home per patient remains unconfirmed. Do not conflate billing home, visit site and staff access.

Groth uses OmniMD and reports API access requires a vendor-specific connection. Do not assume its available API is FHIR, that a live connector exists, or that generating a PDF automatically files it into the EHR.

As reported on 17 November 2026, Groth sees 9,000–10,000 unique patients monthly, with 600 RPM and 350 CCM enrollments at a legacy vendor. Enrollment overlap is unknown. Its stated payer mix was 33% “MDC” and an additional 25% commercial; the meaning of “MDC” has not been confirmed.

**Why:** The customer supplied these requirements to shape its demo and deployment, rather than a generic multi-program presentation.

**How to apply:** Prioritize three clinically coherent, database-backed journeys covering initiation, patient/staff views, plans, notes, time and billing. Keep pricing, staffing claims, clinical/payer approval, actual EHR integration and migration readiness distinct from implemented software capabilities.
