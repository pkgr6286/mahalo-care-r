import * as React from "react";
import {useState,type ReactNode} from "react";
import {cn} from "../../lib/utils";
import {Btn} from "./buttons";
import {Field,inputCls} from "./form-fields";
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from "./dialog";
type BtnVariant=NonNullable<React.ComponentProps<typeof Btn>["variant"]>;
/* ---------- Confirm action ---------- */
export function ConfirmButton({
  label,
  icon,
  title,
  desc,
  confirmLabel = "Confirm",
  reason,
  reasonLabel = "Reason",
  onConfirm,
  pending,
  variant = "secondary",
  size = "sm",
  testid,
  disabled,
}: {
  label: string;
  icon?: ReactNode;
  title: string;
  desc?: string;
  confirmLabel?: string;
  reason?: boolean;
  reasonLabel?: string;
  onConfirm: (reason: string, close: () => void) => void;
  pending?: boolean;
  variant?: BtnVariant;
  size?: "sm" | "md";
  testid?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const close = () => {
    setOpen(false);
    setText("");
  };
  return (
    <>
      <Btn variant={variant} size={size} onClick={() => setOpen(true)} data-testid={testid} disabled={disabled}>
        {icon}
        {label}
      </Btn>
      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {desc && <DialogDescription>{desc}</DialogDescription>}
          </DialogHeader>
          {reason && (
            <Field label={reasonLabel}>
              <textarea className={cn(inputCls, "h-20 py-2")} value={text} onChange={(e) => setText(e.target.value)} data-testid="input-reason" autoFocus />
            </Field>
          )}
          <DialogFooter>
            <Btn variant="ghost" onClick={close}>Cancel</Btn>
            <Btn
              variant={variant === "danger" ? "navy" : "primary"}
              disabled={pending || (reason && !text.trim())}
              onClick={() => onConfirm(text.trim(), close)}
              data-testid="button-confirm"
            >
              {pending ? "Working…" : confirmLabel}
            </Btn>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
