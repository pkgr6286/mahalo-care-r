// Direct, local browser checks run by the main agent. No app data or API writes.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createServer} from "node:net";
import {fileURLToPath} from "node:url";
const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const targetUrl=process.argv[2]??"http://127.0.0.1:80/mahalo-design-system/";
const executable=process.env.CHROMIUM_PATH??"/repl/tools/bin/chromium";
const results=[],errors=[];
const check=(label,value)=>{assert.ok(value,label);results.push(label);};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const portServer=createServer();
await new Promise(r=>portServer.listen(0,"127.0.0.1",r));
const port=portServer.address().port;
await new Promise(r=>portServer.close(r));
const profile=mkdtempSync(join(tmpdir(),"mahalo-ds-"));
const chrome=spawn(executable,["--headless=new","--no-sandbox","--disable-dev-shm-usage","--disable-gpu",`--remote-debugging-port=${port}`,"--remote-debugging-address=127.0.0.1",`--user-data-dir=${profile}`,"about:blank"],{stdio:"ignore"});
let socket;
try{
 let page;
 for(let i=0;i<80;i++){
  try{const pages=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();page=pages.find(p=>p.type==="page");if(page)break;}catch{}
  await delay(100);
 }
 assert.ok(page,"Chromium started");
 socket=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((yes,no)=>{socket.addEventListener("open",yes,{once:true});socket.addEventListener("error",no,{once:true});});
 let seq=0;const awaiting=new Map();
 socket.addEventListener("message",event=>{
  const data=JSON.parse(String(event.data));
  if(data.method==="Runtime.exceptionThrown")errors.push(data.params.exceptionDetails.text);
  if(data.method==="Log.entryAdded"&&data.params.entry.level==="error")errors.push(data.params.entry.text);
  if(data.id){const pending=awaiting.get(data.id);awaiting.delete(data.id);data.error?pending?.reject(new Error(JSON.stringify(data.error))):pending?.resolve(data.result);}
 });
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;awaiting.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 const js=async expression=>{
  const result=await send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});
  if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));
  return result.result?.value;
 };
 const wait=async expression=>{
  for(let i=0;i<60;i++){if(await js(expression))return;await delay(100);}
  throw new Error("Timed out waiting for "+expression);
 };
 const goto=async id=>{
  await js(`location.hash=${JSON.stringify("page="+id)}`);
  await wait(`document.querySelector('h1')?.textContent===${JSON.stringify({"components-buttons":"Buttons","components-form-fields":"Form fields","components-badges":"Badges & status","components-feedback":"Feedback states","components-dialog":"Dialog"}[id])}`);
  const ready={
   "components-buttons":`[...document.querySelectorAll('main button')].some(b=>b.textContent.trim()==='primary')`,
   "components-form-fields":`!!document.querySelector('input[placeholder="Enter a name"]')`,
   "components-badges":`document.querySelector('main').textContent.includes('The complete tone set')`,
   "components-feedback":`!!document.querySelector('main select')`,
   "components-dialog":`[...document.querySelectorAll('main button')].some(b=>b.textContent.trim()==='Review update')`,
  }[id];
  await wait(ready);await delay(100);
 };
 const clickText=async text=>{const ok=await js(`(()=>{const b=[...document.querySelectorAll('main button')].find(b=>b.textContent.trim()===${JSON.stringify(text)});if(!b)return false;b.focus();b.click();return true})()`);assert.ok(ok,"Button exists: "+text);};
 await send("Page.enable");await send("Runtime.enable");await send("Log.enable");
 await send("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await send("Page.navigate",{url:targetUrl});
 await wait(`document.querySelector('h1')?.textContent.includes('Familiar by design.')`);
 await js("document.fonts.ready");
 check("Real Noto Sans font loaded",await js(`document.fonts.check('14px "Noto Sans Mahalo"')`));
 check("Real Victor Serif font loaded",await js(`document.fonts.check('36px "Victor Serif Smooth"')`));
 check("Both logo images loaded",await js(`[...document.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0)`));
 check("Five pilot families shown",await js(`document.body.textContent.includes('5 component families available')`));
 const before=await js(`(()=>{const s=getComputedStyle(document.documentElement);return ['--background','--foreground','--primary','--card-border','--brand-orange','--radius'].map(k=>s.getPropertyValue(k).trim())})()`);
 check("Source HSL and border precision preserved",JSON.stringify(before)===JSON.stringify(["60 23% 98.6%","220 5% 11.6%","22 88% 40%","40 12% 88%","24 100% 56%","0.75rem"]));
 await js(`[...document.querySelectorAll('header button')].find(b=>b.textContent.includes('Light ·')).click()`);
 const compat=await js(`(()=>{const s=getComputedStyle(document.documentElement);return ['--background','--foreground','--primary','--card-border','--brand-orange','--radius'].map(k=>s.getPropertyValue(k).trim())})()`);
 check("Source-compatible .dark matches light",JSON.stringify(before)===JSON.stringify(compat));
 await js(`[...document.querySelectorAll('header button')].find(b=>b.textContent.includes('.dark')).click()`);
 await goto("components-buttons");
 await clickText("primary");
 await wait(`document.querySelector('[role=status]')?.textContent.includes('1 local button interaction')`);
 check("Native enabled button callback worked",true);
 await js(`[...document.querySelectorAll('main button')].find(b=>b.textContent==='Unavailable').click()`);
 check("Disabled button did not call callback",await js(`document.querySelector('[role=status]').textContent.includes('1 local button interaction')`));
 check("All five variants and both sizes exposed",await js(`['primary','secondary','ghost','danger','navy'].every(v=>[...document.querySelectorAll('main button')].filter(b=>b.textContent.trim()===v).length===2)`));
 check("Icon button has accessible name",await js(`!!document.querySelector('button[aria-label="Edit example"]')`));
 await goto("components-form-fields");
 await js(`document.querySelector('input[placeholder="Enter a name"]').focus()`);
 await send("Input.insertText",{text:"Reference workspace"});
 await wait(`document.querySelector('[role=status]')?.textContent.includes('Reference workspace')`);
 check("Controlled native input updated React state",true);
 check("Fields retain implicit labels",await js(`[...document.querySelectorAll('main input,main select,main textarea')].every(e=>!!e.closest('label'))`));
 check("Read-only and disabled states retained",await js(`!!document.querySelector('main input[readonly]')&&!!document.querySelector('main input[disabled]')`));
 await goto("components-badges");
 check("All source tone names and compact labels present",await js(`['neutral','indigo','red','amber','green','navy','teal','RPM','Simulated'].every(t=>document.querySelector('main').textContent.includes(t))`));
 await goto("components-feedback");
 await js(`(()=>{const select=document.querySelector('main select');select.value='error';select.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 await wait(`!!document.querySelector('[data-testid=state-error]')`);
 await clickText("Try again");
 check("Retry callback updated local state",await js(`document.querySelector('[role=status]').textContent.includes('Retries observed locally: 1')`));
 await js(`(()=>{const select=document.querySelector('main select');select.value='loading';select.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 await wait(`!!document.querySelector('[data-testid=state-loading]')`);
 check("Loading rows rendered",await js(`document.querySelector('[data-testid=state-loading]').children.length===3`));
 await js(`(()=>{const select=document.querySelector('main select');select.value='empty';select.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 await wait(`!!document.querySelector('[data-testid=state-empty]')`);
 check("Empty state rendered",true);
 await goto("components-dialog");
 check("Dialog starts closed",await js(`!document.querySelector('[role=dialog]')`));
 await clickText("Review update");
 await wait(`!!document.querySelector('[role=dialog]')`);
 await delay(250);
 check("Dialog has accessible title and description",await js(`(()=>{const d=document.querySelector('[role=dialog]');return !!d.getAttribute('aria-labelledby')&&!!d.getAttribute('aria-describedby')})()`));
 check("Dialog moves focus inside",await js(`!!document.activeElement.closest('[role=dialog]')`));
 for(let i=0;i<8;i++){
  await send("Input.dispatchKeyEvent",{type:"keyDown",key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
  await send("Input.dispatchKeyEvent",{type:"keyUp",key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
  assert.ok(await js(`!!document.activeElement.closest('[role=dialog]')`),"Tab focus stays in dialog");
 }
 check("Radix traps keyboard focus across repeated Tab presses",true);
 await send("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
 await send("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
 await wait(`!document.querySelector('[role=dialog]')`);
 check("Escape dismisses dialog and restores trigger focus",await js(`document.activeElement.textContent.includes('Review update')`));
 await clickText("Review update");await wait(`!!document.querySelector('[role=dialog]')`);await delay(250);
 await js(`[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='Cancel').click()`);
 await wait(`!document.querySelector('[role=dialog]')`);
 check("Cancel dismisses dialog",true);
 await clickText("Review update");await wait(`!!document.querySelector('[role=dialog]')`);await delay(250);
 await send("Input.dispatchMouseEvent",{type:"mousePressed",x:5,y:5,button:"left",clickCount:1});
 await send("Input.dispatchMouseEvent",{type:"mouseReleased",x:5,y:5,button:"left",clickCount:1});
 await wait(`!document.querySelector('[role=dialog]')`);
 check("Overlay click dismisses dialog",true);
 await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
 check("Source reduced-motion override is active",await js(`(()=>{const e=document.createElement('div');e.className='rise';document.body.append(e);const duration=getComputedStyle(e).animationDuration;e.remove();return parseFloat(duration)<0.01})()`));
 await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
 for(const id of ["components-buttons","components-form-fields","components-badges","components-feedback","components-dialog"]){
  await goto(id);
  check("No horizontal overflow at 390px: "+id,await js("document.documentElement.scrollWidth<=390"));
 }
 await js(`location.hash='page=overview'`);await wait(`document.querySelector('h1')?.textContent.includes('Familiar by design.')`);
 check("No overview overflow at 390px",await js("document.documentElement.scrollWidth<=390"));
 await js(`document.querySelector('button[aria-label="Open navigation"]').click()`);
 check("Mobile navigation opens",await js(`!!document.querySelector('aside[role=dialog]')`));
 await js(`[...document.querySelectorAll('aside[role=dialog] button')].find(b=>b.textContent==='Buttons').click()`);
 await wait(`document.querySelector('h1')?.textContent==='Buttons'`);
 check("Mobile navigation closes after selecting a page",await js(`!document.querySelector('aside[role=dialog]')`));
 await send("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await js(`location.hash='page=overview'`);await wait(`document.querySelector('h1')?.textContent.includes('Familiar by design.')`);
 await js("document.fonts.ready");await delay(150);
 check("No browser runtime or resource errors",errors.length===0);
 const out=resolve(process.argv[3]??join(tmpdir(),"mahalo-design-system-checks"));mkdirSync(out,{recursive:true});
 const image=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
 writeFileSync(join(out,"pilot-desktop.png"),Buffer.from(image.data,"base64"));
 writeFileSync(join(out,"pilot-checks.json"),JSON.stringify({checkedAt:new Date().toISOString(),targetUrl,checks:results,errors},null,2));
 console.log(`PASS: ${results.length} direct main-agent browser checks. No data or API writes. Screenshot and report in generated-artifacts/mahalo-design-system.`);
}finally{
 socket?.close();chrome.kill("SIGTERM");await delay(250);rmSync(profile,{recursive:true,force:true});
}
