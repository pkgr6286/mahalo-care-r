import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
/* ---------- Layout ---------- */
export function PageHeader({ eyebrow, title, desc, actions }: { eyebrow?: string; title: string; desc?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="rise mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--brand-orange))]" />{eyebrow}</div>}
        <h1 className="text-[30px] leading-[1.1] text-foreground md:text-[36px]" data-testid="text-page-title">{title}</h1>
        {desc && <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted-foreground">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
