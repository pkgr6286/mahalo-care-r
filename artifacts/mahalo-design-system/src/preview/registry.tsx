import {lazy,type ComponentType} from "react";
import {OverviewPage} from "./foundations";

export type PreviewEntry={id:string;name:string;description:string;Page:ComponentType};
export type NavGroup={name:string;entries:PreviewEntry[]};
export const DESIGN_SYSTEM={
  title:"Mahalo Care Design System",
  description:"The product’s actual visual language, captured in code—not a reinterpretation.",
};
const foundation=(name:string)=>lazy(()=>import("./foundations").then(m=>({default:m[name as keyof typeof m] as ComponentType})));
export const OVERVIEW_ENTRY:PreviewEntry={id:"overview",name:"Overview",description:"Source-backed foundations and the five-family fidelity pilot",Page:OverviewPage};
export const NAV_GROUPS:NavGroup[]=[
 {name:"Brand",entries:[{id:"brand-identity",name:"Identity & provenance",description:"Genuine artwork, usage constraints and what comes from the product",Page:foundation("BrandPage")}]},
 {name:"Colors",entries:[{id:"colors-product",name:"Product & identity palettes",description:"32 observed roles, semantic meaning and canonical mark colors",Page:foundation("ColorsPage")}]},
 {name:"Fonts",entries:[{id:"fonts-typography",name:"Typography",description:"Victor Serif Smooth, Noto Sans Mahalo and the source type scale",Page:foundation("TypographyPage")}]},
 {name:"Layout",entries:[{id:"layout-foundations",name:"Space, surfaces & motion",description:"Product dimensions, density, borders, motion and reduced motion",Page:foundation("LayoutPage")}]},
 {name:"Components · pilot",entries:[
  {id:"components-buttons",name:"Buttons",description:"Btn, IconBtn; five variants and two sizes",Page:lazy(()=>import("./demos/buttons"))},
  {id:"components-form-fields",name:"Form fields",description:"Field and the native input styling contract",Page:lazy(()=>import("./demos/form-fields"))},
  {id:"components-badges",name:"Badges & status",description:"Pill, StatusPill, ProgramTag and SimLabel",Page:lazy(()=>import("./demos/badges"))},
  {id:"components-feedback",name:"Feedback states",description:"Loading, empty and retryable error",Page:lazy(()=>import("./demos/feedback"))},
  {id:"components-dialog",name:"Dialog",description:"The source Radix dialog, including focus and dismissal behavior",Page:lazy(()=>import("./demos/dialog"))},
 ]},
 {name:"Adoption",entries:[{id:"adoption-handoff",name:"Package & application plan",description:"What the finished donor will contain, safe adoption and known limitations",Page:foundation("AdoptionPage")}]},
];
export const ALL_ENTRIES=[OVERVIEW_ENTRY,...NAV_GROUPS.flatMap(g=>g.entries)];
if(new Set(ALL_ENTRIES.map(e=>e.id)).size!==ALL_ENTRIES.length)throw Error("Duplicate design-system page IDs");
