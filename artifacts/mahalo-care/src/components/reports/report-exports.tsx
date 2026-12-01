import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Btn } from "@/components/kit";
import { downloadFile } from "@/lib/http";
import { errMsg } from "@/lib/api";

/** Runs an authenticated download and surfaces loading/error state per button. */
export function useDownload() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (key: string, path: string, name: string) => {
    setBusy(key); setError(null);
    try { await downloadFile(path, name); } catch (e) { setError(errMsg(e)); } finally { setBusy(null); }
  };
  return { busy, error, run };
}

export function DownloadBtn({ label, busy, onClick, testid, disabled }: { label: string; busy: boolean; onClick: () => void; testid: string; disabled?: boolean }) {
  return (
    <Btn size="sm" onClick={onClick} disabled={busy || disabled} aria-busy={busy} data-testid={testid}>
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} /> : <Download className="h-3.5 w-3.5" strokeWidth={1.75} />}{label}
    </Btn>
  );
}
