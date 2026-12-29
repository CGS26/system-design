/** Small line icons for the playground's controls. Always paired with a label for screen readers. */
const PATHS = {
  undo: "M7 4 3 8l4 4M3 8h8a4 4 0 0 1 0 8H8", redo: "m11 4 4 4-4 4M15 8H7a4 4 0 0 0 0 8h3", more: "M4 9h.01M9 9h.01M14 9h.01",
  play: "M6 4v10l8-5z", pause: "M6 4v10M12 4v10", power: "M9 3v6M5.5 5.5a5 5 0 1 0 7 0", copy: "M7 7h8v8H7zM11 7V3H3v8h4", trash: "M3 5h12M7 5V3h4v2M5 5l.7 10h6.6L13 5",
  plus: "M9 4v10M4 9h10", minus: "M4 9h10", close: "m5 5 8 8M13 5l-8 8", search: "M8 13A5 5 0 1 0 8 3a5 5 0 0 0 0 10zm4-1 3 3", left: "M2.5 4h13v10h-13zM7 4v10", right: "M2.5 4h13v10h-13zM11 4v10", expand: "M3 7V3h4M11 3h4v4M15 11v4h-4M7 15H3v-4", shrink: "M7 3v4H3M15 7h-4V3M11 15v-4h4M3 11h4v4",
  pin: "M5 3h8v12l-4-3-4 3z", print: "M5 6V3h8v3M5 13H3V6h12v7h-2M5 11h8v4H5z", eye: "M2 9s2.500-4.500 7-4.500S16 9 16 9s-2.500 4.500-7 4.500S2 9 2 9zM9 9h.01",
  bolt: "M10 2 4 10h4l-1 6 6-8H9z", waves: "M2 11c2 0 2-5 4-5s2 7 4 7 2-9 4-9",
} as const;
export type IconName = keyof typeof PATHS;
export function Icon({ name, size = 18, fill }: { name: IconName; size?: number; fill?: boolean }) {
  return <svg aria-hidden width={size} height={size} viewBox="0 0 18 18" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={name === "more" ? 2.6 : 1.6} strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={PATHS[name]} /></svg>;
}
