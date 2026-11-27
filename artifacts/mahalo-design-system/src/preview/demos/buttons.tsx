import {useState} from "react";
import {Plus,ArrowRight,Pencil} from "lucide-react";
import {Btn,IconBtn} from "../../components/ui/buttons";
import {Section,Frame} from "../foundations";
import {Guidelines} from "../parts";
function ButtonsDemo(){
 const [count,setCount]=useState(0);
 return <><Section title="Five variants. Two sizes." eyebrow="Btn"><Frame><div className="space-y-6">{(["md","sm"] as const).map(size=><div key={size}><p className="mb-3 text-[11px] text-muted-foreground">{size==="md"?"Default · 36 px high":"Small · 28 px high"}</p><div className="flex flex-wrap gap-3">{(["primary","secondary","ghost","danger","navy"] as const).map(variant=><Btn key={variant} size={size} variant={variant} onClick={()=>setCount(c=>c+1)}>{variant}</Btn>)}</div></div>)}</div><p role="status" className="mt-5 text-xs text-muted-foreground">{count?`${count} local button interaction${count===1?"":"s"}.`:"Click any enabled example. No network request is made."}</p></Frame></Section><Section title="Native behavior, retained"><Frame><div className="flex flex-wrap items-center gap-3"><Btn variant="primary"><Plus size={14}/>Create item</Btn><Btn>Continue<ArrowRight size={14}/></Btn><Btn disabled variant="primary">Unavailable</Btn><Btn disabled>Disabled</Btn><IconBtn label="Edit example" onClick={()=>setCount(c=>c+1)}><Pencil size={14} strokeWidth={1.6}/></IconBtn><IconBtn label="Unavailable edit" disabled><Pencil size={14}/></IconBtn></div></Frame></Section><Guidelines items={[{kind:"do",text:"Use the charcoal/orange primary action for the main next step; let supporting actions remain quieter."},{kind:"dont",text:"Confuse the legacy navy variant name with a blue palette. Its source implementation is charcoal."}]}/><p className="mt-5 text-xs text-muted-foreground">Source behavior is preserved, including native props and disabled controls. IconBtn does not gain an invented loading API.</p></>;
}

export default function FamilyStory(){return <div data-story="buttons"><ButtonsDemo/></div>}
