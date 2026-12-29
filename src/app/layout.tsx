import type { Metadata, Viewport } from "next";
import { Geist_Mono, Host_Grotesk } from "next/font/google";
import Link from "next/link";
import { Header, Mark } from "@/components/header";
import { searchItems } from "@/lib/content";
import { NAV } from "@/lib/nav";
import { SITE } from "@/lib/site";
import "./globals.css";

const host = Host_Grotesk({ variable: "--font-host", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Loadbearing: learn system design by breaking systems", template: "%s | Loadbearing" },
  description: "Free system design lessons with live simulations, hands-on labs, case studies, a cheat sheet and an architecture playground. No account needed.",
  openGraph: { type: "website", siteName: "Loadbearing" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#e6e8ea" }, { media: "(prefers-color-scheme: dark)", color: "#121416" }] };

// Runs before paint so a saved dark theme doesn't flash light.
const theme = `try{var t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${host.variable} ${mono.variable} antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: theme }} /></head>
      <body className="flex min-h-dvh flex-col font-sans">
        <a href="#main" className="sr-only z-50 bg-inv p-3 text-inv-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
        <Header items={searchItems()} />
        <div className="flex-1">{children}</div>
        <footer className="no-print border-t border-line">
          <div className="wrap flex flex-wrap items-start justify-between gap-x-12 gap-y-6 py-10">
            <div className="max-w-sm"><p className="flex items-center gap-2.5 font-semibold"><Mark />Loadbearing</p><p className="mt-2 text-[15px] text-mute">Free for everyone. Your progress is kept in your own browser, and nowhere else.</p></div>
            <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 sm:grid-cols-4">{NAV.map(([l, h]) => <Link key={h} href={h} className="flex min-h-10 items-center text-[15px] text-mute hover:text-ink">{l}</Link>)}</nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
