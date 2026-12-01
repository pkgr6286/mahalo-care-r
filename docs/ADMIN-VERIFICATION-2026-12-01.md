# Admin verification and test-clutter retirement

Date: 1 December 2026. Status: implementation and development verification; published cleanup awaits the new build.

## Published target and evidence

Current deployment metadata identified the public sandbox at `https://sandbox-mahalo-care.mahalo.health`.

Fresh authenticated application reads (not database writes) found:
- **30** visible accounts, including **15** inactive test-generator identities.
- **15** visible staff directory entries, including **7** linked to those test identities.
- **30** visible patients.
- The new `/api/operations/staff-retirement` capability returned **404**: it was not in the published build at inspection time.

The earlier task inventory's 24 candidate accounts included identities already outside normal presentation. Fresh development preview found **15 ready / 9 already retired / 0 blocked** among the 24 generator identities. Live dependency qualification must be repeated through the new preview after publishing; development classification must not be assumed to apply to the separate published database.

Direct production SQL inspection was unavailable because that tool required an authenticated workspace user. No attempt was made to bypass that restriction using database credentials or custom production SQL. The ordinary application API was used only for authenticated reads plus normal login/logout.

## Changes

- Added administrator-only synthetic-practice retirement preview and confirmation under **Admin → Staff directory → Retire verified automated-test staff**.
- Qualification requires exact harness ID format, email, name, role and credential from the checked-in worklist, AI-review or workflow generators. A synthetic label or test-domain email alone does not qualify.
- Active accounts, unexpected identity fields, inconsistent linked directories, current patient ownership or clinical dependencies block automatic retirement. Unknown candidates are listed for review rather than silently changed.
- The preview contains exact account IDs, linked directory IDs, provenance, blockers, curated roster count and a dependency fingerprint. Confirmation is rejected if the reviewed state changed.
- Application is transactional and audited. Sidecar dataset classifications hide confirmed test accounts and linked staff entries without deleting clinical, billing, document or audit rows. Sessions and unconsumed account setup/recovery links are invalidated. Reapplication is a no-op once all qualified candidates are retired.
- Account edits and invitation issuance cannot address retired identities by guessing their IDs. Directory synchronization explicitly refuses to recreate retired identities.
- Legitimate inactive accounts remain visible via Accounts filters. Staff directory now has All/Active/Inactive filters and sends linked identity changes to Accounts instead of presenting an editor that the server rejects.
- Removed the irrelevant default **low** clinical-severity badge from reference/directory entries.
- Account mutations refresh the linked staff directory cache. Saved settings reflect the server's normalized response.
- Added validation for nonblank practice/app names, support email, timezone, hex color and quiet-hours format.
- Fixed the pre-existing seeded en dash in quiet hours: existing values normalize to an ASCII hyphen and can be saved unchanged. Invalid timezone and invalid hours still reject without persisting.
- Connected the stored practice notification switch and quiet-hours default to console-only patient notification processing. Explicit patient preferences (including disabled quiet hours) override the default; no external messages are sent. Non-patient operational notifications are unaffected.
- Added duplicate-site protection and refusal to rename sites still referenced by patients or staff access. Existing location names are access keys; changing them without a controlled reassignment would break site scopes.
- Operations polling is labeled **Auto-refresh**, not **Live** worker health. Recent jobs are not continuous uptime evidence.
- Deduplicated caregiver account choices, cleared stale NPI errors when corrected, opened rule Preview directly on its preview tab, defaulted new templates to Draft, and removed the misleading clinical-review claim from non-clinical learning drafts.

## Preventing recurrence

The three older harnesses inserted users directly into the database. HTTP creation tracking never saw those users, so disabling them did not reliably classify them or their subsequently synchronized directory entries.

Those harnesses now register ownership before direct inserts. The validation wrapper's finally-cleanup classifies owned users and all linked directory entries, inactivates owned accounts and invalidates their sessions/links. Standalone write-heavy checks refuse to run without the wrapper's ownership UUID and refuse production/non-synthetic configurations and published API targets. Browser-owned fixtures use the same development tracking header and the same retention function.

