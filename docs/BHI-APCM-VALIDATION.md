# BHI, CoCM and APCM: development verification

Verified December 2, 2026. This records software checks, not clinical approval,
Medicare eligibility verification, payer acceptance or a production release.

## Groth cross-program restriction corrections — December 3, 2026

- Removed the blanket monitoring-compatibility approval gate for independently
  qualifying BHI, CoCM or APCM alongside RPM/RTM. Missing/unreviewed compatibility
  alone no longer blocks a combination; an explicit selected-policy restriction
  remains enforced symmetrically at calculation and approval.
- A behavioral-only monthly arrangement with primary route `none` no longer
  suppresses otherwise eligible CCM/PCM. `standalone` also remains independent
  of the practice's APCM switch.
- A retained explicit APCM payment selection is not silently rewritten when
  availability is switched off. Its actionable blocker and the existing
  version-checked UI editor explain how to return to standalone billing. A
  closed period must be reopened first. Recalculation preserves approved
  history and still blocks CCM where an approved APCM base remains.
- Raised the billing safeguards version. Reopen/recalculate older unapproved
  snapshots before approval; approved decisions and reviewed policies are not
  rewritten.
- API and frontend typechecks passed. All **325 automated tests passed**, with
  zero failures/skips. New pure in-memory checks cover behavioral/monitoring
  combination matrices, explicit policy restrictions, reused time, CCM/PCM
  independence with APCM on/off, and retained APCM selection → explicit
  evidence-save → calculate → close → approve for CCM and PCM.
- These regressions use no database fixtures or clinical approvals. No live
  patient data, practice switch, policy or billing decision was changed. No
  new authenticated browser walkthrough was run for these corrections; the
  changed financial behavior was verified through the actual functions using
  the in-memory store. This is not a production publication.

## Environment and data handling

- Ran against the development preview, not the published customer hostname.
- Patient, consent, enrollment, arrangement, review, referral and drill setup
  were entered through the interface. No patient fixtures were seeded and no
  SQL/API writes were used to prepare the walkthrough.
- Used one owned fictional patient. Retired that patient to inactive through
  the interface at the end; retained the complete clinical history.
- A separate fictional capability drill remained **synthetic only**, never
  policy approved. Withdrew it through the interface after the check.
- No real qualification, reviewed instrument or coding approval was invented.
  No claim was submitted, billing period closed or production data changed.

## Optional APCM setup and lifecycle corrections

- Added practice-wide APCM availability, default off, with an Admin-only toggle.
  Availability is independent of clinical qualification and approval.
- Clinical and APCM capability profiles have independent review states and
  approval sources. Drafting APCM evidence does not displace BHI's reviewed
  clinical/safety profile.
- Pure in-memory regressions call the actual calculation, period-close and
  single/bulk approval functions for eligible general BHI and CoCM. The CoCM
  batch includes a base code and add-on. Locking time no longer changes its
  clinical fingerprint; changing actual time still invalidates approval.
- Pure in-memory regressions call the actual evidence-save function after
  discharge: linked safety acknowledgement/handoff/resolution and treating-
  practitioner consultant disposition persist and close their source tasks.
  Wrong actors and new post-discharge assessments are rejected; post-discharge
  outcomes are not added to ended-episode performed-care evidence.
- The development database received only the additive capability-profile schema
  change. These regressions seeded no database fixtures.

### Additional UI-only Admin check

Ran only on the development preview, using the visible sample staff sign-in.
No API/SQL mutations or seed scripts were used for walkthrough data.

1. APCM started **off**. Made it available through Program setup and reloaded:
   the setting persisted.
2. Saved the unchanged ordinary practice settings. APCM remained available.
3. Created one isolated APCM-scope **draft**, with real existing selectable
   staff as owner/backup, distinct identities, a 15-minute target and a calendar
   window. Narratives remained blank and both policy approvals stayed pending.
4. Reloaded and reopened the draft: scope, status, dates and selections persisted.
5. Withdrew only the owned draft through the UI and confirmed the retained record.
6. Restored APCM to its original **off** state and reloaded successfully.

No application errors or failed responses were observed. The check found a
calendar-display defect: generated response coercion changed date-only values
to UTC timestamps. The setup endpoint now uses the existing calendar-preserving
wire serializer; a dedicated regression verifies exact calendar strings and
rejection of null bookkeeping timestamps. No actual capabilities, licenses,
staffing, coding policies or billing lines were approved.
The targeted read-only browser follow-up confirmed the corrected **Dec 1 to
Dec 31, 2026** window, both retained profiles still withdrawn, and APCM still
off. No further test-data changes were made.

## Automated checks

- API and web TypeScript checks passed.
- API test suite: **289 passed, zero failed, zero skipped**.
- Web production build passed. Non-blocking warnings: existing tooltip
  sourcemap reporting and a large JavaScript chunk.
- API compiled and both managed services started successfully.
- Development readiness returned database/schema ready and a recent embedded
  worker heartbeat. This is not proof of continuous worker execution or storage
  connectivity; the probe explicitly leaves storage connectivity unchecked.
