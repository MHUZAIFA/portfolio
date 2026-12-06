import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** Social preview card (1200x630) used by opengraph-image and twitter-image. */
export async function renderSocialCard(size: { width: number; height: number }) {
  const photo = await readFile(join(process.cwd(), "public/imgs/huzaifa-profile.jpg"));
  const photoSrc = `data:image/jpeg;base64,${photo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 64,
          padding: "0 88px",
          background: "radial-gradient(circle at 80% 20%, #1c1c1c 0%, #000 60%)",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photoSrc}
          width={340}
          height={340}
          alt=""
          style={{ borderRadius: 9999, border: "2px solid rgba(255,255,255,0.2)", objectFit: "cover" }}
        />
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>
            Mohammed Huzaifa
          </div>
          <div style={{ fontSize: 34, color: "rgba(255,255,255,0.72)", marginTop: 20 }}>
            Full Stack AI Developer
          </div>
          <div style={{ fontSize: 26, color: "rgba(255,255,255,0.5)", marginTop: 12 }}>
            Dynamics 365 · React · Next.js · Azure
          </div>
          <div style={{ fontSize: 28, color: "#fff", marginTop: 48, opacity: 0.9 }}>mhuzaifa.dev</div>
        </div>
      </div>
    ),
    size,
  );
}
