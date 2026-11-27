// Maintainer-only source extraction. Not required to build or consume the donor.
// The caller supplies the source and inventory; nothing reaches outside the package implicitly.
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import ts from "typescript";
const [sourceRoot,inventoryPath,chunkArg]=process.argv.slice(2);
if(!sourceRoot||!inventoryPath||!chunkArg)throw Error("Usage: node scripts/port-catalog.mjs SOURCE_ROOT INVENTORY_JSON CHUNK");
const root=path.resolve(import.meta.dirname,".."),chunk=Number(chunkArg);
const read=p=>fs.readFileSync(p,"utf8");
const write=(p,s)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s);};
const hash=s=>createHash("sha256").update(s).digest("hex");
const inventory=JSON.parse(read(inventoryPath));
const parse=(file)=>ts.createSourceFile(file,read(file),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const declarations=(file,names)=>parse(file).statements.filter(s=>{
 const name=s.name?.text??(ts.isVariableStatement(s)?s.declarationList.declarations[0].name.text:undefined);
 return names.includes(name);
}).map(s=>s.getFullText()).join("\n").trim()+"\n";
const kit=path.join(sourceRoot,"src/components/kit.tsx"),list=path.join(sourceRoot,"src/components/list-tools.tsx");
const cn='import {cn} from "../../lib/utils";\n',react='import * as React from "react";\nimport {useState,type ReactNode} from "react";\n';
const rewrite=(body,dir)=>body.replace(/(['"])@\/([^'"]+)\1/g,(_,quote,spec)=>{
 let dest=spec.replace(/^components\/ui\/(.+)$/,(_m,name)=>"components/ui/"+(name==="dialog"?"dialog":"primitive-"+name));
 return quote+path.relative(path.join(root,dir),path.join(root,"src",dest)).replaceAll("\\","/").replace(/^(?!\.)/,"./")+quote;
});
const records=[];
for(const f of inventory.filter(f=>f.chunk===chunk)){
 const contract=path.join(root,"docs/references/components",f.slug+".md"),contractText=read(contract);
 let modules=[];
 if(chunk===2){
  let code;
  if(["panel","page-header","statistics","product-tabs"].includes(f.slug))code=react+cn+declarations(kit,f.exports);
  else if(f.slug==="confirm-action")code=react+cn+'import {Btn} from "./buttons";\nimport {Field,inputCls} from "./form-fields";\nimport {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from "./dialog";\ntype BtnVariant=NonNullable<React.ComponentProps<typeof Btn>["variant"]>;\n'+declarations(kit,["ConfirmButton"]);
  else if(f.slug==="brand-identity")code=read(path.join(sourceRoot,"src/components/brand.tsx"));
  else if(f.slug==="search-trigger")code=react+cn+'import {Search} from "lucide-react";\n'+declarations(path.join(sourceRoot,"src/components/command-palette.tsx"),["isMac","SearchTrigger"]);
  else code='import {useEffect,useMemo,useState,type ReactNode} from "react";\nimport {ChevronDown,ChevronLeft,ChevronRight,SlidersHorizontal} from "lucide-react";\n'+cn+declarations(list,f.exports);
  const dest=`src/components/ui/${f.slug}.tsx`;write(path.join(root,dest),code);
  modules=[{source:f.sources.join(", "),target:dest,hash:hash(code),adaptation:"Exact named definitions extracted; imports isolated; ConfirmButton's private BtnVariant is inferred from the preserved Btn API."}];
 }else{
  for(const file of f.sources.filter(p=>/\/components\/ui\//.test(p))){
   const base=path.basename(file,".tsx"),dest=`src/components/ui/${base==="dialog"?"dialog":"primitive-"+base}.tsx`;
   const original=read(path.join(sourceRoot,"src/components/ui",path.basename(file)));
   const code=rewrite(original,"src/components/ui");
   write(path.join(root,dest),code);
   write(path.join(root,`docs/references/source-excerpts/${base}.original.tsx.txt`),original);
   modules.push({source:file,target:dest,sourceHash:hash(original),hash:hash(code),adaptation:"Import-only rewrite; implementation and styling unchanged."});
  }
 }
 const full=modules.map(m=>"### "+m.target+"\n\n```tsx\n"+read(path.join(root,m.target))+"```\n").join("\n");
 const examples=f.consumers.slice(0,2).map(file=>{
  const relative=file.replace(/^artifacts\/mahalo-care\//,""),code=read(path.join(sourceRoot,relative)),lines=code.split("\n");
  const i=lines.findIndex(line=>f.exports.some(e=>new RegExp("<"+e+"[\\s/>]").test(line)));
  return i<0?"":`- ${file}:${i+1}\n\n\`\`\`tsx\n${lines.slice(Math.max(0,i-1),Math.min(lines.length,i+5)).join("\n")}\n\`\`\``;
 }).join("\n");
 write(contract,contractText+`\n## Retained implementation evidence\n\n${full}\n## Representative source composition\n\n${examples||"No direct product consumer; this is a source-shipped auxiliary primitive, not the primary product visual authority."}\n\nStyling evidence: \`../source-excerpts/product-styles.css.txt\`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.\n`);
 records.push({...f,modules,status:"ported_pending_validation"});
}
if(chunk===3){
 for(const [name,ext] of [["use-mobile","tsx"],["use-toast","ts"]]){
  const original=read(path.join(sourceRoot,`src/hooks/${name}.${ext}`));
  write(path.join(root,`src/hooks/${name}.tsx`),rewrite(original,"src/hooks"));
  write(path.join(root,`docs/references/source-excerpts/${name}.original.txt`),original);
 }
}
write(path.join(root,`docs/references/chunk-${chunk}-ports.json`),JSON.stringify(records,null,2)+"\n");
console.log(`Ported chunk ${chunk}: ${records.length} families, ${records.reduce((n,r)=>n+r.modules.length,0)} modules. Validate before marking implemented.`);
