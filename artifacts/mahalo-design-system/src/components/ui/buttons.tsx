import type * as React from "react";
import {cn} from "../../lib/utils";
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "navy";
export function Btn({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-out active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--brand-orange))]/50 focus-visible:ring-offset-1",
        size === "sm" ? "h-7 px-3 text-xs" : "h-9 px-4 text-sm",
        variant === "primary" && "bg-[hsl(var(--brand-charcoal))] text-[hsl(var(--background))] shadow-[inset_0_-2px_0_hsl(var(--brand-orange))] hover:bg-[hsl(220_5%_20%)]",
        variant === "navy" && "bg-[hsl(var(--brand-charcoal))] text-[hsl(var(--background))] hover:bg-[hsl(220_5%_20%)]",
        variant === "secondary" && "border border-input bg-card text-foreground hover:border-foreground/25 hover:bg-secondary",
        variant === "ghost" && "text-muted-foreground hover:bg-muted hover:text-foreground",
        variant === "danger" && "border border-destructive/30 bg-card text-destructive hover:bg-destructive/5",
        className,
      )}
    >
      {children}
    </button>
  );
}


export function IconBtn({ label, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button {...props} aria-label={label} title={label} className={cn("inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", props.className)}>
      {children}
    </button>
  );
}

