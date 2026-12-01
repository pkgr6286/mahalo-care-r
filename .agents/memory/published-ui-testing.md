---
name: Published UI test environment
description: Preventing a restarted test browser from silently switching published testing to Preview.
---

After a test-browser notebook reset or new context, verify the address-bar hostname before interpreting patient visibility. Use absolute URLs for the currently authorized target.

**Why:** A restarted browser context opened Preview during a published UI walkthrough. Its separate roster looked like lost published patients; an administrator check on the published hostname confirmed the records remained intact.

**How to apply:** Confirm hostname, practice, actor and filters after browser/session recovery. A missing chart in another environment or role scope is not evidence of deletion. Never recreate charts until the original target has been checked.
