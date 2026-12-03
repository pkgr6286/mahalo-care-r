import {test} from "node:test";
import assert from "node:assert/strict";
import {BILLING_SAFEGUARDS_VERSION,billingApprovalErrors,billingConflictErrors} from "./billing-safeguards";
import {careManagementEligibilityErrors} from "./care-management-eligibility";
import {evaluateBilling,type BillingInputs} from "./billing-engine";
import {bundledRulepack} from "./default-rulepacks";

const facts:BillingInputs={program:"RPM",minutes:20,practitionerMinutes:0,deviceDays:2,liveInteractions:1,consent:true,activePlan:true,setup:true,conditionCount:2,assessment:true,scoreInPeriod:true,cocm:false,initialMonth:true,hasConsultant:true,complexity:false,eligibleDevice:true,consentTypes:["program","device_sharing"]};
const line=(id:string,program:string,metadata:Record<string,unknown>={})=>({id,program,patientId:"synthetic-patient",status:"candidate",metadata:{period:"2026-11",met:true,safeguardsVersion:BILLING_SAFEGUARDS_VERSION,...metadata}});
test("RPM and RTM setup require two episode days even under legacy policies",()=>{
  for(const [program,cpt] of [["RPM","99453"],["RTM","98975"]]) for(const deviceDays of [0,1,2]) {
    const input={...facts,program:program!,deviceDays,supplyWindowComplete:false};
    assert.equal(evaluateBilling(input).find(r=>r.cpt===cpt)?.met,deviceDays>=2);
    assert.equal(evaluateBilling(input,bundledRulepack(program!)).find(r=>r.cpt===cpt)?.met,deviceDays>=2);
  }
});
test("A stricter setup-day rule is honored without requiring a complete supply window",()=>{
  const policy=bundledRulepack("RTM");
  policy.codes.find(c=>c.cpt==="98975")!.requires.device_days_min=4;
  for(const deviceDays of [2,3,4]) assert.equal(evaluateBilling({...facts,program:"RTM",deviceDays,supplyWindowComplete:false},policy).find(r=>r.cpt==="98975")?.met,deviceDays===4);
});
test("RPM/RTM same-month candidate and previously approved conflicts are symmetric",()=>{
  const rpm=line("rpm","RPM"),rtm=line("rtm","RTM");
  assert.match(billingConflictErrors(rpm,[rpm,rtm]).join(),/overlap/);
  assert.match(billingConflictErrors(rtm,[rpm,rtm]).join(),/overlap/);
  assert.match(billingApprovalErrors(rtm,[{...rpm,status:"approved"}]).join(),/overlap/);
  assert.deepEqual(billingConflictErrors(rpm,[{...rtm,status:"rejected"}]),[]);
  assert.deepEqual(billingConflictErrors(rpm,[{...rtm,patientId:"another-patient"}]),[]);
});
test("Rolling supply conflicts cross calendar months; adjacent windows do not overlap",()=>{
  const rpm=line("rpm","RPM",{period:"2026-10",codeKind:"supply",supplyWindow:{startDay:"2026-10-20",endDayExclusive:"2026-11-19"}});
  const rtm=line("rtm","RTM");
  assert.ok(billingConflictErrors(rtm,[rpm]).length);
  const later=line("later","RTM",{period:"2026-11",codeKind:"supply",supplyWindow:{startDay:"2026-11-19",endDayExclusive:"2026-12-19"}});
  assert.deepEqual(billingConflictErrors(later,[rpm]),[]);
});
test("CCM plus monitoring is permitted with distinct time, but shared time is blocked",()=>{
  const rpm=line("rpm","RPM",{sourceTimeIds:["time-1"]}),ccm=line("ccm","CCM",{sourceTimeIds:["time-2"]});
  assert.deepEqual(billingConflictErrors(rpm,[ccm]),[]);
  assert.match(billingConflictErrors(rpm,[{...ccm,metadata:{...ccm.metadata,sourceTimeIds:["time-1"]}}]).join(),/same time/);
  assert.match(billingConflictErrors(ccm,[line("pcm","PCM")]).join(),/distinct-practitioner/);
});
for(const cpt of ["99484","G0323","99492","99493","99494","G2214","G0557","G0568","G0569","G0570"])
  for(const program of ["RPM","RTM"])
    test(`${cpt} and ${program} have no blanket monitoring review gate; explicit policy restrictions and shared-time checks remain`,()=>{
      const service=line("service",cpt==="G0557"?"APCM":"BHI",{cpt,arrangementId:"monthly",sourceTimeIds:["service-time"]});
      const monitor=line("monitor",program,{cpt:program==="RPM"?"99457":"98980",sourceTimeIds:["monitor-time"]});
      for(const compatibility of [undefined,"unreviewed","independent_requirements_permit"]) {
        const current={...service,metadata:{...service.metadata,monitoringCompatibility:compatibility}};
        assert.deepEqual(billingConflictErrors(current,[monitor]),[]);
        assert.deepEqual(billingConflictErrors(monitor,[current]),[]);
        assert.deepEqual(billingApprovalErrors(current,[{...monitor,status:"approved"}]),[]);
      }
      const restricted={...service,metadata:{...service.metadata,monitoringCompatibility:"not_permitted"}};
      assert.match(billingConflictErrors(restricted,[monitor]).join(),/explicitly prohibits/);
      assert.match(billingConflictErrors(monitor,[restricted]).join(),/explicitly prohibits/);
      assert.match(billingApprovalErrors(monitor,[{...restricted,status:"approved"}]).join(),/explicitly prohibits/);
      const reused={...monitor,metadata:{...monitor.metadata,sourceTimeIds:["service-time"]}};
      assert.match(billingConflictErrors(service,[reused]).join(),/same time/);
    });
