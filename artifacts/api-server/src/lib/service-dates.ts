/** Strict wire dates: native Date coercion accepts null as the Unix epoch. */
export function isCalendarDay(value:unknown):value is string {
  return typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)
    &&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
}
export function isIsoInstant(value:unknown):value is string {
  return typeof value==="string"
    &&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
    &&isCalendarDay(value.slice(0,10))&&Number.isFinite(Date.parse(value));
}
