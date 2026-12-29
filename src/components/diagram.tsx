"use client";
import { memo, type KeyboardEvent, type PointerEvent } from "react";
import { GlyphPath } from "./glyph";
import { GLOBAL, KINDS } from "@/lib/sim/kinds";
import { regionCode, regionName } from "@/lib/sim/world";
import { compact, few, pct } from "@/lib/format";
import type { Graph, NodeState, SimNode, SimState } from "@/lib/sim/types";

export const NODE_H = 66;
export const NODE_W = 148;
const NARROW_W = 114;

export type Health = "ok" | "hot" | "failing" | "down";

export function healthOf(n: SimNode, s?: NodeState): Health {
  if (n.dead) return "down";
  if (!s || n.kind === "client") return "ok";
  if (s.ok < 0.99) return "failing";
  return s.util > 0.8 ? "hot" : "ok";
}

export function statusText(n: SimNode, s?: NodeState): string {
  if (n.dead) return "Down";
  if (!s) return KINDS[n.kind].short;
  if (n.kind === "client") return `${compact(s.in)}/s`;
  if (n.kind === "scheduler") return s.in > 0 ? `${compact(s.in)} jobs/s` : "Waiting";
  if (s.ok < 0.99) return `Dropping ${few(s.dropped)}/s`;
  if (n.kind === "agent") return `${few(s.in)} ${few(s.in) === "1" ? "task" : "tasks"}/s  ${pct(s.util)}`;
  if (n.kind === "human") return `${compact(s.in * 3600)}/hour  ${pct(s.util)}`;
  if (n.kind === "queue" && s.queue > 50) return `${compact(s.queue)} waiting`;
  if (n.kind === "stream" && s.queue > 50) return `${compact(s.queue)} behind`;
  return `${few(s.in)}/s  ${pct(s.util)}`;
}

/** The home region goes unmarked until a design names its own or spreads out over several. */
export function placeOf(g: Graph, n: SimNode) {
  if (GLOBAL.includes(n.kind) || (!n.region && !(g.world && g.nodes.some((x) => x.region)))) return {};
  return { place: regionCode(g, n.region), placeName: regionName(g, n.region) };
}

interface NodeProps {
  node: SimNode;
  /** Where it runs: a short code to draw and a full name to read out. */
  place?: string;
  placeName?: string;
  state?: NodeState;
  width: number;
  selected?: boolean;
  target?: boolean;
  hint?: string;
  onPointerDown?: (e: PointerEvent<SVGGElement>, id: string) => void;
  onPort?: (e: PointerEvent<SVGCircleElement>, id: string) => void;
  onActivate?: (id: string) => void;
}

