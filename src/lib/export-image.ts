/** The site's colours as plain values, because a downloaded file can't read the page's CSS. A test keeps them in step. */
export const COLOURS = {
  light: { "--bg": "#e6e8ea", "--panel": "#f4f5f6", "--raised": "#ffffff", "--sunk": "#d9dcdf", "--line": "#c6cace", "--ink": "#111315", "--mute": "#555b62", "--load": "#ff4f00", "--load-ink": "#b93a00", "--fail": "#c8102e" },
  dark: { "--bg": "#121416", "--panel": "#1a1d20", "--raised": "#23272b", "--sunk": "#0b0d0e", "--line": "#343a40", "--ink": "#eceef0", "--mute": "#9da5ad", "--load": "#ff6a26", "--load-ink": "#ff8f5c", "--fail": "#ff5d6e" },
} as const;
export type Theme = keyof typeof COLOURS;

export const plainColours = (svg: string, theme: Theme) =>
  svg.replace(/var\((--[\w-]+)\)/g, (all, name: string) => (COLOURS[theme] as Record<string, string>)[name] ?? all);
export const fileName = (title: string, ext: string) =>
  `${title.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "design"}.${ext}`;

/** Finds the page's own font so the picture looks the same on a computer that doesn't have it. */
async function fontFace(): Promise<string> {
  const family = getComputedStyle(document.body).fontFamily.split(",")[0].replace(/["']/g, "").trim();
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules) {
      if (!(r instanceof CSSFontFaceRule) || r.style.getPropertyValue("font-family").replace(/["']/g, "").trim() !== family) continue;
      const range = r.style.getPropertyValue("unicode-range");
      if (range && !/U\+0+(-|,|$)|U\+0+-0*FF/i.test(range)) continue;
      const src = /url\(["']?([^"')]+)/.exec(r.style.getPropertyValue("src"))?.[1];
      if (!src) continue;
      const blob = await (await fetch(new URL(src, sheet.href ?? location.href))).blob();
      const data = await new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = no; f.readAsDataURL(blob); });
      return `@font-face{font-family:"Design";font-weight:100 900;src:url(${data})}`;
    }
  }
  return "";
}

/** A complete SVG file: real colours, its own font, nothing left pointing at this page. */
export async function toSvg(el: SVGSVGElement, theme: Theme): Promise<string> {
  const copy = el.cloneNode(true) as SVGSVGElement;
  const { width, height } = el.viewBox.baseVal;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(width));
  copy.setAttribute("height", String(height));
  copy.removeAttribute("style");
  copy.removeAttribute("class");
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = `${await fontFace().catch(() => "")}text{font-family:"Design",ui-sans-serif,system-ui,sans-serif;font-variant-numeric:tabular-nums}.wire{stroke-dasharray:2 10;stroke-linecap:round}`;
  copy.prepend(style);
  return plainColours(new XMLSerializer().serializeToString(copy), theme);
}

export async function toPng(el: SVGSVGElement, theme: Theme): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([await toSvg(el, theme)], { type: "image/svg+xml" }));
  try {
    const { width, height } = el.viewBox.baseVal;
    // Twice the size for sharp text, within what browsers allow a canvas to be.
    const k = Math.min(2, 8000 / Math.max(width, height));
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = Math.round(width * k);
    c.height = Math.round(height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("empty image"))), "image/png"));
  } finally { URL.revokeObjectURL(url); }
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
