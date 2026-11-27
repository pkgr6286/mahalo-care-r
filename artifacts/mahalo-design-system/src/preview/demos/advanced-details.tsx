import {useState} from "react";
import {Frame,Section} from "../foundations";
import {AdvancedDetails} from "../../components/ui/advanced-details";
function Demo(){return <Section title="Technical information stays secondary"><AdvancedDetails><p className="leading-6">This disclosure is closed by default. Press Enter or Space on its summary to expand it. It uses native details/summary behavior.</p></AdvancedDetails></Section>}

export default function FamilyStory(){return <div data-story="advanced-details"><Demo/></div>}
