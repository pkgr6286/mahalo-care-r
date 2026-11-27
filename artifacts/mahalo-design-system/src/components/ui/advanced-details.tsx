import {useEffect,useMemo,useState,type ReactNode} from "react";
import {ChevronDown,ChevronLeft,ChevronRight,SlidersHorizontal} from "lucide-react";
import {cn} from "../../lib/utils";
/** Explicit disclosure for technical/audit detail. Closed by default. */
export function AdvancedDetails({ label = "Technical details", children, className, testid = "details-advanced" }: { label?: string; children: ReactNode; className?: string; testid?: string }) {
  return (
    <details className={cn("group rounded-lg border border-border bg-muted/30 text-xs", className)} data-testid={testid}>
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-muted-foreground hover:text-foreground">
        <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.6} />{label}
        <ChevronDown className="ml-auto h-3.5 w-3.5 transition-transform group-open:rotate-180" strokeWidth={1.6} />
      </summary>
      <div className="border-t border-border px-3 py-2">{children}</div>
    </details>
  );
}