- Generated a real three-page branded clinical PDF and parsed its text,
  including accented patient-name glyphs.

The automated cases cover service tiers, unknown/expired proof, effective dates,
parent requirements, mutually exclusive routes, actual time attribution,
qualification scope, consent/plan links, CoCM phase conventions and add-on limits,
source fingerprints, role boundaries, response date serialization and safety
ownership/deadline rules. They do not establish payer approval.

## UI walkthrough

| Check | Observed result |
| --- | --- |
| Patient creation and BHI/APCM enrollment | Saved through UI; active episodes and draft plans persisted after reload |
| Enhanced program-specific consents | Four consent records, including practitioner-specific BHI/APCM notices, persisted |
| Monthly selection | APCM base plus general behavioral add-on remained blocked with explicit missing-evidence reasons |
| BHI assessment | Fictional goals, treatment plan and `not_assessed` outcome saved and survived reload |
| Medication-reconciliation referral | Open → completed with actual completion time/outcome; completed status survived reload |
| Staff task projection | Referral appeared under Tasks → All as completed and was absent under Open; Team queue is the exception view |
| Unstaffed safety concern | Recorded urgently without fabricating a staffed route |
| Explicit ownership and resolution | Related acknowledgement claimed the incident for the actual signed-in test actor; related resolution persisted |
| Fictional operational capability | Reviewed drill with distinct owner/backup and one-minute target retained synthetic-only policy state, then was withdrawn |
| Read-only billing preview | G0556/G0570 showed blocked, zero units and the correct missing-evidence reasons; nothing saved or approved |
| Clinical ZIP export | HTTP 200 ZIP contained structured record, manifest, three-page coordination PDF and four supporting PDFs; all six manifest hashes matched |
| Cleanup | Owned chart became inactive; consents, episodes, reviews and completed referral remained readable |

The first pass exposed saved-but-rejected date responses; the corrected save
and reload path passed. It also exposed rejected unstaffed safety capture; the
corrected urgent-unassigned path passed.

## Final review corrections

Two additional gaps were corrected and regression-tested without modifying
stored patient data:

- Historical BHI evaluation now bounds actual assessment occurrence by the
  evaluated patient-local month and episode, not today's clock. A later
  assessment cannot qualify an earlier month. Signed source notes must identify
  the actual assessment service date and cannot claim a different explicit
  episode/enrollment. Later documentation/signature is allowed only for actual
  earlier care. The note editor and PDF show this service date separately.
- APCM provided-service notes likewise need actual service dates within the
  evaluated month. A plan can support the care-plan element, not stand in for
  unrelated performed medication or transition services.
- Actual linked follow-up/intervention outcomes now complete originating
  nonresponse/relapse tasks while retaining both reviews and the completion
  actor/time. Continued nonresponse opens a new action rather than pretending
  recovery. Unassessed attempts stay open; consultant-disposition tasks remain
  separate. Retained post-discharge follow-up is excluded from billing evidence.

The new in-memory cases exercise historical month/timezone boundaries,
late documentation versus later care, source provenance, and actual
create → follow-up → completed task projections. They do not seed or alter
the database. These corrections were verified with automated checks and the
web build, not another browser pass.

## Limits and post-pass checks

- A positive PHQ-9 item-nine submission was **not run in the browser**: no
  reviewed instrument source was available for the owned chart. It was not
  published or approved merely to make the check pass.
- Receiver-to-receiver handoff and automatic overdue backup assignment were not
  demonstrated in that browser journey. Their ownership/deadline logic has
  automated checks; real staffed operating arrangements remain an external gate.
- The tester confirmed the ZIP contents but did not observe the transient export
  completion toast. After the pass, the UI gained persistent, patient-specific
  ready/error feedback, filename confirmation, empty/non-ZIP response rejection
  and browser-download guidance. These changes were checked by TypeScript and
  the production build, without another browser pass.
- Replaced misleading BHI/APCM minute-target displays with monthly-evidence
  guidance. Actual time remains available in the Time workspace.
- No live AI-provider call, eligibility check, admission/discharge feed,
  external safety notification, OmniMD connection or payer submission was tested.
- Bundled clinical templates remain unpublished drafts for qualified review.
  New routes remain blocked until actual clinical, staffing, coding, coverage
  and primary-care/reporting evidence is supplied.

## Separate published-worker warning

Published-service logs observed during the development check contained repeated
`worker_heartbeat` failures classified as `database_connection_timeout` on
December 2, 2026 (approximately 02:50–02:59 UTC). This is a separate,
uninvestigated production warning, not evidence that these development changes
were published or caused an outage. No production database adjustments or
republishing were performed for this correction. Diagnose connectivity and
actual worker progress before treating the published worker as healthy.

See `BHI-APCM-STAFF-GUIDE.md` for the operational field inventory and five
fictional scenarios, and `BHI-APCM-REQUIREMENTS.md` for sources and activation gates.
