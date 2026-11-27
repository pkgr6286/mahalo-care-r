import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
import {Search} from "lucide-react";
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);


/** Search button. Opens the single shell-owned palette. */
export function SearchTrigger({ onOpen, compact }: { onOpen: () => void; compact?: boolean }) {
  return compact ? (
    <button onClick={onOpen} aria-label="Search patients and pages" aria-haspopup="dialog" className="rounded-full p-1.5 hover:bg-secondary" data-testid="button-search-mobile"><Search className="h-5 w-5" strokeWidth={1.5} /></button>
  ) : (
    <button onClick={onOpen} aria-haspopup="dialog" aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"} className="group flex h-9 w-full items-center gap-2 rounded-full border border-sidebar-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--brand-orange))]/50" data-testid="button-search">
      <Search className="h-4 w-4" strokeWidth={1.6} /><span className="flex-1 text-left">Search</span>
      <kbd className="rounded border border-border bg-secondary px-1.5 font-mono text-[10px] text-muted-foreground">{isMac ? "\u2318" : "Ctrl"} K</kbd>
    </button>
  );
}
