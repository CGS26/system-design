"use client";
import { useEffect, useRef } from "react";
import { Glyph } from "../glyph";
import { Icon, type IconName } from "./icons";
import { kindName } from "./palette";
import { nextKinds } from "@/lib/sim/build";
import { KINDS } from "@/lib/sim/kinds";
import type { Kind, SimNode } from "@/lib/sim/types";

const Tool = ({ icon, label, onClick, disabled, danger }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean; danger?: boolean }) => (
  <button aria-label={label} title={label} disabled={disabled} onClick={onClick} className={`grid size-9 place-items-center rounded-md hover:bg-panel disabled:opacity-35 [@media(pointer:coarse)]:size-11 ${danger ? "text-fail" : ""}`}><Icon name={icon} /></button>
);

/** The few things people do most to a part, right above it. Everything else is in the side panel. */
export function NodeTools({ node, fixed, onChange, onDuplicate, onDelete }: { node: SimNode; fixed: boolean; onChange: (p: Partial<SimNode>) => void; onDuplicate: () => void; onDelete: () => void }) {
  const spec = KINDS[node.kind], sized = node.kind === "db" || (node.kind === "replica" && node.instances === 1);
  const sizes = [1, 2, 4, 8], at = sizes.indexOf(node.size ?? 1);
  // Kinds that run in the hundreds move faster than one at a time.
  const by = node.kind === "fn" ? 50 : 1;
  const set = (v: number) => onChange({ instances: Math.min(spec.max, Math.max(1, v)) });
  const count = sized || spec.max > 1;
  return (
    <div role="toolbar" aria-label={`${node.label ?? node.id} controls`} className="flex items-center rounded-lg bg-raised p-0.5 shadow-[0_0_0_1px_var(--line),0_6px_20px_-8px_rgb(0_0_0/0.45)]">
      {count && !fixed && (
        <>
          <Tool icon="minus" label={sized ? "Smaller machine" : "Fewer copies"} disabled={sized ? at <= 0 : node.instances <= 1} onClick={() => (sized ? onChange({ size: sizes[at - 1] }) : set(node.instances - by))} />
          <span className="num min-w-9 text-center text-[15px] font-semibold" title={sized ? "Machine size" : "Copies"}>{sized ? `${node.size ?? 1}×` : node.instances}</span>
          <Tool icon="plus" label={sized ? "Bigger machine" : "More copies"} disabled={sized ? at >= 3 : node.instances >= spec.max} onClick={() => (sized ? onChange({ size: sizes[at + 1] }) : set(node.instances + by))} />
          <span className="mx-0.5 h-5 w-px bg-line" />
        </>
      )}
      <Tool icon="power" label={node.dead ? "Bring back up" : "Take down"} danger={node.dead} onClick={() => onChange({ dead: !node.dead })} />
      <Tool icon="copy" label="Duplicate" onClick={onDuplicate} />
      {!fixed && <Tool icon="trash" label="Delete" onClick={onDelete} />}
    </div>
  );
}

/** What can come after a part, likeliest first. Opens from its plus button. */
export function NextMenu({ from, onPick, onClose }: { from: SimNode; onPick: (k: Kind) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const { likely, rest } = nextKinds(from.kind);
  useEffect(() => {
    box.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [onClose]);
  const row = (k: Kind) => <button key={k} role="menuitem" onClick={() => onPick(k)} className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[15px] hover:bg-panel focus-visible:bg-panel"><Glyph kind={k} size={18} />{kindName(k)}</button>;
  return (
    <div ref={box} role="menu" aria-label={`Add after ${from.label ?? from.id}`} className="max-h-72 w-56 overflow-y-auto rounded-xl bg-raised p-1.5 shadow-[0_0_0_1px_var(--line),0_12px_32px_-10px_rgb(0_0_0/0.5)]"
      onKeyDown={(e) => {
        if (e.key === "Escape") { e.stopPropagation(); onClose(); }
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const items = [...box.current!.querySelectorAll("button")], i = items.indexOf(document.activeElement as HTMLButtonElement);
        items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
      }}>
      <p className="px-2.5 pb-1 pt-1.5 text-sm text-mute">Send traffic to a new</p>
      {likely.map(row)}
      {rest.length > 0 && <><hr className="mx-2.5 my-1.5 border-line" />{rest.map(row)}</>}
    </div>
  );
}
