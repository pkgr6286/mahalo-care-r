import type { PracticeReport } from "@workspace/api-client-react";

export const fmtMeasure = (v: number | null, unit: string) =>
  v === null || v === undefined ? "Not recorded" : `${Number.isInteger(v) ? v.toLocaleString() : v.toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;

/** Honest headline: zero only when evidence was evaluated; otherwise say why there is no number. */
export function totalLabel(r: PracticeReport) {
  if (r.availability === "unsupported") return "Not available";
  if (r.availability === "no_evidence") return "No evidence";
  return `${r.total.toLocaleString()}${r.unit ? ` ${r.unit}` : ""}`;
}