function NodeBoxInner({ node, place, placeName, state, width, selected, target, hint, onPointerDown, onPort, onActivate }: NodeProps) {
  const health = healthOf(node, state);
  const name = node.label ?? node.id;
  const status = statusText(node, state);
  const narrow = width < NODE_W;
  const util = node.dead || node.kind === "client" ? 0 : Math.min(1, state?.util ?? 0);
  const active = Boolean(onPointerDown || onActivate);
  const copies = Math.min(3, state?.instances ?? node.instances);
  const stroke =
    selected || target ? "var(--ink)" : health === "failing" || health === "down" ? "var(--fail)" : health === "hot" ? "var(--load)" : "var(--line)";
  return (
    <g
      transform={`translate(${node.x} ${node.y})`}
      onPointerDown={onPointerDown && ((e) => onPointerDown(e, node.id))}
      onClick={onActivate && (() => onActivate(node.id))}
      onKeyDown={onActivate && ((e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onActivate(node.id); }
      })}
      tabIndex={active ? 0 : undefined}
      role={active ? "button" : undefined}
      aria-label={active ? `${name}, ${KINDS[node.kind].name}${placeName ? ` in region ${placeName}` : ""}: ${status}.${hint ? ` ${hint}` : ""}` : undefined}
      data-node={node.id}
      style={{ cursor: active ? "pointer" : undefined }}
    >
      {/* Copies sit behind the front card, so scaling out is visible. */}
      {Array.from({ length: copies - 1 }, (_, i) => copies - 1 - i).map((i) => (
        <rect key={i} x={i * 4} y={i * -4} width={width} height={NODE_H} rx={9} fill="var(--panel)" stroke="var(--line)" />
      ))}
      <rect width={width} height={NODE_H} rx={9} fill={node.dead ? "var(--sunk)" : "var(--raised)"} stroke={stroke} strokeWidth={selected || target ? 2.5 : 1.5} />
      {(health === "failing" || health === "down") && <rect x={1} y={1} width={width - 2} height={NODE_H - 2} rx={8} fill="url(#hatch)" />}
      <g transform="translate(12 12)" color="var(--ink)">
        {!narrow && <GlyphPath kind={node.kind} />}
      </g>
      <text x={narrow ? 11 : 40} y={27} fontSize={14.5} fontWeight={600} fill="var(--ink)">{name}</text>
      <text x={12} y={48} fontSize={12.5} fill={health === "failing" || health === "down" ? "var(--fail)" : health === "hot" ? "var(--load-ink)" : "var(--mute)"} fontWeight={health === "ok" ? 400 : 600} className="num" xmlSpace="preserve">
        {status}
      </text>
      {(place || (node.slow ?? 1) > 1) && (
        <text x={width - 12} y={48} textAnchor="end" fontSize={12.5} fontWeight={600} fill="var(--ink)">{[(node.slow ?? 1) > 1 && `${node.slow}×${place && place.length > 1 ? "" : " slow"}`, place].filter(Boolean).join(" ")}</text>
      )}
      {node.kind !== "client" && node.kind !== "scheduler" && (
        <>
          <rect x={12} y={NODE_H - 10} width={width - 24} height={3} rx={1.5} fill="var(--sunk)" />
          <rect x={12} y={NODE_H - 10} width={(width - 24) * util} height={3} rx={1.5}
            fill={health === "failing" ? "var(--fail)" : health === "hot" ? "var(--load)" : "var(--ink)"} />
        </>
      )}
      {onPort && KINDS[node.kind].to.length > 0 && (
        <g pointerEvents="none">
          <circle cx={width} cy={NODE_H / 2} r={selected ? 11 : 7} fill="var(--ink)" stroke="var(--bg)" strokeWidth={3} />
          {selected && <path d={`M${width - 4.5} ${NODE_H / 2}h9M${width} ${NODE_H / 2 - 4.5}v9`} stroke="var(--bg)" strokeWidth={1.8} strokeLinecap="round" />}
        </g>
      )}
      {onPort && KINDS[node.kind].to.length > 0 && (
        <circle cx={width} cy={NODE_H / 2} r={18} fill="transparent" style={{ cursor: "crosshair" }} onPointerDown={(e) => onPort(e, node.id)} data-port><title>Click to add what comes next, or drag to connect</title></circle>
      )}
    </g>
  );
}
export const NodeBox = memo(NodeBoxInner);

export function wirePath(a: { x: number; y: number }, b: { x: number; y: number }, width: number, vertical = false): string {
  if (vertical) {
    // Same row: leave from the side instead of looping below.
    if (Math.abs(a.y - b.y) < 10) {
      const right = b.x > a.x;
      return `M${a.x + (right ? width : 0)} ${a.y + NODE_H / 2}L${b.x + (right ? 0 : width)} ${b.y + NODE_H / 2}`;
    }
    const x1 = a.x + width / 2, y1 = a.y + NODE_H, x2 = b.x + width / 2, y2 = b.y;
    const d = Math.max(18, (y2 - y1) / 2);
    return `M${x1} ${y1}C${x1} ${y1 + d} ${x2} ${y2 - d} ${x2} ${y2}`;
  }
  const stacked = Math.abs(a.y - b.y) >= NODE_H + 20;
  if (Math.abs(a.x - b.x) < width * (stacked ? 1.3 : 0.6)) {
    const down = b.y > a.y;
    const x1 = a.x + width / 2, x2 = b.x + width / 2;
    const y1 = a.y + (down ? NODE_H : 0), y2 = b.y + (down ? 0 : NODE_H);
    const d = ((y2 - y1) / 2);
    return `M${x1} ${y1}C${x1} ${y1 + d} ${x2} ${y2 - d} ${x2} ${y2}`;
  }
  const back = b.x < a.x;
  const x1 = a.x + (back ? 0 : width), y1 = a.y + NODE_H / 2;
  const x2 = b.x + (back ? width : 0), y2 = b.y + NODE_H / 2;
  const d = (x2 - x1) / 2;
  return `M${x1} ${y1}C${x1 + d} ${y1} ${x2 - d} ${y2} ${x2} ${y2}`;
}

