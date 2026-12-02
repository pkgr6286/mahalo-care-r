import { Router } from "express";
import { db } from "@workspace/db";
import {
  GetCareCoordinationParams, GetCareCoordinationQueryParams,
  SaveCareCoordinationParams, SaveCareCoordinationBody,
} from "@workspace/api-zod";
import { careCoordinationWorkspace, saveCoordinationEvidence } from "../lib/care-coordination";
import { writeAudit, type Actor } from "../lib/store";
import {coordinationResponse} from "../lib/care-coordination-response";

export const careCoordinationRouter=Router();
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
