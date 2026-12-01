import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import "./validation-fetch";

const run = randomUUID().slice(0, 8);
let cookie = "", checks = 0;
const published: string[] = [];
const patients: string[] = [];
const path = (id: string, tail = "") => `/policies/${encodeURIComponent(id)}${tail}`;
const date = new Date().toISOString().slice(0,10);

async function request(endpoint: string, input?: unknown, status=200, method=input===undefined?"GET":"POST") {
  const res=await fetch(`http://localhost:80/api${endpoint}`, {
    method, headers:{"Content-Type":"application/json",...(cookie?{Cookie:cookie}:{})},
    body:input===undefined?undefined:JSON.stringify(input),
  });
  if(res.headers.getSetCookie().some(c=>c.startsWith("mahalo_session="))) cookie=res.headers.getSetCookie().map(c=>c.split(";")[0]).join("; ");
  const text=await res.text();
  assert.equal(res.status,status,`${method} ${endpoint}: ${text.slice(0,500)}`);
  checks++;
  return res.headers.get("content-type")?.includes("json")?JSON.parse(text):text;
}

type Starter = {id:string;kind:string;program:string;status:string;body:{key:string;title:string;sections:unknown;items?:unknown[]}};
async function copyAndPublish(starter:Starter) {
  const draft=await request(path(starter.id,"/clone"),{version:`starter-test-${run}-${starter.body.key}`,effectiveFrom:date},201);
  assert.deepEqual(draft.body,starter.body);
  await request(path(draft.id,"/publish"),{reason:"Cannot publish before review"},409);
  await request(path(draft.id,"/review"),{note:"Verified these are blank documentation prompts for automated synthetic testing only.",sourceRef:"Local validation fixture",attested:true});
  const row=await request(path(draft.id,"/publish"),{reason:"Exercise the sandbox publishing flow"});
  published.push(row.id);
  return row;
}

