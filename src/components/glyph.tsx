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
  dns: "M5 3.500h10l2 3-2 3H5zM10 9.500v7.500M7 17h6M10 11.500H6l-2 1.500 2 1.500h4",
  waf: "M10 2.500l6.500 2.300v4.700c0 4-2.700 6.700-6.500 8-3.800-1.300-6.500-4-6.500-8V4.800zM7 10l2.200 2.200L13.200 8",
  socket: "M2.500 7h11.500M11 4l3 3-3 3M17.500 13H6M9 10l-3 3 3 3",
  fn: "M4.500 16.500L9.500 7M7 3.500h1.500l6 13H16",
  auth: "M7 9.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7M9.500 10.500l7-7M13.500 6.500l2.500 2.500",
  nosql: "M3 3h5.500v5.500H3zM11.500 3H17v5.500h-5.500zM3 11.500h5.500V17H3zM11.500 11.500H17V17h-5.500z",
  stream: "M2.500 5h15M2.500 10h15M2.500 15h15M6 3v4M12 8v4M8 13v4M15 3v4",
  scheduler: "M10 2.500a7.500 7.500 0 100 15 7.500 7.500 0 000-15M10 6v4.300l3 1.700",
  model: "M5.500 5.500h9v9h-9zM8 2.500v3M12 2.500v3M8 14.500v3M12 14.500v3M2.500 8h3M2.500 12h3M14.500 8h3M14.500 12h3",
  vector: "M4 16.500V3.500M4 16.500h13M4 16.500l8-8M8.500 8h3.700v3.700M15 5h.01M15.500 12.500h.01M7.500 5h.01",
  warehouse: "M3 17V8l7-4.500L17 8v9zM6.500 17v-5M10 17v-7M13.500 17v-3.500",
  push: "M5 14V9a5 5 0 0110 0v5l1.500 1.500h-13zM8.500 17.500h3",
  external: "M8 4H3.500v12.500H16V12M11 3.500h5.500V9M16.500 3.500L9 11",
  coord: "M5.500 9V6.500a4.500 4.500 0 019 0V9M4 9h12v8H4zM10 12v2",
  monitor: "M2.500 10.500H6l2-6 3.500 11 2-5h4",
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
