import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLOURS, fileName, plainColours } from "./export-image";
import { addSaved, freeName, renameSaved, updateSaved } from "./saved";
import { PRESETS } from "./sim/presets";

const d = PRESETS["load-balanced"], e = PRESETS.chat;
describe("saved designs", () => {
  const list = addSaved(addSaved([], "a", " Shop ", d, 1), "b", "shop", e, 2);
  it("names never clash", () => {
    expect(list.map((x) => x.name)).toEqual(["shop 2", "Shop"]);
    expect(freeName(list, "  ")).toBe("Untitled design");
    expect(renameSaved(list, "a", "SHOP").find((x) => x.id === "a")!.name).toBe("SHOP");
    expect(renameSaved(list, "a", "  ")).toEqual(list);
  });
  it("updates one design and never revives a deleted one", () => {
    expect(updateSaved(list, "a", e, 3).map((x) => x.graph === e.graph)).toEqual([true, true]);
    expect(updateSaved(list, "zzz", e)).toEqual(list);
  });
});
describe("picture export", () => {
  it("uses the same colours as the site", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const [light, dark] = [css.slice(css.indexOf(":root {")), css.slice(css.indexOf(':root[data-theme="dark"] {'))].map((s) => s.slice(0, s.indexOf("}")));
    for (const [k, v] of Object.entries(COLOURS.light)) expect(light).toContain(`${k}: ${v};`);
    for (const [k, v] of Object.entries(COLOURS.dark)) expect(dark).toContain(`${k}: ${v};`);
  });
  it("has a value for every colour a diagram uses", () => {
    const src = ["diagram", "glyph", "playground/share"].map((f) => readFileSync(`src/components/${f}.tsx`, "utf8")).join("");
    expect(plainColours((src.match(/var\(--[\w-]+\)/g) ?? []).filter((v) => v !== "var(--good)").join(" "), "dark")).not.toContain("var(");
  });
  it("makes safe file names", () => expect(["News feed: v2!", "", "Café"].map((t) => fileName(t, "png"))).toEqual(["news-feed-v2.png", "design.png", "cafe.png"]));
});
