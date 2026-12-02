---
name: Generated API date boundaries
description: Preventing committed-but-rejected clinical saves and silent date coercion.
---
Validate the actual JSON wire response within the write transaction, not merely
the in-memory ORM object after committing.

**Why:** ORM timestamps can be Date objects while generated validators expect
strings, so a successful database write can otherwise return a validation error
and leave users unsure whether retrying would duplicate their work. Date
coercion also converts null to the Unix epoch instead of rejecting it.

**How to apply:** Preserve date-only values separately from timezone-bearing
instants. Check required raw values before coercion, validate calendar reality,
serialize dates to JSON before response validation and exercise a reload after
a browser save. Reject an invalid projection before the transaction commits.
