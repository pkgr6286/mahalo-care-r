import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Ban, ListChecks, CalendarDays, FileDown, FileSignature, FileText, Gauge, Pause, Pencil, Play, Plus, RefreshCw, Send, Sparkles, Square, Video,
} from "lucide-react";
import { TrendPanel } from "@/components/trend-chart";
import { useGetSettings,
  useGetPatient, useListRecords, useUpdatePatient, getListRecordsQueryKey, usePerformAction,
  type CareRecord, type Patient,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Btn, ConfirmButton, EmptyState, ErrorState, Field, Panel, Pill, ProgramTag, RecordDialog, SimLabel, SkeletonRows, StatusPill, Tabs, inputCls, toneFor, useRecordDialog,
} from "@/components/kit";
import { ReadOnlyHint, usePermission } from "@/components/access";
import { ExceptionRow, TaskRow, isOpen } from "@/components/records";
import { ClinicalExportButton, ClinicalProfileSummary, ClinicalProfileTab, ProgramProgressList, useProgramProgress } from "@/components/clinical-profile";
import { AdvancedDetails, KV, Pager, ShowMore, usePaged, useShowMore } from "@/components/list-tools";
import { DocButton } from "@/components/doc-viewer";
import { DraftLifecycle } from "@/components/draft-lifecycle";
import { DraftCard } from "@/components/ai/draft-card";
import { DraftReviewDialog } from "@/components/ai/draft-review-dialog";
import { PatientAttachments } from "@/components/attachments/patient-attachments";
import { CarePlansSection } from "@/components/careplan-editor";
import { EhrTab } from "@/components/ehr-context";
import { CareCoordinationTab } from "@/components/care-coordination/care-coordination-tab";
import {EnrollmentPolicySummary,useEnrollmentPolicy} from "@/components/enrollment-policy";
import {policyTitle} from "@/lib/policy";
import {NoteEditor} from "@/components/note-editor";
import {ContactLogDialog} from "@/components/contact-log-dialog";
import { errMsg, fmtDate, fmtDateTime, fmtRel, initials, mBool, mNum, mStr, PROGRAMS, PROGRAM_NAMES, ACTIVITIES, activityLabel, useAction, useSaveRecord } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { displayMinutes } from "@/lib/time-display";

type Tab = "overview" | "profile" | "timeline" | "readings" | "careplans" | "enrollment" | "notes" | "time" | "messages" | "work" | "ehr" | "files" | "coordination";

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(window.location.search).get("tab") === "time" ? "time" : "overview"));
  const q = useGetPatient(id, { query: {
    refetchOnWindowFocus: "always",
    refetchInterval: ["enrollment", "time"].includes(tab) ? 15_000 : false,
  } });

  if (q.isLoading) return <div className="space-y-4"><div className="h-28 animate-pulse rounded-xl bg-muted" /><SkeletonRows rows={6} /></div>;
  if (q.isError || !q.data) return <ErrorState error={q.error ?? new Error("Patient not found")} onRetry={() => q.refetch()} />;
  const { patient: p, records } = q.data;
  const by = (k: string) => records.filter((r) => r.kind === k);
  const openEx = by("exceptions").filter(isOpen);

  return (
    <div>
      <Link href="/patients" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" data-testid="link-back"><ArrowLeft className="h-3.5 w-3.5" />Patients</Link>
      <PatientHeader p={p} records={records} />
      <Tabs
        className="mt-5 max-w-full"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "profile", label: "Clinical profile" },
          { id: "timeline", label: "Timeline" },
          { id: "work", label: "Exceptions & tasks", count: openEx.length + by("tasks").filter(isOpen).length },
          { id: "readings", label: "Readings", count: by("observations").length },
          { id: "careplans", label: "Care plans", count: by("careplans").length },
          { id: "enrollment", label: "Enrollment & consent" },
          { id: "coordination", label: "Care coordination" },
          { id: "notes", label: "Notes", count: by("notes").length },
          { id: "time", label: "Time", count: by("time").length },
          { id: "messages", label: "Messages & EHR", count: by("messages").length },
          { id: "ehr", label: "EHR context" },
          { id: "files", label: "Files" },
        ]}
      />
      <div className="mt-5 min-w-0" key={tab}>
        {tab === "overview" && <Overview p={p} records={records} go={setTab} />}
        {tab === "profile" && <ClinicalProfileTab patientId={p.id} />}
        {tab === "timeline" && <Timeline records={records} />}
        {tab === "work" && <WorkTab p={p} ex={by("exceptions")} tasks={by("tasks")} />}
        {tab === "readings" && <ReadingsTab p={p} obs={by("observations")} devices={by("devices")} responses={by("responses")} />}
        {tab === "careplans" && <CarePlansTab p={p} plans={by("careplans")} />}
        {tab === "coordination" && <CareCoordinationTab key={p.id} p={p} records={records} />}
        {tab === "enrollment" && <EnrollmentTab p={p} enrollments={by("enrollments")} consents={by("consents")} />}
        {tab === "notes" && <NotesTab p={p} notes={by("notes")} drafts={by("drafts")} />}
        {tab === "time" && <TimeTab p={p} time={by("time")} />}
        {tab === "messages" && <MessagesTab p={p} messages={by("messages")} interactions={by("interactions")} />}
        {tab === "ehr" && <EhrTab p={p} interactions={by("interactions")} />}
        {tab === "files" && <PatientAttachments patientId={p.id} audience="staff" />}
      </div>
    </div>
  );
}

function age(dob: string) {
  const d = new Date(dob);
  if (isNaN(d.getTime())) return "";
  return `${Math.floor((Date.now() - d.getTime()) / 3.15576e10)}y`;
}

