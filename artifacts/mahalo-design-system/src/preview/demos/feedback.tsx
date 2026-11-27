import {useState} from "react";
import {SkeletonRows,ErrorState,EmptyState} from "../../components/ui/feedback";
import {Btn} from "../../components/ui/buttons";
import {inputCls} from "../../components/ui/form-fields";
import {Section,Frame} from "../foundations";
function FeedbackDemo(){
 const [state,setState]=useState("empty"),[tries,setTries]=useState(0);
 return <><Section title="Make every state understandable"><Frame><label className="mb-5 block max-w-xs text-xs font-medium">Example state<select className={`${inputCls} mt-2`} value={state} onChange={e=>setState(e.target.value)}><option value="empty">Empty</option><option value="loading">Loading</option><option value="error">Error</option></select></label>{state==="empty"?<EmptyState title="No items yet" desc="Explain what belongs here and offer a relevant next step." action={<Btn onClick={()=>setState("loading")}>Show loading example</Btn>}/>:state==="loading"?<SkeletonRows rows={3}/>:<ErrorState error={{data:{error:"This is an intentional local example, not a failed server request."}}} onRetry={()=>setTries(v=>v+1)}/>}<p role="status" className="mt-4 text-xs text-muted-foreground">Retries observed locally: {tries}. No network calls or stored data.</p></Frame></Section><Section title="Three source components"><Frame><p className="text-xs leading-6 text-muted-foreground">SkeletonRows: configurable row count and className. EmptyState: title, description, optional action and icon. ErrorState: unknown-error formatting plus an optional retry callback. The formatter is a pure local adapter extracted from the product; the clinical API client is not imported.</p></Frame></Section></>;
}

export default function FamilyStory(){return <div data-story="feedback"><FeedbackDemo/></div>}
