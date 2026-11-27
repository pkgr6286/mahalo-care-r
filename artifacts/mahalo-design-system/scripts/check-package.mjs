import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const root=path.resolve(import.meta.dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const hash=s=>createHash("sha256").update(s).digest("hex");
const catalog=JSON.parse(read("docs/references/catalog.json")),pkg=JSON.parse(read("package.json"));
const checks=[];const check=(name,condition)=>{assert.ok(condition,name);checks.push(name);};
check("Exactly 68 unique source families",catalog.length===68&&new Set(catalog.map(f=>f.slug)).size===68);
check("All families implemented",catalog.every(f=>f.status==="implemented"));
const expected=catalog.flatMap(f=>f.modules.map(m=>m.path)).sort();
const actual=fs.readdirSync(path.join(root,"src/components/ui")).map(f=>"src/components/ui/"+f).sort();
check("69 modules exactly match the catalog",actual.length===69&&JSON.stringify(actual)===JSON.stringify(expected));
const stories=fs.readdirSync(path.join(root,"src/preview/demos")).sort();
check("Exactly one story per family",JSON.stringify(stories)===JSON.stringify(catalog.map(f=>f.slug+".tsx").sort()));
const registry=read("src/preview/registry.tsx"),registered=[...registry.matchAll(/import\("\.\/demos\/([^"]+)"\)/g)].map(m=>m[1]).sort();
check("Every story registered once and lazily",JSON.stringify(registered)===JSON.stringify(catalog.map(f=>f.slug).sort()));
for(const f of catalog){
 check("Retained source contract: "+f.slug,fs.existsSync(path.join(root,f.contract)));
 check("Story ready marker: "+f.slug,read(f.story).includes(`data-story="${f.slug}"`));
 for(const m of f.modules){
  check("Fidelity checksum: "+m.path,hash(read(m.path))===m.sha256);
  const spec=pkg.name+"/"+m.path.replace(/^src\//,"").replace(/\.tsx$/,"");
  check("Public export resolves: "+spec,fs.existsSync(new URL(import.meta.resolve(spec))));
 }
}
for(const spec of [pkg.name,pkg.name+"/tokens",pkg.name+"/styles.css",pkg.name+"/hooks/use-toast",pkg.name+"/hooks/use-mobile",pkg.name+"/lib/utils"]){
 check("Shared entry resolves: "+spec,fs.existsSync(new URL(import.meta.resolve(spec))));
}
const tree=(dir)=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?tree(path.join(dir,e.name)):[path.join(dir,e.name)]);
for(const file of tree(path.join(root,"src"))){
 if(file.endsWith(".css"))continue;
 check("Package source is TSX: "+path.relative(root,file),file.endsWith(".tsx"));
 const code=fs.readFileSync(file,"utf8");
 check("No clinical/workspace API import: "+path.relative(root,file),!/(?:from\s+|import\()["'](?:@\/|@workspace\/api|@workspace\/db)/.test(code));
 for(const m of code.matchAll(/(?:from\s*|import\s*\()\s*["'](\.[^"']+)["']/g)){
  const spec=m[1].split("?")[0],dest=path.resolve(path.dirname(file),spec);
  check("Relative import stays inside donor: "+path.relative(root,file)+" → "+spec,dest.startsWith(root+path.sep));
  check("Relative import exists: "+path.relative(root,file)+" → "+spec,["",".tsx",".css",".json",".mjs","/index.tsx"].some(ext=>fs.existsSync(dest+ext)));
 }
}
const tokens=JSON.parse(read("tokens.json")),css=read("src/index.css");
const roles=Object.keys(tokens.color.light);
check("Both modes expose all 32 roles",roles.length===32&&JSON.stringify(roles)===JSON.stringify(Object.keys(tokens.color.dark)));
for(const name of roles){
 const v=tokens.color.light[name],key="--"+name.replace(/([a-z])([A-Z])/g,"$1-$2").replace(/chart(\d)/,"chart-$1").toLowerCase();
 check("Faithful identical source mode: "+name,JSON.stringify(v)===JSON.stringify(tokens.color.dark[name]));
 check("Exact source HSL generated: "+name,css.includes(`${key}: ${v.$extensions["health.mahalo.source"].cssChannels};`));
}
check("No unresolved token placeholders",!css.includes("__DS_"));
const logos=JSON.parse(read("docs/references/logos/manifest.json"));
for(const asset of logos)check("Genuine sanitized logo hash: "+asset.file,hash(fs.readFileSync(path.join(root,"public/brand",asset.file)))===asset.sha256);
check("Favicon is the genuine mark",read("public/favicon.svg")===read("public/brand/mahalo-mark-color.svg"));
const faces=[...css.matchAll(/data:font\/(?:otf|woff2);base64,([A-Za-z0-9+/=]+)/g)].map(m=>hash(Buffer.from(m[1],"base64")));
const fontFiles=fs.readdirSync(path.join(root,"public/brand/fonts"));
for(const name of fontFiles)check("Embedded actual font: "+name,faces.includes(hash(fs.readFileSync(path.join(root,"public/brand/fonts",name)))));
check("Four real font files shipped",fontFiles.length===4);
check("No workspace/catalog dependency protocols",![...Object.values(pkg.dependencies??{}),...Object.values(pkg.devDependencies??{})].some(v=>/^(workspace|catalog):/.test(v)));
check("Standalone TypeScript configuration",!JSON.parse(read("tsconfig.json")).extends);
check("Six complete adoption prompts",fs.readdirSync(path.join(root,"prompts")).filter(f=>f.endsWith(".md")).length===6);
check("Offline illustrated guide has no external runtime",!/<(?:script|img|link)[^>]+(?:src|href)=["']https?:/i.test(read("public/handbook.html")));
check("Handbook embeds every prompt",fs.readdirSync(path.join(root,"prompts")).every(f=>read("public/handbook.html").includes(f.replace(".md",""))));
console.log(`PASS: ${checks.length} package integrity, source-hash, export, import-boundary, catalog, asset and token checks.`);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({checkedAt:new Date().toISOString(),checks},null,2));