test("Approval fails closed for old snapshots and zero-day setup evidence",()=>{
  assert.match(billingApprovalErrors(line("old","RPM",{safeguardsVersion:undefined}),[]).join(),/Reopen and recalculate/);
  assert.match(billingApprovalErrors(line("bad","RPM",{cpt:"99453",deviceDays:0}),[]).join(),/2 counted/);
  assert.deepEqual(billingApprovalErrors(line("ok","RTM",{cpt:"98975",deviceDays:2}),[]),[]);
});
test("CCM clinical qualification needs duration basis and patient-specific risk; no invented defaults",()=>{
  assert.equal(careManagementEligibilityErrors("CCM",{}).length,4);
  assert.equal(careManagementEligibilityErrors("CCM",null).length,4);
  assert.equal(careManagementEligibilityErrors("CCM",[]).length,4);
  const eligible={problems:["Hypertension","Chronic pain"],eligibilityDurationBasis:"12_months",riskRationale:"Persistent functional limitation and risk of blood-pressure decompensation require coordinated care.",initiatingVisitReview:"Synthetic initiating visit completed before starting coordinated management."};
  assert.deepEqual(careManagementEligibilityErrors("CCM",eligible),[]);
  assert.deepEqual(careManagementEligibilityErrors("CCM",{...eligible,eligibilityDurationBasis:"until_death"}),[]);
  assert.ok(careManagementEligibilityErrors("CCM",{...eligible,eligibilityDurationBasis:""}).length);
  assert.ok(billingApprovalErrors(line("ccm","CCM"),[]).some(e=>e.includes("CCM")));
});
test("PCM clinical qualification needs a high-risk rationale and three expected months",()=>{
  const eligible={qualifyingCondition:"Chronic kidney disease",expectedDurationMonths:3,riskRationale:"Complex medication adjustment and risk of decompensation need frequent condition-specific management.",initiatingVisitReview:"Synthetic initiating visit completed before starting condition-specific management."};
  assert.deepEqual(careManagementEligibilityErrors("PCM",eligible),[]);
  for(const expectedDurationMonths of [undefined,0,2,2.9,"3"]) assert.ok(careManagementEligibilityErrors("PCM",{...eligible,expectedDurationMonths}).length);
  assert.deepEqual(careManagementEligibilityErrors("RTM",{}),[]);
});
