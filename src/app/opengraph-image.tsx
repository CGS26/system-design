import { ImageResponse } from "next/og";
export const alt = "Loadbearing: learn system design by breaking systems";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  const bars = [18, 24, 33, 41, 52, 66, 79, 97];
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#e6e8ea", color: "#111315", padding: 72 }}>
      <div style={{ display: "flex", fontSize: 34 }}>Loadbearing</div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", fontSize: 88, lineHeight: 1, letterSpacing: -3, width: 640 }}>Learn system design by breaking systems</div>
        <div style={{ display: "flex", alignItems: "flex-end", height: 400 }}>{bars.map((b, i) => <div key={b} style={{ width: 36, height: b * 4, marginLeft: 8, background: i > 5 ? "#ff4f00" : "#111315" }} />)}</div>
      </div>
    </div>,
    size,
  );
}
