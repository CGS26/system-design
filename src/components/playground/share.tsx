"use client";
import { useRef, useState, type CSSProperties, type Ref } from "react";
import { HatchDef, NODE_H, NODE_W, NodeBox, Wire, healthOf, placeOf, wirePath } from "../diagram";
import { COLOURS, download, fileName, toPng, toSvg, type Theme } from "@/lib/export-image";
import type { Graph, SimState } from "@/lib/sim/types";

const PAD = 36, HEAD = 52;

function Picture({ graph, sim, title, ref }: { graph: Graph; sim?: SimState; title: string; ref: Ref<SVGSVGElement> }) {
  const pos = new Map(graph.nodes.map((n) => [n.id, n]));
  const xs = graph.nodes.map((n) => n.x), ys = graph.nodes.map((n) => n.y);
  const head = title ? HEAD : 0;
  const x = Math.min(...xs) - PAD, y = Math.min(...ys) - PAD - head;
  const w = Math.max(Math.max(...xs) + NODE_W + PAD + 8 - x, title.length * 13 + PAD * 2), h = Math.max(...ys) + NODE_H + PAD - y;
  return (
    <svg ref={ref} viewBox={`${x} ${y} ${w} ${h}`} role="img" aria-label="Preview of the picture" className="mx-auto block max-h-[42dvh] w-full">
      <HatchDef />
      <rect x={x} y={y} width={w} height={h} fill="var(--bg)" />
      {title && <text x={x + PAD} y={y + PAD + 16} fontSize={24} fontWeight={600} fill="var(--ink)">{title}</text>}
      {graph.edges.map((e) => {
        const a = pos.get(e.from), b = pos.get(e.to);
        if (!a || !b) return null;
        const k = `${e.from}>${e.to}`;
        return <Wire key={k} d={wirePath(a, b, NODE_W)} rate={sim?.flow[k] ?? 0} bad={Boolean(sim) && (Boolean(b.dead) || healthOf(b, sim?.nodes[b.id]) === "failing")} />;
      })}
      {graph.nodes.map((n) => <NodeBox key={n.id} node={n} {...placeOf(graph, n)} state={sim?.nodes[n.id]} width={NODE_W} />)}
    </svg>
  );
}

/** One place for getting a design out: a link that rebuilds it, or a picture of it. */
export function Share({ graph, sim, name, link }: { graph: Graph; sim: SimState; name: string; link: () => string }) {
  const box = useRef<HTMLDialogElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  // Frozen on opening, so the numbers don't move while someone is looking at them.
  const [shot, setShot] = useState<{ graph: Graph; sim: SimState } | null>(null);
  const [title, setTitle] = useState("");
  const [theme, setTheme] = useState<Theme>("light");
  const [numbers, setNumbers] = useState(true);
  const [said, setSaid] = useState("");
  // Shown only when the browser won't copy for us.
  const [byHand, setByHand] = useState("");
  const open = () => {
    setShot({ graph, sim });
    setTitle(name);
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    setSaid("");
    setByHand("");
    box.current?.showModal();
  };
  const run = async (job: (el: SVGSVGElement) => Promise<string>) => {
    if (!svg.current) return;
    setSaid("Making the picture");
    try { setSaid(await job(svg.current)); } catch { setSaid("That didn’t work in this browser. Try the other format."); }
  };
  const png = () => run(async (el) => { download(await toPng(el, theme), fileName(title, "png")); return "PNG downloaded."; });
  const vector = () => run(async (el) => { download(new Blob([await toSvg(el, theme)], { type: "image/svg+xml" }), fileName(title, "svg")); return "SVG downloaded."; });
  // The promise goes in unresolved, because Safari only allows copying straight after a click.
  const copy = () => run(async (el) => { await navigator.clipboard.write([new ClipboardItem({ "image/png": toPng(el, theme) })]); return "Picture copied. Paste it anywhere."; });
  const copyLink = async () => {
    const url = link();
    try { await navigator.clipboard.writeText(url); setByHand(""); setSaid("Link copied. It contains the whole design."); }
    catch { setByHand(url); setSaid("Your browser blocked copying. Copy the link from the box instead."); }
  };
  return (
    <>
      <button className="btn btn-quiet btn-sm" onClick={open}>Share</button>
      <dialog ref={box} aria-label="Share this design" onClose={() => setShot(null)} onClick={(e) => { if (e.target === box.current) box.current.close(); }}
        className="m-auto max-h-[92dvh] w-[min(760px,94vw)] overflow-y-auto rounded-2xl bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/50">
        <div className="space-y-7 p-5 sm:p-7">
          <div className="flex items-center justify-between gap-4"><h2 className="text-2xl">Share this design</h2><button className="btn btn-soft btn-sm" onClick={() => box.current?.close()}>Close</button></div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p className="max-w-[44ch]"><span className="font-medium">A link</span><span className="block text-[15px] text-mute">Opens a working copy that others can change. Nothing is stored on a server.</span></p>
            <button className="btn btn-main" onClick={copyLink}>Copy link</button>
            {byHand && <label className="block basis-full text-[15px]">Link to copy<input className="field mt-1" readOnly value={byHand} onFocus={(e) => e.target.select()} /></label>}
          </div>
          <div className="border-t border-line pt-6">
            <p><span className="font-medium">A picture</span><span className="block text-[15px] text-mute">For a document, slides or a chat.</span></p>
            {shot && <div className="mt-4 overflow-hidden rounded-lg shadow-[inset_0_0_0_1px_var(--line)]" style={COLOURS[theme] as CSSProperties}><Picture ref={svg} graph={shot.graph} sim={numbers ? shot.sim : undefined} title={title.trim()} /></div>}
            <div className="mt-4 grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="block text-[15px]">Title<input className="field mt-1" maxLength={60} value={title} placeholder="No title" onChange={(e) => setTitle(e.target.value)} /></label>
              <div role="group" aria-label="Colours" className="flex gap-1 rounded-lg bg-sunk p-1">{(["light", "dark"] as const).map((t) => <button key={t} aria-pressed={t === theme} onClick={() => setTheme(t)} className={`min-h-9 grow rounded-md px-4 text-[15px] ${t === theme ? "bg-raised font-semibold" : "text-mute hover:text-ink"}`}>{t === "light" ? "Light" : "Dark"}</button>)}</div>
            </div>
            <label className="mt-3 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-[15px]"><input type="checkbox" className="size-5 accent-(--ink)" checked={numbers} onChange={(e) => setNumbers(e.target.checked)} />Show live traffic and load</label>
            <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-main" onClick={png}>Download PNG</button><button className="btn btn-soft" onClick={vector}>Download SVG</button><button className="btn btn-soft" onClick={copy}>Copy picture</button></div>
          </div>
          <p role="status" className="min-h-6 text-[15px]">{said}</p>
        </div>
      </dialog>
    </>
  );
}
