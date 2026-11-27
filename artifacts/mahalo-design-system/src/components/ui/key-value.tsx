import {useEffect,useMemo,useState,type ReactNode} from "react";
import {ChevronDown,ChevronLeft,ChevronRight,SlidersHorizontal} from "lucide-react";
import {cn} from "../../lib/utils";
/** Small labelled key/value used in summaries. */
export function KV({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm text-foreground">{children}</div>
    </div>
  );
}
