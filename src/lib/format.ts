/** 1234 -> "1.2k". Used for rates and counts. */
export function compact(v: number): string {
  if (!Number.isFinite(v)) return "0";
  const a = Math.abs(v);
  const f = (x: number) => (x >= 100 ? Math.round(x).toString() : x.toFixed(x >= 10 ? 0 : 1).replace(/\.0$/, ""));
  if (a >= 999_500_000) return `${f(v / 1e9)}B`;
  if (a >= 999_500) return `${f(v / 1e6)}M`;
  if (a >= 1000) return `${f(v / 1e3)}k`;
  return Math.round(v).toString();
}
/** Like compact, but keeps "0.4", which matters when each one is a whole task. */
export const few = (v: number) => (v > 0 && v < 10 ? (v < 0.1 ? v.toFixed(2) : v.toFixed(1).replace(/\.0$/, "")) : compact(v));
/** Seconds, minutes or hours. */
export const span = (s: number) => (s < 1 ? `${Math.round(s * 1000)} ms` : s < 90 ? `${s < 10 ? s.toFixed(1).replace(/\.0$/, "") : Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
/** Small sums of money, to the cent. */
export const cents = (v: number) => (v >= 100 ? usd(v) : v < 0.01 ? "<$0.01" : `$${v.toFixed(2)}`);
export const ms = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);
export const pct = (v: number) => {
  const p = v * 100;
  if (p === 0) return "0%";
  if (p < 0.1) return "<0.1%";
  return `${p < 10 ? p.toFixed(1).replace(/\.0$/, "") : Math.round(p)}%`;
};
export const usd = (v: number) => `$${Math.round(v).toLocaleString("en-US")}`;

/** Binary-ish storage, using decimal units as vendors do. */
export function bytes(v: number): string {
  const u = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
  let i = 0;
  while (v >= 999.5 && i < u.length - 1) { v /= 1000; i++; }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")} ${u[i]}`;
}

/** Maps a 0..1 slider position to a log range and back, rounded to 2 digits. */
export const fromLog = (p: number, lo: number, hi: number) => Number((lo * Math.pow(hi / lo, p)).toPrecision(2));
export const toLog = (v: number, lo: number, hi: number) => Math.log(v / lo) / Math.log(hi / lo);