## Automated verification

- Type checks: API and web passed.
- Backend unit tests: **209 passed**.
- **31 rollback-only integration checks passed**. Their transient users/patients/sessions/directory/notification/site/token fixtures were never committed.
- Checks include authorization denial, exact/stale confirmation, changed identity, patient ownership blocker, retained history hashes, session invalidation, hidden accounts/staff, synchronization not recreating rows, idempotence and ownership-based cleanup of directly inserted users.
- Additional real-transaction checks cover referenced-site rename/duplicate rejection, hashed one-time recovery links, replacement invalidating earlier links, retention invalidating all unused links, notification suppression, default quiet-hours deferral and explicit patient override. All notification delivery remained local.
- Direct invocation without the ownership wrapper and invocation with `NODE_ENV=production` both refused before test mutations.

## Tab-by-tab browser outcomes

One comprehensive development browser journey covered all 12 tabs, followed by a focused recheck of corrected items, not another full pass. It used ownership run `988a20e0-1ef1-4394-8f67-f14a118251d3`.

| Tab | Intended verification | Outcome |
| --- | --- | --- |
| Settings | Save/reload, invalid values, backup JSON, tiny draft-only import, roster mapping/validation | **Passed after fix.** Unchanged save/reload preserved values except dash normalization. Invalid timezone and hours rejected independently. Exported v2 backup with checksum; malformed JSON rejected; one tiny v1 template imported as draft; invalid roster rejected and one owned synthetic patient imported. |
| Accounts | Owned invitation, role/site edits, NPI/site validation, link/deactivation safety | **Passed.** Invitation/local-only notice, separate-context password setup/sign-in, site-role save/reload, invalid NPI and duplicate-site guards, disabled self-deactivation, then owned account deactivation redirected its existing session to login. Focused check confirmed caregiver deduplication and NPI-error clearing. Positive recovery-link behavior was checked in rollback-only backend tests rather than another browser setup. |
| Locations | Owned inactive site create/edit; referenced-key safeguards | **Passed.** Owned inactive site/address saved and reloaded. Duplicate names and referenced-name changes rejected in database-backed rollback checks; no genuine site rename attempted. |
| Staff directory | Owned manual entry, account linkage, status filters, retirement confirmation | **Passed.** Directory-only entry granted no login; All/Active/Inactive reconciled; Manage account navigated correctly. Exact retirement preview displayed and partial phrase could not enable Apply. Actual development retirement was subsequently verified via the same supported API. |
| Rules | Draft creation/edit and historical preview without creating exceptions | **Passed.** Owned draft remained draft after edit; historical patient preview was explicitly read-only. Row Preview now opens directly on the Preview tab. No existing rule activated or edited. |
| Templates | Owned draft create/edit/reload | **Passed.** Imported and manually created drafts listed; new-template default verified as Draft after fix; four curated active templates untouched. |
| Instruments | Built-in read-only review and custom draft/review gates | **Passed.** Built-in PHQ-9 viewed without edits. Invalid answer range, missing source and license requirements blocked; owned custom questionnaire stayed awaiting review. No clinical/license attestation invented. |
| Learning | Owned draft/edit/activate/archive/restore | **Passed.** Non-clinical owned draft edited, activated, archived and restored as draft. Corrected ready/attestation labels verified. It was briefly visible in development while active; final retention removed it from normal presentation. |
| Operations | Inbox/history/filters and dangerous-action confirmation safety | **Read-only checks passed; destructive/whole-practice mutations not executed.** Inbox filters reconciled; 100 recent jobs paginated with zero queued/running/failed at inspection. No simulator/demo preparation or existing-job retry ran. This does not prove continuous worker operation. |
| Integrations | Local simulated test; no live vendor calls | **Passed.** EHR simulated test verified in browser. Cheap API checks exercised all six local adapters (home monitoring, email, text, video, drafting and EHR), all returning `simulator_ok`; source handler only updates local metadata and contacts no vendor. |
| Audit | Filter and CSV/XLSX downloads | **Passed with browser gap.** Filter and CSV download worked. XLSX click timed out in the browser, but direct authenticated download returned 200 with correct XLSX type and about 2.08 MB; the click/download completion itself was not reverified. Full audit history was retained. |
| Access governance | Generate/read/download safe reports while preserving history | **Passed.** Generated one access review, archive grew 10→11 while prior snapshots stayed present; JSON downloaded. The owned test snapshot was then retained outside normal presentation, not deleted. |

