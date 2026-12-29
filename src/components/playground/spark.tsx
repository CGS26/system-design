/** Recent history of one metric. Redraws with each tick. */
export function Spark({ values, max, danger, label }: { values: number[]; max?: number; danger?: boolean; label: string }) {
  const top = Math.max(max ?? 0, ...values) || 1;
  const w = 150, h = 34;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)} ${(h - 2 - (v / top) * (h - 4)).toFixed(1)}`);
  const color = danger ? "var(--fail)" : "var(--ink)";
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-8 w-full" role="img" aria-label={`${label}, last 15 seconds`}>
      <path d={`M0 ${h}L${pts.join("L")}L${w} ${h}Z`} fill={color} opacity={0.1} />
      <path d={`M${pts.join("L")}`} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
