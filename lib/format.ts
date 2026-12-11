const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const TZ = "America/Los_Angeles";

export const money = (v: unknown) => {
  const n = Number(v);
  return v === null || v === undefined || v === "" || Number.isNaN(n) ? "—" : usd0.format(n);
};

export const moneyCompact = (n: number) => `$${compact.format(n)}`;
export const num = (n: number) => n.toLocaleString("en-US");

/** Parses ISO strings and the backend's "MM/DD/YYYY, hh:mm:ss AM" format. */
function toDate(v: unknown): Date | null {
  if (!v) return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function dateTime(v: unknown) {
  const d = toDate(v);
  if (!d) return v ? String(v) : "—";
  return d.toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export function dateOnly(v: unknown) {
  const d = toDate(v);
  if (!d) return v ? String(v) : "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function relative(v: unknown) {
  const d = toDate(v);
  if (!d) return "—";
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return dateOnly(v);
}

/** "own_with_mortgage" → "Own with mortgage" */
export const humanize = (v: unknown) => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  const s = String(v).replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Today in Pacific time as YYYY-MM-DD (matches the backend's day boundaries). */
export function pacificToday(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString("en-CA", { timeZone: TZ });
}
