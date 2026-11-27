import {useState} from "react";
import {Frame,Section} from "../foundations";
import {PageHeader} from "../../components/ui/page-header";import {Btn} from "../../components/ui/buttons";
function Demo(){return <Section title="A page begins with a clear hierarchy"><Frame><PageHeader eyebrow="Workspace" title="Your team, at a glance" desc="Supporting copy has a constrained measure and a quieter color." actions={<><Btn>Import</Btn><Btn variant="primary">Create item</Btn></>}/><PageHeader title="A title without supporting content"/></Frame></Section>}

export default function FamilyStory(){return <div data-story="page-header"><Demo/></div>}
