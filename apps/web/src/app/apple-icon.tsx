import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 38, background: "linear-gradient(135deg,#4657ff,#19d9e8)", color: "white", fontSize: 130, fontWeight: 900, fontFamily: "Arial" }}>R</div>,
    size
  );
}
