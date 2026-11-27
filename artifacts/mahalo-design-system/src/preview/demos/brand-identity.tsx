import {useState} from "react";
import {Frame,Section} from "../foundations";
import {Logo,Mark} from "../../components/ui/brand-identity";
function Demo(){return <Section title="Genuine artwork at source minimum sizes"><Frame><div className="flex flex-wrap items-center gap-10 p-4"><Logo/><Logo height={42}/><Mark size={24}/><Mark size={40}/></div><div className="mt-6 flex flex-wrap items-center gap-10 rounded-xl bg-[hsl(var(--brand-charcoal))] p-8"><Logo light/><Mark light/></div><p className="mt-5 text-xs leading-6 text-muted-foreground">Use the shipped public/brand files in the consumer's public/brand directory, respecting its base path. A new project name does not authorize retyping this lockup.</p></Frame></Section>}

export default function FamilyStory(){return <div data-story="brand-identity"><Demo/></div>}
