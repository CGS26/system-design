import type { Metadata } from "next";
import { Playground } from "@/components/playground";

export const metadata: Metadata = {
  title: "Playground",
  description: "Build an architecture, send it traffic and take parts of it down. Free, with 27 kinds of component and 17 graded challenges.",
};

export default function Page() {
  return (
    <main id="main">
      <h1 className="sr-only">System design playground</h1>
      <Playground />
    </main>
  );
}
