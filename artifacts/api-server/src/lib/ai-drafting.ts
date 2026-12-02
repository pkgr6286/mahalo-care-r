import { createHash } from "node:crypto";
import { z } from "zod";
import { db } from "@workspace/db";
import pLimit from "p-limit";
import { addRecord, getPatientRow, allRecords, writeAudit, type Actor } from "./store";
import { AppError } from "./errors";
import type { Action } from "./actions";
import {buildNumericEvidence,assessNumericText} from "./ai-quality";
import { getOpenAIClient } from "./openai-client";
import { AI_PROGRAMS, buildAiContext } from "./ai-context";
import {loadServiceContext} from "./care-coordination";
import {serviceAiRecords} from "./service-ai-context";
import { AI_ACTION_LABELS, clinicalDraftResponseSchema, clinicalInstructions, presentClinicalDraft } from "./ai-presentation";

const limiter=pLimit(2), lastRequest=new Map<string,number>();
const capabilities=new Set(["draftSummary","draftNote","draftMessage","prioritizeQueue","suggestTime"]);
export function isLiveDraft(a:Action) {return capabilities.has(a.action)&&a.payload?.driver==="live";}

export async function generateLiveDraft(actor:Actor,a:Action) {
  if(process.env.DATA_CLASS&&process.env.DATA_CLASS!=="synthetic") throw new AppError(403,"This AI adapter is restricted to synthetic development data");
  if(a.payload?.syntheticConfirmed!==true) throw new AppError(400,"Confirm that the chart contains synthetic demo data only");
  if(a.program && !AI_PROGRAMS.includes(a.program as typeof AI_PROGRAMS[number])) throw new AppError(400,"Choose a supported care program");
  const daysResult=z.union([z.literal(7),z.literal(30),z.literal(90)]).safeParse(a.payload?.lookbackDays??30);
  if(!daysResult.success) throw new AppError(400,"Choose a review window of 7, 30 or 90 days");
  const openai = getOpenAIClient();
  if(limiter.pendingCount>=6) throw new AppError(503,"AI drafting is busy. Retry later; no draft or clinical record has been created.");
  if(Date.now()-(lastRequest.get(actor.id)||0)<10000) throw new AppError(429,"Wait ten seconds between live AI requests");
  lastRequest.set(actor.id,Date.now());
  const patient=await getPatientRow(db,a.patientId), records=(await allRecords(db)).filter(r=>r.patientId===patient.id);
   const serviceSources=!a.program||["BHI","APCM"].includes(a.program)
     ?serviceAiRecords(await loadServiceContext(db,patient)):[];
   const selected=buildAiContext([...records,...serviceSources],a.program??undefined,daysResult.data,new Date(),patient.timezone);
  const {sources}=selected;
  if(!sources.length) throw new AppError(422,"No relevant chart evidence is available for this program and review window. Choose another window or document care first.");
  const references=[
    ...selected.references,
    {sourceId:"patient:condition_list",kind:"chart",program:null,status:"on_file",date:selected.coverage.to,
      label:"Condition list · chart snapshot",excerpt:patient.conditions.join("; ")||"No conditions listed"},
    {sourceId:"patient:medication_list",kind:"chart",program:null,status:"on_file",date:selected.coverage.to,
      label:"Medication list · chart snapshot",excerpt:patient.medications.join("; ")||"No medications listed"},
  ];
  const citationIds=references.map(r=>r.sourceId);
  const numericEvidence=buildNumericEvidence(sources,patient.medications);
  const context={
    synthetic:true,conditions:patient.conditions,medications:patient.medications,
    chartFactSources:{conditions:"patient:condition_list",medications:"patient:medication_list"},
    coverage:selected.coverage,pathway:selected.pathway,sourceRecords:selected.timeline,
    measurementGroups:selected.measurementGroups,
     serviceCaveats:selected.serviceCaveats,
    numericFacts:numericEvidence.facts,
  };
  const instructions=clinicalInstructions(a.action);
  const prompt=JSON.stringify({capability:a.action,program:a.program||null,context});
  const requestHash=createHash("sha256").update(instructions+prompt).digest("hex"),started=Date.now();
  try {
    const response=await limiter(()=>openai.chat.completions.create({
      model:"gpt-5.4-mini",max_completion_tokens:4096,
      messages:[{role:"system",content:instructions},{role:"user",content:prompt}],
      response_format:{type:"json_schema",json_schema:{name:"reviewable_care_draft",strict:true,schema:{
        ...clinicalDraftResponseSchema(citationIds),
      }}},
    },{timeout:30000,maxRetries:2}));
    const content=response.choices[0]?.message.content;
    if(!content) throw new Error("The provider returned no draft content");
    const parsed=presentClinicalDraft(JSON.parse(content),a.action,new Set(citationIds));
    const numericCheck=assessNumericText(parsed.text,numericEvidence);
    return db.transaction(async s=>addRecord(s,"drafts",{
      title:`${AI_ACTION_LABELS[a.action]}${a.program?` · ${a.program}`:""}`,patientId:patient.id,program:a.program,status:"pending",description:parsed.text,
      metadata:{capability:a.action,provider:"openai",model:response.model,promptVersion:"clinical-drafting.3",sourceIds:citationIds,sourceSnapshot:context,
        draftTitle:parsed.title,sectionEvidence:parsed.sections.map(s=>({heading:s.heading,sourceIds:s.sourceIds})),evidenceReferences:references,contextCoverage:selected.coverage,
        numericEvidence,numericCheck,requestHash,responseHash:createHash("sha256").update(content).digest("hex"),reviewRequired:true,reviewWarnings:[...new Set(parsed.reviewWarnings)],usage:response.usage||{},generationMs:Date.now()-started,synthetic:true},
    },actor));
  } catch(error) {
    await writeAudit(db,actor,"ai_draft_failed","practice",patient.id,{capability:a.action,requestHash});
    if(error instanceof AppError) throw error;
    throw new AppError(503,"AI drafting failed or timed out. No draft, note, message, signature or time entry was committed. Retry later or select deterministic test mode.");
  }
}
