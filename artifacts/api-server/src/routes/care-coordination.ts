import { Router } from "express";
import { db } from "@workspace/db";
import {
  GetCareCoordinationParams, GetCareCoordinationQueryParams,
  SaveCareCoordinationParams, SaveCareCoordinationBody,
  SavePracticeServiceEvidenceBody,SetApcmAvailabilityBody,
} from "@workspace/api-zod";
import { careCoordinationWorkspace, saveCoordinationEvidence } from "../lib/care-coordination";
import { writeAudit, type Actor } from "../lib/store";
import {coordinationResponse,practiceSetupResponse} from "../lib/care-coordination-response";
import {practiceServiceSetup,savePracticeServiceEvidence,setApcmAvailability} from "../lib/practice-service-setup";
import type {Store} from "../lib/store";

export const careCoordinationRouter=Router();
const setupResponse=async(s:Store,actor:Actor)=>practiceSetupResponse(await practiceServiceSetup(s,actor));
careCoordinationRouter.get("/care/program-setup",async(_req,res):Promise<void>=>{
  const actor=res.locals.actor as Actor;
  const result=await db.transaction(s=>setupResponse(s,actor),{isolationLevel:"repeatable read",accessMode:"read only"});
  await writeAudit(db,actor,"read_practice_service_setup","practice");
  res.setHeader("Cache-Control","private, no-store");res.json(result);
});
careCoordinationRouter.post("/care/program-setup",async(req,res):Promise<void>=>{
  const {entity}=SavePracticeServiceEvidenceBody.parse(req.body),actor=res.locals.actor as Actor;
  const result=await db.transaction(async s=>{
    await savePracticeServiceEvidence(s,actor,entity,req.body.evidence);
    return setupResponse(s,actor);
  });
  res.setHeader("Cache-Control","private, no-store");res.json(result);
});
careCoordinationRouter.patch("/care/program-setup/apcm",async(req,res):Promise<void>=>{
  const {enabled}=SetApcmAvailabilityBody.parse(req.body),actor=res.locals.actor as Actor;
  const result=await db.transaction(async s=>{
    await setApcmAvailability(s,actor,enabled);
    return setupResponse(s,actor);
  });
  res.setHeader("Cache-Control","private, no-store");res.json(result);
});
careCoordinationRouter.get("/patients/:id/care-coordination",async(req,res):Promise<void>=>{
  const {id}=GetCareCoordinationParams.parse(req.params);
  const {period}=GetCareCoordinationQueryParams.parse(req.query);
  const actor=res.locals.actor as Actor;
  const workspace=await db.transaction(async s=>coordinationResponse(await careCoordinationWorkspace(s,actor,id,period)),{isolationLevel:"repeatable read",accessMode:"read only"});
  await writeAudit(db,actor,"read_care_coordination",id,id,{period});
  res.setHeader("Cache-Control","private, no-store");
  res.json(workspace);
});
careCoordinationRouter.post("/patients/:id/care-coordination/:entity",async(req,res):Promise<void>=>{
  const {id,entity}=SaveCareCoordinationParams.parse(req.params);
  // Validate the envelope and preserve the original calendar strings for strict date validation.
  const {period}=SaveCareCoordinationBody.parse(req.body);
  const actor=res.locals.actor as Actor;
  const workspace=await db.transaction(async s=>{
    await saveCoordinationEvidence(s,actor,id,entity,req.body.evidence,period);
    return coordinationResponse(await careCoordinationWorkspace(s,actor,id,period));
  });
  res.setHeader("Cache-Control","private, no-store");
  res.json(workspace);
});
