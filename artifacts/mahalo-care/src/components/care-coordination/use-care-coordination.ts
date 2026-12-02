import { useRef, useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  useGetCareCoordination, useSaveCareCoordination, getGetCareCoordinationQueryKey, getGetCurrentUserQueryKey,
  type CoordinationMutationInput, type User,
} from "@workspace/api-client-react";
import { errMsg } from "@/lib/api";
import type { Entity } from "./config";

export const PERIOD_RE = /^[0-9]{4}-(0[1-9]|1[0-2])$/;

/** Current month in the patient's timezone (falls back to the browser zone if unset or invalid). */
export function monthInZone(tz?: string | null): string {
  const fmt = (zone?: string) => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit" }).formatToParts(new Date());
    return `${parts.find((p) => p.type === "year")?.value}-${parts.find((p) => p.type === "month")?.value}`;
  };
  try { return fmt(tz || undefined); } catch { return fmt(); }
}

export function useCareCoordination(patientId: string, period: string) {
  return useGetCareCoordination(patientId, { period }, {
    query: {
      queryKey: getGetCareCoordinationQueryKey(patientId, { period }),
      enabled: !!patientId && PERIOD_RE.test(period),
      staleTime: 15_000,
      refetchInterval: 15_000,
      refetchOnWindowFocus: "always",
    },
  });
}

function accessContext(qc: QueryClient) {
  const u = qc.getQueryData<User>(getGetCurrentUserQueryKey());
  return u ? JSON.stringify([u.id, u.role, u.activeLocation, u.permissions, u.sessionLocked, u.emergencyContext]) : null;
}

const RELATED = ["/api/care/program-setup", "/api/settings", "/api/patients", "/api/records", "/api/billing", "/api/reports", "/api/dashboard", "/api/worklist", "/api/programs"];

/** Single-flight save. Resolves only after the server confirms; cache is updated for the same patient and identity only. */
export function useSaveCoordination(patientId: string) {
  const qc = useQueryClient();
  const m = useSaveCareCoordination();
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const save = async (entity: Entity, period: string, evidence: CoordinationMutationInput["evidence"]): Promise<{ ok: boolean; error?: string }> => {
    if (inFlight.current) return { ok: false, error: "A save is already in progress." };
    inFlight.current = true;
    setPending(true);
    const ctx = accessContext(qc);
    try {
      const ws = await m.mutateAsync({ id: patientId, entity, data: { period, evidence } });
      if (accessContext(qc) !== ctx) return { ok: false, error: "Your session or site changed before the save completed. Reload the chart to see the result." };
      qc.setQueryData(getGetCareCoordinationQueryKey(patientId, { period }), ws);
      await qc.invalidateQueries({
        predicate: (q) => {
          const k = q.queryKey[0];
          if (typeof k !== "string") return false;
          if (k === getGetCareCoordinationQueryKey(patientId, { period })[0] && JSON.stringify(q.queryKey[1]) === JSON.stringify({ period })) return false;
          return RELATED.some((r) => k.startsWith(r));
        },
      });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: errMsg(e) };
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };
  return { save, pending };
}
