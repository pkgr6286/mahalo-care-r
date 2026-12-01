import {useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import {useGetStaffRetirement,useRetireTestStaff} from "@workspace/api-client-react";
import {Btn,Field,ErrorState,inputCls} from "@/components/kit";
import {errMsg} from "@/lib/api";

export function StaffRetirement(){
  const q=useGetStaffRetirement(),retire=useRetireTestStaff(),qc=useQueryClient();
  const [phrase,setPhrase]=useState("");
  return <details className="mb-4 rounded-xl border border-border p-4" data-testid="staff-retirement">
    <summary className="cursor-pointer text-sm font-medium">Retire verified automated-test staff</summary>
    <p className="my-3 text-xs text-muted-foreground">Only exact identities from the worklist, AI-review and workflow test generators qualify. Inactive staff are not automatically test data. Accounts and history are retained; confirmed test identities leave normal lists and cannot sign in or be recreated by synchronization.</p>
    {q.isError?<ErrorState error={q.error} onRetry={()=>q.refetch()}/>:!q.data?<p>Loading preview…</p>:<>
      <p className="text-xs" data-testid="staff-retirement-counts">{q.data.ready} ready · {q.data.retired} already retired · {q.data.candidates.filter(c=>c.state==="blocked").length} need review · {q.data.curatedPatients} curated patients preserved</p>
      {q.data.blockers.map(b=><p key={b} role="alert" className="my-2 text-xs text-destructive">{b}</p>)}
      <ul className="my-3 max-h-64 overflow-y-auto divide-y divide-border text-xs">{q.data.candidates.map(c=><li key={c.id} className="py-2" data-testid={`retirement-candidate-${c.id}`}>
        <p className="font-medium">{c.name} · {c.state}</p><p className="break-all text-muted-foreground">{c.email} · {c.id}</p>
        <p>{c.directoryIds.length} linked directory entries · {c.provenance}</p>{c.blockers.map(b=><p key={b} className="text-destructive">{b}</p>)}
      </li>)}</ul>
      {!!q.data.ready&&<Field label="Type RETIRE VERIFIED TEST STAFF to confirm"><input className={inputCls} value={phrase} onChange={e=>setPhrase(e.target.value)} autoComplete="off" data-testid="input-staff-retirement-confirm"/></Field>}
      <div className="mt-3 flex flex-wrap gap-2"><Btn disabled={retire.isPending||q.isFetching} onClick={()=>{setPhrase("");void q.refetch();}}>Refresh preview</Btn>
        <Btn variant="primary" disabled={!q.data.ready||!!q.data.blockers.length||q.isFetching||retire.isPending||phrase!=="RETIRE VERIFIED TEST STAFF"} data-testid="button-retire-test-staff"
          onClick={()=>retire.mutate({data:{confirmation:phrase,fingerprint:q.data!.fingerprint}},{onSuccess:()=>{setPhrase("");void qc.invalidateQueries();}})}>{retire.isPending?"Retiring…":"Retire ready test identities"}</Btn></div>
      {retire.isError&&<p role="alert" className="mt-2 text-xs text-destructive">{errMsg(retire.error)}</p>}
      {retire.data&&<p role="status" className="mt-2 text-xs" data-testid="result-staff-retirement">Retired {retire.data.retiredAccounts} accounts and {retire.data.retiredDirectoryEntries} directory entries. No history was deleted. Review any blocked candidates separately.</p>}
    </>}
  </details>;
}