Whole-practice rule/task sweeps, existing-job retry, device webhook injection and demonstration preparation are intentionally not run against the curated roster. A safe read/confirmation check is not proof that those mutations completed.

All 12 tabs were visited at **390×844** with **zero document-level horizontal overflow**; the tab strip scrolls internally. The focused final Settings check passed with no new fixtures. Existing approved branding remains fixed: accent color is explicitly saved configuration, not a functioning white-label theme switch.

The test-only setup link appeared in test tool output. It was consumed, its account was deactivated, and final retention invalidated every remaining link/session. No production invitation or real credential was exposed.

## Actual development cleanup

The browser run's **15 tracked entities** were retained outside clinical presentation through the ownership cleanup function. No rows or files were deleted.

The exact legacy candidate set was rechecked against the inspected identities and retired through the supported administrator API:

| Normal development view | Before retirement | After retirement |
| --- | ---: | ---: |
| Accounts | 30 | 15 |
| Test-generator accounts visible | 15 | 0 |
| Staff directory | 15 | 8 |
| Linked test directory entries visible | 7 | 0 |
| Curated patients | 30 | 30 |

Retired account IDs:
```
ai-review-34faefff
ai-review-3fadd11c
ai-review-49df58c7
ai-review-a46da9f6
ai-review-e76cc714
workflow-08dd4656
workflow-3f6dde13
workflow-5a83e49b
workflow-93b77863
workflow-9b34beae
workflow-a4c0fc59
worklist-408a0681
worklist-53900196
worklist-5636316d
worklist-bb96bd46
```

The resulting preview showed **0 ready / 24 already retired / 0 blocked**, with 30 curated patients preserved. Repeating the same API request retired zero additional rows. Attempts to reactivate a retired account or issue it an invitation returned **404**.

Before/after serialized clinical **time, billing, care-plan and note evidence matched exactly**. Rollback checks separately verified document and pre-existing audit retention. Audit events recording the cleanup remain intentionally visible.

Final normal API lists returned six locations, eight staff, eight rules, four templates, five instruments and three learning items, with **zero browser-run fixture titles** in any list. The owned imported patient and generated governance report returned 404 in normal clinical APIs. Expanded Reports still returned 200.

## Current published Operations check

A single read-only readiness check at approximately **11:42 UTC** returned **200 ready**, schema/database ready, zero due jobs and a recent embedded-worker heartbeat. Storage connectivity was explicitly **not checked** by that probe. This point-in-time result does not establish uninterrupted execution or erase earlier transient timeout warnings.

## Published release and cleanup

Do not execute database cleanup SQL in production. After the owner publishes the verified build:
1. Sign in as the practice administrator.
2. Open the new staff retirement preview, refresh it and verify the curated roster and exact candidate IDs.
3. Review blockers; do not retire unknown identities or legitimate dependencies.
4. Type the exact confirmation and apply through the supported application workflow.
5. Verify Accounts, Staff directory, Reports and assignment selectors; confirm the curated roster and preserved signed/billing/audit history.
6. Record fresh live before/after counts. Do not call the sandbox pristine before these checks.

**Remaining blocker:** the live staff-retirement capability was absent from the inspected published build. No production staff retirement has been applied by this task. The task remains awaiting owner publication and a fresh live preview/application/verification.
