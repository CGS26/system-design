"use client";
import dynamic from "next/dynamic";

// Client only: the first design comes from the URL fragment or saved work.
export const Playground = dynamic(() => import("./editor"), {
  ssr: false,
  loading: () => <div className="grid h-[calc(100dvh-61px)] place-items-center text-mute">Setting up the playground</div>,
});
