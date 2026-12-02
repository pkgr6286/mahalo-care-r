import { useState } from "react";
import { FileSignature } from "lucide-react";
import type { ActionInput, CareCoordinationWorkspaceStaffItem } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Btn, Field, inputCls } from "@/components/kit";
import { useAction } from "@/lib/api";
import { humanize } from "./config";

const NOTICES: Record<"BHI" | "APCM", string[]> = {
  BHI: [
    "The patient agrees to behavioral health integration services from this practice.",
    "The patient gives permission to consult with relevant specialists, including a psychiatric consultant, about their care.",
    "Cost sharing may apply for these services.",
    "The patient may withdraw at any time.",
  ],
  APCM: [
    "Only one practitioner may furnish and bill advanced primary care management for the patient in a given month.",
    "The patient has the right to stop or withdraw from these services at any time.",
    "Cost sharing (copay or deductible) may apply.",
  ],
};

/** Human capture step. Time and acting user are assigned by the server. */
export function CaptureConsentButton({ patientId, staff }: { patientId: string; staff: CareCoordinationWorkspaceStaffItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn size="sm" onClick={() => setOpen(true)} data-testid="button-capture-program-consent"><FileSignature className="h-3.5 w-3.5" strokeWidth={1.75} />Capture program consent</Btn>
      <CaptureConsentDialog open={open} onOpenChange={setOpen} patientId={patientId} staff={staff} />
    </>
  );
}

function CaptureConsentDialog({ open, onOpenChange, patientId, staff }: { open: boolean; onOpenChange: (o: boolean) => void; patientId: string; staff: CareCoordinationWorkspaceStaffItem[] }) {
  const { run, pending, error, clearError } = useAction();
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!pending) { clearError(); onOpenChange(o); } }}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        {open && <Form patientId={patientId} staff={staff} pending={pending} error={error} onCancel={() => { clearError(); onOpenChange(false); }}
          onSubmit={(input) => run(input, () => onOpenChange(false))} />}
      </DialogContent>
    </Dialog>
  );
}

function Form({ patientId, staff, pending, error, onCancel, onSubmit }: {
  patientId: string; staff: CareCoordinationWorkspaceStaffItem[]; pending: boolean; error: string | null; onCancel: () => void; onSubmit: (i: ActionInput) => void;
}) {
  const [program, setProgram] = useState<"" | "BHI" | "APCM">("");
  const [practitionerId, setPractitionerId] = useState("");
  const [method, setMethod] = useState<"" | "verbal" | "written">("");
  const [confirmed, setConfirmed] = useState(false);
  const ready = !!program && !!practitionerId && !!method && confirmed;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    onSubmit({
      action: "captureServiceConsent",
      patientId, program,
      payload: { practitionerId, method, noticesConfirmed: true },
    });
  };
  return (
    <form onSubmit={submit} className="space-y-4" data-testid="form-capture-program-consent">
      <DialogHeader>
        <DialogTitle>Capture program consent</DialogTitle>
        <DialogDescription>Record consent the patient gave you just now. The time and your account are recorded by the server. Earlier consents and enrollments are kept.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Program (required)">
          <select className={inputCls} value={program} required onChange={(e) => { setProgram(e.target.value as "BHI" | "APCM"); setConfirmed(false); }} data-testid="select-consent-program">
            <option value="" disabled>Select…</option><option value="BHI">BHI</option><option value="APCM">APCM</option>
          </select>
        </Field>
        <Field label="Consent method (required)">
          <select className={inputCls} value={method} required onChange={(e) => setMethod(e.target.value as "verbal" | "written")} data-testid="select-consent-method">
            <option value="" disabled>Select…</option><option value="verbal">Verbal</option><option value="written">Written</option>
          </select>
        </Field>
        <Field label="Billing practitioner (required)" className="sm:col-span-2" hint={staff.length ? undefined : "No eligible staff returned for this practice."}>
          <select className={inputCls} value={practitionerId} required onChange={(e) => setPractitionerId(e.target.value)} data-testid="select-consent-practitioner">
            <option value="" disabled>Select…</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.name}{s.credential ? `, ${s.credential}` : ""} · {humanize(s.role)}</option>)}
          </select>
        </Field>
      </div>
      {program && (
        <fieldset className="rounded-lg border border-border p-3" data-testid="fieldset-consent-notices">
          <legend className="px-1 text-xs font-medium text-foreground/80">{program} notices to explain</legend>
          <ul className="list-disc space-y-1 pl-4 text-xs text-foreground/80">{NOTICES[program].map((n) => <li key={n}>{n}</li>)}</ul>
          <label className="mt-3 flex items-start gap-2 text-xs">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} data-testid="check-consent-notices" />
            <span>I explained each notice above to the patient and they gave {method || "their"} consent.</span>
          </label>
        </fieldset>
      )}
      {error && <p role="alert" className="text-sm text-destructive" data-testid="error-capture-consent">{error}</p>}
      <DialogFooter>
        <Btn type="button" variant="ghost" disabled={pending} onClick={onCancel}>Cancel</Btn>
        <Btn type="submit" variant="primary" disabled={pending || !ready} data-testid="button-confirm-capture-consent">{pending ? "Recording…" : "Record consent"}</Btn>
      </DialogFooter>
    </form>
  );
}
