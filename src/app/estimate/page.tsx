import type { Metadata } from "next";
import { Estimator } from "@/components/estimator";
import { PageHead } from "@/components/page-head";
export const metadata: Metadata = { title: "Capacity estimator", description: "Turn daily users into requests a second, storage, bandwidth and servers, with the working shown." };
export default function Page() {
  return <main id="main" className="wrap pb-20"><PageHead title="Capacity estimator"><p>Turn a number of users into requests, storage and servers. The working is shown, so you can do it on paper next time.</p></PageHead><Estimator /></main>;
}
