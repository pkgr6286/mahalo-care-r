import {useState} from "react";
import type {Patient} from "@workspace/api-client-react";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from "@/components/ui/dialog";
import {Btn,Field,inputCls} from "@/components/kit";
import {useSaveRecord} from "@/lib/api";

export function ContactLogDialog({patient,open,onOpenChange}:{patient:Patient;open:boolean;onOpenChange:(v:boolean)=>void}) {
  const {save,pending}=useSaveRecord();
  const [program,setProgram]=useState(patient.programs[0]??"");
  const [method,setMethod]=useState("phone"),[outcome,setOutcome]=useState("completed");
  const [when,setWhen]=useState(""),[summary,setSummary]=useState("");
  const [synthetic,setSynthetic]=useState(true),[attested,setAttested]=useState(false);
  const valid=Boolean(program&&when&&Number.isFinite(Date.parse(when))&&Date.parse(when)<=Date.now()&&summary.trim().length>=20&&attested);
  const submit=()=> {
    if(!valid)return;
    save("interactions",{patientId:patient.id,program,title:"Contact attestation",status:outcome==="completed"?"completed":"attempted",
      description:summary.trim(),date:new Date(when).toISOString(),metadata:{kind:"manual_contact",contactMethod:method,outcome,simulated:synthetic,attested}},
      undefined,()=>{onOpenChange(false);setSummary("");setWhen("");setAttested(false);});
  };
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
    <DialogHeader><DialogTitle>Record contact</DialogTitle><DialogDescription>Document a conversation or an attempt that already occurred. This does not place a call, connect a video visit or add clinical time.</DialogDescription></DialogHeader>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Program"><select className={inputCls} value={program} onChange={e=>setProgram(e.target.value)} data-testid="select-contact-program">{!program&&<option value="">Select program</option>}{patient.programs.map(p=><option key={p}>{p}</option>)}</select></Field>
      <Field label="Method"><select className={inputCls} value={method} onChange={e=>setMethod(e.target.value)} data-testid="select-contact-method"><option value="phone">Phone</option><option value="video">Video</option></select></Field>
      <Field label="Outcome"><select className={inputCls} value={outcome} onChange={e=>{setOutcome(e.target.value);setAttested(false);}} data-testid="select-contact-outcome"><option value="completed">Completed conversation</option><option value="attempted">No answer</option><option value="voicemail">Voicemail left</option></select></Field>
      <Field label="Contact date and time"><input type="datetime-local" className={inputCls} value={when} onChange={e=>setWhen(e.target.value)} data-testid="input-contact-when"/></Field>
    </div>
    <Field label="Clinical summary"><textarea className={`${inputCls} min-h-24`} value={summary} onChange={e=>setSummary(e.target.value)} placeholder="What was discussed, agreed next steps, or the outcome of the attempt…" data-testid="input-contact-summary"/></Field>
    <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={synthetic} onChange={e=>{setSynthetic(e.target.checked);setAttested(false);}} data-testid="check-contact-synthetic"/><span>Demonstration only — exclude this example from actual live-contact evidence.</span></label>
    <p className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">Only an actual completed two-way conversation can establish live-contact evidence. Attempts, voicemail and demonstration entries do not. Record any actual clinical time separately; billing still checks all other requirements.</p>
    <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={attested} onChange={e=>setAttested(e.target.checked)} data-testid="check-contact-attested"/><span>{synthetic?"I reviewed these synthetic example details. No actual conversation is being asserted.":"I confirm these details accurately describe actual contact or an actual attempt."}</span></label>
    <DialogFooter><Btn onClick={()=>onOpenChange(false)}>Cancel</Btn><Btn variant="primary" disabled={!valid||pending} onClick={submit} data-testid="button-save-contact">{pending?"Saving…":"Record contact"}</Btn></DialogFooter>
  </DialogContent></Dialog>;
}