await request("/auth/login",{email:"demo@mahalo.care",password:"MahaloDemo2026!"});
try {
  const {items}=await request("/policies");
  const bundled=(items as Starter[]).filter(p=>p.status==="bundled");
  const templates=bundled.filter(p=>p.kind==="careplan_template");
  const notes=bundled.filter(p=>p.kind==="note_template");
  assert.equal(templates.length,11);
  assert.equal(notes.length,10);
  assert.equal(new Set([...templates,...notes].map(p=>p.body.title)).size,21);
  for(const program of ["RTM","RPM","CCM"]) {
    assert.equal(templates.filter(p=>p.program===program).length,3);
    assert.equal(notes.filter(p=>p.program===program).length,2);
  }
  for(const program of ["PCM","BHI"]) {
    assert.equal(templates.filter(p=>p.program===program).length,1);
    assert.equal(notes.filter(p=>p.program===program).length,2);
  }
  assert.ok(templates.every(t=>t.body.items?.length===0),"Shipped drafts do not prescribe scheduled tasks");
  const knee=templates.find(t=>t.body.key==="rtm_knee")!;
  const rpm=templates.find(t=>t.body.key==="rpm_bp_followup")!;
  const ccm=templates.find(t=>t.body.key==="ccm_pain_diabetes")!;
  const selectedNote=notes.find(t=>t.body.key==="rtm_followup")!;
  const [rtmTemplate,rpmTemplate,ccmTemplate,noteTemplate]=await Promise.all([knee,rpm,ccm,selectedNote].map(copyAndPublish));
  let rtmPlan;
  for(const [program,template] of [["RTM",rtmTemplate],["RPM",rpmTemplate],["CCM",ccmTemplate]] as const) {
    const p=await request("/patients",{firstName:"Synthetic",lastName:`Starter ${program} ${run}`,dob:"1960-01-01",location:"Garden City",conditions:["Chronic pain","Hypertension","Type 2 diabetes"],medications:[]},201);
    patients.push(p.id);
    const payload={consent:true,deviceSharing:true,careplanTemplateId:template.id};
    await request("/actions",{action:"enroll",patientId:p.id,program,payload:{...payload,careplanTemplateId:knee.id}},409);
    if(program==="RTM") await request("/actions",{action:"enroll",patientId:p.id,program,payload:{...payload,careplanTemplateId:rpmTemplate.id}},409);
    const {record:enrollment}=await request("/actions",{action:"enroll",patientId:p.id,program,payload});
    const chart=await request(`/patients/${p.id}`);
    const plan=chart.records.find((r:{kind:string})=>r.kind==="careplans");
    assert.equal(plan.status,"draft");
    assert.equal(plan.description,"");
    assert.equal(plan.metadata.reconciledAt,undefined);
    assert.equal(plan.metadata.templateId,template.id);
    assert.equal(plan.metadata.templateHash,template.fingerprint);
    assert.deepEqual(plan.metadata.goals,template.body.sections.goals);
    assert.deepEqual(plan.metadata.problems,p.conditions);
    await request("/actions",{action:"signPlan",id:plan.id},400);

    const blank={patientId:p.id,program,title:"Existing patient: review draft",description:"Staff-entered synthetic assessment",metadata:{problems:p.conditions,goals:["Clinician’s original goal"]}};
    const draft=await request("/records/careplans",blank,201);
    await request(`/records/careplans/${draft.id}`,{metadata:{templateId:knee.id}},400,"PATCH");
    const revised=await request(`/records/careplans/${draft.id}`,{metadata:{templateId:template.id,templateVersion:"untrusted-client-value",interventions:template.body.sections.interventions}},200,"PATCH");
    assert.equal(revised.description,blank.description);
    assert.deepEqual(revised.metadata.goals,blank.metadata.goals);
    assert.equal(revised.metadata.templateVersion,template.version);
    assert.equal(revised.metadata.templateHash,template.fingerprint);
    assert.equal((await request(`/records/enrollments/${enrollment.id}`)).status,"active");
    if(program==="RTM") rtmPlan=plan;
  }
  assert.ok(rtmPlan);
  const documented=await request(`/records/careplans/${rtmPlan.id}`,{
    description:"Fictional knee function was reviewed for this synthetic test.",
    metadata:{careTeam:["Simulated clinical reviewer"],expectedOutcome:"The fictional patient will review documented activity goals at the next contact.",
      reconciledAt:date,diagnosis:"Documented synthetic knee pain",therapyReference:"Fictional treating clinician’s plan",exercises:"See the referenced synthetic home program.",complexity:"low"},
  },200,"PATCH");
  const {record:signed}=await request("/actions",{action:"signPlan",id:documented.id});
  assert.equal(signed.metadata.templateHash,rtmTemplate.fingerprint);
  const pdf=await request(`/documents/${signed.id}`);
  assert.ok(pdf.startsWith("%PDF-"));

  const note=await request("/records/notes",{title:"Synthetic follow-up",patientId:signed.patientId,program:"RTM",metadata:{templateId:noteTemplate.id,sectionValues:{}}},201);
  await request("/actions",{action:"signNote",id:note.id},400);
  const values=Object.fromEntries(noteTemplate.body.sections.map((s:{key:string})=>[s.key,"Fictional documentation captured during a local test."]));
  await request(`/records/notes/${note.id}`,{metadata:{sectionValues:values}},200,"PATCH");
  assert.equal((await request("/actions",{action:"signNote",id:note.id})).record.metadata.templateVersion,noteTemplate.version);

  await request(path(rtmTemplate.id,"/retire"),{reason:"End this synthetic test version"});
  const historic=await request(`/records/careplans/${signed.id}`);
  assert.deepEqual(historic.metadata,signed.metadata);
  assert.equal(historic.status,"active");
  await request("/records/careplans",{title:"Retired starter",patientId:signed.patientId,program:"RTM",metadata:{templateId:rtmTemplate.id}},400);
  console.log(`Passed ${checks} requests: bundled catalog, gated activation, three enrollment variants, chart drafts, notes, PDF and preserved signed history.`);
} finally {
  for(const id of published) {
    const row=await request(path(id));
    if(row.status==="published") await request(path(id,"/retire"),{reason:"Close the synthetic validation fixture"});
  }
  for(const id of patients) await request(`/patients/${id}`,{status:"inactive"},200,"PATCH");
}
