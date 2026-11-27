# Customer sandbox rehearsal-chart retirement

## Approved scope

The owner chose to keep the curated demo patients and explicitly approved
retiring the two additional rehearsal charts, not physically deleting signed
history. This is not a practice reset and does not change program rules,
templates, staff, locations or clinical evidence.

Keep the 30-patient curated roster recorded by the existing prepared-practice
manifest, including Margaret Wilson and Barbara Anderson. The only permitted
targets are:

| Rehearsal case | MRN | Exact chart ID |
| --- | --- | --- |
| Synthetic RTMgy8azw8 | MC-MWY8AZX8 | b4ab1f12-5ebe-49f7-beac-2d26a5ac6dd6 |
| Synthetic RPMCCMccekhtv | MC-MWY8YBQU | 1473eb90-c7f3-4cb2-a833-c57db2dcf9af |

The action verifies all three identity fields against these approved targets.
It does not target arbitrary names containing “Synthetic,” other uncurated
patients, or existing validation/legacy history.

## What retirement does

In one database transaction under the existing clinical mutation lock:

1. Verify an administrator session, synthetic environment and prepared
   30-patient curated roster. Refuse a target that belongs to that roster,
   has changed identity or has unexpected linked account ownership.
2. Require the exact confirmation **RETIRE REHEARSAL CHARTS** and a current
   server-generated preview fingerprint. The client cannot submit other IDs.
3. Move approved charts to the existing `validation` dataset and mark inactive.
4. Classify their linked records and patient accounts as retained validation
   data. Signed records, committed time, billing evidence and document rows
   remain unchanged. Private PDF objects are not deleted or rewritten.
5. Disable the linked patient accounts and remove their login sessions.
   Revoke any linked caregiver access grants, retaining the grant history.
6. Append an audit event for each retired chart. Never alter prior audit events.

Clinical dataset boundaries remove linked records from patient/device/program
lists, clinical worklists, time/billing lists, reports and routine background
sweeps. Direct clinical chart access rejects nonclinical datasets; queued
patient-rule jobs also skip an inactive/nonclinical patient. Retirement does
not resolve clinical exceptions as if care occurred, sign notes, fabricate time,
change existing billing decisions, or make a historical claim disappear from
the database.

Running again is safe: already-retired targets produce zero further retirement
changes or retirement audit events. Missing targets are reported as absent.
There is no automatic startup cleanup, seed, migration or production data sync.

## Operator procedure after publication

Publishing the code makes the operation available; **publishing alone does not
perform retirement**.

1. Publish the approved code normally. No schema change, environment-variable
   change, development data copy or database reset is needed for this operation.
2. Sign in normally as the practice administrator.
3. Open **Admin → Operations → Simulator and demonstration tools**.
4. Find **Customer sandbox cleanup** and select **Review cleanup**.
5. Verify 30 curated patients will be kept and only the two exact rehearsal
   MRNs above are ready. Review retained-record/PDF/account counts. Stop if
   there is any blocker or the identities do not match the approval.
6. Type **RETIRE REHEARSAL CHARTS**, then select **Retire approved rehearsal
   charts** once. If the preview changed, refresh and review rather than bypassing
   the check.
7. Verify both targets show **Already retired** and no approved charts remain
   to retire. Refresh Patients, Programs, Devices and Worklists: the named
   curated cases should remain, while these two charts and their linked rows
   should be absent.
8. With authorized read-only production SQL, confirm both rows still exist as
   inactive validation charts, their signed/document history remains, and two
   retirement audit events exist. Do not use database-owner credentials or raw
   SQL writes to bypass the authenticated operation.

## Verification

- Full workspace type check and 174 server unit tests passed.
- The rollback-only database suite passed 31 checks: exact identity and curated
  roster protection; six disallowed roles; explicit confirmation; stale preview
  refusal; clinical list/direct-access isolation; portal account/session
  retirement; idempotence; unchanged records, document rows, prior audit history
  and nontarget patient rows.
- That suite is development-only and rolls back its entire transaction,
  including its temporary login-session fixture. If the development charts are
  already retired, it temporarily reclassifies only the two exact fixtures
  inside that uncommitted transaction, never making them visible to other
  sessions. Rollback restores the original retired state. It must not be run
  against production.
- The focused development browser pass **passed**: incorrect confirmation and
  Cancel sent no retirement request; one valid confirmation retired two charts,
  disabled two patient accounts and retained 68 records and nine PDFs.
- Before/after hashes matched for all 30 curated patients, their 5,254 records,
  1,966 documents and linked users. Target signed notes/plans, committed time
  and documents were unchanged. All 2,529 global document rows were unchanged,
  and all 36,297 pre-existing audit IDs remained.
- Patients, Programs, Devices and Worklists no longer displayed the targets;
  corresponding record APIs contained no target rows, and direct chart URLs
  returned 404. A normal Scoped nurse session resolving to a care-manager site
  role received 403 for both authenticated cleanup GET and CSRF-valid POST.
- The cleanup card was inspected at desktop and 390 px without overflow.
- **Production cleanup completed on 2026-11-27, after the owner confirmed
  publication.** A normal administrator session reviewed the exact two approved
  charts and submitted the confirmation once. The endpoint returned HTTP 200:
  two charts retired, two patient accounts disabled, 68 records retained.
- Production before/after read-only database hashes matched for all 30 curated
  patients, their 5,261 records, all 68 target records, the retained document
  evidence for all 2,529 document rows, and all 36,445 pre-existing audit rows.
  The audit comparison preserved the original PostgreSQL timestamp precision
  when defining its pre-operation boundary.
- Production now has 30 active clinical patients. Both approved targets remain
  present as inactive validation charts; their nine document rows remain, both
  patient accounts are inactive with zero sessions, and each chart has exactly
  one retirement audit event.
- Production Patients, Programs, Devices and Worklists no longer display the
  two rehearsal charts. Clinical list APIs exclude their linked records, direct
  chart APIs return 404, and the cleanup preview reports both already retired.
  No new fixtures, clinical entries, messages, time, billing decisions, resets
  or seed operations were created during this verification.

```sh
pnpm --filter @workspace/api-server test:rehearsal-retirement
```

## Customer presentation and future test data

The synthetic-data banner stays: curated demo patients are still fictional.
Meaningful curated exceptions and overdue tasks should not be erased to make
the practice appear clinically perfect.

The previously exported narrated rehearsal and some screenshots reference the
two retired charts. They are historical walkthrough assets, not proof those
charts remain customer-accessible. For the current customer walkthrough, use
the retained named examples (Barbara for RTM, Margaret for RPM/CCM); their
actual evidence and billing blockers differ and must be checked before a demo.
The old exported guides are not silently regenerated by this cleanup.

Do not create more rehearsal patients in the customer-facing sandbox.
Use isolated development/rollback fixtures for write-heavy acceptance checks;
production checks should remain read-only unless a separately scoped and
approved action requires a write.
