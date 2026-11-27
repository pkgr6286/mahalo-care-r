import {useState} from "react";
import {Frame,Section} from "../foundations";
import {KV} from "../../components/ui/key-value";
function Demo(){return <Section title="Small labels, clear values"><Frame><dl className="grid gap-6 sm:grid-cols-3"><KV label="Workspace">Example workspace</KV><KV label="State"><span>Ready for review</span></KV><KV label="Reference"><span className="font-mono tnum">EX-2048</span></KV></dl></Frame></Section>}

export default function FamilyStory(){return <div data-story="key-value"><Demo/></div>}
