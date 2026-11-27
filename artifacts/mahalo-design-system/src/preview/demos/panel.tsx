import {useState} from "react";
import {Frame,Section} from "../foundations";
import {Panel} from "../../components/ui/panel"; import {Btn} from "../../components/ui/buttons";
function Demo(){return <Section title="Header, supporting text and body"><div className="space-y-5"><Panel title="Workspace overview" sub="A concise supporting sentence" action={<Btn size="sm">View details</Btn>}><p className="text-sm">The original source panel: quiet border, 16 px radius, serif title and compact header.</p></Panel><Panel bodyClass="p-6"><p className="text-sm">A body-only panel. No empty header is rendered.</p></Panel></div></Section>}

export default function FamilyStory(){return <div data-story="panel"><Demo/></div>}