interface WireProps { d: string; rate: number; bad: boolean; selected?: boolean; onSelect?: () => void; label?: string }

function WireInner({ d, rate, bad, selected, onSelect, label }: WireProps) {
  const level = rate > 0 ? Math.min(1, Math.log10(rate + 1) / 5) : 0;
  // Quantised so the CSS animation isn't restarted by every small change.
  const seconds = [2.4, 1.8, 1.3, 0.9, 0.6, 0.4][Math.round(level * 5)];
  return (
    <g>
      <path d={d} fill="none" stroke={selected ? "var(--ink)" : "var(--line)"} strokeWidth={selected ? 3 : 1.5} />
      {rate > 0.5 && (
        <path d={d} fill="none" stroke={bad ? "var(--fail)" : "var(--ink)"} strokeWidth={2 + Math.round(level * 4) / 2} className="wire" style={{ animationDuration: `${seconds}s` }} />
      )}
      {onSelect && (
        <path d={d} fill="none" stroke="transparent" strokeWidth={18} style={{ cursor: "pointer" }} tabIndex={0} role="button" aria-label={label}
          onPointerDown={(e) => { e.stopPropagation(); onSelect(); }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }} />
      )}
    </g>
  );
}
export const Wire = memo(WireInner);

export function HatchDef() {
  return (
    <defs>
      <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="3" height="8" fill="var(--fail)" opacity="0.13" />
      </pattern>
    </defs>
  );
}

function Fitted({ graph, frame = graph, sim, vertical, onNode, hint }: { graph: Graph; frame?: Graph; sim?: SimState; vertical: boolean; onNode?: (id: string) => void; hint?: string }) {
  const width = vertical ? NARROW_W : NODE_W;
  const at = (n: SimNode) => (vertical ? { x: (n.y / 110) * 124, y: (n.x / 200) * 108 } : { x: n.x, y: n.y });
  const placed = graph.nodes.map((n) => ({ ...n, ...at(n) }));
  const pos = new Map(placed.map((n) => [n.id, n]));
  const corners = frame.nodes.map(at);
  const x0 = Math.min(...corners.map((n) => n.x)) - 4;
  const y0 = Math.min(...corners.map((n) => n.y)) - 12;
  const w = Math.max(...corners.map((n) => n.x)) + width + 12 - x0;
  const h = Math.max(...corners.map((n) => n.y)) + NODE_H + 4 - y0;
  return (
    <svg viewBox={`${x0} ${y0} ${w} ${h}`} style={{ width: "100%", maxWidth: w * 1.15, height: "auto", display: "block", marginInline: "auto" }}
      role={onNode ? "group" : "img"} aria-label={`Architecture diagram: ${graph.nodes.map((n) => n.label ?? n.id).join(", ")}`}>
      <HatchDef />
      {graph.edges.map((e) => {
        const a = pos.get(e.from), b = pos.get(e.to);
        if (!a || !b) return null;
        const k = `${e.from}>${e.to}`;
        const bad = healthOf(b, sim?.nodes[b.id]) === "failing" || Boolean(b.dead);
        return <Wire key={k} d={wirePath(a, b, width, vertical)} rate={sim?.flow[k] ?? 0} bad={bad} />;
      })}
      {placed.map((n) => (
        <NodeBox {...placeOf(graph, n)} key={n.id} node={n} state={sim?.nodes[n.id]} width={width} onActivate={n.kind === "client" ? undefined : onNode} hint={hint} />
      ))}
    </svg>
  );
}

/** Scales to its container: left to right when wide, top to bottom when narrow. */
export function Diagram(props: { graph: Graph; /** Reserve space for this larger design, so adding parts doesn't move the page. */ frame?: Graph; sim?: SimState; onNode?: (id: string) => void; hint?: string }) {
  return (
    <div className="@container w-full">
      <div className="hidden @[620px]:block"><Fitted {...props} vertical={false} /></div>
      <div className="@[620px]:hidden"><Fitted {...props} vertical /></div>
    </div>
  );
}
