// Small date helpers shared by the reports, calendar and schedules.

export function fmtDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

export function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

// Minutes after midnight (0-1439) as a clock time, e.g. 570 -> "9:30 AM".
export function fmtClock(minOfDay: number): string {
  const d = new Date(2000, 0, 1, Math.floor(minOfDay / 60), minOfDay % 60);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

// Local calendar day as "YYYY-MM-DD".
export function dayKey(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
