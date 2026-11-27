export function errMsg(e: unknown): string {
  if (e && typeof e === "object" && "data" in e) {
    const d = (e as { data: unknown }).data;
    if (d && typeof d === "object") {
      const o = d as Record<string, unknown>;
      if (typeof o.error === "string") return o.error;
      if (typeof o.message === "string") return o.message;
    }
    if (typeof d === "string" && d) return d;
  }
  return e instanceof Error ? e.message : "Something went wrong";
}
