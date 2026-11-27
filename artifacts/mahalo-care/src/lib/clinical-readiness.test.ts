import {test} from "node:test";
import assert from "node:assert/strict";
import {planListFieldMissing,availablePatientCheckins,patientCheckinProgram,patientCheckinLabel} from "./clinical-readiness.ts";
import {selectPatientBloodPressure} from "./patient-blood-pressure.ts";
test("An explicitly reconciled empty medication list does not prevent signing",()=>{
  assert.equal(planListFieldMissing("medications",[]),false);
  assert.equal(planListFieldMissing("medications",undefined),true);
  assert.equal(planListFieldMissing("medications","None"),true);
});
test("Required clinical lists remain required",()=>{
  for(const key of ["problems","goals","interventions","careTeam"]) {
    assert.equal(planListFieldMissing(key,[]),true);
    assert.equal(planListFieldMissing(key,[""]),true);
    assert.equal(planListFieldMissing(key,["Patient-specific documented content"]),false);
  }
});
const instrument=(key:string,program:string|null=null)=>({id:key,title:key.toUpperCase(),status:"active",program,metadata:{key,nonValidatedDemo:true}});
test("RTM patients see pain/function, not behavioral questionnaires or another patient's content",()=>{
  const list=availablePatientCheckins([instrument("phq9","BHI"),instrument("odi","RTM"),instrument("pain_nrs"),{...instrument("pgic","RTM"),patientId:"other"},{...instrument("pgic","RTM"),status:"draft"}],"patient",["RTM"]);
  assert.deepEqual(list.map(i=>i.id),["pain_nrs","odi"]);
  assert.equal(patientCheckinProgram(instrument("phq9"),["RTM"]),undefined);
});
test("A shared pain instrument is attributed to RTM even when BHI is listed first",()=>{
  assert.equal(patientCheckinProgram(instrument("pain_nrs"),["BHI","RTM"]),"RTM");
  assert.equal(patientCheckinProgram(instrument("phq9","BHI"),["BHI","RTM"]),"BHI");
  assert.equal(patientCheckinProgram(instrument("pain_nrs"),[]),undefined);
});
test("Practice questionnaires have understandable purpose labels without claiming validation",()=>{
  assert.equal(patientCheckinLabel(instrument("pain_nrs")),"Pain level · practice check-in");
  assert.equal(patientCheckinLabel(instrument("odi","RTM")),"Daily function · practice check-in");
  assert.equal(patientCheckinLabel({...instrument("phq9","BHI"),metadata:{key:"phq9"}}),"PHQ9");
});
test("Patient BP retains simulation provenance instead of implying a live cuff",()=>{
  const records=[{id:"synthetic-reading",kind:"observations",status:"recorded",date:"2026-11-27T00:00:00Z",unit:"mmHg",value:142,metadata:{loinc:"8480-6",source:"cellular",diastolic:88,simulated:true}}] as unknown as Parameters<typeof selectPatientBloodPressure>[0];
  const result=selectPatientBloodPressure(records);
  assert.equal(result.length,1);
  assert.equal(result[0].simulated,true);
  records[0].metadata={...records[0].metadata,simulated:false};
  assert.equal(selectPatientBloodPressure(records)[0].simulated,false);
});
