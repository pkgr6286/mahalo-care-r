import {Pill,StatusPill,ProgramTag,SimLabel,type Tone} from "../../components/ui/badges";
import {Section,Frame} from "../foundations";
function BadgesDemo(){return <>
 <Section title="The complete tone set" eyebrow="Pill"><Frame><div className="flex flex-wrap gap-3">{(["neutral","indigo","red","amber","green","navy","teal"] as Tone[]).map(tone=><Pill key={tone} tone={tone}>{tone}</Pill>)}</div><div className="mt-5 flex flex-wrap gap-3">{(["neutral","indigo","red","amber","green","navy","teal"] as Tone[]).map(tone=><Pill key={tone} tone={tone} dot>{tone}</Pill>)}</div><p className="mt-5 text-xs leading-6 text-muted-foreground">Legacy names remain API-compatible: indigo is the product’s warm accent style; navy is charcoal. Names are not promises of blue or purple.</p></Frame></Section>
 <Section title="Status, explained in words" eyebrow="StatusPill + toneFor"><Frame><div className="flex flex-wrap gap-3">{["active","pending","signed","failed","critical","draft","unknown","sandbox","in_review"].map(value=><StatusPill key={value} value={value}/>)}</div><p className="mt-5 text-xs leading-6 text-muted-foreground">Missing values render nothing. Underscores become spaces. The original mapping is preserved; a target product must review its own status semantics rather than treating these examples as business policy.</p></Frame></Section>
 <Section title="Compact context" eyebrow="ProgramTag · SimLabel"><Frame><div className="flex flex-wrap gap-3"><ProgramTag p="rpm"/><ProgramTag p="rtm"/><ProgramTag p="ccm"/><SimLabel/><SimLabel text="Reference only"/></div></Frame></Section>
 </>;}

export default function FamilyStory(){return <div data-story="badges"><BadgesDemo/></div>}
