# Confirm action

Status: **implemented** · Chunk: **2**

## Source contract
- Source: existing owner-provided Mahalo Care product in this workspace.
- Provenance commit: `4bdb149b8455f39b34d886c1ea398834430d71f5`.
- Exact implementation reference: `artifacts/mahalo-care/src/components/kit.tsx:1-500`.
- Export set: `ConfirmButton`.
- Runtime contract: [runtime-contract.md](../runtime-contract.md).
- Styling source: `artifacts/mahalo-care/src/index.css:1-380` (read current full file).
- Usage: 14 unique consumer files (symbol/import scan; not a runtime coverage claim).
- Representative consumer: `artifacts/mahalo-care/src/components/accounts-admin.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/careplan-editor.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/ehr-context.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/global-timer.tsx`.
- Representative consumer: `artifacts/mahalo-care/src/components/patient-import.tsx`.

## Dependencies and boundaries
- Families: buttons, form-fields, dialog.
- Source import specifiers: `react`, `lucide-react`, `@workspace/api-client-react`.
- Owner-authorized product source; retain third-party library terms and required notices. This is not an open-source license grant for Mahalo fonts or trademarks.
- Never carry over `@workspace/api-client-react`, patient data, auth/session providers or clinical mutations. Source kit imports unrelated application code; extract only this family's definition and its pure dependency closure.

## Build and validation
Port the recorded implementation and original public API. Read the full implementation, consumers and CSS at the start of this chunk; do not invent replacements from the family name.
Preserve variants, sizes, native props, keyboard/focus behavior, disabled/loading/null states and responsive rules. Document import-only rewrites and any pure boundary adapter.
Compare source excerpts with the port, add a single registered story for the complete family, typecheck and inspect both source-mapped themes. No finished claim until status is updated and evidence is recorded.

## Retained implementation evidence

### src/components/ui/confirm-action.tsx

```tsx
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
```

## Representative source composition

- artifacts/mahalo-care/src/components/accounts-admin.tsx:118

```tsx
      <div className="flex flex-wrap items-center justify-start gap-1.5 md:w-[220px] md:justify-end">
        <ConfirmButton size="sm" label={a.status === "invited" ? "Re-invite" : "Recovery link"} icon={<KeyRound className="h-3.5 w-3.5" />} title={a.status === "invited" ? `New invitation for ${a.name}` : `Recovery link for ${a.name}`} desc="Creates a new one-time link and invalidates any earlier link for this account. It is shown to you once; nothing is emailed or logged." confirmLabel="Issue link" pending={issue.isPending} disabled={a.status === "inactive"} onConfirm={(_, c) => doIssue(c)} testid={`button-issue-link-${a.id}`} />
        {a.status === "inactive" ? (
          <ConfirmButton size="sm" label="Activate" icon={<ShieldCheck className="h-3.5 w-3.5" />} title={`Activate ${a.name}?`} desc="They can sign in again with their existing password, or with a new link you issue." confirmLabel="Activate" pending={upd.isPending} onConfirm={(_, c) => setStatus("active", c)} testid={`button-activate-${a.id}`} />
        ) : (
          <ConfirmButton size="sm" variant="danger" label="Deactivate" icon={<ShieldOff className="h-3.5 w-3.5" />} title={`Deactivate ${a.name}?`} desc="Signs them out everywhere and blocks sign-in. Their history and audit trail are kept." confirmLabel="Deactivate" pending={upd.isPending} disabled={self} onConfirm={(_, c) => setStatus("inactive", c)} testid={`button-deactivate-${a.id}`} />
```
- artifacts/mahalo-care/src/components/careplan-editor.tsx:93

```tsx
      <div className="mb-3 flex flex-wrap justify-end gap-2">
        {canWrite && <ConfirmButton size="md" label="Generate tasks" icon={<ListChecks className="h-4 w-4" />} title="Generate tasks from plans" desc="Creates due tasks from scheduled plan items and missing evidence for this patient." confirmLabel="Generate" pending={pending} onConfirm={(_, c) => run({ action: "generateTasks", patientId: p.id }, c)} testid="button-generate-plan-tasks" />}
        {canWrite && <Btn variant="primary" onClick={() => setEditing("new")} data-testid="button-new-careplan"><Plus className="h-4 w-4" />New care plan</Btn>}
      </div>
      {!sorted.length ? <EmptyState title="No care plan yet" desc="CCM, PCM and BHI require a signed, comprehensive plan before time can bill." action={canWrite ? <Btn variant="primary" onClick={() => setEditing("new")}>Draft a plan</Btn> : undefined} /> : (
        <div className="space-y-4">
```

Styling evidence: `../source-excerpts/product-styles.css.txt`. Imports map to local source-faithful peers. Browser-story verification is recorded in the final verification report.

## Final public package surface

- `src/components/ui/confirm-action.tsx`: ConfirmButton. SHA-256: da36857d363e1b136891986f910fcb8f4579fc320abca646135846a7b4fa6122.

One family story: `src/preview/demos/confirm-action.tsx`. Final verification scope is recorded in `../../VERIFICATION.md`.
