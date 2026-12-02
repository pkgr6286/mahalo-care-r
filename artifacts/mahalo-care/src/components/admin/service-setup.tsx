import { useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Power } from "lucide-react";
import {
  useGetPracticeServiceSetup, useSetApcmAvailability, useSavePracticeServiceEvidence,
  getGetPracticeServiceSetupQueryKey, getGetSettingsQueryKey,
  type CoordinationMutationInput, type PracticeServiceSetup, type ServiceCapability, type ServiceCapabilityInput, type ServiceQualificationInput,
} from "@workspace/api-client-react";
import { Btn, ErrorState, Panel, Pill, SkeletonRows, StatusPill } from "@/components/kit";
import { ReadOnlyHint, usePermission } from "@/components/access";
import { errMsg, fmtDate } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { VERIFY_ROLES, humanize, type Entity, type RecordSource } from "@/components/care-coordination/config";
import { EvidenceDialog, type Lookups } from "@/components/care-coordination/evidence-dialog";

type Row = Record<string, unknown> & { id: string; version: number };
type Dlg = { entity: "capabilities" | "qualifications"; existingId: string | null } | null;

const APCM_FIELDS = ["accessAndContinuity", "comprehensiveManagement", "transitionsAndCommunity", "enhancedCommunication", "populationManagement", "reportingPathway"] as const;
const RELATED = ["/api/care/program-setup", "/api/care", "/api/practice", "/api/settings", "/api/patients", "/api/billing", "/api/records", "/api/reports", "/api/dashboard", "/api/worklist", "/api/programs"];
const EMPTY_RECORDS = { consents: [], careplans: [], responses: [], episodes: [], reviews: [], qmb: [], attributions: [], policies: [], enrollments: [] } as Record<RecordSource, never[]>;

function windowState(from: string, until: string, today: string): { label: string; tone: "green" | "amber" | "red" } {
  if (until && until.slice(0, 10) < today) return { label: "expired", tone: "red" };
  if (from && from.slice(0, 10) > today) return { label: "not yet effective", tone: "amber" };
  return { label: "in effective window", tone: "green" };
}
const approvalTone = (v?: string) => (v === "approved" ? "green" : v === "synthetic_only" ? "neutral" : "amber") as "green" | "neutral" | "amber";

