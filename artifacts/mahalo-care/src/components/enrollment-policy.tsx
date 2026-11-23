import {useListProgramPolicies,getListProgramPoliciesQueryKey} from "@workspace/api-client-react";
import {Pill} from "@/components/kit";
import {activeTemplate,policyTitle} from "@/lib/policy";
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
export function useEnrollmentPolicy(program:string,enabled:boolean) {
  const query=useListProgramPolicies({query:{enabled,queryKey:getListProgramPoliciesQueryKey()}});
  const today=new Date().toISOString().slice(0,10),rows=(query.data?.items??[]).filter(p=>p.kind==="rulepack"&&p.program===program);
  const published=rows.filter(p=>p.status==="published"&&p.effectiveFrom<=today).sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom)||(b.publishedAt??"").localeCompare(a.publishedAt??""))[0];
  const selected=published??rows.find(p=>p.status==="bundled"),eligibility=obj(selected?.body.eligibility);
  const templates=(query.data?.items??[]).filter(p=>p.kind==="careplan_template"&&p.program===program&&activeTemplate(p))
    .sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom)||(b.publishedAt??"").localeCompare(a.publishedAt??""));
  const template=templates.find(p=>p.body.key===selected?.body.careplan_template_key);
  return {query,selected,template,templates,requiresDeviceSharing:Array.isArray(eligibility.required_consents)&&eligibility.required_consents.includes("device_sharing"),conditionMonths:Number(eligibility.condition_min_duration_months??0),visitMonths:Number(eligibility.initiating_visit_required_within_months??0)};
}
export function EnrollmentPolicySummary({selected,template}:Pick<ReturnType<typeof useEnrollmentPolicy>,"selected"|"template">) {
  if(!selected) return null;
  return <div className="rounded-lg border border-border bg-muted/35 p-3 text-xs" data-testid="enrollment-policy">
    <div className="mb-2 flex flex-wrap items-center gap-2 font-medium">Policy {selected.version}<Pill tone="amber">Provisional</Pill></div>
    <p className="leading-relaxed text-muted-foreground">{typeof selected.body.consent_text==="string"?selected.body.consent_text:"Review this program's consent requirements before enrolling."}</p>
    <p className="mt-2 text-muted-foreground">This version is retained with the enrollment. Future policy publication does not change it.</p>
    <p className="mt-2 border-t border-border pt-2" data-testid="text-enrollment-careplan-starter">
      {template ? <>Draft care plan: <span className="font-medium">{policyTitle(template)}</span> · {template.version}. Personalize it in Care plans.</> : "Enrollment will start an unsigned plan with chart details and no template."}
    </p>
  </div>;
}
