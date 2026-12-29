"use client";
import { useRef, useState, type FormEvent } from "react";
import { MAX_SAVED, NO_DESIGNS, addSaved, newId, tidyName } from "@/lib/saved";
import type { Design } from "@/lib/sim/codec";
import { useStored } from "@/lib/store";

/** Saves under a name. After that the playground keeps the saved copy up to date by itself. */
export function Save({ design, name, saved, onSaved }: { design: Design; name: string; saved: boolean; onSaved: (id: string) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [list, setList] = useStored("designs", NO_DESIGNS);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!tidyName(text)) return setProblem("Give it a name first.");
    if (list.length >= MAX_SAVED) return setProblem(`You have ${MAX_SAVED} saved designs. Delete one to make room.`);
    const id = newId();
    setList((l) => addSaved(l, id, text, design));
    let kept = false;
    try { kept = Boolean(localStorage.getItem("loadbearing:designs")?.includes(id)); } catch { /* storage blocked */ }
    if (!kept) return setProblem("This browser wouldn’t store it. Use Share, then Copy link, to keep it.");
    box.current?.close();
    onSaved(id);
  };
  return (
    <>
      <button id="save-design" className="btn btn-quiet btn-sm" onClick={() => { setText(saved ? `${name} copy` : name); setProblem(""); box.current?.showModal(); }}>{saved ? "Save a copy" : "Save"}</button>
      <dialog ref={box} aria-label="Save this design" onClick={(e) => { if (e.target === box.current) box.current.close(); }} className="m-auto w-[min(440px,92vw)] rounded-2xl bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/50">
        <form onSubmit={submit} className="p-6">
          <h2 className="text-2xl">{saved ? "Save a copy" : "Save this design"}</h2>
          <label className="mt-4 block">Name<input autoFocus className="field mt-1" maxLength={60} value={text} onFocus={(e) => e.target.select()} onChange={(e) => { setText(e.target.value); setProblem(""); }} /></label>
          <p role="status" className={`mt-2 text-[15px] ${problem ? "text-fail" : "text-mute"}`}>{problem || "It’s kept in this browser. Clearing your browsing data removes it."}</p>
          <div className="mt-5 flex gap-2"><button className="btn btn-main">Save</button><button type="button" className="btn btn-soft" onClick={() => box.current?.close()}>Cancel</button></div>
        </form>
      </dialog>
    </>
  );
}
