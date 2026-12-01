import {Router} from "express";
import {db} from "@workspace/db";
import {GetPracticeReportsQueryParams,GetPracticeReportsResponse,ExportPracticeReportQueryParams} from "@workspace/api-zod";
import {practiceReports} from "../lib/practice-reports";
import {practiceReportCsv,practiceReportXlsx} from "../lib/practice-report-export";
import {AppError} from "../lib/errors";
import {writeAudit} from "../lib/store";

export const practiceReportsRouter=Router();
practiceReportsRouter.get("/reports/practice",async(req,res):Promise<void>=>{
  const filters=GetPracticeReportsQueryParams.parse(req.query);
  const bundle=await db.transaction(s=>practiceReports(s,res.locals.actor,filters),{isolationLevel:"repeatable read",accessMode:"read only"});
  await writeAudit(db,res.locals.actor,"read_practice_reports","practice",null,{start:bundle.start,end:bundle.end,program:filters.program??null,location:filters.location??null});
  res.setHeader("Cache-Control","private, no-store");
  res.json(GetPracticeReportsResponse.parse(bundle));
});
practiceReportsRouter.get("/reports/practice/export",async(req,res):Promise<void>=>{
  const {report:id,format,...filters}=ExportPracticeReportQueryParams.parse(req.query);
  const bundle=GetPracticeReportsResponse.parse(await db.transaction(s=>practiceReports(s,res.locals.actor,filters),{isolationLevel:"repeatable read",accessMode:"read only"}));
  const report=bundle.reports.find(r=>r.id===id);
  if(!report)throw new AppError(404,"Unknown practice report");
  if(report.availability==="unsupported")throw new AppError(403,"This report is not available for the selected program or your permissions.");
  await writeAudit(db,res.locals.actor,"export_practice_report","practice",null,{report:id,format,rows:report.rows.length,start:bundle.start,end:bundle.end});
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("Content-Disposition",`attachment; filename="mahalo-${id}-${bundle.start}-${bundle.end}.${format}"`);
  if(format==="xlsx"){
    res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").send(Buffer.from(await practiceReportXlsx(bundle,report)));return;
  }
  res.type("text/csv").send(practiceReportCsv(bundle,report));
});
