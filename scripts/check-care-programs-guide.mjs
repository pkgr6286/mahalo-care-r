import assert from "node:assert/strict";
import {spawn,execFileSync} from "node:child_process";
import {readFile,writeFile,rm} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const root=resolve(import.meta.dirname,".."),out=resolve(root,"generated-artifacts/care-programs");
const htmlPath=resolve(out,"MAHALO-CARE-PROGRAMS-AND-BILLING-2026.html"),pdfPath=htmlPath.replace(/\.html$/,".pdf");
const html=await readFile(htmlPath,"utf8");
assert.equal((html.match(/<section class="page /g)||[]).length,28);
assert(!/(?:src|url\()=["']?https?:/.test(html),"No remote images or fonts");
assert(!/replit\.dev|localhost|patientId|Bearer |OPENAI_API_KEY/.test(html),"No private application/session data");
for(const code of ["99453","99445","99454","99470","99457","99458","99091","98975","98984","98976","98985","98977","98986","98978","98979","98980","98981","99490","99439","99491","99437","99487","99489","G0506","99424","99425","99426","99427","99484","G0323","99492","99493","99494","G2214","99495","99496","G0556","G0557","G0558","G0568","G0569","G0570"])assert(html.includes(code),`Core code missing ${code}`);
const profile=`/tmp/mahalo-care-reference-${process.pid}`,port=9363;
const chrome=spawn("chromium",["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage",`--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,"--host-resolver-rules=MAP * ~NOTFOUND","about:blank"],{stdio:"ignore"});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let socket,nextId=0;const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
  const id=++nextId,timer=setTimeout(()=>{pending.delete(id);reject(new Error(`Timeout ${method}`));},60000);
  pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));
});
const evaluate=async expression=>{const r=await send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
try{
  let target;
  for(let n=0;n<50;n++){try{target=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:"PUT"})).json();break;}catch{await pause(200);}}
  assert(target?.webSocketDebuggerUrl);
  socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej;});
  socket.onmessage=e=>{const r=JSON.parse(e.data),p=pending.get(r.id);if(!p)return;clearTimeout(p.timer);pending.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result);};
  await send("Page.enable");await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride",{width:1280,height:1300,deviceScaleFactor:1,mobile:false});
  await send("Page.navigate",{url:pathToFileURL(htmlPath).href});
  for(let n=0;n<60;n++){if(await evaluate("document.readyState==='complete'&&document.querySelectorAll('.page').length===28&&[...document.images].every(i=>i.complete&&i.naturalWidth)"))break;await pause(200);}
  await evaluate("document.fonts.ready.then(()=>true)");
  const ids=await evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id)");
  assert.equal(new Set(ids).size,ids.length,"Unique anchors");
  const badAnchors=await evaluate("[...document.querySelectorAll('a[href^=\"#\"]')].map(a=>a.getAttribute('href').slice(1)).filter(id=>!document.getElementById(id))");
  assert.deepEqual(badAnchors,[]);
  await send("Emulation.setEmulatedMedia",{media:"print"});
  const layout=await evaluate(`Array.from(document.querySelectorAll('.page')).map(p=>{const c=p.querySelector('.content'), f=p.querySelector('footer'), last=c.lastElementChild;return {id:p.id,bottom:last.getBoundingClientRect().bottom,footer:f.getBoundingClientRect().top,overflow:Math.round(last.getBoundingClientRect().bottom-f.getBoundingClientRect().top+10)};})`);
  await writeFile(resolve(out,"layout-check.json"),JSON.stringify(layout,null,2));
  console.log("PAGE_LAYOUT",JSON.stringify(layout.map(p=>({id:p.id,overflow:p.overflow}))));
  assert(layout.every(p=>p.overflow<=0),"Page content must not overlap footer");
  const pdf=await send("Page.printToPDF",{printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false,generateTaggedPDF:true});
  await writeFile(pdfPath,Buffer.from(pdf.data,"base64"));
  for(const [id,name] of [["cover","cover"],["rtm","rtm"],["rtm-codes","rtm-codes"],["combinations","combinations"],["sources","sources"]]){
    const box=await evaluate(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return{x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1};})()`);
    const shot=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:true,clip:box});
    await writeFile(resolve(out,`${name}.png`),Buffer.from(shot.data,"base64"));
  }
  await send("Emulation.setEmulatedMedia",{media:"screen"});
  await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await evaluate("location.hash='#combinations';document.getElementById('combinations').scrollIntoView({behavior:'instant',block:'start'})");
  await pause(150);
  const mobile=await evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth,fonts:document.fonts.check('14px MahaloSans')})");
  assert.equal(mobile.scroll,mobile.width,"No mobile document overflow");
  const phone=await send("Page.captureScreenshot",{format:"png"});
  await writeFile(resolve(out,"mobile.png"),Buffer.from(phone.data,"base64"));
  console.log("MOBILE",mobile);
  const info=execFileSync("pdfinfo",[pdfPath],{encoding:"utf8"});assert(/Pages:\s+28\b/.test(info),"PDF must contain exactly 28 pages");
  const fonts=execFileSync("pdffonts",[pdfPath],{encoding:"utf8"});assert(fonts.includes("NotoSans")&&fonts.includes("VictorSerif"),"Official brand fonts must embed");
  const text=execFileSync("pdftotext",["-layout",pdfPath,"-"],{encoding:"utf8",maxBuffer:4*1024*1024});
  assert(!text.includes("\uFFFD"),"PDF text has no replacement characters");
  for(const v of ["99445","98986","G0323","G0570","G0569","99496","26 November 2026","Condition","Combination"])assert(text.includes(v),`PDF text ${v}`);
  await writeFile(resolve(out,"pdf-text.txt"),text);
  console.log("PASS 28-page PDF, embedded brand fonts, code inventory, anchors, page bounds, offline assets and mobile width.");
}finally{
  socket?.close();for(const p of pending.values())clearTimeout(p.timer);chrome.kill("SIGTERM");await pause(400);await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
