import {useState} from "react";
import {Frame,Section} from "../foundations";
import {ConfirmButton} from "../../components/ui/confirm-action";
function Demo(){const [message,setMessage]=useState("No action submitted");return <Section title="Explicit confirmation, with an optional reason"><Frame><div className="flex flex-wrap gap-3"><ConfirmButton label="Review change" title="Apply this local example?" desc="No backend is connected." onConfirm={(_reason,close)=>{setMessage("Change confirmed locally");close()}}/><ConfirmButton label="Remove example" title="Remove the example?" desc="This affects only the demonstration." variant="danger" reason onConfirm={(reason,close)=>{setMessage("Reason recorded locally: "+reason);close()}}/><ConfirmButton label="Unavailable" title="Unavailable" disabled onConfirm={()=>{}}/><ConfirmButton label="Pending example" title="Pending state" pending onConfirm={()=>{}}/></div><p className="mt-5 text-xs text-muted-foreground" role="status">{message}</p></Frame></Section>}

export default function FamilyStory(){return <div data-story="confirm-action"><Demo/></div>}
