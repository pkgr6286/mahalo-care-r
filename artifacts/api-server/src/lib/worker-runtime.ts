import {setTimeout as delay} from "node:timers/promises";
import {backgroundErrorEvidence} from "./background-error";

const transientCategories = new Set([
  "connection", "database_connection", "database_connection_timeout",
  "database_pool_timeout", "database_query_timeout", "database_query_cancelled",
  "database_concurrency", "database_capacity", "database_shutdown", "database_unavailable",
]);

/** Only for the idempotent heartbeat upsert. Never retry clinical jobs here:
 * their durable queue and transaction already own retry/rollback semantics. */
export async function persistHeartbeat(
  write: () => Promise<void>,
  options: {
    onRetry: (error: unknown, attempt: number) => void;
    wait?: (milliseconds: number) => Promise<unknown>;
  },
) {
  const wait = options.wait ?? delay;
  for (let attempt = 1; ; attempt++) {
    try {
      await write();
      return attempt;
    } catch (error) {
      if (attempt >= 3 || !transientCategories.has(backgroundErrorEvidence(error).errorCategory)) throw error;
      options.onRetry(error, attempt);
      await wait(attempt === 1 ? 250 : 750);
    }
  }
}

/** Keep the actual in-flight promise when a timer fires during busy work.
 * Otherwise shutdown can await a skipped tick and close the pool underneath
 * a still-running clinical transaction or heartbeat. */
export function serialBackgroundTask(
  operation: () => Promise<void>,
  onError: (error: unknown) => void,
) {
  let stopped = false;
  let current: Promise<void> | undefined;
  return {
    run() {
      if (stopped || current) return;
      current = Promise.resolve().then(operation).catch(onError).finally(() => { current = undefined; });
    },
    async stop() {
      stopped = true;
      await current;
    },
  };
}
