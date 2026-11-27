import type {ReactNode} from "react";
import {cn} from "../../lib/utils";
export type Tone = "neutral" | "indigo" | "red" | "amber" | "green" | "navy" | "teal";
const toneCls: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  indigo: "bg-accent text-accent-foreground border-primary/15",
  red: "bg-[hsl(352_80%_97%)] text-[hsl(352_72%_36%)] border-[hsl(352_65%_86%)]",
  amber: "bg-[hsl(38_95%_95%)] text-[hsl(30_80%_34%)] border-[hsl(38_80%_82%)]",
  green: "bg-[hsl(150_40%_94.5%)] text-[hsl(152_60%_24%)] border-[hsl(150_35%_80%)]",
  navy: "bg-[hsl(var(--brand-charcoal))] text-[hsl(var(--background))] border-transparent",
  teal: "bg-[hsl(189_60%_95%)] text-[hsl(192_80%_25%)] border-[hsl(189_50%_82%)]",
};
export function toneFor(v?: string | null): Tone {
  const s = (v ?? "").toLowerCase();
  if (["critical", "high", "urgent", "rejected", "failed", "error", "overdue", "discharged", "revoked", "invalid"].includes(s)) return "red";
  if (["warning", "medium", "pending", "draft", "due", "paused", "running", "acknowledged", "degraded", "review", "blocked", "open"].includes(s)) return "amber";
  if (["resolved", "signed", "active", "approved", "completed", "done", "met", "connected", "healthy", "ok", "committed", "accepted", "closed", "sent", "granted", "low"].includes(s)) return "green";
  if (["simulated", "sandbox"].includes(s)) return "teal";
  return "neutral";
}
export function Pill({ tone = "neutral", children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-[1px] text-[11px] font-medium leading-5 capitalize whitespace-nowrap", toneCls[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
export function StatusPill({ value }: { value?: string | null }) {
  if (!value) return null;
  return <Pill tone={toneFor(value)} dot>{value.replace(/_/g, " ")}</Pill>;
}
export function ProgramTag({ p }: { p?: string | null }) {
  if (!p) return null;
  return <span className="inline-flex rounded-md border border-foreground/10 bg-secondary px-1.5 text-[10px] font-semibold tracking-[0.08em] text-foreground/80">{p.toUpperCase()}</span>;
}
export function SimLabel({ text = "Simulated" }: { text?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[hsl(189_50%_78%)] bg-[hsl(189_60%_96%)] px-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[hsl(192_80%_25%)]" data-testid="label-simulated">
      {text}
    </span>
  );
}

