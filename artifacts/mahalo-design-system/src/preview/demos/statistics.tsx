import {useState} from "react";
import {Frame,Section} from "../foundations";
import {Stat} from "../../components/ui/statistics";import {Check,Clock} from "lucide-react";
function Demo(){return <Section title="Neutral values, meaningful status accents"><div className="grid gap-3 sm:grid-cols-2">{([undefined,"red","indigo","amber","green"] as const).map((tone,i)=><Stat key={tone??"neutral"} label={tone??"Neutral"} value={[24,3,12,8,21][i]} hint="Illustrative items, not product metrics" tone={tone} icon={i%2?<Clock size={15}/>:<Check size={15}/>}/>)}</div></Section>}

export default function FamilyStory(){return <div data-story="statistics"><Demo/></div>}
