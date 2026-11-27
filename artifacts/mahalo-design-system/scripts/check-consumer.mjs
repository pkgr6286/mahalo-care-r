// Check a separately installed fixture that consumes this package's public API.
import fs from "node:fs";
import {withBrowser} from "./browser-driver.mjs";
import assert from "node:assert/strict";
const url=process.argv[2];if(!url)throw Error("Supply the independent consumer fixture URL.");
const checks=[];const check=(name,value)=>{assert.ok(value,name);checks.push(name);};
await withBrowser(url,async({js,send,wait,key,errors,requests})=>{
 await wait(`!!document.querySelector('[data-testid=consumer-counter]')`);
 await js("document.fonts.ready.then(()=>true)");
 check("Consumer loaded real Noto font",await js(`[...document.fonts].some(f=>f.family.replace(/['"]/g,'')==='Noto Sans Mahalo'&&f.status==='loaded')`));
 check("Consumer loaded real Victor Serif font",await js(`[...document.fonts].some(f=>f.family.replace(/['"]/g,'')==='Victor Serif Smooth'&&f.status==='loaded')`));
 check("Copied logo resolves against the consumer base path",await js(`document.querySelector('img[data-testid=img-logo]').complete&&document.querySelector('img[data-testid=img-logo]').naturalWidth>0`));
 check("Imported Panel has source radius",await js(`getComputedStyle(document.querySelector('section')).borderRadius==='16px'`));
 check("Imported Btn retains charcoal and inset rule",await js(`(()=>{const s=getComputedStyle(document.querySelector('[data-testid=consumer-counter]'));return s.backgroundColor==='rgb(28, 29, 31)'&&s.boxShadow.includes('inset')})()`));
 await js(`document.querySelector('[data-testid=consumer-input]').focus()`);await send("Input.insertText",{text:"A separate app"});
 await wait(`document.querySelector('[role=status]').textContent.includes('A separate app')`);check("Imported Field preserves consumer-owned state",true);
 await js(`document.querySelector('[data-testid=consumer-counter]').click()`);await wait(`document.querySelector('[role=status]').textContent.includes('Count: 1')`);check("Imported Btn invokes the consumer handler",true);
 await js(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Open imported dialog').focus();[...document.querySelectorAll('button')].find(b=>b.textContent==='Open imported dialog').click()`);
 await wait(`!!document.querySelector('[role=dialog]')`);
 check("Imported Radix dialog supplies title, portal and focus",await js(`!!document.activeElement.closest('[role=dialog]')&&document.querySelector('[role=dialog]').textContent.includes('Imported dialog works')`));
 await key("Escape");await wait(`!document.querySelector('[role=dialog]')`);check("Imported dialog dismisses with Escape",true);
 await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
 check("Consumer fits the phone viewport",await js("document.documentElement.scrollWidth<=390"));
 check("Consumer has no runtime errors or care API writes: "+JSON.stringify(errors),errors.length===0&&!requests.some(r=>/\/api(?:\/|$)/.test(new URL(r.url).pathname)||!["GET","HEAD"].includes(r.method)));
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify({checkedAt:new Date().toISOString(),url,checks,errors},null,2));
 console.log(`PASS: ${checks.length} independent consumer checks using installed package exports, stylesheet and assets.`);
});
