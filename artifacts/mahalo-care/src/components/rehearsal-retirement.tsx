import {useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import {Archive,RotateCw} from "lucide-react";
import {useGetRehearsalRetirement,useRetireRehearsalCharts} from "@workspace/api-client-react";
import {Btn,Field,Panel,ErrorState,inputCls} from "@/components/kit";
import {useToast} from "@/hooks/use-toast";
import {errMsg} from "@/lib/api";

const phrase="RETIRE REHEARSAL CHARTS";
export function RehearsalRetirement() {
  const [open,setOpen]=useState(false),[confirmation,setConfirmation]=useState("");
  const query=useGetRehearsalRetirement({query:{enabled:open,retry:false,refetchOnWindowFocus:false}});
  const client=useQueryClient(),{toast}=useToast();
  const retire=useRetireRehearsalCharts({mutation:{
    onSuccess:async result=>{
      setConfirmation("");
      toast({title:"Rehearsal charts retired",description:`${result.retiredPatients} charts retired. Signed documents and audit history were preserved.`});
      await client.invalidateQueries();
    },
    onError:async error=>{
      toast({title:"Cleanup not applied",description:errMsg(error),variant:"destructive"});
      setConfirmation("");await query.refetch();
    },
  }});
  const p=query.data;
  const blocked=!p||p.blockers.length>0||p.readyToRetire===0;
  return <Panel title={<span className="inline-flex items-center gap-2"><Archive className="h-4 w-4" strokeWidth={1.6}/>Customer sandbox cleanup</span>}
    sub="Retire only the two owner-approved rehearsal charts; keep the curated demo practice.">
    <div className="space-y-4 text-sm" data-testid="rehearsal-retirement">
      <p className="text-muted-foreground">This is not a reset or a delete. Retired charts and linked work leave customer-facing lists and routine processing. Signed records, PDFs and audit history stay retained. Their patient logins are disabled.</p>
      {!open?<Btn data-testid="preview-rehearsal-retirement" onClick={()=>setOpen(true)}>Review cleanup</Btn>:<>
        {query.isLoading&&<p>Loading retirement preview…</p>}
        {query.isError&&<ErrorState error={query.error} onRetry={()=>query.refetch()}/>}
        {p&&<>
          <p data-testid="retirement-curated-count"><strong>{p.curatedPatients} curated demo patients will be kept.</strong> Templates and practice configuration are unchanged.</p>
          <ul className="divide-y divide-border rounded-xl border border-border px-4">
            {p.candidates.map(c=><li key={c.id} className="space-y-1 py-3" data-testid={`retirement-candidate-${c.id}`}>
              <div className="font-medium">{c.name} · {c.mrn}</div>
              <div className="text-xs text-muted-foreground">{c.state==="ready"?"Ready to retire":c.state==="retired"?"Already retired":c.state==="missing"?"Not present":"Blocked"} · {c.recordCount} retained records · {c.signedRecordCount} signed records · {c.documentCount} retained PDFs · {c.portalAccounts} patient accounts</div>
            </li>)}
          </ul>
          {p.blockers.map(message=><p role="alert" key={message} className="text-destructive">{message}</p>)}
          {!p.readyToRetire&&!p.blockers.length&&<p role="status">No approved rehearsal charts remain in the customer-facing roster.</p>}
          {!!p.readyToRetire&&<div className="space-y-3 rounded-xl border border-border bg-secondary/40 p-4">
            <p className="text-xs text-muted-foreground">Older rehearsal instructions referencing these charts will no longer open. Use the retained named demo patients instead. Review the exact targets above before continuing.</p>
            <Field label={`Type ${phrase} to confirm`}><input className={inputCls} value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={retire.isPending} autoComplete="off" spellCheck={false} data-testid="retirement-confirmation"/></Field>
          </div>}
          <div className="flex flex-wrap gap-2">
            <Btn variant="ghost" disabled={retire.isPending} onClick={()=>{setOpen(false);setConfirmation("");}}>Cancel</Btn>
            <Btn disabled={retire.isPending||query.isFetching} onClick={()=>{setConfirmation("");void query.refetch();}}>Refresh preview</Btn>
            <Btn variant="primary" data-testid="confirm-rehearsal-retirement" disabled={blocked||query.isFetching||retire.isPending||confirmation!==phrase}
              onClick={()=>p&&retire.mutate({data:{confirmation,fingerprint:p.fingerprint}})}>
              {retire.isPending?<><RotateCw className="h-3.5 w-3.5 animate-spin"/>Retiring…</>:"Retire approved rehearsal charts"}
            </Btn>
          </div>
        </>}
      </>}
    </div>
  </Panel>;
}
