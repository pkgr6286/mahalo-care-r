import {settings} from "@workspace/db";
import {sql} from "drizzle-orm";
import type {Store} from "./store";

export async function writeWorkerHeartbeat(
  store: Store,
  value: {seenAt: string; instanceId: string; mode: "embedded" | "standalone"},
  // Internal key override permits rollback-only probes without locking or
  // replacing the live worker's readiness record. Never accept this from HTTP.
  key = "system.worker.heartbeat",
) {
  await store.insert(settings).values({id:key,value}).onConflictDoUpdate({
    target:settings.id,set:{value},
    // A delayed replica must not move the shared readiness clock backwards.
    setWhere:sql`(${settings.value}->>'seenAt') IS NULL OR (${settings.value}->>'seenAt') <= ${value.seenAt}`,
  });
}
