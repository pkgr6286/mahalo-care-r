// Focused independent-development boot coverage, without repeating the production interaction suite.
import fs from "node:fs";
import {withBrowser} from "./browser-driver.mjs";
import assert from "node:assert/strict";
const families=JSON.parse(fs.readFileSync(new URL("../docs/references/catalog.json",import.meta.url)));
const url=process.argv[2];if(!url)throw Error("Supply the independent development server URL.");
await withBrowser(url,async({js,wait,errors,requests})=>{
 await wait(`document.querySelector('h1')?.textContent.includes('Familiar by design.')`);
 await js("document.fonts.ready.then(()=>true)");
 for(const family of families){
  await js(`location.hash=${JSON.stringify("page=components-"+family.slug)}`);
  await wait(`!!document.querySelector('[data-story="${family.slug}"]')`);
 }
 await js(`location.hash='page=overview'`);await wait(`document.querySelector('h1')?.textContent.includes('Familiar by design.')`);
 await js("document.fonts.ready.then(()=>true)");
 assert.equal(errors.length,0,JSON.stringify(errors));
 assert.ok(!requests.some(r=>/\/api(?:\/|$)/.test(new URL(r.url).pathname)||!["GET","HEAD"].includes(r.method)),"Development catalog must not need care APIs or mutations.");
 const report={checkedAt:new Date().toISOString(),familiesRendered:families.length,errors,careApiRequired:false,workspaceSourceRequired:false};
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
 console.log(`PASS: independent development server rendered all ${families.length} families without the care app, backend or runtime errors.`);
});