/* ---------------- Header ---------------- */
function PatientHeader({ p, records }: { p: Patient; records: CareRecord[] }) {
  const { allow } = usePermission();
  const running = records.find((r) => r.kind === "time" && r.status === "running");
  const [edit, setEdit] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const { run, pending } = useAction();
  const prog = useProgramProgress(p.id);
  const progressText = useMemo(() => {
    if (prog.isLoading) return { minutes: "…", device: "…" };
    if (prog.isError || !prog.data) return { minutes: "Unavailable", device: "Unavailable" };
    const items = prog.data;
    const minutes = items.length ? items.map((x) => x.program==="APCM"?"APCM service-based":x.program==="BHI"?"BHI monthly evidence":`${x.program} ${Number(x.minutes.toFixed(1))}/${x.minuteTarget} min`).join(" · ") : "Not enrolled";
    const dev = items.filter((x) => x.deviceDayTarget > 0);
    const device = dev.length ? dev.map((x) => `${x.program} ${x.deviceDays}/${x.deviceDayTarget}`).join(" · ") : "Not monitored";
    return { minutes, device };
  }, [prog.isLoading, prog.isError, prog.data]);
  return (
    <div className="rise rounded-xl border border-card-border bg-card">
      <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-semibold text-white">{initials(`${p.firstName} ${p.lastName}`)}</div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight" data-testid="text-patient-name">{p.firstName} {p.lastName}</h1>
              <Pill tone={toneFor(p.risk)} dot>{p.risk} risk</Pill>
              <StatusPill value={p.status} />
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <span>MRN <span className="font-mono">{p.mrn}</span></span>
              <span>{fmtDate(p.dob)} · {age(p.dob)} · {p.sex}</span>
              <span>{p.location}</span>
              {p.payer && <span>{p.payer}</span>}
              {p.careManager && <span>Care manager {p.careManager}</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.programs.map((g) => <ProgramTag key={g} p={g} />)}
              {(p.conditions ?? []).map((c) => <span key={c} className="rounded border border-border px-1.5 text-[11px] text-muted-foreground">{c}</span>)}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {running ? <RunningTimer r={running} /> : allow("time.write") && <Btn variant="navy" onClick={() => setTimerOpen(true)} data-testid="button-start-timer"><Play className="h-3.5 w-3.5" />Start timer</Btn>}
          <ClinicalExportButton patientId={p.id} name={`${p.firstName} ${p.lastName}`} />
          {allow("patients.write") && <Btn onClick={() => setEdit(true)} data-testid="button-edit-patient"><Pencil className="h-3.5 w-3.5" />Edit</Btn>}
        </div>
      </div>
      {allow("clinical.write") && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/25 px-5 py-2">
          <span className="mr-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">Chart tools</span>
          {allow("clinical.write") && <ConfirmButton label="Sync EHR" icon={<RefreshCw className="h-3.5 w-3.5" />} title="Sync with EHR (simulated)" desc="Pulls problems, medications and encounters from the simulated EHR connector. No live EHR is connected in this demo." confirmLabel="Run sync" pending={pending} onConfirm={(_, close) => run({ action: "syncEhr", patientId: p.id }, close)} testid="button-sync-ehr" />}
          {allow("clinical.write") && <ConfirmButton label="Evaluate rules" icon={<Gauge className="h-3.5 w-3.5" />} title="Evaluate rules now" desc="Runs every active rule against this patient's current readings, check-ins and contact gaps. New exceptions appear in the worklist." confirmLabel="Evaluate" pending={pending} onConfirm={(_, close) => run({ action: "evaluateRules", patientId: p.id }, close)} testid="button-evaluate-rules" />}
          {allow("clinical.write") && <ConfirmButton label="Generate tasks" icon={<ListChecks className="h-3.5 w-3.5" />} title="Generate follow-up tasks" desc="Creates tasks for missing evidence: unsigned plans, consent gaps, device days and time thresholds." confirmLabel="Generate" pending={pending} onConfirm={(_, close) => run({ action: "generateTasks", patientId: p.id }, close)} testid="button-generate-tasks" />}
          <span className="ml-auto"><SimLabel text="EHR connector simulated" /></span>
        </div>
      )}
      <div className="grid grid-cols-2 border-t border-border sm:grid-cols-4">
        {[
          { l: "Care evidence", v: progressText.minutes },
          { l: "Device days", v: progressText.device },
          { l: "Reading adherence", v: `${p.adherence}%` },
          { l: "Last contact", v: p.lastContact ? fmtRel(p.lastContact) : "No contact recorded" },
        ].map((s, i) => (
          <div key={s.l} className={cn("px-5 py-3", i > 0 && "sm:border-l border-border", i % 2 === 1 && "border-l")}>
            <div className="text-[11px] text-muted-foreground">{s.l}</div>
            <div className="tnum truncate text-base font-semibold" title={String(s.v)}>{s.v}</div>
          </div>
        ))}
      </div>
      <EditPatientDialog p={p} open={edit} onOpenChange={setEdit} />
      <StartTimerDialog p={p} open={timerOpen} onOpenChange={setTimerOpen} />
    </div>
  );
}

function RunningTimer({ r }: { r: CareRecord }) {
  const { allow, user } = usePermission();
  const { run, pending } = useAction();
  const started = new Date(mStr(r, "startedAt") || r.createdAt).getTime();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - started) / 1000));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return (
    <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-accent pl-3" data-testid="status-timer-running">
      <span className="h-2 w-2 rounded-full bg-primary pulse-dot" />
      <span className="tnum font-mono text-sm font-medium text-accent-foreground">{mm}:{ss}</span>
      <span className="text-xs text-muted-foreground">{activityLabel(mStr(r, "activity")) || r.title} · {r.program}</span>
      {allow("time.write") && mStr(r, "userId") === user?.id && <Btn variant="primary" disabled={pending} onClick={() => run({ action: "stopTimer", id: r.id })} data-testid="button-stop-timer"><Square className="h-3 w-3" />Stop</Btn>}
    </div>
  );
}