export function ServiceSetupPanel() {
  const q = useGetPracticeServiceSetup();
  const toggle = useSetApcmAvailability();
  const saveEv = useSavePracticeServiceEvidence();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { allow, user } = usePermission();
  const [dlg, setDlg] = useState<Dlg>(null);
  const [toggleErr, setToggleErr] = useState<string | null>(null);
  const isAdmin = allow("admin");
  const canVerify = isAdmin || VERIFY_ROLES.includes(user?.role ?? "");
  const s = q.data;

  const refresh = async (next: PracticeServiceSetup) => {
    qc.setQueryData(getGetPracticeServiceSetupQueryKey(), next);
    await qc.invalidateQueries({ predicate: (x) => {
      const k = x.queryKey[0];
      if (k === getGetSettingsQueryKey()[0]) return true;
      return typeof k === "string" && RELATED.some((r) => k.startsWith(r));
    } });
  };

  const staffName = useMemo(() => {
    const m = new Map((s?.staff ?? []).map((x) => [x.id, `${x.name}${x.credential ? `, ${x.credential}` : ""}`]));
    return (id?: string | null) => (id ? m.get(id) ?? "Unknown staff" : "Not set");
  }, [s?.staff]);
  const lookups: Lookups = useMemo(() => ({
    staff: (s?.staff ?? []).map((x) => ({ id: x.id, label: `${x.name}${x.credential ? `, ${x.credential}` : ""} · ${humanize(x.role)}` })),
    records: EMPTY_RECORDS, chart: [],
  }), [s?.staff]);

  if (q.isLoading) return <SkeletonRows rows={5} />;
  if (q.isError || !s) return <ErrorState error={q.error ?? new Error("Service setup unavailable")} onRetry={() => q.refetch()} />;
  const today = s.localDay.slice(0, 10);

  const setAvail = (enabled: boolean) => {
    setToggleErr(null);
    toggle.mutate({ data: { enabled } }, {
      onSuccess: async (next) => { await refresh(next); toast({ title: next.apcmEnabled ? "APCM made available" : "APCM turned off", description: next.apcmEnabled ? "Availability only. No capability, qualification or patient is verified by this." : "New APCM selections and episodes are stopped. History and other programs are kept." }); },
      onError: (e) => setToggleErr(errMsg(e)),
    });
  };

  const onSave = async (entity: Entity, _period: string, evidence: CoordinationMutationInput["evidence"]) => {
    if (entity !== "capabilities" && entity !== "qualifications") return { ok: false, error: "Unsupported entity." };
    try {
      const next = await saveEv.mutateAsync({ data: { entity, evidence: evidence as ServiceCapabilityInput | ServiceQualificationInput } });
      await refresh(next);
      toast({ title: "Saved", description: "Evidence recorded as entered. Nothing was marked verified or approved by the system." });
      return { ok: true };
    } catch (e) { return { ok: false, error: errMsg(e) }; }
  };

  const list = dlg ? ((dlg.entity === "capabilities" ? s.capabilities : s.qualifications) as unknown as Row[]) : [];
  const existing = dlg?.existingId ? list.find((x) => x.id === dlg.existingId) ?? null : null;
  const add = (e: "capabilities" | "qualifications", label: string) => canVerify
    ? <Btn size="sm" onClick={() => setDlg({ entity: e, existingId: null })} data-testid={`button-setup-add-${e}`}><Plus className="h-3.5 w-3.5" strokeWidth={1.75} />{label}</Btn>
    : <ReadOnlyHint />;
  const edit = (e: "capabilities" | "qualifications", id: string) => canVerify
    ? <Btn size="sm" variant="ghost" onClick={() => setDlg({ entity: e, existingId: id })} data-testid={`button-setup-edit-${e}-${id}`}><Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />Edit</Btn> : null;

  return (
    <div className="space-y-5" data-testid="section-service-setup">
      <Panel title="APCM availability" sub="Optional program. Practice-wide, independent of any patient roster."
        action={isAdmin
          ? <Btn size="sm" variant={s.apcmEnabled ? "ghost" : "primary"} disabled={toggle.isPending} onClick={() => setAvail(!s.apcmEnabled)} data-testid="button-toggle-apcm"><Power className="h-3.5 w-3.5" strokeWidth={1.75} />{toggle.isPending ? "Saving…" : s.apcmEnabled ? "Turn APCM off" : "Make APCM available"}</Btn>
          : <ReadOnlyHint />}>
        <div className="space-y-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
            <span>Saved state</span>
            <Pill tone={s.apcmEnabled ? "teal" : "neutral"} dot><span data-testid="status-apcm-enabled">{s.apcmEnabled ? "available" : "off"}</span></Pill>
            <span className="text-xs text-muted-foreground">Practice local day {fmtDate(s.localDay)}</span>
          </div>
          {s.warning && <p role="note" className="rounded-lg border border-[hsl(38_80%_82%)] bg-[hsl(38_95%_95%)] px-3 py-2 text-[hsl(30_80%_34%)]" data-testid="text-setup-warning">{s.warning}</p>}
          {toggleErr && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive" data-testid="error-toggle-apcm">Not changed: {toggleErr}</p>}
          <ul className="list-disc space-y-0.5 pl-4">
            <li>Available means staff may select APCM. It is not verification, approval or clinical qualification of anyone.</li>
            <li>Off stops new APCM monthly selections and new APCM episodes. Existing history, retained work, reviews, safety work and BHI continue.</li>
            <li>Capability and qualification drafts can be prepared while APCM is off.</li>
          </ul>
        </div>
      </Panel>

      <Panel title="Setup checklist" sub="What each level needs. No single record decides readiness; the server evaluates each patient month." bodyClass="p-0">
        <div className="grid gap-0 md:grid-cols-2">
          <ChecklistCol title="Practice and practitioner (this page)" testid="checklist-practice" items={[
            "Clinical-scope profile: shared clinical, coding and safety approval and source, used by BHI and safety routing",
            "APCM-scope profile, separate: reviewed status, all six APCM narratives, APCM approval and APCM policy source",
            "Each profile in its effective window, with real staff as safety owner and backup; site coverage is checked separately",
            "APCM drafts never replace or weaken the clinical profile",
            "Practitioner qualification (primary care) verified, in effective window, with scope",
          ]} />
          <ChecklistCol title="Per patient (Care coordination tab)" testid="checklist-patient" items={[
            "Primary-care attribution with verified responsibility and no external conflict",
            "Captured APCM consent",
            "Traditional Medicare coverage source and QMB status where tiering depends on it",
            "Initiating visit, or a documented visit exception",
            "Monthly arrangement and monthly needs evidence for each month",
          ]} />
        </div>
      </Panel>

      <Panel title="Practice capabilities" sub="Independent profiles by scope. Facts are shown per profile as saved; expired, draft, pending, withdrawn or synthetic-only profiles support nothing new." action={add("capabilities", "Capability")} bodyClass="p-0">
        {s.capabilities.length ? s.capabilities.map((c) => <CapabilityRow key={c.id} c={c} today={today} staffName={staffName} action={edit("capabilities", c.id)} />)
          : <p className="px-5 py-4 text-xs text-muted-foreground" data-testid="empty-setup-capabilities">No capability on file. APCM and BHI routes remain blocked until one is recorded.</p>}
      </Panel>

      <Panel title="Practitioner qualifications" sub="Verified professional scope. A job title is not a qualification." action={add("qualifications", "Qualification")} bodyClass="p-0">
        {s.qualifications.length ? s.qualifications.map((x) => {
          const w = windowState(x.effectiveFrom, x.effectiveUntil, today);
          return (
            <Fact key={x.id} testid={`row-setup-qualifications-${x.id}`} title={`${staffName(x.userId)} · ${humanize(x.kind)}`} action={edit("qualifications", x.id)}
              pills={<><StatusPill value={x.status} /><Pill tone={w.tone}>{w.label}</Pill></>}
              meta={[`${fmtDate(x.effectiveFrom)} to ${fmtDate(x.effectiveUntil)}`, x.status !== "verified" ? "Not verified: does not support claims" : "", `v${x.version}`]} body={x.scope} />
          );
        }) : <p className="px-5 py-4 text-xs text-muted-foreground" data-testid="empty-setup-qualifications">No qualifications recorded.</p>}
      </Panel>

      {dlg && <EvidenceDialog open={!!dlg} onOpenChange={(o) => { if (!o) setDlg(null); }} entity={dlg.entity} existing={existing} period={today.slice(0, 7)} lookups={lookups} pending={saveEv.isPending} onSave={onSave} />}
    </div>
  );
}

function CapabilityRow({ c, today, staffName, action }: { c: ServiceCapability; today: string; staffName: (id?: string | null) => string; action: ReactNode }) {
  const w = windowState(c.effectiveFrom, c.effectiveUntil, today);
  const filled = APCM_FIELDS.filter((k) => (c[k] ?? "").trim().length >= 10).length;
  const apcm = c.apcmPolicyApproval ?? "pending";
  const isApcm = ((c as { scope?: string }).scope ?? "clinical") === "apcm";
  const notes = isApcm ? [
    c.status === "draft" ? "Draft APCM profile: does not affect the clinical profile or BHI." : c.status === "withdrawn" ? "Withdrawn: supports nothing." : "",
    w.label === "expired" ? "Expired: record a new effective window." : "",
    apcm === "synthetic_only" ? "Synthetic only: demonstration, never billing." : apcm === "pending" ? "APCM approval pending." : "",
    filled < APCM_FIELDS.length ? `APCM narratives ${filled} of ${APCM_FIELDS.length}; all six are needed before approval.` : "",
    !(c.apcmPolicySource ?? "").trim() ? "No APCM policy source." : "",
    "Shared approval is read from the clinical profile, not this one.",
  ].filter(Boolean).join(" ") : [
    c.status === "draft" ? "Draft: not yet reviewed." : c.status === "withdrawn" ? "Withdrawn: supports nothing." : "",
    w.label === "expired" ? "Expired: record a new effective window." : "",
    c.policyApproval === "synthetic_only" ? "Synthetic only: demonstration, never billing." : c.policyApproval === "pending" ? "Shared approval pending." : "",
    "Clinical profile used by BHI and safety routing.",
  ].filter(Boolean).join(" ");
  return (
    <Fact testid={`row-setup-capabilities-${c.id}`} title={c.billingEntity} action={action}
      pills={<><Pill tone={isApcm ? "teal" : "neutral"}><span data-testid={`text-capability-scope-${c.id}`}>{isApcm ? "APCM profile" : "Clinical profile"}</span></Pill><StatusPill value={c.status} /><Pill tone={w.tone}>{w.label}</Pill>{isApcm ? <Pill tone={approvalTone(apcm)}>APCM {humanize(apcm)}</Pill> : <Pill tone={approvalTone(c.policyApproval)}>shared {humanize(c.policyApproval)}</Pill>}</>}
      meta={[`Owner ${staffName(c.clinicalOwnerId)}`, `Backup ${staffName(c.backupOwnerId)}`, `Acknowledge within ${c.acknowledgementMinutes} min`, `${fmtDate(c.effectiveFrom)} to ${fmtDate(c.effectiveUntil)}`, `v${c.version}`]} body={notes} />
  );
}

function ChecklistCol({ title, items, testid }: { title: string; items: string[]; testid: string }) {
  return (
    <div className="border-b border-border px-5 py-3 md:border-b-0 md:border-r md:last:border-r-0" data-testid={testid}>
      <div className="text-sm font-medium">{title}</div>
      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  );
}

function Fact({ title, pills, meta, body, action, testid }: { title: ReactNode; pills?: ReactNode; meta: string[]; body?: string; action?: ReactNode; testid: string }) {
  return (
    <div className="border-b border-border px-5 py-3 last:border-b-0" data-testid={testid}>
      <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">{title}</span>{pills}{action && <span className="ml-auto">{action}</span>}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{meta.filter(Boolean).join(" · ")}</div>
      {body && <p className="mt-1 line-clamp-3 text-xs text-foreground/80">{body}</p>}
    </div>
  );
}
