import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Repo Preview — Run GitHub repositories in the cloud";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#080d13", color: "white", fontFamily: "Arial", position: "relative" }}>
      <div style={{ position: "absolute", width: 600, height: 600, borderRadius: 300, background: "radial-gradient(circle, rgba(50,105,255,.22), transparent 68%)", top: -180, right: -60 }} />
      <div style={{ display: "flex", alignItems: "center", gap: 42 }}>
        <div style={{ width: 210, height: 210, borderRadius: 42, background: "linear-gradient(135deg,#4657ff,#19d9e8)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 142, fontWeight: 900, color: "white" }}>R</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 62, fontWeight: 800, letterSpacing: -3 }}>Repo Preview</div>
          <div style={{ fontSize: 30, color: "#72f5d1" }}>Run GitHub repositories in the cloud.</div>
          <div style={{ fontSize: 22, color: "#94a3b8" }}>Import · Launch · Explore</div>
        </div>
      </div>
    </div>, size
  );
}
