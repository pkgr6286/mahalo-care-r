---
name: Billing safety and clinical review
description: Why safety upgrades must preserve reviewed policy history and require explicit clinical evidence.
---

Apply cross-cutting billing safety checks without rewriting reviewed policy bodies,
signed clinical documents or previously approved billing decisions. Older,
unapproved frozen evidence must be explicitly reopened and recalculated when it
cannot prove the current safety checks.

**Why:** A policy approval and a clinical signature are historical human decisions,
not permissions to silently replace their content when correcting software.
Preserving that history must not let an old candidate bypass a corrected safety
gate at approval.

**How to apply:** Check both calculation and approval, including bulk decisions
and rolling periods that cross calendar months. Treat synthetic test fixtures as
test fixtures, not evidence of a clinician's decision about an existing case.

Clinical eligibility needs a clinician's expected-duration and patient-specific
risk review, including a documented initiating visit or applicable exception.
Do not equate expected duration with elapsed time since diagnosis, or fabricate
reviewed eligibility to make a demo billable.

**Why:** Diagnosis counts and complete-looking templates alone do not establish
care-management eligibility.

**How to apply:** Preserve the clinician's choices, keep missing evidence visibly
blocked, and distinguish documentation checks from clinical/payer approval.

Do not block recording a safety concern merely because staffed routing is
unconfigured. Preserve it as urgent and explicitly unassigned, with an actual
clinician claim/acknowledgement required before ownership is assumed.

**Why:** Failing closed on billing eligibility is appropriate; rejecting the
clinical observation can hide a concern. A software queue assignment is not
clinical coverage, acknowledgement, contact or an emergency response.

**How to apply:** Keep staffing/coding approvals separate from clinical fact
capture. Unknown backup coverage must remain visible and must not erase an
explicitly named incident recipient. A synthetic operational drill must not
be represented as approval for real services.

Separate the date care actually occurred from when its documentation was
entered or signed. Late documentation may support actual earlier care; later
care cannot establish eligibility in a past service month.

**Why:** Rejecting all late signatures would exclude legitimate documentation,
but using today's clock for historical assessments can incorrectly qualify care
that had not happened by the evaluated month-end.

**How to apply:** Use patient-local service provenance and episode bounds for
performed care, and a separate as-of check for documentation/signature
availability. Keep unknown-dated documentation non-qualifying instead of
inferring that its signature proves the service date.

Clinical service fingerprints must exclude billing-only locking/allocation
bookkeeping, while retaining the actual work interval, amount, author,
credential, clinical sources and eligibility context.

**Why:** Closing a period locks time. Hashing that bookkeeping as clinical
evidence makes a valid candidate invalidate itself before single or bulk
approval; reopening and recalculating repeats the failure.

**How to apply:** Keep calculation, close and approval in lifecycle regressions,
including CoCM base/add-on batches. A real clinical change must still require
recalculation; removing bookkeeping must not weaken eligibility revalidation.

Keep shared clinical/safety capability evidence separate from APCM-specific
capability profiles and their approval lifecycle.

**Why:** Preparing an optional APCM draft must not supersede BHI's reviewed
staffing evidence or change an existing safety route.

**How to apply:** Clinical routing and standalone BHI use the shared clinical
profile. APCM needs its own current reviewed capability and approval in addition
to shared safety, professional scope and patient-level primary-care evidence.

Optional APCM must not add blanket review gates to Groth's other independently
qualifying programs. Preserve explicit policy restrictions and deliberate
patient-month payment choices rather than silently converting them.

**Why:** The customer wants all other programs available to Groth, not
conditional on APCM adoption. Removing unnecessary gates must not rewrite a
reviewer's actual restriction or approve duplicate reimbursement.

**How to apply:** Separate absent evidence for an additional compatibility
restriction from an affirmative prohibition. A behavioral-only payment choice
must not disable unrelated primary-program eligibility; a retained APCM choice
needs an explicit, audited change before standalone billing resumes.
