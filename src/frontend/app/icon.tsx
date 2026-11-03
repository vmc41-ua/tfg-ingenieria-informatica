import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon() {
  const logo = await readFile(path.join(process.cwd(), "../../assets/branding/logo-oficial.png"));
  const source = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", overflow: "hidden", position: "relative", transform: "scaleX(-1)" }}>
      <img src={source} alt="" width={100} height={150} style={{ position: "absolute", left: -9, top: -1 }} />
    </div>,
    size,
  );
}
