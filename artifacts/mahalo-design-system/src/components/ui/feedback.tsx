import type {ReactNode} from "react";
import {AlertTriangle,Inbox,RotateCw} from "lucide-react";
import {Btn} from "./buttons";
import {errMsg} from "../../lib/error-message";
import {cn} from "../../lib/utils";
export function SkeletonRows({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)} data-testid="state-loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
          <div className="h-8 w-8 animate-pulse rounded-full bg-muted" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-2.5 w-2/3 animate-pulse rounded bg-muted/70" />
          </div>
        </div>
      ))}
    </div>
  );
}
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-destructive/20 bg-[hsl(352_80%_98.5%)] px-6 py-10 text-center" data-testid="state-error">
      <AlertTriangle className="h-5 w-5 text-destructive" strokeWidth={1.75} />
      <div className="mt-3 font-serif text-lg">This view didn't load</div>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">{errMsg(error)}</p>
      {onRetry && <Btn size="sm" className="mt-4" onClick={onRetry} data-testid="button-retry"><RotateCw className="h-3.5 w-3.5" />Try again</Btn>}
    </div>
  );
}
export function EmptyState({ title, desc, action, icon }: { title: string; desc?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-secondary/50 px-6 py-10 text-center" data-testid="state-empty">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-[hsl(var(--brand-orange))]">{icon ?? <Inbox className="h-4 w-4" strokeWidth={1.75} />}</div>
      <div className="mt-3 font-serif text-lg">{title}</div>
      {desc && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

