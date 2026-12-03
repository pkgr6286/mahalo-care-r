import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CornerDownRight, Pencil, Plus } from "lucide-react";
import type { CareCoordinationWorkspace, CareRecord, Patient, ServiceEpisode, ServiceReview } from "@workspace/api-client-react";
import { Btn, EmptyState, ErrorState, Field, Panel, Pill, ProgramTag, SkeletonRows, StatusPill, inputCls } from "@/components/kit";
import { ReadOnlyHint, usePermission } from "@/components/access";
import { fmtDate, fmtDateTime } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { ENTITY, VERIFY_ROLES, humanize, type Entity, type RecordSource } from "./config";
import { EvidenceDialog, type Lookups, type Opt } from "./evidence-dialog";
import { CaptureConsentButton } from "./capture-consent";
import { PERIOD_RE, monthInZone, useCareCoordination, useSaveCoordination } from "./use-care-coordination";

type Row = Record<string, unknown> & { id: string; version: number; updatedAt: string };
type DialogState = { entity: Entity; existingId: string | null; prefill?: Record<string, unknown> } | null;

const LIST: Record<Entity, keyof CareCoordinationWorkspace> = {
  attributions: "attributions", qmb: "qmbEvidence", qualifications: "qualifications", capabilities: "capabilities", episodes: "episodes",
  arrangements: "arrangements", reviews: "reviews", transitions: "transitions", referrals: "referrals",
};

