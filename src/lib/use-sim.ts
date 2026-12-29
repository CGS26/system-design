"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { settle, step } from "./sim/engine";
import type { Graph, SimState, Traffic } from "./sim/types";

export interface Sample { p99: number; errorRate: number; goodput: number; offered: number; cost: number }
const HISTORY = 150;
const EVERY = 100;

const sample = (s: SimState): Sample => ({
  p99: s.metrics.p99, errorRate: s.metrics.errorRate, goodput: s.metrics.goodput, offered: s.metrics.offered, cost: s.metrics.cost,
});

const flat = () => 1;

/** Runs a design in real time. `shape` multiplies the traffic as time passes. It starts settled, so the first paint is already meaningful. */
export function useSim(graph: Graph, traffic: Traffic, running: boolean, speed = 1, shape: (t: number) => number = flat) {
  const [view, setView] = useState(() => {
    const sim = settle(graph, traffic, 12);
    return { sim, history: Array.from({ length: HISTORY }, () => sample(sim)) };
  });
  const latest = useRef({ graph, traffic, shape });
  useEffect(() => { latest.current = { graph, traffic, shape }; }, [graph, traffic, shape]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      setView((v) => {
        let sim = v.sim;
        for (let i = 0; i < speed; i++) {
          const now = latest.current;
          sim = step(now.graph, { ...now.traffic, rps: now.traffic.rps * now.shape(sim.t) }, sim, EVERY / 1000);
        }
        return { sim, history: [...v.history.slice(1), sample(sim)] };
      });
    }, EVERY);
    return () => clearInterval(id);
  }, [running, speed]);

  /** Changes the running state directly, for events such as a cache being emptied. */
  const poke = useCallback((f: (s: SimState) => SimState) => setView((v) => ({ ...v, sim: f(v.sim) })), []);
  return { ...view, poke };
}

/** True while the element is on screen, so off-screen simulations cost nothing. */
export function useOnScreen(ref: RefObject<Element | null>) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: "80px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref]);
  return on;
}