function StartTimerDialog({ p, open, onOpenChange }: { p: Patient; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [program, setProgram] = useState(p.programs[0] ?? "CCM");
  const [activity, setActivity] = useState("care_coordination");
  const { run, pending, error, clearError } = useAction();
  return (
    <Dialog open={open} onOpenChange={o => { if (!pending) { clearError(); onOpenChange(o); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Start care timer</DialogTitle><DialogDescription>Time is attributed to one program. Stop the timer to commit it as evidence.</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <Field label="Program"><select className={inputCls} value={program} onChange={(e) => setProgram(e.target.value)} data-testid="select-timer-program">{(p.programs.length ? p.programs : PROGRAMS).map((g) => <option key={g} value={g}>{g}</option>)}</select></Field>
          <Field label="Activity" hint="Only eligible activity codes count toward billing"><select className={inputCls} value={activity} onChange={(e) => setActivity(e.target.value)} data-testid="select-timer-activity">{ACTIVITIES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</select></Field>
        </div>
        {!p.programs.length && <p className="text-xs text-muted-foreground">Activate or resume an enrollment before starting a timer.</p>}
        {error && <p role="alert" className="text-sm text-destructive" data-testid="error-start-timer">{error}</p>}
        <DialogFooter>
          <Btn variant="ghost" disabled={pending} onClick={() => { clearError(); onOpenChange(false); }}>Cancel</Btn>
          <Btn variant="primary" disabled={pending || !activity.trim() || !p.programs.includes(program)} onClick={() => run({ action: "startTimer", patientId: p.id, program, payload: { activity } }, () => onOpenChange(false))} data-testid="button-confirm-timer"><Play className="h-3.5 w-3.5" />Start</Btn>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditPatientDialog({ p, open, onOpenChange }: { p: Patient; open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const upd = useUpdatePatient();
  const init = () => ({
    firstName: p.firstName, lastName: p.lastName, dob: p.dob?.slice(0, 10) ?? "", sex: p.sex ?? "", email: p.email ?? "", phone: p.phone ?? "", location: p.location,
    timezone: p.timezone ?? "", status: p.status ?? "active", payer: p.payer ?? "", careManager: p.careManager ?? "",
  });
  const [v, setV] = useState(init);
  useEffect(() => { if (open) setV(init()); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof ReturnType<typeof init>) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    upd.mutate(
      { id: p.id, data: v },
      {
        onSuccess: () => { qc.invalidateQueries(); toast({ title: "Patient updated" }); onOpenChange(false); },
        onError: (err) => toast({ title: "Could not update", description: errMsg(err), variant: "destructive" }),
      },
    );
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader><DialogTitle>Edit demographics</DialogTitle><DialogDescription>Contact and administrative details. Changes are audited.</DialogDescription></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name"><input className={inputCls} value={v.firstName} onChange={set("firstName")} required data-testid="input-edit-first" /></Field>
            <Field label="Last name"><input className={inputCls} value={v.lastName} onChange={set("lastName")} required data-testid="input-edit-last" /></Field>
            <Field label="Date of birth"><input type="date" className={inputCls} value={v.dob} onChange={set("dob")} required /></Field>
            <Field label="Status" hint="Pause or discharge individual programs in Enrollments."><select className={inputCls} value={v.status} onChange={set("status")} data-testid="select-edit-status">{["active", "inactive"].map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Email"><input className={inputCls} value={v.email} onChange={set("email")} /></Field>
            <Field label="Phone"><input className={inputCls} value={v.phone} onChange={set("phone")} /></Field>
            <Field label="Location"><input className={inputCls} value={v.location} onChange={set("location")} required /></Field>
            <Field label="Care manager"><input className={inputCls} value={v.careManager} onChange={set("careManager")} /></Field>
            <Field label="Payer"><input className={inputCls} value={v.payer} onChange={set("payer")} /></Field>
            <Field label="Timezone"><input className={inputCls} value={v.timezone} onChange={set("timezone")} /></Field>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs" data-testid="readonly-clinical-summary">
            <div className="font-medium text-foreground">Problems and medications</div>
            <p className="mt-0.5 text-muted-foreground">Read only here. Edit diagnoses and medications in the Clinical profile tab so the chart keeps one source.</p>
            <dl className="mt-2 space-y-1"><div><dt className="inline text-muted-foreground">Problems: </dt><dd className="inline">{(p.conditions ?? []).join(", ") || "None listed"}</dd></div><div><dt className="inline text-muted-foreground">Medications: </dt><dd className="inline">{(p.medications ?? []).join(", ") || "None listed"}</dd></div></dl>
          </div>
          <DialogFooter>
            <Btn type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Btn>
            <Btn type="submit" variant="primary" disabled={upd.isPending} data-testid="button-save-patient">{upd.isPending ? "Saving…" : "Save"}</Btn>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Timeline ---------------- */
const kindLabel: Record<string, string> = {
  observations: "Reading", exceptions: "Exception", tasks: "Task", time: "Time", notes: "Note", messages: "Message", careplans: "Care plan", enrollments: "Enrollment",
  consents: "Consent", interactions: "Interaction", billing: "Billing", drafts: "AI draft", responses: "Check-in", devices: "Device", audit: "Audit",
};
function Timeline({ records }: { records: CareRecord[] }) {
  const [kind, setKind] = useState("");
  const sorted = useMemo(() => [...records].sort((a, b) => (b.date ?? b.createdAt).localeCompare(a.date ?? a.createdAt)), [records]);
  const kinds = Array.from(new Set(records.map((r) => r.kind))).filter((k) => k !== "audit" && k !== "billing");
  const list = useMemo(() => sorted.filter((r) => (kind ? r.kind === kind : r.kind !== "audit" && r.kind !== "billing")), [sorted, kind]);
  const more = useShowMore(list, 25);
  let lastDay = "";
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        <button onClick={() => setKind("")} className={cn("rounded-full border px-2.5 py-1 text-xs", !kind ? "border-foreground bg-foreground text-white" : "border-border bg-card text-muted-foreground hover:text-foreground")} data-testid="filter-kind-all">All</button>
        {kinds.map((k) => <button key={k} onClick={() => setKind(k)} className={cn("rounded-full border px-2.5 py-1 text-xs", kind === k ? "border-foreground bg-foreground text-white" : "border-border bg-card text-muted-foreground hover:text-foreground")} data-testid={`filter-kind-${k}`}>{kindLabel[k] ?? k}</button>)}
      </div>
      {!list.length ? <EmptyState title="Nothing recorded yet" desc="Readings, notes, contact and time will build this patient's story." /> : (
        <div className="relative pl-6">
          <div className="absolute left-[7px] top-1 bottom-1 w-px bg-border" />
          {more.visible.map((r) => {
            const day = fmtDate(r.date ?? r.createdAt, "EEEE, MMM d");
            const head = day !== lastDay;
            lastDay = day;
            return (
              <div key={r.id} className="rise">
                {head && <div className="-ml-6 mb-2 mt-4 pl-6 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground first:mt-0">{day}</div>}
                <div className="relative mb-2 rounded-lg border border-border bg-card px-3.5 py-2.5" data-testid={`timeline-${r.id}`}>
                  <span className={cn("absolute -left-[22px] top-3.5 h-2.5 w-2.5 rounded-full border-2 border-background", r.kind === "exceptions" ? "bg-destructive" : r.kind === "observations" ? "bg-primary" : "bg-foreground/40")} />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{kindLabel[r.kind] ?? r.kind}</span>
                    <span className="text-sm font-medium">{r.title}</span>
                    <ProgramTag p={r.program} />
                    <StatusPill value={r.status} />
                    <span className="ml-auto text-[11px] text-muted-foreground">{fmtDateTime(r.date ?? r.createdAt)}</span>
                  </div>
                  {(r.description || r.value !== undefined) && (
                    <div className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      {r.kind === "observations" && r.value !== undefined ? <span className="tnum font-mono text-foreground">{r.value}/{mStr(r, "diastolic")} {r.unit} </span> : r.value !== undefined ? <span className="tnum font-mono text-foreground">{r.value} {r.unit} </span> : null}
                      {r.description}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <ShowMore {...more} noun="older events" testid="button-timeline-more" />
        </div>
      )}
    </div>
  );
}

/* ---------------- Work ---------------- */
function WorkTab({ p, ex, tasks }: { p: Patient; ex: CareRecord[]; tasks: CareRecord[] }) {
  const { allow } = usePermission();
  const dlg = useRecordDialog();
  const recent = (a: CareRecord, b: CareRecord) => (b.date ?? b.createdAt).localeCompare(a.date ?? a.createdAt);
  const openEx = ex.filter(isOpen).sort(recent);
  const closedEx = ex.filter((r) => !isOpen(r)).sort(recent);
  const openTasks = tasks.filter(isOpen).sort((a, b) => (a.date ?? a.createdAt).localeCompare(b.date ?? b.createdAt));
  const doneTasks = tasks.filter((r) => !isOpen(r)).sort(recent);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Open exceptions" sub={`${openEx.length} open · ${ex.length - openEx.length} closed`} bodyClass="py-1">
        {openEx.length ? openEx.map((r) => <ExceptionRow key={r.id} r={r} showPatient={false} />) : <div className="py-3"><EmptyState title="No open exceptions" desc="Out-of-range readings and missed check-ins appear here when rules fire." /></div>}
        {closedEx.length > 0 && <ClosedList label={`Closed exceptions (${closedEx.length})`} items={closedEx} render={(r) => <ExceptionRow key={r.id} r={r} showPatient={false} />} testid="details-closed-exceptions" />}
      </Panel>
      <Panel title="Open tasks" sub={`${openTasks.length} open · ${tasks.length - openTasks.length} done`} action={allow("clinical.write") ? <Btn size="sm" onClick={dlg.create} data-testid="button-add-task"><Plus className="h-3.5 w-3.5" />Task</Btn> : undefined} bodyClass="py-1">
        {openTasks.length ? openTasks.map((r) => <TaskRow key={r.id} r={r} showPatient={false} />) : <div className="py-3"><EmptyState title="No open tasks" /></div>}
        {doneTasks.length > 0 && <ClosedList label={`Completed tasks (${doneTasks.length})`} items={doneTasks} render={(r) => <TaskRow key={r.id} r={r} showPatient={false} />} testid="details-done-tasks" />}
      </Panel>
      <RecordDialog open={dlg.open} onOpenChange={dlg.onOpenChange} kind="tasks" title="New task" fields={["program", "assignee", "date", "description"]} defaults={{ patientId: p.id, status: "open" }} />
    </div>
  );
}

/* ---------------- Readings ---------------- */
function ReadingsTab({ p, obs, devices, responses }: { p: Patient; obs: CareRecord[]; devices: CareRecord[]; responses: CareRecord[] }) {
  const { allow } = usePermission();
  const sorted = [...obs].sort((a, b) => (a.date ?? a.createdAt).localeCompare(b.date ?? b.createdAt));
  const bp = sorted.filter((r) => mNum(r, "diastolic") !== undefined || (r.unit ?? "").toLowerCase().includes("mmhg"));
  const log = usePaged([...sorted].reverse(), 15);
  const [sys, setSys] = useState("142");
  const [dia, setDia] = useState("88");
  const { run, pending } = useAction();
  return (
    <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
      <TrendPanel p={p} obs={obs} responses={responses} />
      <div className="space-y-5">
        {allow("devices.write")&&<Panel title="Test a reading" sub="Simulated input that runs through the same exception rules as device data" action={<SimLabel />}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Systolic"><input type="number" className={inputCls} value={sys} onChange={(e) => setSys(e.target.value)} data-testid="input-systolic" /></Field>
            <Field label="Diastolic"><input type="number" className={inputCls} value={dia} onChange={(e) => setDia(e.target.value)} data-testid="input-diastolic" /></Field>
          </div>
          <Btn variant="primary" className="mt-3 w-full" disabled={pending || !sys || !dia} onClick={() => run({ action: "simulateReading", patientId: p.id, program: "RPM", payload: { systolic: Number(sys), diastolic: Number(dia) } })} data-testid="button-simulate-reading">Submit reading</Btn>
        </Panel>}
        <Panel title="Devices">
          {devices.length ? devices.map((d) => (
            <div key={d.id} className="flex items-center justify-between py-1.5 text-sm"><span>{d.title}<span className="ml-2 text-xs text-muted-foreground">{mStr(d, "serial")}</span></span><StatusPill value={d.status} /></div>
          )) : <p className="text-xs text-muted-foreground">No devices assigned. Assign from the Devices page.</p>}
        </Panel>
      </div>
      <Panel title="Reading log" className="lg:col-span-2" bodyClass="p-0">
        <div>
          {log.slice.map((r) => (
            <div key={r.id} className="flex items-center gap-4 border-b border-border px-4 py-2 text-sm last:border-b-0" data-testid={`row-reading-${r.id}`}>
              <span className="w-32 text-xs text-muted-foreground">{fmtDateTime(r.date ?? r.createdAt)}</span>
              <span className="hidden w-40 truncate text-xs sm:inline">{r.title}</span>
              <span className={cn("tnum w-28 font-mono", bp.includes(r) && (r.value ?? 0) >= 160 && "font-semibold text-destructive")}>{bp.includes(r) ? `${r.value}/${mStr(r, "diastolic")}` : r.value ?? ""} <span className="text-[11px] text-muted-foreground">{r.unit}</span></span>
              <span className="text-xs text-muted-foreground">{mStr(r, "source") || "device"}</span>
              {r.metadata?.valid === false && <Pill tone="amber">invalid</Pill>}
              <span className="ml-auto"><StatusPill value={r.status} /></span>
            </div>
          ))}
          {!sorted.length && <p className="p-4 text-xs text-muted-foreground">No readings logged.</p>}
        </div>
        <Pager {...log} noun="readings" testid="pager-readings" />
      </Panel>
    </div>
  );
}

/* ---------------- Care plans ---------------- */
function CarePlansTab({ p, plans }: { p: Patient; plans: CareRecord[] }) {
  return <CarePlansSection p={p} plans={plans} />;
}

/* ---------------- Enrollment ---------------- */
function EnrollmentTab({ p, enrollments, consents }: { p: Patient; enrollments: CareRecord[]; consents: CareRecord[] }) {
  const { allow } = usePermission();
  const [open, setOpen] = useState(false);
  const { run, pending } = useAction();
  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <Panel title="Program enrollments" sub="Status refreshes every 15 seconds while open." action={allow("clinical.write") ? <Btn size="sm" variant="primary" onClick={() => setOpen(true)} data-testid="button-enroll"><Plus className="h-3.5 w-3.5" />Enroll</Btn> : undefined} bodyClass="p-0">
        {enrollments.length ? enrollments.map((e) => (
          <div key={e.id} className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-b-0 sm:flex-row sm:items-center" data-testid={`row-enrollment-${e.id}`}>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm font-medium"><ProgramTag p={e.program} />{PROGRAM_NAMES[e.program ?? ""] ?? e.title}<StatusPill value={e.status} /></div>
              <div className="text-xs text-muted-foreground">Since {fmtDate(e.date ?? e.createdAt)}{mStr(e, "billingProvider") && ` · Billing ${mStr(e, "billingProvider")}`}{mStr(e, "condition") && ` · ${mStr(e, "condition")}`}</div>
            </div>
            {allow("clinical.write") && ["active", "paused"].includes(e.status) && (
              <div className="flex gap-1.5">
                {e.status === "active" ? <ConfirmButton label="Pause" icon={<Pause className="h-3.5 w-3.5" />} title={`Pause ${e.program}`} desc="Stop all running timers for this program first. Paused enrollments cannot start new time." confirmLabel="Pause" pending={pending} onConfirm={(_, close) => run({ action: "pauseEnrollment", id: e.id }, close)} testid={`button-pause-${e.id}`} />
                  : <ConfirmButton label="Resume" icon={<Play className="h-3.5 w-3.5" />} title={`Resume ${e.program}`} desc="Resume the original enrollment with its existing history and current captured consent. Revoked consent cannot be bypassed; discharge and re-enroll with renewed consent instead." confirmLabel="Resume" pending={pending} onConfirm={(_, close) => run({ action: "resumeEnrollment", id: e.id }, close)} testid={`button-resume-${e.id}`} />}
                <ConfirmButton label="Discharge" icon={<Ban className="h-3.5 w-3.5" />} variant="danger" title={`Discharge from ${e.program}`} desc="The patient leaves this program. Open work for the program will close." reason confirmLabel="Discharge" pending={pending} onConfirm={(reason, close) => run({ action: "discharge", id: e.id, reason }, close)} testid={`button-discharge-${e.id}`} />
              </div>
            )}
          </div>
        )) : <div className="p-4"><EmptyState title="Not enrolled" desc="Enrollment captures consent and starts evidence collection." /></div>}
      </Panel>
      <Panel title="Consents" sub="Captured at enrollment">
        {consents.length ? consents.map((c) => (
          <div key={c.id} className="flex items-center justify-between border-b border-border py-2 text-sm last:border-b-0" data-testid={`row-consent-${c.id}`}>
            <div><div className="flex items-center gap-2">{c.title}<ProgramTag p={c.program} /></div><div className="text-xs text-muted-foreground">{fmtDate(c.date ?? c.createdAt)} · {mStr(c, "method") || "verbal"}</div></div>
            <div className="flex items-center gap-1.5"><StatusPill value={c.status} /><DocButton r={c} />{allow("clinical.write") && !["revoked", "withdrawn"].includes(c.status) && <ConfirmButton label="Revoke" variant="danger" title="Revoke consent" desc="Revoking stops billable activity under this consent. The patient's enrollment for this program will need new consent." reason confirmLabel="Revoke consent" pending={pending} onConfirm={(reason, close) => run({ action: "revokeConsent", id: c.id, reason }, close)} testid={`button-revoke-${c.id}`} />}</div>
          </div>
        )) : <p className="text-xs text-muted-foreground">No consents on file.</p>}
      </Panel>
      <EnrollDialog p={p} open={open} onOpenChange={setOpen} />
    </div>
  );
}

export function EnrollDialog({ p, open, onOpenChange }: { p: Patient; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [program, setProgram] = useState<string>(PROGRAMS.find((g) => !p.programs.includes(g)) ?? "RPM");
  const [condition, setCondition] = useState(p.conditions?.[0] ?? "");
  const [provider, setProvider] = useState("");
  const [consent, setConsent] = useState(false);
  const [consentMethod, setConsentMethod] = useState<"verbal" | "written" | "electronic">("verbal");
  const [variant, setVariant] = useState("msk");
  const [deviceSharing,setDeviceSharing]=useState(false);
  const [conditionMonths,setConditionMonths]=useState("");
  const [initiatingVisit,setInitiatingVisit]=useState("");
  const [starterOverride,setStarterOverride]=useState<string | null>(null);
  const apcmOn = useGetSettings().data?.apcmEnabled === true;
  const offered = PROGRAMS.filter((g) => g !== "APCM" || apcmOn);
  useEffect(()=>{ if (!apcmOn && program === "APCM") setProgram(PROGRAMS.find((g) => g !== "APCM" && !p.programs.includes(g)) ?? "RPM"); },[apcmOn,program,p.programs]);
  const policy=useEnrollmentPolicy(program,open);
  useEffect(()=>{setConsent(false);setDeviceSharing(false);},[program,policy.selected?.id]);
  useEffect(()=>{setStarterOverride(null);},[program,variant,open]);
  const enrollmentTemplateId = starterOverride ?? (program==="RTM" && variant==="respiratory" ? "" : policy.template?.id ?? "");
  const enrollmentTemplate = policy.templates.find(t=>t.id===enrollmentTemplateId);
  const { run, pending } = useAction();
  const staff = useListRecords("staff", { query: { enabled: open, queryKey: getListRecordsQueryKey("staff") } });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader><DialogTitle>Enroll {p.firstName} in a program</DialogTitle><DialogDescription>Consent must be documented before enrollment is accepted.</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <Field label="Program"><select className={inputCls} value={program} onChange={(e) => setProgram(e.target.value)} data-testid="select-enroll-program">{offered.map((g) => <option key={g} value={g} disabled={p.programs.includes(g)}>{g} · {PROGRAM_NAMES[g]}</option>)}</select></Field>
          {!apcmOn && <p className="col-span-full text-xs text-muted-foreground" data-testid="text-enroll-apcm-off">APCM is not offered because the practice has not made it available in Program setup. Existing APCM enrollments and history are unchanged.</p>}
          <Field label="Qualifying condition"><input className={inputCls} value={condition} onChange={(e) => setCondition(e.target.value)} data-testid="input-enroll-condition" /></Field>
          {(program==="PCM"||policy.conditionMonths>0)&&<Field label="Qualifying condition duration" hint={policy.conditionMonths?`At least ${policy.conditionMonths} months required by this policy`:"Months of the qualifying condition"}><input type="number" min={1} className={inputCls} value={conditionMonths} onChange={e=>setConditionMonths(e.target.value)} data-testid="input-condition-months"/></Field>}
          <Field label="Initiating visit date" hint={policy.visitMonths?`Required within ${policy.visitMonths} months`:"Optional unless required by the selected policy"}><input type="date" max={new Date().toISOString().slice(0,10)} className={inputCls} value={initiatingVisit} onChange={e=>setInitiatingVisit(e.target.value)} data-testid="input-initiating-visit"/></Field>
          {program === "RTM" && <Field label="Therapeutic data stream"><select className={inputCls} value={variant} onChange={e=>setVariant(e.target.value)} data-testid="select-rtm-variant"><option value="msk">Musculoskeletal</option><option value="respiratory">Respiratory</option></select></Field>}
          <Field label="Billing provider">
            <select className={inputCls} value={provider} onChange={(e) => setProvider(e.target.value)} data-testid="select-billing-provider">
              <option value="">Practice default</option>
              {(staff.data ?? []).map((s) => <option key={s.id} value={s.title}>{s.title}</option>)}
            </select>
          </Field>
          {(policy.templates.length>0 || !!enrollmentTemplateId) && <Field label="Care-plan starter" hint="Choose one that fits this patient, or start with chart details only.">
            <select className={inputCls} value={enrollmentTemplateId} onChange={e=>setStarterOverride(e.target.value)} data-testid="select-enrollment-careplan-template">
              <option value="">No template</option>
              {enrollmentTemplateId && !enrollmentTemplate && <option value={enrollmentTemplateId} disabled>Chosen version is no longer available</option>}
              {policy.templates.map(t=><option key={t.id} value={t.id}>{policyTitle(t)} · {t.version}</option>)}
            </select>
          </Field>}
          {policy.query.isError?<ErrorState error={policy.query.error} onRetry={()=>policy.query.refetch()}/>:<EnrollmentPolicySummary selected={policy.selected} template={enrollmentTemplate}/>}
          <label className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="checkbox-consent" />
            <span>Patient gave informed consent, including cost-sharing, and understands they may stop at any time.<span className="mt-1 block text-[11px] text-muted-foreground">Staff attestation recorded under your name with the consent text version and time. Not a verified cryptographic patient e-signature.</span></span>
          </label>
          <Field label="Consent method">
            <select className={inputCls} value={consentMethod} onChange={(e) => setConsentMethod(e.target.value as "verbal" | "written" | "electronic")} data-testid="select-consent-method">
              <option value="verbal">Verbal</option><option value="written">Written</option><option value="electronic">Electronic</option>
            </select>
          </Field>
          {policy.requiresDeviceSharing&&<label className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" checked={deviceSharing} onChange={e=>setDeviceSharing(e.target.checked)} data-testid="checkbox-device-sharing"/><span>Patient explicitly consents to sharing device or app monitoring data with the care team.</span></label>}
        </div>
        <DialogFooter>
          <Btn variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Btn>
          <Btn variant="primary" disabled={!consent||pending||(program==="APCM"&&!apcmOn)||!policy.selected||policy.query.isError||!!enrollmentTemplateId&&!enrollmentTemplate||(policy.requiresDeviceSharing&&!deviceSharing)||(policy.conditionMonths>0&&Number(conditionMonths)<policy.conditionMonths)||(policy.visitMonths>0&&!initiatingVisit)} onClick={() => run({ action: "enroll", patientId: p.id, program, payload: { consent: true,consentMethod,rulepackId:policy.selected?.id,careplanTemplateId:enrollmentTemplate?.id??null,deviceSharing,conditionDurationMonths:conditionMonths?Number(conditionMonths):undefined,initiatingVisitAt:initiatingVisit||undefined, condition: condition || undefined, billingProvider: provider || undefined, ...(program==="RTM"?{variant}:{}) } }, () => { onOpenChange(false); setConsent(false); })} data-testid="button-confirm-enroll">Enroll</Btn>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Notes ---------------- */
function NotesTab({ p, notes, drafts }: { p: Patient; notes: CareRecord[]; drafts: CareRecord[] }) {
  const { allow } = usePermission();
  const dlg = useRecordDialog();
  const { run, pending } = useAction();
  const pendingDrafts = drafts.filter((d) => !["accepted", "rejected"].includes(d.status));
  const sortedNotes = useMemo(() => [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [notes]);
  const notePage = usePaged(sortedNotes, 8);
  const sortedPending = useMemo(() => [...pendingDrafts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [drafts]); // eslint-disable-line react-hooks/exhaustive-deps
  const reviewedDrafts = useMemo(() => drafts.filter((d) => ["accepted", "rejected"].includes(d.status)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [drafts]);
  const draftPage = usePaged(sortedPending, 3);
  const reviewedPage = usePaged(reviewedDrafts, 5);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap justify-end gap-2">
          {allow("clinical.write") && <AssistChooser key={p.id} p={p} />}
          {allow("clinical.write") && <Btn variant="primary" onClick={dlg.create} data-testid="button-new-note"><Plus className="h-4 w-4" />New note</Btn>}
        </div>
        {!notes.length ? <EmptyState icon={<FileText className="h-4 w-4" />} title="No notes yet" desc="Progress notes, care plan reviews and addenda appear here once written." /> : notePage.slice.map((n) => (
          <Panel key={n.id} className="min-w-0 [&>header]:flex-wrap [&>header>div:last-child]:flex-wrap" title={<span className="flex flex-wrap items-center gap-2">{n.title}<ProgramTag p={n.program} /><StatusPill value={n.status} /></span>} sub={`${n.assignee ?? "Care team"} · ${fmtDateTime(n.date ?? n.createdAt)}`}
            action={<>
              <DraftLifecycle r={n} />
              {allow("clinical.write") && n.status !== "cancelled" && <Btn size="sm" onClick={() => dlg.edit(n)} data-testid={`button-edit-note-${n.id}`}><Pencil className="h-3.5 w-3.5" />{n.status==="signed"?"Addendum":"Edit"}</Btn>}
              {allow("notes.sign") && n.status === "draft" && <ConfirmButton label="Sign" icon={<FileSignature className="h-3.5 w-3.5" />} variant="primary" title="Sign note" desc="Signed notes are locked. Addenda require a new note." confirmLabel="Sign" pending={pending} onConfirm={(_, close) => run({ action: "signNote", id: n.id, payload: { expectedUpdatedAt: n.updatedAt } }, close)} testid={`button-sign-note-${n.id}`} />}
              {n.status !== "draft" && <DocButton r={n} />}
            </>}
          >
            <NoteBody text={n.description} />
          </Panel>
        ))}
        <Pager {...notePage} noun="notes" className="rounded-lg border" testid="pager-notes" />
      </div>
      <Panel className="min-w-0 self-start" title={<span className="flex items-center gap-2"><Sparkles className="h-3.5 w-3.5 text-primary" />AI drafts for review{pendingDrafts.length > 0 && <Pill tone="indigo">{pendingDrafts.length}</Pill>}</span>} sub="Assistant suggestions only. Manually saved note drafts appear in the Notes list. Nothing is filed, sent, signed or logged without a clinician.">
        {pendingDrafts.length ? draftPage.slice.map((d) => (
          <DraftCard key={d.id} d={d} />
        )) : <p className="text-xs text-muted-foreground" data-testid="text-no-drafts">No drafts waiting. Use Assist to prepare one.</p>}
        {pendingDrafts.length > 3 && <Pager {...draftPage} noun="drafts" className="mt-2 rounded-lg border" testid="pager-drafts" />}
        {reviewedDrafts.length > 0 && (
          <details className="mt-3 text-xs" data-testid="details-reviewed-drafts">
            <summary className="cursor-pointer text-muted-foreground">Reviewed drafts ({reviewedDrafts.length})</summary>
            <div className="mt-2">{reviewedPage.slice.map((d) => <DraftCard key={d.id} d={d} />)}</div>
            {reviewedDrafts.length > 5 && <Pager {...reviewedPage} noun="reviewed" className="mt-2 rounded-lg border" testid="pager-reviewed-drafts" />}
          </details>
        )}
      </Panel>
      {dlg.open&&<NoteEditor key={dlg.record?.id??"new"} patient={p} record={dlg.record??null} onClose={()=>dlg.onOpenChange(false)}/>}
    </div>
  );
}

/* ---------------- Time ---------------- */
function TimeTab({ p, time }: { p: Patient; time: CareRecord[] }) {
  const { allow, user } = usePermission();
  const canVoid = (t: CareRecord) => !!user && (mStr(t, "userId") === user.id || ["admin", "clinical_admin"].includes(user.role));
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  const sortedTime = useMemo(() => [...time].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [time]);
  const tp = usePaged(sortedTime, 15);
  return (
    <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
      <Panel title="Time entries" action={allow("time.write") ? <Btn size="sm" variant="primary" onClick={() => setOpen(true)} data-testid="button-log-time"><Plus className="h-3.5 w-3.5" />Log time</Btn> : undefined} bodyClass="p-0">
        {time.length ? tp.slice.map((t) => (
          <div key={t.id} className={cn("flex flex-col gap-2 border-b border-border px-4 py-2.5 last:border-b-0 sm:flex-row sm:items-center", t.status === "voided" && "opacity-55")} data-testid={`row-time-${t.id}`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-sm"><span className={cn(t.status === "voided" && "line-through")}>{mStr(t, "activity") ? activityLabel(mStr(t, "activity")) : t.title}</span><ProgramTag p={t.program} />{mBool(t, "isInteractive") && <Pill tone="indigo">interactive</Pill>}<StatusPill value={t.status} /></div>
              <div className="text-xs text-muted-foreground">{fmtDateTime(mStr(t, "startedAt") || t.createdAt)} {mStr(t, "endedAt") && `to ${fmtDate(mStr(t, "endedAt"), "h:mm a")}`} · {t.assignee ?? "Care team"} · {mStr(t, "source") || "manual"}</div>
            </div>
            <span className="tnum font-mono text-sm font-medium" title={`Exact interval: ${t.value ?? 0} minutes`}>{displayMinutes(t.value ?? 0)} min</span>
            {allow("time.write") && canVoid(t) && t.status !== "voided" && t.status !== "running" && (
              <ConfirmButton label="Void" variant="ghost" title="Void time entry" desc="Voided time is excluded from billing but kept in the audit trail." reason confirmLabel="Void entry" pending={pending} onConfirm={(reason, close) => run({ action: "voidTime", id: t.id, reason }, close)} testid={`button-void-${t.id}`} />
            )}
          </div>
        )) : <div className="p-4"><EmptyState title="No time recorded" desc="Start a timer from the header or log time after the fact." /></div>}
        <Pager {...tp} noun="entries" testid="pager-time" />
      </Panel>
      <Panel title="Program requirements" sub="Minutes by billing month; device days by monitoring window" bodyClass="p-0">
        <ProgramProgressList patientId={p.id} />
      </Panel>
      <LogTimeDialog p={p} open={open} onOpenChange={setOpen} />
    </div>
  );
}

function LogTimeDialog({ p, open, onOpenChange }: { p: Patient; open: boolean; onOpenChange: (o: boolean) => void }) {
  const now = new Date();
  const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  const [program, setProgram] = useState(p.programs[0] ?? "CCM");
  const [activity, setActivity] = useState("review_data");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [interactive, setInteractive] = useState(false);
  const [manualReason, setManualReason] = useState("");
  const { run, pending } = useAction();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Log care time</DialogTitle><DialogDescription>Enter the actual completed interval, including seconds. No time is assumed. Overlapping, future or out-of-period time is rejected.</DialogDescription></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Program"><select className={inputCls} value={program} onChange={(e) => setProgram(e.target.value)} data-testid="select-time-program">{(p.programs.length ? p.programs : PROGRAMS).map((g) => <option key={g}>{g}</option>)}</select></Field>
          <Field label="Activity" hint="Only eligible activity codes count toward billing"><select className={inputCls} value={activity} onChange={(e) => setActivity(e.target.value)} data-testid="select-time-activity">{ACTIVITIES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</select></Field>
          <Field label="Started"><input type="datetime-local" step="1" max={local(now)} className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} data-testid="input-time-start" /></Field>
          <Field label="Ended"><input type="datetime-local" step="1" max={local(now)} className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} data-testid="input-time-end" /></Field>
        </div>
        <p className="text-xs text-muted-foreground">These inputs use your browser timezone: {Intl.DateTimeFormat().resolvedOptions().timeZone}. Do not round a short review up to a full minute. Use the timer for work being performed now.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={interactive} onChange={(e) => setInteractive(e.target.checked)} data-testid="checkbox-interactive" />Activity involved patient communication</label>
        <p className="text-xs text-muted-foreground">A completed phone or video interaction must be logged separately to support live-contact billing evidence.</p>
        <Field label="Manual-entry reason" hint="Required for entries longer than 30 minutes"><input className={inputCls} value={manualReason} onChange={e=>setManualReason(e.target.value)} data-testid="input-manual-time-reason" /></Field>
        <DialogFooter>
          <Btn variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Btn>
          <Btn variant="primary" disabled={pending || !activity.trim() || !Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end)) || Date.parse(end)<=Date.parse(start) || (Date.parse(end)-Date.parse(start)>30*60000&&!manualReason.trim())} onClick={() => run({ action: "commitTime", patientId: p.id, program, reason:manualReason.trim()||undefined, payload: { startedAt: new Date(start).toISOString(), endedAt: new Date(end).toISOString(), activity, isInteractive: interactive } }, () => {onOpenChange(false);setManualReason("");})} data-testid="button-commit-time">Commit time</Btn>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Messages & EHR ---------------- */
function MessagesTab({ p, messages, interactions }: { p: Patient; messages: CareRecord[]; interactions: CareRecord[] }) {
  const [contactOpen,setContactOpen]=useState(false);
  const { allow } = usePermission();
  const [text, setText] = useState("");
  const { save, pending: saving } = useSaveRecord();
  const { run, pending } = useAction();
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const sorted = [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const send = () => {
    if (!text.trim()) return;
    save("messages", { title: text.trim().slice(0, 60), description: text.trim(), patientId: p.id, status: "sent", metadata: { direction: "outbound", channel: "secure" } }, undefined, () => setText(""));
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <Panel title="Secure messages" sub="Patient app thread" bodyClass="p-0">
        <div className="max-h-[420px] space-y-2 overflow-y-auto bg-muted/30 p-4">
          {sorted.length ? sorted.map((m) => {
            const out = mStr(m, "direction") !== "inbound";
            return (
              <div key={m.id} className={cn("flex", out ? "justify-end" : "justify-start")} data-testid={`msg-${m.id}`}>
                <div className={cn("max-w-[78%] rounded-2xl px-3.5 py-2 text-sm", out ? "rounded-br-sm bg-primary text-white" : "rounded-bl-sm border border-border bg-card")}>
                  <div className="whitespace-pre-wrap">{m.description || m.title}</div>
                  <div className={cn("mt-0.5 text-[10px]", out ? "text-white/70" : "text-muted-foreground")}>{m.assignee ?? (out ? "Care team" : p.firstName)} · {fmtDateTime(m.createdAt)}</div>
                </div>
              </div>
            );
          }) : <p className="py-10 text-center text-xs text-muted-foreground">No messages yet.</p>}
        </div>
        {allow("messages.write") ? <div className="flex gap-2 border-t border-border p-3">
          <input className={inputCls} placeholder={`Message ${p.firstName}`} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} data-testid="input-message" />
          <Btn variant="primary" disabled={saving || !text.trim()} onClick={send} data-testid="button-send-message"><Send className="h-3.5 w-3.5" /></Btn>
        </div> : <div className="border-t border-border p-3"><ReadOnlyHint text="Your role can read this thread but not send messages" /></div>}
      </Panel>
      <div className="space-y-5">
        <Panel title="EHR and visits" action={<SimLabel />}>
          <p className="mb-3 text-xs text-muted-foreground">Connectors are simulated; actions record what would be exchanged.</p>
          <div className="flex flex-wrap gap-2">
            {allow("clinical.write") && <ConfirmButton label="Sync EHR" icon={<RefreshCw className="h-3.5 w-3.5" />} title="Simulated EHR sync" desc="Writes an interaction entry describing the simulated exchange." confirmLabel="Sync" pending={pending} onConfirm={(_, close) => run({ action: "syncEhr", patientId: p.id }, close)} testid="button-sync-ehr-tab" />}
            {allow("clinical.write") && <ConfirmButton label="Create video visit" icon={<Video className="h-3.5 w-3.5" />} title="Create simulated video visit" desc="Generates a demo visit link. It does not connect to a real video service." confirmLabel="Create" pending={pending} onConfirm={(_, close) => run({ action: "createVideo", patientId: p.id }, (r) => { setVideoUrl(r.url ?? null); close(); })} testid="button-create-video" />}
          </div>
          {videoUrl && <AdvancedDetails label="Demo visit link created" className="mt-3"><span className="break-all font-mono" data-testid="text-video-url">{videoUrl}</span></AdvancedDetails>}
        </Panel>
        <Panel title="Interactions" sub="Calls, visits, EHR exchanges" action={allow("clinical.write")?<Btn size="sm" onClick={()=>setContactOpen(true)} data-testid="button-record-contact"><Plus className="h-3.5 w-3.5"/>Record contact</Btn>:undefined}>
          {interactions.length ? [...interactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12).map((i) => (
            <div key={i.id} className="flex gap-3 border-b border-border py-2 last:border-b-0">
              <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex items-center gap-2">{i.title}{i.program&&<ProgramTag p={i.program}/>}<StatusPill value={i.status}/>{mBool(i, "simulated") && <SimLabel />}</div>
                <div className="line-clamp-2 text-xs text-muted-foreground">{fmtDateTime(i.date ?? i.createdAt)}{i.description && ` · ${i.description}`}</div>
              </div>
            </div>
          )) : <p className="text-xs text-muted-foreground">No interactions recorded.</p>}
        </Panel>
      </div>
      {contactOpen&&<ContactLogDialog patient={p} open={contactOpen} onOpenChange={setContactOpen}/>}
    </div>
  );
}

/* ---------------- Governed assist ---------------- */
type AssistAction = "draftSummary" | "draftNote" | "draftMessage" | "prioritizeQueue" | "suggestTime";
const ASSIST: { action: AssistAction; label: string; desc: string }[] = [
  { action: "draftSummary", label: "Summarize recent care", desc: "Readings, notes and contact in the chosen window." },
  { action: "draftNote", label: "Draft a progress note", desc: "Headed note text for the selected program." },
  { action: "draftMessage", label: "Draft a patient message", desc: "Outreach text you review before sending." },
  { action: "prioritizeQueue", label: "Explain priority", desc: "This patient's open work, ranked with reasons." },
  { action: "suggestTime", label: "Review time documentation", desc: "Checks documented activity against recorded time. Existing time is not logged twice; no minutes are proposed or logged." },
];
const LOOKBACK = [7, 30, 90] as const;
const COOLDOWN_MS = 10_000;
const COOLDOWN_KEY = "mahalo.assist.liveCooldownUntil";
function readCooldown() {
  try { const v = Number(sessionStorage.getItem(COOLDOWN_KEY)); return Number.isFinite(v) && v > Date.now() ? v : 0; } catch { return 0; }
}
function AssistChooser({ p }: { p: Patient }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const m = usePerformAction();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<AssistAction>("draftSummary");
  const [program, setProgram] = useState(p.programs[0] ?? "");
  const [days, setDays] = useState<(typeof LOOKBACK)[number]>(30);
  const [driver, setDriver] = useState<"deterministic" | "live">("deterministic");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<CareRecord | null>(null);
  const [until, setUntil] = useState(() => readCooldown());
  const [now, setNow] = useState(() => Date.now());
  const inflight = useRef(false);
  const live = driver === "live";
  const remaining = live ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;

  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(() => { const n = Date.now(); setNow(n); if (n >= until) clearInterval(t); }, 250);
    return () => clearInterval(t);
  }, [until]);

  const pending = m.isPending || inflight.current;
  const run = () => {
    if (inflight.current || m.isPending || remaining > 0 || (live && !confirmed)) return;
    inflight.current = true;
    setError(null);
    if (live) {
      const u = Date.now() + COOLDOWN_MS;
      setUntil(u); setNow(Date.now());
      try { sessionStorage.setItem(COOLDOWN_KEY, String(u)); } catch { /* storage unavailable */ }
    }
    m.mutate(
      { data: { action: choice, patientId: p.id, ...(program ? { program } : {}), payload: { lookbackDays: days, ...(live ? { driver: "live", syntheticConfirmed: true } : {}) } } },
      {
        onSuccess: (r) => {
          inflight.current = false;
          qc.invalidateQueries();
          if (!r.success) { setError(r.message || "The draft was not generated."); return; }
          const rec = r.record ?? r.records?.[0] ?? null;
          setError(null);
          setOpen(false);
          if (rec) setReview(rec);
          else toast({ title: "Draft generated", description: r.message });
        },
        onError: (e) => { inflight.current = false; setError(errMsg(e)); },
      },
    );
  };

  return (
    <>
      <Btn onClick={() => { setError(null); setUntil(Math.max(readCooldown(), until > Date.now() ? until : 0)); setNow(Date.now()); setOpen(true); }} data-testid="button-assist"><Sparkles className="h-3.5 w-3.5" />Assist</Btn>
      <Dialog open={open} onOpenChange={(o) => { if (!pending) { setOpen(o); if (!o) setError(null); } }}>
        <DialogContent className="max-h-[92dvh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">Prepare a draft {live ? <Pill tone="indigo">Live AI</Pill> : <SimLabel text="Deterministic test" />}</DialogTitle>
            <DialogDescription>The draft opens for your review. Nothing is signed, sent or logged automatically.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/40 p-1" role="radiogroup">
            {([["deterministic", "Deterministic test", "Template, no external call"], ["live", "Live AI", "OpenAI direct"]] as const).map(([v, l, d]) => (
              <button key={v} type="button" disabled={pending} onClick={() => { setDriver(v); setConfirmed(false); }} className={cn("rounded-md px-3 py-1.5 text-left", driver === v ? "bg-card shadow-sm ring-1 ring-border" : "text-muted-foreground")} data-testid={`button-driver-${v}`}>
                <span className="block text-sm font-medium">{l}</span><span className="text-[11px] text-muted-foreground">{d}</span>
              </button>
            ))}
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {ASSIST.map((a) => (
              <label key={a.action} className={cn("flex cursor-pointer gap-2.5 rounded-lg border p-2.5", choice === a.action ? "border-primary bg-accent/50" : "border-border", a.action === "draftSummary" && "sm:col-span-2")}>
                <input type="radio" className="mt-1 accent-[hsl(var(--primary))]" disabled={pending} checked={choice === a.action} onChange={() => setChoice(a.action)} data-testid={`radio-assist-${a.action}`} />
                <span><span className="block text-sm font-medium">{a.label}</span><span className="text-xs text-muted-foreground">{a.desc}</span></span>
              </label>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Program" hint={program === "BHI" ? "Includes CoCM pathway records." : undefined}>
              <select className={inputCls} value={program} disabled={pending} onChange={(e) => setProgram(e.target.value)} data-testid="select-assist-program">
                <option value="">All programs</option>
                {(p.programs.length ? p.programs : PROGRAMS).map((g) => <option key={g} value={g}>{g === "BHI" ? "BHI / CoCM" : g}</option>)}
              </select>
            </Field>
            <Field label="Look back">
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted/40 p-1" role="radiogroup" aria-label="Look back window">
                {LOOKBACK.map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={days === n} disabled={pending} onClick={() => setDays(n)} className={cn("h-7 rounded-md text-sm", days === n ? "bg-card font-medium shadow-sm ring-1 ring-border" : "text-muted-foreground")} data-testid={`button-lookback-${n}`}>{n} days</button>
                ))}
              </div>
            </Field>
          </div>
          {live && (
            <div className="space-y-2 rounded-lg border border-[hsl(38_80%_75%)] bg-[hsl(38_95%_96%)] p-3 text-xs text-[hsl(30_70%_25%)]" data-testid="notice-live-ai">
              <p>Uses OpenAI with your practice's server-side key, billed to that account. Never send real patient data.</p>
              <label className="flex items-start gap-2 font-medium"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" disabled={pending} checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} data-testid="checkbox-synthetic-chart" />I confirm this chart is synthetic and contains no real patient information.</label>
            </div>
          )}
          {error && <div role="alert" className="rounded-lg border border-destructive/25 bg-[hsl(352_80%_98.5%)] px-3 py-2 text-xs text-destructive" data-testid="text-assist-error">{error} Your selections are kept; try again when ready.</div>}
          <DialogFooter className="items-center">
            {remaining > 0 && <span className="mr-auto text-[11px] text-muted-foreground" aria-live="polite" data-testid="text-assist-cooldown">Live AI available again in {remaining}s</span>}
            <Btn variant="ghost" disabled={pending} onClick={() => { setOpen(false); setError(null); }}>Close</Btn>
            <Btn variant="primary" disabled={pending || remaining > 0 || (live && !confirmed)} onClick={run} data-testid="button-run-assist">
              {pending ? (live ? "Generating…" : "Preparing…") : remaining > 0 ? `Wait ${remaining}s` : live ? "Generate with live AI" : "Generate draft"}
            </Btn>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {review && <DraftReviewDialog key={review.id} d={review} onClose={() => setReview(null)} />}
    </>
  );
}


/* ---------------- Shared small pieces ---------------- */
function ClosedList({ label, items, render, testid }: { label: string; items: CareRecord[]; render: (r: CareRecord) => React.ReactNode; testid: string }) {
  const pg = usePaged(items, 10);
  return (
    <details className="group mt-2 border-t border-border pt-2 text-xs" data-testid={testid}>
      <summary className="cursor-pointer list-none py-1 text-muted-foreground hover:text-foreground">{label}</summary>
      <div className="opacity-80">{pg.slice.map(render)}</div>
      <Pager {...pg} noun="closed" className="px-0" testid={`${testid}-pager`} />
    </details>
  );
}

function NoteBody({ text }: { text?: string }) {
  const [full, setFull] = useState(false);
  if (!text) return <p className="text-sm text-muted-foreground">No note text recorded.</p>;
  const long = text.length > 420;
  return (
    <div>
      <p className={cn("whitespace-pre-wrap text-sm leading-relaxed text-foreground/85", long && !full && "line-clamp-5")}>{text}</p>
      {long && <button type="button" onClick={() => setFull((f) => !f)} className="mt-1 text-xs font-medium text-primary hover:underline" data-testid="button-note-expand">{full ? "Show less" : "Read full note"}</button>}
    </div>
  );
}

/* ---------------- Overview ---------------- */
function Overview({ p, records, go }: { p: Patient; records: CareRecord[]; go: (t: Tab) => void }) {
  const by = (k: string) => records.filter((r) => r.kind === k);
  const when = (r: CareRecord) => r.date ?? r.createdAt;
  const recent = (a: CareRecord, b: CareRecord) => when(b).localeCompare(when(a));
  const openEx = by("exceptions").filter(isOpen).sort((a, b) => sevRank(a.severity) - sevRank(b.severity) || recent(a, b));
  const openTasks = by("tasks").filter(isOpen).sort((a, b) => when(a).localeCompare(when(b)));
  const readings = by("observations").sort(recent).slice(0, 4);
  const notes = by("notes").sort(recent);
  const lastSigned = notes.find((n) => n.status === "signed") ?? notes[0];
  const prefs = p.communicationPreferences;
  return (
    <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
      <div className="space-y-5">
        <Panel title="Needs attention" sub={openEx.length ? `${openEx.length} open exception${openEx.length === 1 ? "" : "s"}, most severe first` : undefined} action={openEx.length > 4 ? <button className="text-xs font-medium text-primary hover:underline" onClick={() => go("work")} data-testid="link-overview-all-exceptions">View all</button> : undefined} bodyClass="py-1">
          {openEx.length ? openEx.slice(0, 4).map((r) => <ExceptionRow key={r.id} r={r} showPatient={false} />) : <div className="py-3"><EmptyState title="Nothing flagged" desc="No open exceptions for this patient." /></div>}
        </Panel>
        <Panel title="Program progress" sub="Care minutes count per billing month; device days count per monitoring window" action={<button className="text-xs font-medium text-primary hover:underline" onClick={() => go("time")} data-testid="link-overview-time">Time detail</button>} bodyClass="p-0">
          <ProgramProgressList patientId={p.id} compact onEnroll={() => go("enrollment")} />
        </Panel>
        <Panel title="Latest note" action={notes.length ? <button className="text-xs font-medium text-primary hover:underline" onClick={() => go("notes")} data-testid="link-overview-notes">All notes ({notes.length})</button> : undefined}>
          {lastSigned ? (
            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-2 text-sm font-medium">{lastSigned.title}<ProgramTag p={lastSigned.program} /><StatusPill value={lastSigned.status} /><span className="ml-auto text-[11px] font-normal text-muted-foreground">{lastSigned.assignee ?? "Care team"} · {fmtDate(when(lastSigned))}</span></div>
              <NoteBody text={lastSigned.description} />
            </div>
          ) : <p className="text-xs text-muted-foreground">No notes written for this patient yet.</p>}
        </Panel>
      </div>
      <div className="space-y-5">
        <Panel title="Clinical profile">
          <ClinicalProfileSummary patientId={p.id} onOpen={() => go("profile")} />
          {prefs && <div className="mt-4 border-t border-border pt-3"><KV label="Contact preferences"><span className="text-[13px]">{[prefs.email && "Email", prefs.sms && "SMS", prefs.push && "App push"].filter(Boolean).join(", ") || "No channels enabled"}{prefs.quietHours?.enabled && <span className="text-muted-foreground"> · quiet {prefs.quietHours.start}–{prefs.quietHours.end}</span>}</span></KV></div>}
        </Panel>
        <Panel title="Recent readings" action={readings.length ? <button className="text-xs font-medium text-primary hover:underline" onClick={() => go("readings")} data-testid="link-overview-readings">Trend</button> : undefined} bodyClass="py-1">
          {readings.length ? readings.map((r) => (
            <div key={r.id} className="flex items-center justify-between border-b border-border py-2 text-sm last:border-b-0">
              <span className="min-w-0 truncate text-xs text-muted-foreground">{r.title} · {fmtRel(when(r))}</span>
              <span className="tnum font-mono">{mStr(r, "diastolic") ? `${r.value}/${mStr(r, "diastolic")}` : r.value} <span className="text-[11px] text-muted-foreground">{r.unit}</span></span>
            </div>
          )) : <p className="py-2 text-xs text-muted-foreground">No readings received.</p>}
        </Panel>
        <Panel title="Next tasks" action={openTasks.length > 4 ? <button className="text-xs font-medium text-primary hover:underline" onClick={() => go("work")} data-testid="link-overview-tasks">All ({openTasks.length})</button> : undefined} bodyClass="py-1">
          {openTasks.length ? openTasks.slice(0, 4).map((r) => <TaskRow key={r.id} r={r} showPatient={false} />) : <p className="py-2 text-xs text-muted-foreground">No open tasks.</p>}
        </Panel>
      </div>
    </div>
  );
}

function sevRank(s?: string) { return ({ critical: 0, high: 1, medium: 2, low: 3 } as Record<string, number>)[(s ?? "").toLowerCase()] ?? 4; }