export function CareCoordinationTab({ p, records }: { p: Patient; records: CareRecord[] }) {
  const tz = (p as Patient & { timezone?: string | null }).timezone ?? null;
  const [period, setPeriod] = useState(() => monthInZone(tz));
  const [draftPeriod, setDraftPeriod] = useState(period);
  const touched = useRef(false);
  const q = useCareCoordination(p.id, period);
  const { save, pending } = useSaveCoordination(p.id);
  const { allow, user } = usePermission();
  const { toast } = useToast();
  const [dlg, setDlg] = useState<DialogState>(null);

  // Server localDay is authoritative for "current month" in the patient's zone.
  useEffect(() => {
    if (!touched.current && q.data?.localDay && PERIOD_RE.test(q.data.localDay.slice(0, 7)) && q.data.localDay.slice(0, 7) !== period) {
      setPeriod(q.data.localDay.slice(0, 7));
      setDraftPeriod(q.data.localDay.slice(0, 7));
    }
  }, [q.data?.localDay, period]);

  const canVerify = allow("admin") || VERIFY_ROLES.includes(user?.role ?? "");
  const canFor = (e: Entity) => {
    if (e === "attributions" || e === "qualifications" || e === "capabilities") return canVerify;
    if (e === "arrangements") return allow("billing.write");
    if (e === "qmb") return canVerify || allow("billing.write");
    return allow("clinical.write");
  };

  const ws = q.data;
  const staffName = useMemo(() => {
    const m = new Map((ws?.staff ?? []).map((s) => [s.id, `${s.name}${s.credential ? `, ${s.credential}` : ""}`]));
    return (id?: string | null) => (id ? m.get(id) ?? "Unknown staff" : "Not set");
  }, [ws?.staff]);

  const lookups: Lookups = useMemo(() => {
    const rec = (kind: string, statuses?: string[]): Opt[] => records.filter((r) => r.kind === kind && (!statuses || statuses.includes(r.status))).map((r) => ({ id: r.id, program: r.program, label: `${r.title} · ${humanize(r.status)} · ${fmtDate(r.date ?? r.createdAt)}` }));
    const records_: Record<RecordSource, Opt[]> = {
      consents: rec("consents", ["captured"]),
      careplans: records.filter((r) => r.kind === "careplans" && (r.status === "draft" || r.status === "active" || (["superseded", "closed"].includes(r.status) && !!r.metadata?.signedAt)))
        .map((r) => ({ id: r.id, program: r.program, label: `${r.title} · ${r.status === "draft" ? "Draft, unsigned" : `${humanize(r.status)}, signed${typeof r.metadata?.signedAt === "string" ? ` ${fmtDate(r.metadata.signedAt)}` : ""}`} · ${fmtDate(r.date ?? r.createdAt)}` })),
      enrollments: rec("enrollments", ["active", "paused"]),
      responses: rec("responses"),
      episodes: (ws?.episodes ?? []).map((e) => ({ id: e.id, label: `${e.program} ${humanize(e.pathway)} · ${humanize(e.status)} · from ${fmtDate(e.startedOn)}` })),
      reviews: (ws?.reviews ?? []).map((r) => ({ id: r.id, label: `${humanize(r.kind)} · ${fmtDateTime(r.occurredAt)}` })),
      qmb: (ws?.qmbEvidence ?? []).map((x) => ({ id: x.id, label: `${humanize(x.status)} · ${fmtDate(x.effectiveFrom)} to ${fmtDate(x.effectiveUntil)}` })),
      policies: (ws?.policies ?? []).map((x) => ({ id: x.id, program: x.program, label: `${x.program} policy v${x.version} · ${humanize(x.status)} · from ${fmtDate(x.effectiveFrom)}` })),
      attributions: (ws?.attributions ?? []).map((a) => ({ id: a.id, label: `${humanize(a.responsibility)} · ${a.billingHome} · ${fmtDate(a.effectiveFrom)} to ${fmtDate(a.effectiveUntil)}` })),
    };
    return {
      staff: (ws?.staff ?? []).map((s) => ({ id: s.id, label: `${s.name}${s.credential ? `, ${s.credential}` : ""} · ${humanize(s.role)}` })),
      records: records_,
      chart: records.filter((r) => !["audit", "billing"].includes(r.kind)).map((r) => ({ id: r.id, label: `${humanize(r.kind)}: ${r.title} · ${fmtDate(r.date ?? r.createdAt)}` })),
    };
  }, [records, ws]);

  const onSave: typeof save = async (entity, per, evidence) => {
    const r = await save(entity, per, evidence);
    if (r.ok) toast({ title: "Saved", description: `${humanize(ENTITY[entity].noun)} recorded.` });
    return r;
  };

  const existing = dlg?.existingId && ws ? ((ws[LIST[dlg.entity]] as unknown as Row[]).find((x) => x.id === dlg.existingId) ?? null) : null;
  const open = (entity: Entity, existingId: string | null = null, prefill?: Record<string, unknown>) => setDlg({ entity, existingId, prefill });
  const add = (e: Entity, label = "Add") => canFor(e) ? <Btn size="sm" onClick={() => open(e)} data-testid={`button-add-${e}`}><Plus className="h-3.5 w-3.5" strokeWidth={1.75} />{label}</Btn> : <ReadOnlyHint />;
  const editBtn = (e: Entity, r: Row, label = "Edit") => canFor(e) ? <Btn size="sm" variant="ghost" onClick={() => open(e, r.id)} aria-label={`${label} ${ENTITY[e].noun}`} data-testid={`button-edit-${e}-${r.id}`}><Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />{label}</Btn> : null;

  const changeMonth = () => {
    if (PERIOD_RE.test(draftPeriod)) { touched.current = true; setPeriod(draftPeriod); }
  };

  return (
    <div className="space-y-5" data-testid="tab-care-coordination">
      <Panel title="Care coordination" sub={`BHI and APCM evidence for ${p.firstName} ${p.lastName}. Refreshes every 15 seconds.`}
        action={
          <div className="flex items-end gap-2">
            <Field label="Month">
              <input type="month" className={inputCls} value={draftPeriod} onChange={(e) => setDraftPeriod(e.target.value)} onBlur={changeMonth} onKeyDown={(e) => { if (e.key === "Enter") changeMonth(); }} data-testid="input-coordination-month" />
            </Field>
            <Btn size="sm" onClick={changeMonth} disabled={!PERIOD_RE.test(draftPeriod) || draftPeriod === period} data-testid="button-load-month">Load</Btn>
          </div>
        }>
        <div className="space-y-2 text-xs text-muted-foreground">
          <p data-testid="text-coordination-period">Showing {period}{ws?.localDay ? ` · patient local day ${fmtDate(ws.localDay)}` : ""}{tz ? ` · ${tz}` : " · patient timezone not set, using this device's zone until the server responds"}</p>
          {ws && <p className="flex flex-wrap items-center gap-2" data-testid="text-apcm-availability"><Pill tone={ws.apcmEnabled ? "teal" : "neutral"} dot>APCM {ws.apcmEnabled ? "available" : "off"}</Pill><span>{ws.apcmEnabled ? "Practice has made APCM selectable. Availability is not verification; readiness below is evaluated per patient month." : "APCM is off for the practice. New APCM monthly routes and new APCM episodes are not accepted. Saved APCM history stays visible and editable; choose standalone or none to leave APCM. BHI, reviews and safety work continue."}{" "}Capability evidence is kept in separate profiles: the clinical profile serves BHI and safety, and APCM needs its own reviewed, approved APCM profile.</span></p>}
          {ws?.warning && <p className="rounded-lg border border-[hsl(38_80%_82%)] bg-[hsl(38_95%_95%)] px-3 py-2 text-[hsl(30_80%_34%)]" role="note" data-testid="text-coordination-warning">{ws.warning}</p>}
          <ul className="list-disc space-y-0.5 pl-4">
            <li>This software supplies no clinical staff and no 24/7 response. The practice must staff and document every service.</li>
            <li>APCM requires verified responsibility for all of the patient's primary care.</li>
            <li>Reviewed or synthetic-only status is not billing approval. New code routes stay blocked until the required approvals are recorded.</li>
          </ul>
        </div>
      </Panel>

      {q.isLoading ? <SkeletonRows rows={6} /> : q.isError || !ws ? <ErrorState error={q.error ?? new Error("Care coordination unavailable")} onRetry={() => q.refetch()} /> : (
        <>
          <Panel title="Program consent" sub="Service-specific BHI or APCM consent, captured by staff with the patient. Separate from program enrollment."
            action={allow("clinical.write") ? <CaptureConsentButton patientId={p.id} staff={ws.staff} /> : <ReadOnlyHint />}>
            {(() => {
              const cs = records.filter((r) => r.kind === "consents" && (r.program === "BHI" || r.program === "APCM"));
              return cs.length ? <ul className="space-y-1 text-xs">{cs.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-2" data-testid={`row-service-consent-${c.id}`}><ProgramTag p={c.program} /><span>{c.title}</span><StatusPill value={c.status} /><span className="text-muted-foreground">{fmtDateTime(c.date ?? c.createdAt)}</span></li>)}</ul>
                : <p className="text-xs text-muted-foreground">No BHI or APCM consent recorded. Episodes require a captured consent for their program.</p>;
            })()}
          </Panel>

          <Panel title="Code readiness" sub="Returned by the server for this month. Blocker codes are shown exactly as reported." bodyClass="p-0">
            {ws.readiness.length ? ws.readiness.map((r, i) => (
              <div key={`${r.cpt}-${r.arrangementId}-${i}`} className="border-b border-border px-5 py-3 last:border-b-0" data-testid={`row-readiness-${r.cpt}`}>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-mono font-medium">{r.cpt}</span>
                  <span className="text-muted-foreground">{humanize(r.route)}</span>
                  <Pill tone={r.met ? "green" : "amber"} dot>{r.met ? "requirements met" : "blocked"}</Pill>
                </div>
                {r.blockers.length > 0 && <ul className="mt-1.5 flex flex-wrap gap-1" aria-label="Blockers">{r.blockers.map((b) => <li key={b}><code className="rounded border border-border bg-muted px-1.5 text-[11px]">{b}</code></li>)}</ul>}
                {r.sourceIds.length > 0 && <div className="mt-1 text-[11px] text-muted-foreground">Sources: <span className="font-mono">{r.sourceIds.join(", ")}</span></div>}
              </div>
            )) : <div className="p-4"><EmptyState title="No readiness yet" desc="Record a monthly arrangement to evaluate code readiness for this month." /></div>}
          </Panel>

          <div className="grid gap-5 lg:grid-cols-2">
            <Section title="Monthly arrangement" sub={`Payment routes for ${period}`} action={add("arrangements")} empty="No arrangement for this month.">
              {ws.arrangements.map((a) => <Item key={a.id} testid={`row-arrangements-${a.id}`} title={<>{humanize(a.primaryRoute)} primary · {humanize(a.behavioralRoute)} behavioral</>} pills={<><Pill>{a.payer}</Pill><StatusPill value={a.tier} />{!ws.apcmEnabled && (a.primaryRoute === "apcm" || a.behavioralRoute.startsWith("apcm")) && <Pill tone="amber">saved APCM route, APCM now off</Pill>}</>} action={editBtn("arrangements", a as unknown as Row, !ws.apcmEnabled && a.primaryRoute === "apcm" ? "Review billing route" : "Edit")}
                meta={[`Practitioner ${staffName(a.practitionerId)}`, a.billingEntity, a.qualifyingConditions != null ? `${a.qualifyingConditions} qualifying conditions` : "Conditions not counted", a.qmbVerificationId ? "QMB evidence linked" : "No QMB evidence linked", a.attributionId ? "Attribution linked" : "No attribution linked", `v${a.version}`]} body={!ws.apcmEnabled && a.primaryRoute === "apcm" ? `${a.reason}\nAPCM is off. To resume standalone CCM/PCM billing, first reopen the billing period if closed. Edit this arrangement: select standalone primary billing and change any APCM-linked behavioral route to standalone or none. Save and recalculate. No history is changed automatically.` : a.reason} />)}
            </Section>
            <Section title="Attribution" sub="Primary-care responsibility and billing home" action={add("attributions")} empty="Responsibility not yet verified.">
              {ws.attributions.map((a) => <Item key={a.id} testid={`row-attributions-${a.id}`} title={a.billingHome} pills={<><StatusPill value={a.responsibility} /><Pill tone={a.externalConflict === "none" ? "green" : a.externalConflict === "present" ? "red" : "amber"}>conflict {a.externalConflict}</Pill></>} action={editBtn("attributions", a as unknown as Row)}
                meta={[staffName(a.practitionerId), a.billingEntity, `${fmtDate(a.effectiveFrom)} to ${fmtDate(a.effectiveUntil)}`, `v${a.version}`]} body={a.source} />)}
            </Section>
            <Section title="QMB coverage" action={add("qmb")} empty="QMB status unknown.">
              {ws.qmbEvidence.map((x) => <Item key={x.id} testid={`row-qmb-${x.id}`} title={humanize(x.status)} pills={<StatusPill value={x.status === "unknown" ? "unverified" : "verified"} />} action={editBtn("qmb", x as unknown as Row)}
                meta={[`${fmtDate(x.effectiveFrom)} to ${fmtDate(x.effectiveUntil)}`, x.verifiedAt ? `Verified ${fmtDateTime(x.verifiedAt)}` : "Not verified", `v${x.version}`]} body={x.source} />)}
            </Section>
            <Section title="Qualifications" sub="Verified professional scope" action={add("qualifications")} empty="No qualifications recorded.">
              {ws.qualifications.map((x) => <Item key={x.id} testid={`row-qualifications-${x.id}`} title={`${staffName(x.userId)} · ${humanize(x.kind)}`} pills={<StatusPill value={x.status} />} action={editBtn("qualifications", x as unknown as Row)}
                meta={[`${fmtDate(x.effectiveFrom)} to ${fmtDate(x.effectiveUntil)}`, `v${x.version}`]} body={x.scope} />)}
            </Section>
          </div>

          <Section title="Practice capability" sub="Separate clinical (BHI and safety) and APCM profiles" action={add("capabilities")} empty="No capability on file. APCM and BHI routes remain blocked.">
            {ws.capabilities.map((c) => <Item key={c.id} testid={`row-capabilities-${c.id}`} title={c.billingEntity} pills={<><Pill tone="neutral">{((c as { scope?: string }).scope ?? "clinical") === "apcm" ? "APCM profile" : "Clinical profile"}</Pill><StatusPill value={c.status} />{((c as { scope?: string }).scope ?? "clinical") === "apcm" ? <Pill tone={c.apcmPolicyApproval === "approved" ? "green" : "amber"}>APCM {humanize(c.apcmPolicyApproval ?? "pending")}</Pill> : <Pill tone={c.policyApproval === "approved" ? "green" : "amber"}>shared {humanize(c.policyApproval)}</Pill>}</>} action={editBtn("capabilities", c as unknown as Row)}
              meta={[`Owner ${staffName(c.clinicalOwnerId)}`, `Backup ${staffName(c.backupOwnerId)}`, `Acknowledge within ${c.acknowledgementMinutes} min`, `${fmtDate(c.effectiveFrom)} to ${fmtDate(c.effectiveUntil)}`, `v${c.version}`]} body={c.safetyProtocol} />)}
          </Section>

          <Section title="Episodes and reviews" sub="Episode history is retained. Reviews cannot be edited." action={add("episodes", "Episode")} empty="No BHI or APCM episode.">
            {ws.episodes.map((e) => <EpisodeBlock key={e.id} e={e} reviews={ws.reviews.filter((r) => r.episodeId === e.id)} staffName={staffName} canReview={canFor("reviews")} edit={editBtn("episodes", e as unknown as Row)} onReview={(prefill) => open("reviews", null, prefill)} />)}
          </Section>

          <div className="grid gap-5 lg:grid-cols-2">
            <Section title="Transitions" action={add("transitions")} empty="No discharges recorded.">
              {ws.transitions.map((t) => {
                const state = t.completedAt ? "completed" : t.followupIndicated === "no" ? "not indicated" : t.attemptedAt ? "attempted" : "open";
                const overdue = !t.completedAt && t.followupIndicated !== "no" && t.dueOn < ws.localDay;
                return <Item key={t.id} testid={`row-transitions-${t.id}`} title={`${humanize(t.setting)} discharge ${fmtDate(t.dischargedOn)}`} pills={<><Pill tone={state === "completed" ? "green" : state === "not indicated" ? "neutral" : "amber"} dot>{state}</Pill>{overdue && <Pill tone="red">overdue</Pill>}</>} action={editBtn("transitions", t as unknown as Row)}
                  meta={[`Due ${fmtDate(t.dueOn)}`, `Follow-up ${t.followupIndicated}`, t.attemptedAt ? `Attempted ${fmtDateTime(t.attemptedAt)}` : "No attempt", t.completedAt ? `Completed ${fmtDateTime(t.completedAt)}` : "Not completed", `Owner ${staffName(t.ownerId)}`, humanize(t.provenance), `v${t.version}`]} body={t.summary} />;
              })}
            </Section>
            <Section title="Referrals and care gaps" action={add("referrals")} empty="No referrals or gaps.">
              {ws.referrals.map((r) => <Item key={r.id} testid={`row-referrals-${r.id}`} title={r.title} pills={<><Pill>{humanize(r.kind)}</Pill><StatusPill value={r.status} /></>} action={editBtn("referrals", r as unknown as Row)}
                meta={[`Due ${fmtDate(r.dueOn)}`, `Owner ${staffName(r.ownerId)}`, `v${r.version}`]} body={r.outcomeEvidence || r.summary} />)}
            </Section>
          </div>

          {dlg && (
            <EvidenceDialog open={!!dlg} onOpenChange={(o) => { if (!o) setDlg(null); }} entity={dlg.entity} existing={dlg.existingId ? existing : null}
              prefill={dlg.prefill} period={period} lookups={lookups} pending={pending} onSave={onSave}
              blocked={ws.apcmEnabled ? undefined : { primaryRoute: ["apcm"], behavioralRoute: ["apcm_general", "apcm_cocm"], program: ["APCM"], pathway: ["apcm"] }}
              blockedNote="APCM is off for the practice, so new APCM routes and episodes are not offered. A saved APCM value stays shown; choose standalone or none to leave APCM. Other fields and programs save normally." />
          )}
        </>
      )}
    </div>
  );
}

function Section({ title, sub, action, empty, children }: { title: string; sub?: string; action?: ReactNode; empty: string; children: ReactNode[] }) {
  return (
    <Panel title={title} sub={sub} action={action} bodyClass="p-0">
      {children.length ? children : <p className="px-5 py-4 text-xs text-muted-foreground">{empty}</p>}
    </Panel>
  );
}

function Item({ title, pills, meta, body, action, testid }: { title: ReactNode; pills?: ReactNode; meta: string[]; body?: string; action?: ReactNode; testid: string }) {
  return (
    <div className="border-b border-border px-5 py-3 last:border-b-0" data-testid={testid}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{title}</span>
        {pills}
        {action && <span className="ml-auto">{action}</span>}
      </div>
      <div className="mt-0.5 text-xs text-muted-foreground">{meta.filter(Boolean).join(" · ")}</div>
      {body && <p className="mt-1 line-clamp-3 whitespace-pre-line text-xs text-foreground/80">{body}</p>}
    </div>
  );
}

function EpisodeBlock({ e, reviews, staffName, canReview, edit, onReview }: {
  e: ServiceEpisode; reviews: ServiceReview[]; staffName: (id?: string | null) => string; canReview: boolean; edit: ReactNode; onReview: (prefill: Record<string, unknown>) => void;
}) {
  const sorted = [...reviews].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  return (
    <div className="border-b border-border px-5 py-3 last:border-b-0" data-testid={`row-episodes-${e.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <ProgramTag p={e.program} />
        <span className="text-sm font-medium">{humanize(e.pathway)}</span>
        <StatusPill value={e.status} />
        <span className="ml-auto flex gap-1">
          {canReview && <Btn size="sm" onClick={() => onReview({ episodeId: e.id })} data-testid={`button-add-review-${e.id}`}><Plus className="h-3.5 w-3.5" strokeWidth={1.75} />Review</Btn>}
          {edit}
        </span>
      </div>
      <div className="mt-0.5 text-xs text-muted-foreground">
        {[`${fmtDate(e.startedOn)}${e.endedOn ? ` to ${fmtDate(e.endedOn)}` : " onward"}`, `Practitioner ${staffName(e.practitionerId)}`, `Manager ${staffName(e.managerId)}`, e.consultantId ? `Consultant ${staffName(e.consultantId)}` : "No consultant", e.carePlanId ? "Care plan linked" : "No care plan linked", `Initiating visit ${humanize(e.initiatingVisitBasis)}`, `v${e.version}`].join(" · ")}
      </div>
      <div className="mt-2 space-y-1.5 border-l border-border pl-3" aria-label="Review history">
        {sorted.length ? sorted.map((r) => (
          <div key={r.id} className="text-xs" data-testid={`row-review-${r.id}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{humanize(r.kind)}</span>
              <StatusPill value={r.outcome} />
              <span className="text-muted-foreground">{fmtDateTime(r.occurredAt)}</span>
              {r.relatedReviewId && <span className="text-muted-foreground">answers an earlier review</span>}
              {canReview && <Btn size="sm" variant="ghost" className="ml-auto" onClick={() => onReview({ episodeId: e.id, relatedReviewId: r.id })} data-testid={`button-followup-review-${r.id}`}><CornerDownRight className="h-3.5 w-3.5" strokeWidth={1.75} />Linked review</Btn>}
            </div>
            <p className="mt-0.5 line-clamp-2 text-foreground/80">{r.summary}</p>
            <div className="text-muted-foreground">
              {[r.assignedToId ? `Assigned ${staffName(r.assignedToId)}` : "", r.acknowledgementDueAt ? `Acknowledgement due ${fmtDateTime(r.acknowledgementDueAt)}` : "", r.nextReviewOn ? `Next review ${fmtDate(r.nextReviewOn)}` : "", r.kind === "monthly_needs" ? Object.entries(r.applicableNeeds).map(([k, v]) => `${humanize(k)}: ${humanize(v)}`).join(", ") : ""].filter(Boolean).join(" · ")}
            </div>
          </div>
        )) : <p className="text-xs text-muted-foreground">No reviews recorded.</p>}
      </div>
    </div>
  );
}
