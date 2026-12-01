import type {PracticeReport, PracticeReportBundle} from "@workspace/api-zod";
import ExcelJS from "exceljs";

/** Both formats contain exactly the selected report rows; quote formula-leading cells. */
export const safeReportCell=(value:unknown)=>{
  const text=Array.isArray(value)?value.join(" | "):String(value??"");
  return /^\s*[=+\-@]/.test(text)||/^[\t\r\n]/.test(text)?"'"+text:text;
};
export function reportExportRows(bundle:PracticeReportBundle,report:PracticeReport) {
  return report.rows.map(r=>({
    report:report.title,generated_at:bundle.generatedAt,range_start:bundle.start,range_end:bundle.end,time_zone:bundle.timeZone,
    definition:report.definition,time_basis:report.timeBasis,
    patient:r.patientName,mrn:r.mrn,patient_id:r.patientId??"",program:r.program,location:r.location,
    staff:r.staff,event_date_or_period:r.date,status:r.status,measure:r.measure??"",unit:r.unit,detail:r.detail,source_ids:r.sourceIds.join(" | "),selected_scope:bundle.scopeLabel,
  }));
}
export function practiceReportCsv(bundle:PracticeReportBundle,report:PracticeReport) {
  const rows=reportExportRows(bundle,report);
  const columns=Object.keys(rows[0]??{
    report:"",generated_at:"",range_start:"",range_end:"",time_zone:"",definition:"",time_basis:"",
    patient:"",mrn:"",patient_id:"",program:"",location:"",staff:"",event_date_or_period:"",status:"",measure:"",unit:"",detail:"",source_ids:"",selected_scope:"",
  });
  const quote=(value:unknown)=>`"${safeReportCell(value).replaceAll('"','""')}"`;
  return "\uFEFF"+[columns.map(quote).join(","),...rows.map(row=>columns.map(c=>quote(row[c as keyof typeof row])).join(","))].join("\r\n");
}
export async function practiceReportXlsx(bundle:PracticeReportBundle,report:PracticeReport) {
  const book=new ExcelJS.Workbook();
  book.creator="Mahalo Care";
  const meta=book.addWorksheet("Definition");
  meta.columns=[{header:"Field",key:"field",width:22},{header:"Value",key:"value",width:100}];
  for(const [field,value] of Object.entries({report:report.title,generatedAt:bundle.generatedAt,start:bundle.start,end:bundle.end,timeZone:bundle.timeZone,scope:bundle.scopeLabel,definition:report.definition,timeBasis:report.timeBasis,availability:report.availability,rowCount:report.rows.length,total:report.total,unit:report.unit,notice:bundle.notices.join("\n")}))meta.addRow({field,value:safeReportCell(value)});
  const sheet=book.addWorksheet("Evidence");
  const rows=reportExportRows(bundle,report);
  const columns=["report","generated_at","range_start","range_end","time_zone","definition","time_basis","patient","mrn","patient_id","program","location","staff","event_date_or_period","status","measure","unit","detail","source_ids","selected_scope"] as const;
  sheet.columns=columns.map(key=>({header:key,key,width:["detail","definition","time_basis"].includes(key)?65:22}));
  for(const r of rows)sheet.addRow(Object.fromEntries(columns.map(key=>[key,typeof r[key]==="number"?r[key]:safeReportCell(r[key])])));
  for(const s of [meta,sheet]) {
    s.getRow(1).font={bold:true};s.views=[{state:"frozen",ySplit:1}];
    s.getRow(1).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFF4F3EF"}};
  }
  return book.xlsx.writeBuffer();
}
