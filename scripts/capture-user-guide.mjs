/**
 * Read-only screenshots of the real synthetic app for the customer guide.
 * Requires a running Preview and Chromium; uses its DevTools protocol, no packages.
 * It signs in through the existing public sample-account controls, never embeds passwords.
 */
import { spawn, execFileSync } from "node:child_process";
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
// The loopback artifact proxy serves the same Preview app without host-injected UI.
const base = process.env.GUIDE_CAPTURE_URL || "http://127.0.0.1:80";
if (!/^http:\/\/(?:127\.0\.0\.1|localhost):80\/?$/.test(base) && !/^https:\/\/[^/]+\.replit\.dev\/?$/.test(base)) throw new Error("Use the local artifact proxy or synthetic development Preview, not production.");
const rtmMode = process.argv.includes("--rtm");
const grothMode = process.argv.includes("--groth");
if(rtmMode&&grothMode) throw new Error("Choose --rtm or --groth, not both.");
const outputDir = rtmMode ? "generated-artifacts/rtm-screens" : "generated-artifacts/guide-screens";
const out = resolve(root, outputDir);
await mkdir(out, { recursive: true });
const port = 9337;
const chrome = spawn("chromium", ["--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
  `--remote-debugging-port=${port}`, `--user-data-dir=${out}/browser-profile`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
let launchError;
chrome.on("error", e => { launchError = e; });
chrome.stderr.on("data", () => {});
const pause = ms => new Promise(r => setTimeout(r, ms));
let socket;
let sequence = 0;
const pending = new Map();
const captured = [];
const selected = new Set(process.argv.slice(2).filter(arg => !["--rtm","--groth"].includes(arg)));
const errors = [];
const blockedWrites = [];
let oldManifest = [];
try { oldManifest = JSON.parse(await readFile(resolve(out, "manifest.json"), "utf8")).screens; } catch {}
const wanted = id => !selected.size || selected.has(id);
const call = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++sequence;
  const timer = setTimeout(() => { pending.delete(id); reject(new Error(`DevTools timeout: ${method}`)); }, 30000);
  pending.set(id, { resolve, reject, timer });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const response = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.text + ": " + (response.exceptionDetails.exception?.description || ""));
  return response.result.value;
};
const waitFor = async (expression, seconds = 20) => {
  for (let i = 0; i < seconds * 4; i++) { if (await evaluate(expression)) return; await pause(250); }
  throw new Error(`Screen not ready: ${expression}`);
};
const click = async selector => {
  const found = await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return false;e.click();return true})()`);
  if (!found) throw new Error(`Missing control: ${selector}`);
  await pause(500);
};
const ready = async () => {
  await waitFor("document.readyState === 'complete'");
  await pause(1100);
  await evaluate("document.fonts.ready.then(()=>true)");
  await pause(350);
};
const nav = async path => {
  await call("Page.navigate", { url: new URL(path, base).href });
  await ready();
};
const viewport = async (width, height) => call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1.5, mobile: width < 600 });
const shot = async (id, title, chapter, selector = "main", note = "") => {
  if (!wanted(id)) return;
  await pause(350);
  const state = await evaluate(`({error:!!document.querySelector('[data-testid="state-error"]'),locked:!!document.querySelector('[data-testid="input-unlock-password"]')})`);
  if (state.error || state.locked) throw new Error(`Cannot capture error/locked screen: ${id}`);
  // Capture app content, not browser chrome; retain the app's synthetic-data notice.
  const region = selector === "body" ? "#root" : selector;
  const rect = await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(region)});if(!e)return null;const r=e.getBoundingClientRect();const x=Math.max(0,r.x),y=Math.max(0,r.y);return {x:x+scrollX,y:y+scrollY,width:Math.min(r.right,innerWidth)-x,height:Math.min(r.bottom,innerHeight)-y,scale:1}})()`);
  if (!rect || rect.width < 50 || rect.height < 50) throw new Error(`Invalid screen region: ${id}`);
  const result = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, clip: rect });
  await writeFile(resolve(out, `${id}.png`), Buffer.from(result.data, "base64"));
   captured.push({ id, title, chapter, file: `${outputDir}/${id}.png`, width: Math.round(rect.width), height: Math.round(rect.height), note, capturedAt:new Date().toISOString() });
  console.log(`Captured ${id}: ${title}`);
};
const attempt = async (id, fn) => { try { await fn(); } catch (e) { errors.push({ id, error: e.message }); console.error(`Capture ${id}: ${e.message}`); } };
const login = async (persona, scenario) => {
  await nav("/login");
  await evaluate(`document.querySelector('[data-testid="card-demo-credentials"]').open=true`);
  if (scenario) await click(`[data-testid="button-scenario-${scenario}"]`);
  await click(`[data-testid="button-fill-${persona}"]`);
  await click('[data-testid="button-login"]');
  await waitFor("location.pathname !== '/login'", 30);
  await ready();
};
const logout = async () => {
  const selector = await evaluate(`['button-logout','button-patient-signout','button-caregiver-signout'].map(id=>'[data-testid="'+id+'"]').find(s=>document.querySelector(s))||null`);
  if (!selector) throw new Error("No sign-out control");
  await click(selector);
  await waitFor("location.pathname === '/login'");
};
const selectValue = async (selector,value) => {
  await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  await ready();
};
try {
  let target;
  for (let i = 0; i < 40; i++) {
    if (launchError) throw launchError;
    try { target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json(); break; } catch { await pause(250); }
  }
  if (!target?.webSocketDebuggerUrl) throw new Error("Chromium did not start.");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
     if(message.method==="Fetch.requestPaused") {
       const {request,requestId}=message.params;
       const path=new URL(request.url).pathname;
       const allowed=["GET","HEAD","OPTIONS"].includes(request.method)||(request.method==="POST"&&["/api/auth/login","/api/auth/logout","/api/auth/activity"].includes(path));
       if(!allowed){blockedWrites.push({method:request.method,path});errors.push({id:"blocked-domain-write",error:`Blocked ${request.method} ${path}`});}
       void call(allowed?"Fetch.continueRequest":"Fetch.failRequest",allowed?{requestId}:{requestId,errorReason:"BlockedByClient"}).catch(e=>errors.push({id:"network-guard",error:e.message}));
       return;
     }
    const entry = pending.get(message.id);
    if (!entry) return;
    clearTimeout(entry.timer); pending.delete(message.id);
    if (message.error) entry.reject(new Error(message.error.message)); else entry.resolve(message.result);
  };
  await call("Page.enable");
  await call("Runtime.enable");
   await call("Fetch.enable",{patterns:[{urlPattern:"*/api/*",requestStage:"Request"}]});
   if(grothMode) {
     await viewport(1280,1050);
     await login("staff");
     const roster=await evaluate("fetch('/api/patients').then(r=>{if(!r.ok)throw Error(r.status);return r.json()})");
     const rtm=roster.find(p=>p.mrn==="MC-MWY8AZX8"), combined=roster.find(p=>p.mrn==="MC-MWY8YBQU");
     if(!rtm||!combined) throw new Error("A retained Groth rehearsal case is missing; no replacement patient was created.");
     await nav(`/patients/${rtm.id}`);
     await click('[data-testid="tab-careplans"]');
     await ready();
     await shot("groth-rtm-plan","RTM musculoskeletal plan — retained synthetic case MC-MWY8AZX8",11,"main","Actual signed personalized plan; no plan, signature or exercise prescription was changed for this picture.");
     const detail=await evaluate(`fetch('/api/patients/${rtm.id}').then(r=>{if(!r.ok)throw Error(r.status);return r.json()})`);
     const completed=detail.records.find(r=>r.kind==="tasks"&&r.program==="RTM"&&r.status==="completed"&&/exercise|home.program|lumbar/i.test(r.title));
     if(!completed) throw new Error("Retained RTM case has no completed exercise task to show.");
     await click('[data-testid="tab-timeline"]');
     await click('[data-testid="filter-kind-tasks"]');
     const taskSelector=`[data-testid="timeline-${completed.id}"]`;
     for(let i=0;i<12;i++) {
       if(await evaluate(`!!document.querySelector(${JSON.stringify(taskSelector)})`))break;
       if(!await evaluate("!!document.querySelector('[data-testid=\"button-timeline-more\"]')"))break;
       await click('[data-testid="button-timeline-more"]');
     }
     await waitFor(`!!document.querySelector(${JSON.stringify(taskSelector)})`);
     await evaluate(`document.querySelector(${JSON.stringify(taskSelector)}).scrollIntoView({block:"center"})`);
     await shot("groth-rtm-participation","RTM chart — saved exercise-task participation",15,"main","Completed task evidence in MC-MWY8AZX8, not an adherence graph, therapy outcome or automatic time claim.");
     await nav(`/patients/${combined.id}`);
     await click('[data-testid="tab-careplans"]');
     await ready();
     await shot("groth-combined-plans","One chart, RPM and CCM plans with retained revision history",11,"main","Actual retained synthetic RPM/CCM case MC-MWY8YBQU. Earlier signed plans remain preserved.");
     await click('[data-testid="tab-messages"]');
     await click('[data-testid="button-record-contact"]');
     await shot("groth-contact","Record contact — demonstration-only is explicit",17,'[role="dialog"]',"Unsaved form only. No conversation, clinical summary, contact attestation or time was added.");
     await nav("/policies");
     await evaluate(`(()=>{const e=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Care plan templates'));if(!e)throw Error('No template tab');e.click()})()`);
     await selectValue('[data-testid="filter-program"]',"RTM");
     await shot("groth-templates","RTM starter library — review before patient use",6,"main","Bundled clinical starters are not practice approval. Clone, review and publish a practice version; never infer patient findings from a template.");
     await nav("/billing");
     await click('[data-testid="toggle-billing-preview"]');
     await selectValue('[data-testid="select-preview-patient"]',rtm.id);
     await click('[data-testid="button-run-preview"]');
     await waitFor("!!document.querySelector('[data-testid=\"header-preview\"]')");
     await ready();
     await shot("groth-rtm-billing","RTM patient preview — honest evidence gaps, no saved changes",19,"main","MC-MWY8AZX8, November 2026: six blocked codes; one monitoring day and about 1.66 actual eligible minutes. This is not a claim.");
     const firstCard='[data-testid^="card-preview-line-"]';
     await evaluate(`document.querySelector(${JSON.stringify(firstCard)}).scrollIntoView({block:"start"})`);
     await shot("groth-billing-evidence","Read-only billing evidence — blockers, policy and sources",19,firstCard,"The selected RTM line shows its actual source IDs and policy fingerprint. Sources are not newly saved by preview.");
     await evaluate("window.scrollTo(0,0)");
     await selectValue('[data-testid="select-preview-patient"]',combined.id);
     await click('[data-testid="button-run-preview"]');
     await waitFor(`document.querySelector('[data-testid="text-preview-patient"]')?.textContent.includes("MC-MWY8YBQU")`);
     await ready();
     await shot("groth-combined-billing","RPM plus CCM preview — distinct evidence on one patient",19,"main","MC-MWY8YBQU: twelve blocked lines. CCM has about 0.63 minutes; RPM has zero management minutes. Do not count the same work twice.");
     await logout();
     await viewport(430,1000);
     await login("patient","rehab");
     if(!(await evaluate("document.body.innerText")).includes("Barbara")) throw new Error("RTM sample login did not open Barbara's own account.");
     await click('[data-testid="pnav-checkin"]');
     const instruments=await evaluate("fetch('/api/records/instruments').then(r=>{if(!r.ok)throw Error(r.status);return r.json()})");
     for(const [key,id,title] of [
       ["pain_nrs","groth-phone-pain","RTM patient phone — pain check-in"],
       ["odi","groth-phone-function","RTM patient phone — practice function check-in"],
     ]) {
       const instrument=instruments.find(i=>i.metadata?.key===key&&i.status!=="retired");
       if(!instrument)throw new Error(`Missing RTM ${key} check-in.`);
       await selectValue('[data-testid="select-instrument"]',instrument.id);
       await click(`[data-testid="answer-0-${key==="pain_nrs"?4:2}"]`);
       await evaluate("window.scrollTo(0,0)");
       await shot(id,title,18,"body","Barbara Anderson's public synthetic RTM sample account, not the retained rehearsal case. An answer is selected but not submitted; practice prompts are not a licensed/validated scale.");
     }
     await click('[data-testid="pnav-exercises"]');
     await ready();
     await shot("groth-phone-exercises","RTM patient phone — Exercises and learning",13,"body","Barbara's own synthetic account currently shows learning material here, not exercise-completion controls. Nothing was submitted.");
     await logout();
   } else if (rtmMode) {
    await viewport(1440, 1320);
    await login("staff");
    const roster = await evaluate("fetch('/api/patients').then(r=>{if(!r.ok)throw Error(r.status);return r.json()})");
    const rtmPatients = roster.filter(p => p.programs?.includes("RTM"));
    const patient = rtmPatients.find(p => p.mrn === "MC-1007");
    if (!patient) throw new Error("Barbara's RTM case is missing in the running database; no substitute patient was created.");
    const detail = await evaluate(`fetch('/api/patients/${encodeURIComponent(patient.id)}').then(r=>{if(!r.ok)throw Error(r.status);return r.json()})`);
    const plans = detail.records.filter(r => r.kind === "careplans" && r.program === "RTM");
    const exerciseTasks = detail.records.filter(r => r.kind === "tasks" && (r.metadata?.taskKind === "exercise" || /home.program participation/i.test(r.title)));
    if (!plans.length || !exerciseTasks.length) throw new Error("The RTM case lacks a plan or exercise-participation history.");
    const evidence = {
      capturedAt: new Date().toISOString(),
      rtmPatients: rtmPatients.map(p => ({name:`${p.firstName} ${p.lastName}`,mrn:p.mrn})),
      patient: {name:`${patient.firstName} ${patient.lastName}`,mrn:patient.mrn,conditions:patient.conditions,programs:patient.programs},
      plans: plans.map(r=>({title:r.title,status:r.status})),
      exerciseParticipation: exerciseTasks.map(r=>({title:r.title,status:r.status,date:r.date})),
    };
    await nav(`/patients/${patient.id}`);
    await click('[data-testid="tab-careplans"]');
    await ready();
    await shot("rtm-care-plan", "RTM care plan — Barbara Anderson, lumbar pain and home exercises", 11, "main", "Actual saved RTM plan; no plan or signature was changed.");
    await click('[data-testid="tab-timeline"]');
    await click('[data-testid="filter-kind-tasks"]');
    await ready();
    const history = exerciseTasks.find(r=>r.status==="missed" && /your prescribed home.program participation/i.test(r.title))
      ?? exerciseTasks.find(r=>r.status==="completed");
    if (!history) throw new Error("No completed/missed exercise history exists to illustrate adherence.");
    const historicalSelector = `[data-testid="timeline-${history.id}"]`;
    for (let i=0;i<8;i++) {
      if (await evaluate(`!!document.querySelector(${JSON.stringify(historicalSelector)})`)) break;
      if (!await evaluate("!!document.querySelector('[data-testid=\"button-timeline-more\"]')")) break;
      await click('[data-testid="button-timeline-more"]');
    }
    await waitFor(`!!document.querySelector(${JSON.stringify(historicalSelector)})`);
    await viewport(1440, 1040);
    await evaluate(`document.querySelector(${JSON.stringify(historicalSelector)}).scrollIntoView({block:"start"})`);
    await shot("rtm-chart-exercise-adherence", "RTM patient chart — home-program participation history", 15, "main", "Saved task-level completed/missed participation evidence, not a fabricated adherence percentage.");
    await logout();
    await viewport(430, 1000);
    await login("patient", "rehab");
    const portalText = await evaluate("document.body.innerText");
    if (!portalText.includes("Barbara")) throw new Error("Rehabilitation login did not open Barbara's patient view.");
    await click('[data-testid="pnav-checkin"]');
    await ready();
    const instruments = await evaluate("fetch('/api/records/instruments').then(r=>{if(!r.ok)throw Error(r.status);return r.json()})");
    evidence.instruments = [];
    for (const [key, id, title] of [
      ["pain_nrs", "rtm-phone-pain-checkin", "RTM patient on a phone — pain check-in in progress"],
      ["odi", "rtm-phone-function-checkin", "RTM patient on a phone — function check-in in progress"],
    ]) {
      const instrument = instruments.find(i=>i.metadata?.key===key && i.status!=="retired");
      if (!instrument) throw new Error(`Missing ${key} instrument; no replacement wording was created.`);
      await evaluate(`(()=>{const e=document.querySelector('[data-testid="select-instrument"]');if(!e)throw Error('No instrument selector');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${JSON.stringify(instrument.id)});e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
      await ready();
      await click(`[data-testid="answer-0-${key==="pain_nrs"?4:2}"]`);
      await evaluate("window.scrollTo(0,0)");
      await shot(id, title, 18, "body", "An answer is selected in the browser only; no response was submitted. Preserve the screen's practice/validation disclosures.");
      evidence.instruments.push({key,title:instrument.title,practicePrompts:instrument.metadata?.nonValidatedDemo===true});
    }
    await click('[data-testid="pnav-exercises"]');
    await ready();
    await shot("rtm-phone-exercises", "RTM patient on a phone — exercises and learning", 13, "body", "Bonus patient exercise screen; no adherence confirmation was submitted.");
    await logout();
    await writeFile(resolve(out,"evidence.json"),JSON.stringify(evidence,null,2));
    console.log(JSON.stringify(evidence,null,2));
  } else {
  await viewport(1180, 820);
  await nav("/login");
  await shot("login", "Sign in to your care workspace", 3, "body", "The current co-branded login, with empty fields. Use your own named account.");
  const mobileIds = ["patient-today", "questionnaire", "patient-plan", "caregiver"];
  const mobileOnly = selected.size > 0 && [...selected].every(id => mobileIds.includes(id));
  if (!mobileOnly) {
  await login("staff");
  await shot("today", "Today: begin with the patients who need attention", 14, "body");
  await nav("/admin");
  await shot("practice", "Practice details and care defaults", 4);
  await click('[data-testid="tab-accounts"]');
  await ready();
  await shot("accounts", "Named accounts and access management", 5);
  await nav("/policies");
  await shot("policies", "Review included policies before adapting a version", 6);
  await nav("/patients");
  await shot("patients", "The searchable, sortable patient panel", 8);
  await click('[data-testid="button-new-patient"]');
  await shot("registration", "Register a patient without manufacturing enrollment", 8, '[role="dialog"]', "The form is shown before submission; no patient was created for this image.");
  await call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" });
  await call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape" });
  await pause(350);
  await click('[data-testid="button-import-patients"]');
  const csv = "firstName,lastName,dob,location,mrn\\nAlex,Training,1960-05-14,Garden City,TRAIN-001\\nRobin,Training,1954-09-23,Garden City,TRAIN-002";
  await writeFile(resolve(out, "training-roster.csv"), csv.replaceAll("\\n", "\n"));
  const dom = await call("DOM.getDocument");
  const node = await call("DOM.querySelector", { nodeId: dom.root.nodeId, selector: '[data-testid="input-import-file"]' });
  await call("DOM.setFileInputFiles", { nodeId: node.nodeId, files: [resolve(out, "training-roster.csv")] });
  await pause(1800);
  await shot("import-mapping", "Match roster columns and review defaults", 7, '[role="dialog"]', "Fictional training rows are loaded in the browser only, not imported.");
  await evaluate(`document.querySelector('[data-testid="preview-import"]')?.scrollIntoView({block:'center'})`);
  await shot("import-preview", "Check the preview before validating the roster", 7, '[role="dialog"]', "This preview is not an import completion receipt.");
  await nav("/patients");
  const roster = await evaluate("fetch('/api/patients').then(r=>r.json())");
  const patient = roster.find(p => p.firstName === "Margaret" && p.lastName === "Wilson");
  if (!patient) throw new Error("The documented synthetic Margaret Wilson case is unavailable; do not substitute a real patient.");
  const chart = `/patients/${patient.id}`;
  await nav(chart);
  for (const [id, tab, title, chapter] of [
    ["profile", "profile", "Reconcile the clinical profile", 9],
    ["enrollment", "enrollment", "Active programs and captured consent", 10],
    ["care-plan", "careplans", "Review signed care plans and their versions", 11],
    ["readings", "readings", "Readings, validity and monitoring history", 12],
    ["notes", "notes", "Clinical notes and signed-document controls", 16],
    ["time", "time", "Time entries and qualifying activity", 16],
    ["messages", "messages", "Patient messages and documented outreach", 17],
    ["files", "files", "Supporting PDFs are separate from signed clinical records", 21],
  ]) await attempt(id, async () => { await click(`[data-testid="tab-${tab}"]`); await ready(); await shot(id, title, chapter); });
  await nav("/devices");
  await shot("devices", "Device inventory and patient assignment", 12);
  await nav("/worklists");
  await shot("worklists", "Work from a focused queue", 15);
  await nav("/billing");
  await shot("billing", "Review calculated evidence and blockers", 19, "main", "November 2026 is the displayed period; eligibility is provisional, not a submitted claim.");
  await nav("/reports");
  await shot("reports", "Practice reporting and controlled exports", 20);
  await nav("/admin");
  await click('[data-testid="tab-operations"]');
  await ready();
  await shot("operations", "Operations: investigate exceptions, not routine daily care", 22, "main", "Retained historical simulator-attention items can appear here; counts are not a production availability certificate.");
  await logout();
  }
  await viewport(390, 844);
  await login("patient");
  await shot("patient-today", "Patient Today on a phone", 13, "body");
  await click('[data-testid="pnav-checkin"]');
  await ready();
  await shot("questionnaire", "Complete the assigned check-in", 18, "body", "The form is shown without submitting responses.");
  await click('[data-testid="pnav-plan"]');
  await ready();
  await evaluate(`document.querySelector('[data-testid="patient-plan-documents"]')?.scrollIntoView({block:'center'})`);
  await shot("patient-plan", "Patient access to signed plan PDFs and history", 13, '[data-testid="patient-plan-documents"]', "A focused view of the Signed plan PDFs section in Plan.");
  await logout();
  await login("caregiver");
  await shot("caregiver", "The caregiver sees only shared categories", 13, "body");
  await logout();
  }
 } catch(e) {
   errors.push({id:"capture-run",error:e.message});
   throw e;
 } finally {
  const screens = [...oldManifest.filter(s => !captured.some(c => c.id === s.id)), ...captured];
   await writeFile(resolve(out, "manifest.json"), JSON.stringify({ capturedAt: new Date().toISOString(), sourceRevision: execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, encoding: "utf8" }).trim(), source: "Synthetic development Preview via local artifact proxy; actual app screens, not mockups", safety:{domainWritesBlocked:true,blockedWrites}, screens, errors }, null, 2));
  socket?.close();
  const stopped = new Promise(resolve => chrome.once("exit", resolve));
  chrome.kill("SIGTERM");
  await Promise.race([stopped, pause(3000)]);
  await rm(resolve(out, "browser-profile"), { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
}
if (errors.length) { console.error(`${errors.length} individual captures need attention; see manifest.`); process.exitCode = 1; }
else console.log(`Saved ${captured.length} real screenshots. No clinical records, billing decisions, settings or messages were submitted.`);
