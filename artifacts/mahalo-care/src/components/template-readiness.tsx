import type { ProgramPolicy } from "@workspace/api-client-react";
import { Link } from "wouter";

/** Explain availability without treating bundled prompts as reviewed policy. */
export function TemplateReadiness({ items, program, kind }: {
  items: ProgramPolicy[];
  program: string;
  kind: "careplan_template" | "note_template";
}) {
  const matching = items.filter(p => p.kind === kind && p.program === program);
  const bundled = matching.filter(p => p.status === "bundled").length;
  const drafts = matching.filter(p => p.status === "draft").length;
  const reviewed = matching.filter(p => p.status === "reviewed").length;
  return <div className="rounded-lg border border-border bg-muted/35 p-3 text-xs text-muted-foreground" data-testid={`template-readiness-${kind}`}>
    <p className="font-medium text-foreground">No effective published {program} {kind === "careplan_template" ? "care-plan" : "note"} template is available.</p>
    <p className="mt-1">{bundled} bundled starter{bundled === 1 ? "" : "s"} · {drafts} practice draft{drafts === 1 ? "" : "s"} · {reviewed} reviewed version{reviewed === 1 ? "" : "s"}.</p>
    <p className="mt-1">Bundled starters are documentation prompts, not practice-approved clinical policy. In <Link href="/policies" className="font-medium underline">Policies and templates</Link>, select the program and template type, copy a starter, have an authorized clinician review it, then have an administrator publish an effective version.</p>
    <p className="mt-1">Until then, you can write a manual draft. No template is automatically approved or published.</p>
  </div>;
}
