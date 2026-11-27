// Deliberately exclude messages, stacks, SQL, parameters and arbitrary error names.
// Database wrappers often put the useful SQLSTATE on `cause`.
const databaseCodes: Record<string, string> = {
  "08000": "database_connection",
  "08001": "database_connection",
  "08003": "database_connection",
  "08006": "database_connection",
  "28P01": "database_authentication",
  "42501": "database_permission",
  "42P01": "database_schema",
  "42703": "database_schema",
  "23502": "database_constraint",
  "23503": "database_constraint",
  "23505": "database_constraint",
  "23514": "database_constraint",
  "40001": "database_concurrency",
  "40P01": "database_concurrency",
  "53300": "database_capacity",
  "53400": "database_capacity",
  "57014": "database_query_cancelled",
  "57P01": "database_shutdown",
  "57P02": "database_shutdown",
  "57P03": "database_unavailable",
};
const connectionCodes = new Set(["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "EPIPE"]);
const errorNames = new Set(["Error", "TypeError", "RangeError", "ReferenceError", "SyntaxError", "AggregateError"]);

export function backgroundErrorEvidence(error: unknown) {
  const evidence: {errorType: string; errorCategory: string; databaseCode?: string; connectionCode?: string} = {
    errorType: error instanceof Error && errorNames.has(error.name) ? error.name : "unknown",
    errorCategory: "unclassified",
  };
  const seen = new Set<unknown>();
  let current = error;
  for (let depth = 0; depth < 6 && current && typeof current === "object" && !seen.has(current); depth++) {
    seen.add(current);
    const candidate = current as {code?: unknown; cause?: unknown};
    if (typeof candidate.code === "string" && Object.hasOwn(databaseCodes, candidate.code)) {
      return {...evidence, errorCategory: databaseCodes[candidate.code], databaseCode: candidate.code};
    }
    if (typeof candidate.code === "string" && connectionCodes.has(candidate.code)) {
      return {...evidence, errorCategory: "connection", connectionCode: candidate.code};
    }
    current = candidate.cause;
  }
  return evidence;
}
