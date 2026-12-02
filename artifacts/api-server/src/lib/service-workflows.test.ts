import {test} from "node:test";
import assert from "node:assert/strict";
import {PgDialect} from "drizzle-orm/pg-core";
import type {SQL} from "drizzle-orm";
import {audit,patients,records,serviceEpisodes,serviceReviews,users,type RecordRow} from "@workspace/db";
import {projectServiceWork} from "./service-workflows";
import type {Actor,Store} from "./store";
import {completesTreatmentResponse} from "./service-review-lifecycle";
import {validateNoteServiceDate} from "./note-templates";

const actor:Actor={id:"unit-manager",name:"Unit manager",email:"unit@example.test",role:"care_manager",credential:"RN",locationScopes:["Unit"],siteRoles:{}};
const occurredAt=new Date("2026-11-28T12:00:00Z");
const event=(id:string,outcome:(typeof serviceReviews.$inferSelect)["outcome"],kind:(typeof serviceReviews.$inferSelect)["kind"]="followup",relatedReviewId:string|null=null)=>({
  id,episodeId:"unit-episode",kind,outcome,relatedReviewId,occurredAt,assignedToId:"unit-manager",
  nextReviewOn:"2026-12-01",summary:"UNIT ONLY: actual fictional follow-up work documented",
  nonresponseAction:"UNIT ONLY: reassess the fictional treatment response",
});

/** In-memory projection harness: no database queries, inserts or test fixtures persisted. */
function harness() {
  const tasks:RecordRow[]=[],reviews:ReturnType<typeof event>[]=[];
  const key=(where:SQL)=>String(new PgDialect().sqlToQuery(where).params[0]);
  const store={
    select:()=>({from:(table:unknown)=>({where:async(where:SQL)=>{
      const id=key(where);
      if(table===serviceEpisodes)return [{id:"unit-episode",patientId:"unit-patient",program:"BHI",enrollmentId:"unit-enrollment",practitionerId:"unit-practitioner"}];
      if(table===records)return tasks.filter(r=>r.patientId===id);
      if(table===serviceReviews)return reviews.filter(r=>r.id===id);
      if(table===patients)return [{id:"unit-patient",timezone:"UTC"}];
      if(table===users)return [{id,name:id}];
      throw new Error("Unexpected test selection");
    }})}),
    insert:(table:unknown)=>({values:(value:Record<string,unknown>)=>{
      if(table===audit)return {};
      assert.equal(table,records);
      const row={severity:"low",description:"",value:0,unit:"",createdAt:occurredAt,updatedAt:occurredAt,...value} as RecordRow;
      tasks.push(row);return {returning:async()=>[row]};
    }}),
    update:(table:unknown)=>({set:(patch:Partial<RecordRow>)=>({where:(where:SQL)=>({returning:async()=>{
      assert.equal(table,records);const row=tasks.find(r=>r.id===key(where));
      assert.ok(row);Object.assign(row,patch);return [row];
    }})})}),
  } as unknown as Store;
  const project=async(review:ReturnType<typeof event>)=>{
    reviews.push(review);
    await projectServiceWork(store,actor,"unit-patient","reviews",review,review.id,"UTC");
  };
  return {tasks,reviews,project};
}

test("nonresponse work remains open for an unassessed attempt, then completes through a linked clinical response",async()=>{
  const h=harness(),root=event("initial","not_improving");
  await h.project(root);assert.equal(h.tasks.length,1);assert.equal(h.tasks[0]!.status,"open");
  await h.project(event("attempt","not_assessed","followup",root.id));assert.equal(h.tasks[0]!.status,"open");
  await h.project(event("actual-followup","improving","followup",root.id));
  assert.equal(h.tasks[0]!.status,"completed");
  assert.equal(h.tasks[0]!.metadata.serviceSourceId,root.id);
  assert.equal(h.tasks[0]!.metadata.completedByReviewId,"actual-followup");
  assert.equal(h.tasks[0]!.metadata.completedById,actor.id);
  assert.equal(h.tasks[0]!.metadata.completedAt,occurredAt.toISOString());
  assert.equal(root.outcome,"not_improving","Original review lineage must remain immutable");
});
test("continuing relapse completes the prior action but opens its own next clinical follow-up",async()=>{
  const h=harness();await h.project(event("relapse","relapse"));
  await h.project(event("still-not-improving","not_improving","followup","relapse"));
  assert.equal(h.tasks.find(t=>t.metadata.serviceSourceId==="relapse")!.status,"completed");
  assert.equal(h.tasks.find(t=>t.metadata.serviceSourceId==="still-not-improving")!.status,"open");
  await h.project(event("intervention","remission","intervention","still-not-improving"));
  assert.equal(h.tasks.find(t=>t.metadata.serviceSourceId==="still-not-improving")!.status,"completed");
});
test("a treatment-response completion cannot also complete the consultant's separate practitioner-disposition task",async()=>{
  const h=harness();await h.project(event("recommendation","relapse","recommendation"));
  await h.project(event("response","improving","followup","recommendation"));
  assert.equal(h.tasks.find(t=>t.metadata.serviceWorkKind==="treatment_response")!.status,"completed");
  assert.equal(h.tasks.find(t=>t.title==="Review consultant recommendation")!.status,"open");
});
test("unrelated, non-clinical and earlier reviews cannot complete retained treatment-response work",()=>{
  const prior=event("original","relapse"),next=event("followup","improving","followup","original");
  assert.equal(completesTreatmentResponse(next,prior),true);
  for(const patch of [{episodeId:"another"},{relatedReviewId:"another"},{kind:"monthly_needs"},{outcome:"not_assessed"},{occurredAt:new Date(occurredAt.getTime()-1)}])
    assert.equal(completesTreatmentResponse({...next,...patch},prior),false);
});
test("explicit note service dates remain separate from documentation time and use patient-local calendar validation",()=>{
  const clock=new Date("2026-12-01T01:00:00Z");
  assert.doesNotThrow(()=>validateNoteServiceDate("2026-11-01","America/New_York",clock));
  assert.throws(()=>validateNoteServiceDate("2026-12-01","America/New_York",clock),/non-future/);
  assert.throws(()=>validateNoteServiceDate("2026-02-30","UTC",clock),/real/);
  assert.throws(()=>validateNoteServiceDate(false,"UTC",clock),/real/);
  assert.doesNotThrow(()=>validateNoteServiceDate(null,"UTC",clock),"An unknown-dated chart note may remain non-billable documentation");
});
