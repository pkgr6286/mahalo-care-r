import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
export function Stat({ label, value, hint, tone, icon, testid }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "red" | "indigo" | "amber" | "green"; icon?: ReactNode; testid?: string }) {
  return (
    <div className="rise lift rounded-2xl border border-card-border bg-card p-4 shadow-[var(--shadow-sm)]" data-testid={testid}>
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <span>{label}</span>
        <span className={cn(tone === "red" && "text-destructive", tone === "indigo" && "text-[hsl(192_80%_30%)]", tone === "amber" && "text-[hsl(30_80%_36%)]", tone === "green" && "text-[hsl(162_60%_30%)]")}>{icon}</span>
      </div>
      <div className="tnum mt-3 text-[30px] font-medium leading-none tracking-tight">{value}</div>
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
