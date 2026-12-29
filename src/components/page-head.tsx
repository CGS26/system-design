import type { ReactNode } from "react";
export const PageHead = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="pb-10 pt-10 sm:pt-16"><h1 className="max-w-[18ch] text-[clamp(36px,5.4vw,64px)] leading-none tracking-[-0.03em]">{title}</h1><div className="mt-5 max-w-[60ch] text-lg text-mute">{children}</div></div>
);
