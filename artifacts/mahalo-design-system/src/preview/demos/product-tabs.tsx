import {useState} from "react";
import {Frame,Section} from "../foundations";
import {Tabs} from "../../components/ui/product-tabs";
function Demo(){const [value,setValue]=useState("overview");return <Section title="Compact navigation with optional counts"><Frame><Tabs tabs={[{id:"overview",label:"Overview"},{id:"activity",label:"Activity",count:12},{id:"files",label:"Files",count:0}]} value={value} onChange={setValue}/><p className="mt-5 text-sm" role="status">Selected: {value}</p><p className="mt-4 text-xs text-muted-foreground">Preserved source behavior: click/selected-state tabs. This helper does not implement the full WAI-ARIA arrow-key tab pattern; use the Radix primitive tabs when that behavior is required.</p></Frame></Section>}

export default function FamilyStory(){return <div data-story="product-tabs"><Demo/></div>}
