import {Router} from "express";
import {db} from "@workspace/db";
import {GetPatientBillingPreviewParams,GetPatientBillingPreviewQueryParams,GetPatientBillingPreviewResponse} from "@workspace/api-zod";
import {previewPatientBilling} from "../lib/billing-preview";

export const billingPreviewRouter=Router();
billingPreviewRouter.get("/patients/:id/billing-preview",async(req,res):Promise<void>=>{
  const {id}=GetPatientBillingPreviewParams.parse(req.params);
  const {period}=GetPatientBillingPreviewQueryParams.parse(req.query);
  // PostgreSQL enforces no writes, including accidental writes added in a future refactor.
  const result=await db.transaction(s=>previewPatientBilling(s,res.locals.actor,id,period),{
    isolationLevel:"repeatable read",accessMode:"read only",
  });
  res.setHeader("Cache-Control","private, no-store");
  res.json(GetPatientBillingPreviewResponse.parse(result));
});
