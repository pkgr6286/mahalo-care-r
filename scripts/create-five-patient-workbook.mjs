import {readFile,writeFile,mkdir} from "node:fs/promises";
import {createRequire} from "node:module";
import {resolve} from "node:path";
import {spawnSync} from "node:child_process";
const root=resolve(import.meta.dirname,"..");
const out=resolve(root,"generated-artifacts/five-patient-manual-test");
await mkdir(out,{recursive:true});
const source=await readFile(resolve(root,"docs/FIVE-PATIENT-MANUAL-TEST.md"),"utf8");
const require=createRequire(resolve(root,"artifacts/api-server/package.json"));
const PDFDocument=require("pdfkit");
const clean=s=>s.replace(/\*\*/g,"").replace(/`/g,"").replaceAll("→"," > ").replaceAll("—"," - ").replaceAll("–","-");
const blocks=[];
const lines=source.split("\n");
for(let i=0;i<lines.length;i++){
  const line=lines[i].trim();
  if(!line)continue;
  if(line.startsWith("|")){
    const rows=[];
    while(i<lines.length&&lines[i].trim().startsWith("|")){
      const row=lines[i].trim().slice(1,-1).split("|").map(x=>clean(x.trim()));
      if(!row.every(x=>/^[-: ]+$/.test(x)))rows.push(row);
      i++;
    }i--;blocks.push({type:"table",rows});continue;
  }
  const h=line.match(/^(#{1,3}) (.*)/);
  if(h){blocks.push({type:"heading",level:h[1].length,text:clean(h[2])});continue;}
  blocks.push({type:"paragraph",text:clean(line)});
}
await writeFile(resolve(out,"workbook-blocks.json"),JSON.stringify(blocks,null,2));
await writeFile(resolve(out,"Mahalo-Care-Five-Patient-Manual-Test.md"),source);
const doc=new PDFDocument({size:"A4",margins:{top:58,bottom:53,left:43,right:43},bufferPages:true,info:{Title:"Mahalo Care - Five-patient manual test workbook",Author:"Mahalo Care",Subject:"Fictional, coordinator-led manual UAT: RPM, RTM, CCM, PCM, BHI"}});
doc.registerFont("body",resolve(root,"artifacts/mahalo-care/public/brand/fonts/noto-sans-mahalo-pdf-400.ttf"));
doc.registerFont("heading",resolve(root,"artifacts/mahalo-care/public/brand/fonts/victor-serif-smooth-400.otf"));
const chunks=[];doc.on("data",b=>chunks.push(b));
const complete=new Promise((yes,no)=>{doc.on("end",yes);doc.on("error",no);});
const left=43,width=doc.page.width-86,bottom=()=>doc.page.height-53;
const space=h=>{if(doc.y+h>bottom())doc.addPage();};
const body=(s,size=9.4)=>{doc.font("body").fontSize(size);return doc.heightOfString(s,{width,lineGap:2});};
const paragraph=s=>{
  const height=body(s);space(Math.min(height+9,200));
  doc.fillColor("#232423").text(s,left,doc.y,{width,lineGap:2});doc.y+=7;
};
for(const b of blocks){
  if(b.type==="heading"){
    space(b.level===3?70:100);
    if(b.level===1){doc.font("heading").fontSize(31).fillColor("#232423").text(b.text,left,doc.y,{width});doc.y+=8;}
    else{doc.y+=b.level===2?14:7;doc.font("heading").fontSize(b.level===2?22:15).fillColor(b.level===2?"#232423":"#62635e").text(b.text,left,doc.y,{width});if(b.level===2)doc.outline.addItem(b.text);doc.y+=9;}
  }else if(b.type==="paragraph")paragraph(b.text);
  else{
    const columns=b.rows[0].length;
    const widths=columns===2?[width*.31,width*.69]:columns===3?[width*.28,width*.36,width*.36]:[width*.40,...Array(columns-1).fill(width*.60/(columns-1))];
    const rowHeight=row=>Math.max(...row.map((s,i)=>{doc.font("body").fontSize(columns>3?8.1:8.9);return doc.heightOfString(s,{width:widths[i]-14,lineGap:1.8});}))+15;
    const draw=(row,header=false)=>{
      const h=rowHeight(row),y=doc.y;
      if(h>bottom()-58)throw Error("Table row exceeds a page; split source row.");
      doc.rect(left,y,width,h).fill(header?"#efeee8":"#fafaf7");
      let x=left;
      row.forEach((s,i)=>{doc.font("body").fontSize(columns>3?8.1:8.9).fillColor("#232423").text(s,x+7,y+7,{width:widths[i]-14,lineGap:1.8});x+=widths[i];});
      doc.moveTo(left,y+h).lineTo(left+width,y+h).strokeColor("#dfdfd7").lineWidth(.4).stroke();
      doc.y=y+h;
    };
    space(rowHeight(b.rows[0])+rowHeight(b.rows[1]??b.rows[0]));
    draw(b.rows[0],true);
    for(const row of b.rows.slice(1)){
      if(doc.y+rowHeight(row)>bottom()){doc.addPage();draw(b.rows[0],true);}
      draw(row);
    }doc.y+=12;
  }
}
const range=doc.bufferedPageRange();
for(let i=0;i<range.count;i++){
  doc.switchToPage(i);
  const margin=doc.page.margins.bottom;
  doc.page.margins.bottom=0;
  doc.font("body").fontSize(8).fillColor("#62635e").text("MAHALO CARE  /  FIVE-PATIENT MANUAL TEST",left,29,{lineBreak:false});
  doc.moveTo(left,43).lineTo(left+width,43).lineWidth(.5).strokeColor("#dfdfd7").stroke();
  doc.font("body").fontSize(7.2).fillColor("#62635e").text("Fictional training only  |  Prepared 1 December 2026",left,doc.page.height-31,{lineBreak:false});
  doc.text(`${i+1} / ${range.count}`,left+width-55,doc.page.height-31,{width:55,align:"right",lineBreak:false});
  doc.page.margins.bottom=margin;
}
doc.end();await complete;
await writeFile(resolve(out,"Mahalo-Care-Five-Patient-Manual-Test.pdf"),Buffer.concat(chunks));
const esc=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const font=(await readFile(resolve(root,"artifacts/mahalo-care/public/brand/fonts/noto-sans-mahalo-latin.woff2"))).toString("base64");
const serif=(await readFile(resolve(root,"artifacts/mahalo-care/public/brand/fonts/victor-serif-smooth-400.otf"))).toString("base64");
const logo=(await readFile(resolve(root,"artifacts/mahalo-care/public/brand/mahalo-care-color.svg"))).toString("base64");
const contents=blocks.filter(b=>b.type==="heading"&&b.level===2).map((b,i)=>`<a href="#section-${i}">${esc(b.text)}</a>`).join("");
let n=0;
const htmlBody=blocks.map(b=>b.type==="heading"?`<h${b.level} ${b.level===2?`id="section-${n++}"`:""}>${esc(b.text)}</h${b.level}>`:b.type==="paragraph"?`<p>${esc(b.text)}</p>`:`<div class="table"><table>${b.rows.map((r,i)=>`<tr>${r.map(s=>`<${i?"td":"th"}>${esc(s)}</${i?"td":"th"}>`).join("")}</tr>`).join("")}</table></div>`).join("\n");
await writeFile(resolve(out,"Mahalo-Care-Five-Patient-Manual-Test.html"),`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mahalo Care - Five-patient manual test workbook</title><style>@font-face{font-family:Noto;src:url(data:font/woff2;base64,${font})}@font-face{font-family:Victor;src:url(data:font/otf;base64,${serif})}*{box-sizing:border-box}body{margin:0;color:#232423;background:#f8f7f3;font:14px/1.65 Noto,sans-serif}main{max-width:1000px;margin:auto;padding:38px;background:white}img{width:190px}h1,h2,h3{font-family:Victor,serif;font-weight:400;line-height:1.2}h1{font-size:42px}h2{font-size:29px;margin-top:42px;border-top:1px solid #dfdfd7;padding-top:22px}h3{font-size:21px}nav{padding:18px;border:1px solid #dfdfd7;border-radius:12px;background:#fafaf7}nav a{display:block;font-size:12px;color:#62635e;padding:3px}p{white-space:pre-wrap;overflow-wrap:anywhere}.table{overflow-x:auto;border:1px solid #dfdfd7;border-radius:10px;margin:16px 0}table{border-collapse:collapse;width:100%;font-size:12px}td,th{text-align:left;vertical-align:top;padding:10px;border-bottom:1px solid #dfdfd7;min-width:90px;overflow-wrap:anywhere}th{background:#efeee8}td:first-child{width:31%}button{font:inherit;color:white;background:#232423;border:0;border-radius:24px;padding:10px 18px;cursor:pointer}a{color:#b84b12}@media(max-width:600px){main{padding:20px}h1{font-size:34px}table{font-size:11px}}@media print{body{background:white}main{max-width:none;padding:0}button,nav{display:none}tr{break-inside:avoid}h2,h3{break-after:avoid}thead{display:table-header-group}}@page{size:A4;margin:18mm}</style></head><body><main><img src="data:image/svg+xml;base64,${logo}" alt="Mahalo Care"><p><button onclick="window.print()">Print workbook</button></p><nav aria-label="Contents">${contents}</nav>${htmlBody}</main></body></html>`);
const word=spawnSync("python",["scripts/lib/create-workbook-docx.py",resolve(out,"workbook-blocks.json"),resolve(out,"Mahalo-Care-Five-Patient-Manual-Test.docx")],{cwd:root,encoding:"utf8"});
if(word.status!==0)throw Error(word.stderr);
console.log(JSON.stringify({pages:range.count,blocks:blocks.length,output:out,word:word.stdout.trim()}));
