"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { HatchDef, NODE_H, NODE_W, NodeBox, Wire, healthOf, placeOf, wirePath } from "../diagram";
import { edgeProblem } from "@/lib/sim/kinds";
import type { Graph, SimState } from "@/lib/sim/types";

export type Selection = { type: "node"; id: string } | { type: "edge"; from: string; to: string } | null;

interface Props {
  graph: Graph;
  sim: SimState;
  selection: Selection;
  onSelect: (s: Selection) => void;
  onMove: (id: string, x: number, y: number) => void;
  onMoveStart: () => void;
  onConnect: (from: string, to: string) => void;
  /** Changing this re-centres the view. */
  fitKey: number;
}
interface View { x: number; y: number; k: number }
type Drag =
  | { mode: "pan"; px: number; py: number; view: View }
  | { mode: "node"; id: string; dx: number; dy: number; moved: boolean }
  | { mode: "wire"; from: string };

const clampK = (k: number) => Math.min(1.8, Math.max(0.3, k));

export function Canvas({ graph, sim, selection, onSelect, onMove, onMoveStart, onConnect, fitKey }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>({ x: 60, y: 60, k: 1 });
  const drag = useRef<Drag | null>(null);
  const [wire, setWire] = useState<{ from: string; x: number; y: number; over: string | null } | null>(null);
  const graphRef = useRef(graph);
  useEffect(() => { graphRef.current = graph; }, [graph]);

  const fit = useCallback(() => {
    const box = svg.current?.getBoundingClientRect();
    const ns = graphRef.current.nodes;
    if (!box?.width || !ns.length) return;
    const x0 = Math.min(...ns.map((n) => n.x)), y0 = Math.min(...ns.map((n) => n.y)) - 10;
    const w = Math.max(...ns.map((n) => n.x)) + NODE_W - x0, h = Math.max(...ns.map((n) => n.y)) + NODE_H - y0;
    // Keep clear of the toolbar above and the zoom buttons below.
    const top = box.width < 640 ? 112 : 60;
    const k = clampK(Math.min((box.width - (box.width < 640 ? 32 : 64)) / w, (box.height - top - 64) / h, 1.15));
    setView({ k, x: (box.width - w * k) / 2 - x0 * k, y: top + (box.height - top - 64 - h * k) / 2 - y0 * k });
  }, []);
  useEffect(() => {
    // Also refits when the panel changes size.
    const ro = new ResizeObserver(fit);
    if (svg.current) ro.observe(svg.current);
    return () => ro.disconnect();
  }, [fit, fitKey]);

  const world = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k };
  };
  const nodeAt = (p: { x: number; y: number }) =>
    graph.nodes.find((n) => p.x > n.x - 12 && p.x < n.x + NODE_W + 12 && p.y > n.y - 12 && p.y < n.y + NODE_H + 12)?.id ?? null;

  // React attaches wheel listeners as passive, which would let the page scroll.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      setView((v) => {
        if (!e.ctrlKey && !e.metaKey) return { ...v, x: v.x - e.deltaX, y: v.y - e.deltaY };
        const k = clampK(v.k * Math.exp(-e.deltaY * 0.01));
        return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const zoom = (f: number) => {
    const r = svg.current!.getBoundingClientRect();
    setView((v) => {
      const k = clampK(v.k * f);
      return { k, x: r.width / 2 - ((r.width / 2 - v.x) * k) / v.k, y: r.height / 2 - ((r.height / 2 - v.y) * k) / v.k };
    });
  };

  const start = (e: PointerEvent, d: Drag) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    drag.current = d;
    svg.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (d.mode === "pan") setView({ ...d.view, x: d.view.x + e.clientX - d.px, y: d.view.y + e.clientY - d.py });
    else {
      const p = world(e);
      if (d.mode === "wire") setWire({ from: d.from, ...p, over: nodeAt(p) });
      else {
        const x = Math.round((p.x - d.dx) / 10) * 10, y = Math.round((p.y - d.dy) / 10) * 10;
        const n = graph.nodes.find((q) => q.id === d.id);
        if (!n || (n.x === x && n.y === y)) return;
        if (!d.moved) { onMoveStart(); d.moved = true; }
        onMove(d.id, x, y);
      }
    }
  };
  const end = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setWire(null);
    if (d?.mode === "wire") {
      const over = nodeAt(world(e));
      if (over && over !== d.from) onConnect(d.from, over);
    }
    if (d?.mode === "pan" && Math.hypot(e.clientX - d.px, e.clientY - d.py) < 4) onSelect(null);
  };

  const pos = new Map(graph.nodes.map((n) => [n.id, n]));
  const from = wire && pos.get(wire.from);
  return (
    <div className="absolute inset-0">
      <svg ref={svg} className="h-full w-full touch-none select-none" role="group" aria-label="Design canvas"
        onPointerDown={(e) => start(e, { mode: "pan", px: e.clientX, py: e.clientY, view })}
        onPointerMove={move} onPointerUp={end} onPointerCancel={() => { drag.current = null; setWire(null); }}>
        <HatchDef />
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {graph.edges.map((e) => {
            const a = pos.get(e.from), b = pos.get(e.to);
            if (!a || !b) return null;
            const k = `${e.from}>${e.to}`;
            return <Wire key={k} d={wirePath(a, b, NODE_W)} rate={sim.flow[k] ?? 0} bad={Boolean(b.dead) || healthOf(b, sim.nodes[b.id]) === "failing"}
              selected={selection?.type === "edge" && selection.from === e.from && selection.to === e.to}
              onSelect={() => onSelect({ type: "edge", from: e.from, to: e.to })} label={`Connection from ${a.label ?? a.id} to ${b.label ?? b.id}`} />;
          })}
          {from && wire && <path d={`M${from.x + NODE_W} ${from.y + NODE_H / 2}L${wire.x} ${wire.y}`} stroke="var(--ink)" strokeWidth={2} strokeDasharray="4 4" fill="none" />}
          {graph.nodes.map((n) => (
            <NodeBox key={n.id} node={n} {...placeOf(graph, n)} state={sim.nodes[n.id]} width={NODE_W} selected={selection?.type === "node" && selection.id === n.id}
              target={wire?.over === n.id && !edgeProblem(graph, wire.from, n.id)}
              onPointerDown={(e, id) => { const p = world(e); onSelect({ type: "node", id }); start(e, { mode: "node", id, dx: p.x - n.x, dy: p.y - n.y, moved: false }); }}
              onPort={(e, id) => start(e, { mode: "wire", from: id })}
              onActivate={(id) => onSelect({ type: "node", id })} />
          ))}
        </g>
      </svg>
      <div className="absolute bottom-3 right-3 flex overflow-hidden rounded-lg bg-raised shadow-[inset_0_0_0_1px_var(--line)]">
        <button className="size-11 text-lg" aria-label="Zoom out" onClick={() => zoom(0.8)}>−</button>
        <button className="min-h-11 px-3 text-sm" onClick={fit}>Fit</button>
        <button className="size-11 text-lg" aria-label="Zoom in" onClick={() => zoom(1.25)}>+</button>
      </div>
    </div>
  );
}
