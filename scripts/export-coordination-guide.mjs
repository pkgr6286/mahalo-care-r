import {readFile,writeFile,mkdir} from "node:fs/promises";

const root=new URL("../",import.meta.url);
const md=await readFile(new URL("docs/BHI-APCM-STAFF-GUIDE.md",root),"utf8");
const css=await readFile(new URL("artifacts/mahalo-care/src/index.css",root),"utf8");
const token=name=>{
  const value=css.match(new RegExp(`--${name}:\\s*([\\d.]+\\s+[\\d.]+%\\s+[\\d.]+%)`))?.[1];
  if(!value)throw new Error(`Missing product color token: ${name}`);
  return `hsl(${value})`;
};
const font=async(name,type)=>`url(data:${type};base64,${(await readFile(new URL(`artifacts/mahalo-care/public/brand/fonts/${name}`,root))).toString("base64")})`;
const bodyFont=await font("noto-sans-mahalo-latin.woff2","font/woff2");
const headingFont=await font("victor-serif-smooth-400.otf","font/otf");
const escape=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const inline=s=>escape(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/`(.+?)`/g,"<code>$1</code>");
const blocks=md.trim().split(/\n\s*\n/).map(block=>{
  const heading=block.match(/^(#{1,4}) (.+)$/);
  if(heading)return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
  if(block.startsWith("|"))return `<div class="table-wrap"><table>${block.split("\n").filter(l=>!/^\|[\s:|-]+\|$/.test(l)).map((l,i)=>`<tr>${l.split("|").slice(1,-1).map(c=>`<${i===0?"th":"td"}>${inline(c.trim())}</${i===0?"th":"td"}>`).join("")}</tr>`).join("")}</table></div>`;
  if(/^[-*] |^\d+\. /.test(block)){
    const ordered=/^\d+\./.test(block),tag=ordered?"ol":"ul";
    return `<${tag}>${block.split(/\n(?=(?:[-*] |\d+\. ))/).map(l=>`<li>${inline(l.replace(/^[-*] |^\d+\. /,"").replaceAll("\n"," "))}</li>`).join("")}</${tag}>`;
  }
  return `<p>${inline(block.replaceAll("\n"," "))}</p>`;
}).join("\n");
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BHI, CoCM and APCM staff guide · Mahalo Care</title><style>
@font-face{font-family:MahaloSans;src:${bodyFont}}@font-face{font-family:MahaloSerif;src:${headingFont}}:root{color-scheme:light}
*{box-sizing:border-box}body{margin:0;background:${token("background")};color:${token("foreground")};font:14px/1.75 MahaloSans,sans-serif}main{max-width:940px;margin:auto;padding:44px 32px 80px}
.brand{border-bottom:1px solid ${token("border")};padding-bottom:20px;color:${token("muted-foreground")};font-size:12px;letter-spacing:.08em}
h1,h2,h3{font-family:MahaloSerif,serif;font-weight:400;line-height:1.2}h1{font-size:40px;margin:32px 0 22px}h2{font-size:28px;margin:40px 0 14px;border-top:1px solid ${token("border")};padding-top:25px}h3{font-size:22px;margin:28px 0 12px}
p,ul,ol{margin:14px 0}li{padding-left:4px;margin:8px 0}strong{font-weight:700}code{font-size:.93em}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;font-size:12px;line-height:1.6}td,th{text-align:left;vertical-align:top;padding:12px;border:1px solid ${token("border")}}th{font-weight:700}td:first-child{min-width:150px}
footer{margin-top:40px;border-top:1px solid ${token("border")};padding-top:20px;color:${token("muted-foreground")};font-size:12px}
@media(max-width:600px){main{padding:24px 20px}h1{font-size:32px}}@media print{body{font-size:10pt;background:white}main{padding:0;max-width:none}h1{font-size:26pt}h2{font-size:18pt}h3{font-size:14pt}h1,h2,h3{break-after:avoid}tr{break-inside:avoid}.table-wrap{overflow:visible}@page{size:A4;margin:18mm}}
</style></head><body><main><div class="brand">MAHALO CARE · STAFF WALKTHROUGH · SYNTHETIC TRAINING ONLY</div>${blocks}<footer>Compiled from the product staff guide. Colors and fonts are embedded from the current Mahalo Care product. No external resources or patient records are loaded.</footer></main></body></html>`;
await mkdir(new URL("generated-artifacts/",root),{recursive:true});
await writeFile(new URL("generated-artifacts/bhi-apcm-staff-guide.html",root),html);
console.log("Created generated-artifacts/bhi-apcm-staff-guide.html");
