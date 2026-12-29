import type { Kind } from "@/lib/sim/types";

/** 20x20 line glyphs, one per component kind. */
const PATHS: Record<Kind, string> = {
  client: "M3 4h14v9H3zM7 17h6M10 13v4",
  cdn: "M10 2.5a7.5 7.5 0 100 15 7.5 7.5 0 000-15M2.5 10h15M10 2.5c-5 4.5-5 10.500 0 15M10 2.5c5 4.500 5 10.500 0 15",
  lb: "M2.500 10H8M8 10l7-6M8 10h8M8 10l7 6M15 4h2.500M15 16h2.500",
  gateway: "M3 3v14M17 3v14M3 7h14M7 12.500l2.200 2.200L13.500 10.500",
  service: "M3 3.500h14v5H3zM3 11.500h14v5H3zM6 6h.01M6 14h.01",
  cache: "M11 2.500L4.500 11.500H10L9 17.500l6.500-9H10z",
  db: "M3.500 5c0-3 13-3 13 0v10c0 3-13 3-13 0zM3.500 5c0 3 13 3 13 0M3.500 10c0 3 13 3 13 0",
  replica: "M2.500 6c0-2.200 9-2.200 9 0v8c0 2.200-9 2.200-9 0zM2.500 6c0 2.200 9 2.200 9 0M14 5.500c2 .2 3.500.7 3.500 1.500v7c0 .8-1.500 1.300-3.500 1.500",
  queue: "M2.500 6h3.500v8H2.500zM8.250 6h3.500v8h-3.500zM14 6h3.500v8H14z",
  worker: "M10 7a3 3 0 100 6 3 3 0 000-6M10 2.500V5M10 15v2.500M2.500 10H5M15 10h2.500M4.700 4.700l1.800 1.800M13.500 13.500l1.800 1.800M15.300 4.700l-1.800 1.800M6.500 13.500l-1.800 1.800",
  blob: "M3 6.500L10 3l7 3.500v7L10 17l-7-3.500zM3 6.500l7 3.500 7-3.500M10 10v7",
  search: "M8.500 3a5.500 5.500 0 100 11 5.500 5.500 0 000-11M12.700 12.700L17 17",
};

export function GlyphPath({ kind }: { kind: Kind }) {
  return <path d={PATHS[kind]} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />;
}

export function Glyph({ kind, size = 20 }: { kind: Kind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden className="shrink-0">
      <GlyphPath kind={kind} />
    </svg>
  );
}
