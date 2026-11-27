import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: NoInfer<T>; label: string; count?: number }[]; value: T; onChange: (v: NoInfer<T>) => void; className?: string }) {
  return (
    <div className={cn("flex gap-1 overflow-x-auto border-b border-border", className)} role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          data-testid={`tab-${t.id}`}
          className={cn(
            "relative -mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
            value === t.id ? "border-[hsl(var(--brand-orange))] text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className={cn("tnum rounded-full px-1.5 text-[10px] font-semibold", value === t.id ? "bg-[hsl(var(--brand-charcoal))] text-[hsl(var(--background))]" : "bg-muted text-muted-foreground")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
