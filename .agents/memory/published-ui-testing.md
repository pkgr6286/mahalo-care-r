---
name: Published UI test environment
description: Preserve environment, elapsed-time and file-validity evidence during UI-only clinical testing.
---

After a test-browser notebook reset or new context, verify the address-bar hostname before interpreting patient visibility. Use absolute URLs for the currently authorized target.

**Why:** A restarted browser context opened Preview during a published UI walkthrough. Its separate roster looked like lost published patients; an administrator check on the published hostname confirmed the records remained intact.

**How to apply:** Confirm hostname, practice, actor and filters after browser/session recovery. A missing chart in another environment or role scope is not evidence of deletion. Never recreate charts until the original target has been checked.

UI acceptance is not proof that test evidence is truthful. Use measured elapsed
timers for actual synthetic chart review; do not invent historical manual
intervals to make totals increase.

**Why:** A browser verification reported an arbitrary manual interval as a pass
even though no work had been measured during it. That can pollute progress and
mislead billing comparisons.

**How to apply:** Review fixture timestamps and credential buckets against the
claimed activity. Void erroneous owned time through the normal UI, with an
honest reason and retained history. Refresh a read-only billing preview after
the latest correction before comparing it with current progress.

A supporting-file test needs a genuinely parseable PDF, not just PDF header and
end-marker bytes.

**Why:** A short synthetic file passed lightweight envelope checks, but those
checks alone did not prove that the downloaded file could render.

**How to apply:** Upload a known-valid fictional PDF through the chooser, follow
quarantine/review/release/download, and confirm the downloaded file with a PDF
parser or rendered page. Demo release is not malware scanning or clinical
approval.
