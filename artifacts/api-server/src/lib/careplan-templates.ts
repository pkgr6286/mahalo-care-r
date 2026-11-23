import { and, eq } from "drizzle-orm";
import { programPolicies, type ProgramPolicyRow, type RecordRow } from "@workspace/db";
import { clinicalPolicy } from "./datasets";
import { AppError } from "./errors";
import { CareplanTemplateSchema } from "./program-policy-schema";
import { policyHash } from "./program-policies";
import type { Store } from "./store";

// Reusable sections are separate from patient facts and workflow attestations.
// In particular, a template cannot supply a reconciliation date, diagnosis,
// clinician signature, enrollment link, or patient-specific medication list.
const reusable = ["goals", "interventions", "expectedOutcome", "careTeam", "reviewDays",
  "monitoredParameters", "readingSchedule", "escalationContact"] as const;

export function careplanTemplateDefaults(body: unknown) {
  const template = CareplanTemplateSchema.parse(body);
  const fields = Object.fromEntries(reusable.filter(k => template.sections[k] !== undefined).map(k => [k, template.sections[k]]));
  return { fields, items: template.items, title: template.title };
}

export function careplanTemplateOrigin(row: ProgramPolicyRow) {
  return {
    templateId: row.id,
    templateVersion: row.version,
    templateHash: policyHash(row.body),
    templateName: typeof row.body.title === "string" ? row.body.title : row.version,
  };
}

export async function attachCareplanTemplate(s: Store, program: string | null | undefined, metadata: Record<string, unknown>, previous?: RecordRow) {
  // Resolve provenance on the server; authors may edit the resulting draft,
  // but cannot claim a different template or version for a started plan.
  const { templateId, templateVersion: _version, templateHash: _hash, templateName: _name, ...body } = metadata;
  if (typeof previous?.metadata.templateId === "string" && previous.metadata.templateId) {
    if (templateId !== previous.metadata.templateId || program !== previous.program) {
      throw new AppError(400, "An existing plan's template and program cannot be changed");
    }
    return { ...body, templateId, templateVersion: previous.metadata.templateVersion,
      templateHash: previous.metadata.templateHash, templateName: previous.metadata.templateName };
  }
  if (templateId == null || templateId === "") return body;
  if (typeof templateId !== "string" || previous && previous.status !== "draft") {
    throw new AppError(400, "Apply a template to a new or unsigned care plan draft");
  }
  const [row] = await s.select().from(programPolicies)
    .where(and(eq(programPolicies.id, templateId), clinicalPolicy)).for("share");
  if (!row || row.kind !== "careplan_template" || row.program !== program ||
      row.status !== "published" || row.effectiveFrom > new Date().toISOString().slice(0, 10)) {
    throw new AppError(400, "Select a published, effective care-plan template for this program");
  }
  return { ...body, ...careplanTemplateOrigin(row) };
}
