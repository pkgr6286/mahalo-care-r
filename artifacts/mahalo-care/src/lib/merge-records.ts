/** Use confirmed server records, not an optimistic clinical status. Preserve order. */
export function mergeRecords<T extends { id: string }>(existing: T[], changes: T[]): T[] {
  const updates = new Map(changes.map(r => [r.id, r]));
  const known = new Set(existing.map(r => r.id));
  return [...updates.values()].filter(r => !known.has(r.id)).concat(
    existing.map(r => updates.get(r.id) ?? r));
}
