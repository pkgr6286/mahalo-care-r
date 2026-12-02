import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  usePerformAction,
  useCreateRecord,
  useUpdateRecord,
  getListRecordsQueryKey,
  getGetPatientQueryKey,
  getGetCurrentUserQueryKey,
  type ActionInput,
  type ActionResult,
  type CareRecord,
  type RecordInput,
  type Patient,
  type User,
} from "@workspace/api-client-react";
import { format, formatDistanceToNowStrict, isValid, parseISO } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { mergeRecords } from "@/lib/merge-records";

export type Kind = Parameters<typeof getListRecordsQueryKey>[0];
export type ActionName = ActionInput["action"];

export function errMsg(e: unknown): string {
  if (e && typeof e === "object" && "data" in e) {
    const d = (e as { data: unknown }).data;
    if (d && typeof d === "object") {
      const o = d as Record<string, unknown>;
      if (typeof o.error === "string") return o.error;
      if (typeof o.message === "string") return o.message;
    }
    if (typeof d === "string" && d) return d;
  }
  return e instanceof Error ? e.message : "Something went wrong";
}

export function isUnauthorized(e: unknown) {
  return !!e && typeof e === "object" && "status" in e && (e as { status: number }).status === 401;
}

function accessContext(qc: QueryClient) {
  const user = qc.getQueryData<User>(getGetCurrentUserQueryKey());
  return user ? JSON.stringify([user.id, user.role, user.credential, user.activeLocation, user.permissions, user.sessionLocked, user.emergencyContext]) : null;
}

async function applyConfirmedRecords(qc: QueryClient, changes: CareRecord[], context: string | null) {
  // An old request must never populate a different identity/site's cache.
  if (!context || accessContext(qc) !== context) return;
  const patientIds = new Set(changes.map(r => r.patientId).filter((id): id is string => !!id));
  for (const patientId of patientIds) {
    const key = getGetPatientQueryKey(patientId);
    await qc.cancelQueries({ queryKey: key, exact: true });
    if (accessContext(qc) !== context) return;
    qc.setQueryData<{ patient: Patient; records: CareRecord[] }>(key, old => old
      ? { ...old, records: mergeRecords(old.records, changes.filter(r => r.patientId === patientId)) }
      : old);
  }
  for (const kind of new Set(changes.map(r => r.kind))) {
    const key = getListRecordsQueryKey(kind as Kind);
    await qc.cancelQueries({ queryKey: key, exact: true });
    if (accessContext(qc) !== context) return;
    qc.setQueryData<CareRecord[]>(key, old => old ? mergeRecords(old, changes.filter(r => r.kind === kind)) : old);
  }
}

export function useAction() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const m = usePerformAction();
  const inFlight = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (input: ActionInput, onDone?: (r: ActionResult) => void, opts?: { always?: boolean }) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    setError(null);
    const context = accessContext(qc);
    try {
      // Per-call mutate callbacks can be lost when refetching unmounts an
      // editor. Keep completion attached to the request promise instead.
      const r = await m.mutateAsync({ data: input });
      await applyConfirmedRecords(qc, [...(r.records ?? []), ...(r.record ? [r.record] : [])], context);
      if (accessContext(qc) !== context) return;
      if (!r.success) setError(r.message);
      toast({
        title: r.success ? "Recorded" : "Not completed",
        description: r.message,
        variant: r.success ? undefined : "destructive",
      });
      if (r.success || opts?.always) onDone?.(r);
    } catch (e) {
      setError(errMsg(e));
      toast({ title: "Action failed", description: errMsg(e), variant: "destructive" });
    } finally {
      // Refresh even after an ambiguous transport error: never assume that a
      // failed response means the server did not commit the operation.
      try { await qc.invalidateQueries(); }
      finally { inFlight.current = false; setRefreshing(false); }
    }
  };
  return { run, pending: m.isPending || refreshing, error, clearError: () => setError(null) };
}

