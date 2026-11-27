import {spawn} from "node:child_process";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createServer} from "node:net";
export const delay=ms=>new Promise(r=>setTimeout(r,ms));
export async function withBrowser(url,run){
 const server=createServer();await new Promise(r=>server.listen(0,"127.0.0.1",r));const port=server.address().port;await new Promise(r=>server.close(r));
 const profile=mkdtempSync(join(tmpdir(),"mahalo-catalog-"));
 const chrome=spawn(process.env.CHROMIUM_PATH??"/repl/tools/bin/chromium",["--headless=new","--no-sandbox","--disable-dev-shm-usage","--disable-gpu",`--remote-debugging-port=${port}`,"--remote-debugging-address=127.0.0.1",`--user-data-dir=${profile}`,"about:blank"],{stdio:"ignore"});
 let socket;
 try{
  let page;
  for(let i=0;i<80;i++){try{page=(await(await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p=>p.type==="page");if(page)break;}catch{}await delay(100);}
  if(!page)throw Error("Chromium did not start. Set CHROMIUM_PATH to an installed Chromium executable.");
  socket=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((yes,no)=>{socket.addEventListener("open",yes,{once:true});socket.addEventListener("error",no,{once:true});});
  let seq=0;const waiting=new Map(),errors=[],warnings=[],requests=[];
  socket.addEventListener("message",event=>{const d=JSON.parse(String(event.data));if(d.method==="Runtime.exceptionThrown")errors.push(d.params.exceptionDetails.exception?.description??d.params.exceptionDetails.text);if(d.method==="Log.entryAdded"){if(d.params.entry.level==="error")errors.push(d.params.entry.text);if(d.params.entry.level==="warning")warnings.push(d.params.entry.text);}if(d.method==="Network.requestWillBeSent")requests.push({url:d.params.request.url,method:d.params.request.method});if(d.id){const p=waiting.get(d.id);waiting.delete(d.id);d.error?p?.reject(Error(JSON.stringify(d.error))):p?.resolve(d.result);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;waiting.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
  const js=async expression=>{const result=await send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result?.value;};
  const wait=async expression=>{for(let i=0;i<120;i++){if(await js(`!!(${expression})`))return;await delay(75);}throw Error("Timed out waiting for "+expression);};
  const key=async(key,code=key,windowsVirtualKeyCode=key==="Tab"?9:key==="Escape"?27:key==="Enter"?13:0)=>{await send("Input.dispatchKeyEvent",{type:"keyDown",key,code,windowsVirtualKeyCode});await send("Input.dispatchKeyEvent",{type:"keyUp",key,code,windowsVirtualKeyCode});};
  await send("Page.enable");await send("Runtime.enable");await send("Log.enable");await send("Network.enable");
  await send("Page.navigate",{url});await wait(`document.querySelector('#main')||document.querySelector('main')`);
  return await run({send,js,wait,key,errors,warnings,requests});
 }finally{socket?.close();chrome.kill("SIGTERM");await delay(250);rmSync(profile,{recursive:true,force:true});}
}
