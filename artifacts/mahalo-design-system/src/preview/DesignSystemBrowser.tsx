import {Suspense,useEffect,useMemo,useState} from "react";
import {ArrowUpRight,BookOpen,Menu,Search,Sun,X} from "lucide-react";
import {ALL_ENTRIES,DESIGN_SYSTEM,NAV_GROUPS,OVERVIEW_ENTRY} from "./registry";
import {inputCls} from "../components/ui/form-fields";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "../components/ui/dialog";

const BASE=import.meta.env.BASE_URL;
function readPage(){
 const id=new URLSearchParams(window.location.hash.slice(1)).get("page");
 return ALL_ENTRIES.some(e=>e.id===id)?id!:OVERVIEW_ENTRY.id;
}
export function DesignSystemBrowser(){
 const [selected,setSelected]=useState(readPage);
 const [query,setQuery]=useState("");
 const [open,setOpen]=useState(false);
 const [compat,setCompat]=useState(false);
 useEffect(()=>{const change=()=>{setSelected(readPage());setOpen(false);window.scrollTo(0,0);};window.addEventListener("hashchange",change);return()=>window.removeEventListener("hashchange",change);},[]);
 useEffect(()=>{document.documentElement.classList.toggle("dark",compat);return()=>document.documentElement.classList.remove("dark");},[compat]);
 useEffect(()=>{const media=window.matchMedia("(min-width: 768px)");const resize=()=>{if(media.matches)setOpen(false);};media.addEventListener("change",resize);return()=>media.removeEventListener("change",resize);},[]);
 const groups=useMemo(()=>NAV_GROUPS.map(g=>({...g,entries:g.entries.filter(e=>`${g.name} ${e.name} ${e.description}`.toLowerCase().includes(query.toLowerCase()))})).filter(g=>g.entries.length),[query]);
 const active=ALL_ENTRIES.find(e=>e.id===selected)??OVERVIEW_ENTRY;
 const Page=active.Page;
 useEffect(()=>{document.title=active.id==="overview"?DESIGN_SYSTEM.title:`${active.name} · ${DESIGN_SYSTEM.title}`;document.querySelector('meta[name="description"]')?.setAttribute("content",active.description);},[active.id,active.name,active.description]);
 const navigate=(id:string)=>{window.location.hash=new URLSearchParams({page:id}).toString();setOpen(false);};
 const nav=<>
  <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
  <div className="flex h-[88px] items-center justify-between border-b border-sidebar-border px-6">
   <a href={BASE} aria-label="Mahalo design system overview"><img src={`${BASE}brand/mahalo-care-color.svg`} alt="Mahalo Care" className="w-[152px] max-w-full" /></a>
   <button className="rounded-full p-2 md:hidden" aria-label="Close navigation" onClick={()=>setOpen(false)}><X size={17}/></button>
  </div>
  <div className="px-5 pt-5"><div className="mb-4 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground"><span>Design reference</span><span className="rounded border border-border px-1.5 py-0.5 tracking-[.07em]">Source-backed</span></div>
   <label className="relative block"><Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.6}/><input value={query} onChange={e=>setQuery(e.target.value)} className={`${inputCls} h-8 pl-8 text-xs`} placeholder="Find a foundation…" aria-label="Search design system"/></label>
  </div>
  <nav aria-label="Design system navigation" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-5">
   {(!query||"overview".includes(query.toLowerCase()))&&<button onClick={()=>navigate("overview")} aria-current={selected==="overview"?"page":undefined} className="ds-nav flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px]"><BookOpen size={15} strokeWidth={1.6}/>Overview</button>}
   {groups.map(g=><section key={g.name}><h2 className="mb-1.5 px-3 font-sans text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">{g.name}</h2><div>{g.entries.map(e=><button key={e.id} onClick={()=>navigate(e.id)} aria-current={selected===e.id?"page":undefined} className="ds-nav mb-0.5 block w-full rounded-lg px-3 py-1.5 text-left text-[12px] leading-5">{e.name}</button>)}</div></section>)}
   {!groups.length&&query&&<p className="p-3 text-xs text-muted-foreground">No sections match “{query}”.</p>}
  </nav>
  <div className="border-t border-sidebar-border px-6 py-4 text-[11px] leading-5 text-muted-foreground">Extracted from the product.<br/>Built to travel without its data.</div>
 </>;
 return <div className="min-h-screen bg-background text-foreground md:grid md:grid-cols-[248px_minmax(0,1fr)]">
  <aside className="sticky top-0 hidden h-screen min-h-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">{nav}</aside>
  <Dialog open={open} onOpenChange={setOpen}><DialogContent className="left-0 top-0 flex h-dvh w-[280px] max-w-[90vw] translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-sidebar p-0 [&>button]:hidden" onCloseAutoFocus={e=>{e.preventDefault();document.querySelector<HTMLButtonElement>('button[aria-label="Open navigation"]')?.focus();}}><DialogTitle className="sr-only">Navigation</DialogTitle><DialogDescription className="sr-only">Browse the design-system foundations, components and adoption instructions.</DialogDescription>{nav}</DialogContent></Dialog>
  <div className="min-w-0">
   <header className="flex min-h-[72px] flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-8 lg:px-12">
    <div className="flex items-center gap-3"><button className="rounded-full p-1 md:hidden" aria-label="Open navigation" onClick={()=>setOpen(true)}><Menu size={19} strokeWidth={1.6}/></button><span className="text-xs text-muted-foreground">Mahalo Care <span className="px-2 text-border">/</span> <span className="text-foreground">Design system</span></span></div>
    <div className="flex flex-wrap items-center gap-4"><button onClick={()=>setCompat(v=>!v)} aria-pressed={compat} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1.5 text-[11px]"><Sun size={13} strokeWidth={1.6}/>{compat?".dark · light-compatible":"Light · source theme"}</button><a href="https://mahalo.health/brand" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">Brand source<ArrowUpRight size={12}/></a></div>
   </header>
   <main id="main" className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-10"><div className="mx-auto max-w-[1120px]">
    {active.id!=="overview"&&<header className="mb-9 border-b border-border pb-7"><p className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--brand-orange))]"/>The source-backed library</p><h1 className="text-[34px] leading-tight sm:text-[42px]">{active.name}</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">{active.description}</p></header>}
    <Suspense fallback={<p role="status" className="py-10 text-sm text-muted-foreground">Loading the source reference…</p>}><Page/></Suspense>
    <footer className="mt-12 flex flex-wrap justify-between gap-3 border-t border-border pt-5 text-[10px] leading-5 text-muted-foreground"><span>{DESIGN_SYSTEM.title} · complete source-backed catalog</span><span>68 families · 69 modules · 6 adoption prompts</span></footer>
   </div></main>
  </div>
 </div>;
}
