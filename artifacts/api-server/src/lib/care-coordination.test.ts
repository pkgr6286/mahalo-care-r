import test from "node:test";
import assert from "node:assert/strict";
import {parseCoordinationEvidence,saveCoordinationEvidence,careCoordinationWorkspace,captureServiceConsent} from "./care-coordination";
import type {Actor,Store} from "./store";

const noDatabase=new Proxy({}, {get(){throw new Error("A denied request must not query clinical data");}}) as Store;
const actor=(role:string):Actor=>({id:"unit-actor",email:"",name:"Unit-only actor",role,credential:"",locationScopes:[]});
test("strict date validation runs before generated coercion can normalize an impossible clinical date",()=>{
  assert.throws(()=>parseCoordinationEvidence("transitions",{dischargedOn:"2026-02-30"}),/real ISO calendar date/);
  assert.throws(()=>parseCoordinationEvidence("episodes",{startedOn:"2026-13-01"}),/real ISO calendar date/);
  assert.throws(()=>parseCoordinationEvidence("episodes",{startedOn:null}),/real ISO calendar date/);
});
test("actual event timestamps reject future work before saving",()=>{
  assert.throws(()=>parseCoordinationEvidence("referrals",{completedAt:new Date(Date.now()+3600000).toISOString()}),/non-future recorded time/);
  assert.throws(()=>parseCoordinationEvidence("reviews",{occurredAt:"not-a-date"}),/non-future recorded time/);
  assert.throws(()=>parseCoordinationEvidence("reviews",{occurredAt:null}),/non-future recorded time/);
  assert.throws(()=>parseCoordinationEvidence("reviews",{occurredAt:"2026-02-30T12:00:00Z"}),/non-future recorded time/);
  assert.throws(()=>parseCoordinationEvidence("reviews",{occurredAt:"2026-11-28"}),/non-future recorded time/);
});
test("each entity uses its own generated input shape and preserves real calendar days",()=>{
  const q={userId:"unit-user",kind:"primary_care",status:"unverified",effectiveFrom:"2026-01-01",
    effectiveUntil:"2026-12-31",source:"UNIT ONLY: no actual verification",scope:"UNIT ONLY: scope unknown"};
  assert.equal(parseCoordinationEvidence("qualifications",q).effectiveFrom,"2026-01-01");
  assert.throws(()=>parseCoordinationEvidence("arrangements",q));
});
test("clinical staff cannot choose monthly payment routes without billing permission",async()=>{
  for(const role of ["care_manager","behavioral_care_manager","psychiatric_consultant","therapist"])
    await assert.rejects(()=>saveCoordinationEvidence(noDatabase,actor(role),"p","arrangements",{},"2026-11"),/does not permit/);
});
test("billing-only staff cannot create clinical service reviews or capture clinical consent",async()=>{
  await assert.rejects(()=>saveCoordinationEvidence(noDatabase,actor("billing"),"p","reviews",{},"2026-11"),/does not permit/);
  await assert.rejects(()=>captureServiceConsent(noDatabase,actor("billing"),"p","BHI",{}),/does not permit/);
});
test("patient and caregiver accounts cannot read the staff coordination workspace",async()=>{
  for(const role of ["patient","caregiver"])
    await assert.rejects(()=>careCoordinationWorkspace(noDatabase,actor(role),"p","2026-11"),/does not permit/);
});
test("a generic clinical badge cannot verify practitioner or practice qualifications",async()=>{
  for(const role of ["care_manager","behavioral_care_manager","psychiatric_consultant"])
    await assert.rejects(()=>saveCoordinationEvidence(noDatabase,actor(role),"p","qualifications",{},"2026-11"),/must verify this evidence/);
});
