---
name: Clinical follow-up lifecycle
description: Completing source-owned staff work without rewriting clinical history or claiming recovery.
---
An immutable clinical observation must have an append-only, linked outcome path
for completing the staff action it created. Completing an action does not mean
the patient's condition improved.

**Why:** Disabling generic task completion while keeping the source immutable
can strand legitimate work. Continued nonresponse can require a new action even
after the previous action was actually performed.

**How to apply:** Preserve the originating review, actual completion actor/time
and linked outcome. An unassessed attempt leaves work open; continued
nonresponse closes the performed action and creates its next owned follow-up.
Keep consultant decisions and safety acknowledgement separate from ordinary
treatment-response completion.

Retained staff follow-up may finish after a clinical episode ends, but that
operational completion must not establish billable care in the ended episode.

**Why:** Discharge does not itself finish pending handoffs or clinical review.

**How to apply:** Permit the explicit linked follow-up and retain its true date;
exclude post-episode work from that episode's service evidence.
