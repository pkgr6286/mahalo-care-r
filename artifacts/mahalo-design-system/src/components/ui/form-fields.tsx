import type {ReactNode} from "react";
import {cn} from "../../lib/utils";
export const inputCls = "h-9 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground/70 hover:border-foreground/25 focus:border-[hsl(var(--brand-orange))] focus:ring-[3px] focus:ring-[hsl(var(--brand-orange))]/15";
export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-xs font-medium text-foreground/80">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted-foreground">{hint}</span>}
    </label>
  );
}

