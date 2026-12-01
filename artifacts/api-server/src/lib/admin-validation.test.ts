import {test} from "node:test";
import assert from "node:assert/strict";
import {validatedPracticeSettings,patientNotificationPolicy} from "./practice-settings";
import {staffGenerator} from "./staff-retirement";
import {checkedLocationTitle} from "./location-identity";
const settings={name:"Practice",supportEmail:"support@example.test",supportPhone:"",timezone:"America/New_York",patientAppName:"Mahalo Care",accentColor:"#3D36E8",notifications:true,quietHours:"20:00-08:00"};
test("settings normalize whitespace without changing values or silently fixing invalid timezones",()=>{
  assert.equal(validatedPracticeSettings({...settings,name:"  Practice  "}).name,"Practice");
  assert.deepEqual(validatedPracticeSettings(settings),settings);
  assert.equal(validatedPracticeSettings({...settings,quietHours:"",supportEmail:""}).quietHours,"");
  assert.equal(validatedPracticeSettings({...settings,quietHours:"20:00–08:00"}).quietHours,"20:00-08:00");
});
for(const [key,value] of [["name","  "],["patientAppName"," "],["timezone","Not/AZone"],["timezone",""],["accentColor","red"],["quietHours","24:00-08:00"],["quietHours","20-08"],["supportEmail","not an email"]] as const)
  test(`settings reject invalid ${key} ${value}`,()=>assert.throws(()=>validatedPracticeSettings({...settings,[key]:value})));
test("retirement requires exact generator identity; names or example.test emails alone never qualify",()=>{
  const u={id:"worklist-53900196",email:"worklist-53900196@example.test",name:"Scoped 53900196",role:"care_manager",credential:"RN",npi:null,patientId:null};
  assert.ok(staffGenerator(u));
  for(const change of [{id:"genuine-staff"},{name:"Synthetic legitimate clinician"},{email:"owner@example.test"},{role:"admin"},{patientId:"patient"},{npi:"1234567893"}])
    assert.equal(staffGenerator({...u,...change}),null);
});
test("site access keys cannot be renamed while referenced and duplicate sites are rejected",()=>{
  assert.throws(()=>checkedLocationTitle("New name","Garden City",[],true),/referenced/);
  assert.throws(()=>checkedLocationTitle(" garden city ",undefined,["Garden City"],false),/already exists/);
  assert.throws(()=>checkedLocationTitle("  ",undefined,[],false),/1–160/);
  assert.equal(checkedLocationTitle(" New site ","Old unused site",[],false),"New site");
  assert.equal(checkedLocationTitle("Garden City","Garden City",[],true),"Garden City");
});
test("practice notification switch and quiet-hours defaults are effective without overriding patient choices",()=>{
  assert.equal(patientNotificationPolicy({notifications:false},{}).disabled,true);
  assert.deepEqual(patientNotificationPolicy(settings,{}).quiet,{enabled:true,start:"20:00",end:"08:00"});
  assert.deepEqual(patientNotificationPolicy({...settings,quietHours:"20:00–08:00"},{}).quiet,{enabled:true,start:"20:00",end:"08:00"});
  const disabled={enabled:false,start:"21:00",end:"07:00"};
  assert.deepEqual(patientNotificationPolicy(settings,{quietHours:disabled}).quiet,disabled);
  assert.equal(patientNotificationPolicy({...settings,quietHours:""},{}).quiet,undefined);
  assert.throws(()=>patientNotificationPolicy({...settings,quietHours:"bad"},{}),/Fix the practice/);
});
