import {test} from "node:test";
import assert from "node:assert/strict";
import {prepareManualContact} from "./manual-contact";
const now=new Date("2026-11-27T12:00:00Z"),actor={id:"staff",name:"Synthetic staff"};
const input={program:"CCM",description:"Reviewed the documented home monitoring and agreed next steps.",date:"2026-11-27T11:00:00Z",metadata:{contactMethod:"phone",outcome:"completed",attested:true,simulated:false}};
test("Actual completed contact records server-owned attribution without creating time",()=>{
  const result=prepareManualContact(input,actor,now);
  assert.equal(result.metadata.isLiveTwoWay,true);
  assert.equal(result.metadata.driver,"manual");
  assert.equal(result.metadata.recordedById,"staff");
  assert.equal("minutes" in result.metadata,false);
  assert.equal("value" in result,false);
});
test("Demonstration conversations never assert actual live contact",()=>{
  const result=prepareManualContact({...input,metadata:{...input.metadata,simulated:true}},actor,now);
  assert.equal(result.metadata.isLiveTwoWay,false);
  assert.equal(result.metadata.driver,"stub");
  assert.match(result.title,/demonstration/);
});
test("Attempts and voicemail do not count as completed live contact",()=>{
  for(const outcome of ["attempted","voicemail"]) {
    const result=prepareManualContact({...input,metadata:{...input.metadata,outcome}},actor,now);
    assert.equal(result.status,"attempted");
    assert.equal(result.metadata.isLiveTwoWay,false);
  }
});
test("Contact entry requires explicit outcome, attestation, summary and past timestamp",()=>{
  for(const patch of [
    {date:undefined},{date:"2026-11-28T00:00:00Z"},{description:"Short"},{program:null},
    {metadata:{...input.metadata,attested:false}},{metadata:{...input.metadata,simulated:undefined}},
    {metadata:{...input.metadata,contactMethod:"text"}},{metadata:{...input.metadata,outcome:"unknown"}},
  ]) assert.throws(()=>prepareManualContact({...input,...patch},actor,now));
});