export function useSaveRecord() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const c = useCreateRecord();
  const u = useUpdateRecord();
  const inFlight = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** opts.expectedUpdatedAt: updatedAt of the record when the user STARTED editing; a stale write returns 409. */
  const save = async (kind: Kind, data: RecordInput, id?: string, onDone?: (r: CareRecord) => void, opts?: { expectedUpdatedAt?: string; onError?: (e: unknown) => void }) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    setError(null);
    const context = accessContext(qc);
    try {
      const r = id
        ? await u.mutateAsync({ kind, id, data: opts?.expectedUpdatedAt ? { ...data, expectedUpdatedAt: opts.expectedUpdatedAt } : data })
        : await c.mutateAsync({ kind, data });
      await applyConfirmedRecords(qc, [r], context);
      if (accessContext(qc) !== context) return;
      toast({ title: id ? "Changes saved" : "Created", description: r.title });
      onDone?.(r);
    } catch (e) {
      const conflict = !!e && typeof e === "object" && "status" in e && (e as { status: number }).status === 409;
      const message = conflict ? "Someone else saved a newer version. Your unsaved text is kept in the editor." : errMsg(e);
      setError(message);
      toast({ title: conflict ? "Not saved: record changed" : "Could not save", description: message, variant: "destructive" });
      opts?.onError?.(e);
    } finally {
      try { await qc.invalidateQueries(); }
      finally {
        inFlight.current = false; setRefreshing(false);
      }
    }
  };
  return { save, pending: c.isPending || u.isPending || refreshing, error };
}

/** Strip a record down to the RecordInput shape for updates */
export function toInput(r: CareRecord, patch: Partial<RecordInput> = {}): RecordInput {
  return {
    title: r.title,
    patientId: r.patientId ?? null,
    program: r.program ?? null,
    status: r.status,
    severity: r.severity,
    description: r.description,
    assignee: r.assignee,
    date: r.date,
    value: r.value,
    unit: r.unit,
    metadata: r.metadata ?? {},
    ...patch,
  };
}

export function toDate(v?: string | null) {
  if (!v) return null;
  const d = parseISO(v);
  return isValid(d) ? d : null;
}
export function fmtDate(v?: string | null, f = "MMM d, yyyy") {
  const d = toDate(v);
  return d ? format(d, f) : "—";
}
export function fmtDateTime(v?: string | null) {
  return fmtDate(v, "MMM d, h:mm a");
}
export function fmtRel(v?: string | null) {
  const d = toDate(v);
  return d ? `${formatDistanceToNowStrict(d)} ago` : "—";
}

export function mStr(r: CareRecord | undefined, k: string): string {
  const v = r?.metadata?.[k];
  return v === undefined || v === null ? "" : String(v);
}
export function mNum(r: CareRecord | undefined, k: string): number | undefined {
  const v = r?.metadata?.[k];
  const n = typeof v === "number" ? v : typeof v === "string" && v !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
}
export function mArr(r: CareRecord | undefined, k: string): string[] {
  const v = r?.metadata?.[k];
  if (Array.isArray(v)) return v.map(String);
  if (typeof v === "string" && v) return v.split("\n").filter(Boolean);
  return [];
}
export function mBool(r: CareRecord | undefined, k: string) {
  const v = r?.metadata?.[k];
  return v === true || v === "true";
}

export const PROGRAMS = ["RPM", "RTM", "CCM", "PCM", "BHI", "APCM"] as const;
export const PROGRAM_NAMES: Record<string, string> = {
  RPM: "Remote Physiologic Monitoring",
  RTM: "Remote Therapeutic Monitoring",
  CCM: "Chronic Care Management",
  PCM: "Principal Care Management",
  BHI: "Behavioral Health Integration",
  APCM: "Advanced Primary Care Management",
};

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
}

export const ACTIVITIES: { value: string; label: string }[] = [
  { value: "review_data", label: "Review monitoring data" },
  { value: "phone_call", label: "Phone call" },
  { value: "video_visit", label: "Video visit" },
  { value: "care_plan_update", label: "Care plan update" },
  { value: "care_coordination", label: "Care coordination" },
  { value: "patient_education", label: "Patient education" },
  { value: "documentation", label: "Documentation" },
];
export function activityLabel(v: string) {
  return ACTIVITIES.find((a) => a.value === v)?.label ?? v.replace(/_/g, " ");
}
