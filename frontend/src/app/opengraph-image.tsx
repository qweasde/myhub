import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Link preview of the landing page
export const alt = "MyHub: личный сайт, который собирается из ваших данных";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Same font setup as u/[username]/opengraph-image.tsx: woff files, one family per subset
const fontDir = join(process.cwd(), "node_modules/@fontsource/inter/files");
const SUBSETS = { latin: "Inter", cyrillic: "InterCyrillic" } as const;

export default async function Image() {
  const fonts = await Promise.all(
    Object.entries(SUBSETS).flatMap(([subset, name]) =>
      ([400, 700] as const).map(async (weight) => ({
        name,
        data: await readFile(join(fontDir, `inter-${subset}-${weight}-normal.woff`)),
        weight,
        style: "normal" as const,
      })),
    ),
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#f4f2ed",
          backgroundImage:
            "radial-gradient(circle at 8% 10%, rgba(255,90,44,0.55), transparent 42%), radial-gradient(circle at 95% 15%, rgba(61,90,254,0.4), transparent 40%), radial-gradient(circle at 45% 110%, rgba(205,242,74,0.7), transparent 45%)",
          fontFamily: Object.values(SUBSETS).join(", "),
          color: "#0e1015",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40, fontWeight: 700 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 64,
              height: 64,
              borderRadius: 18,
              background: "#0e1015",
              color: "#fff",
            }}
          >
            @
          </div>
          myhub
        </div>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, maxWidth: 940 }}>
          Личный сайт, который собирается из ваших данных
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "14px 26px",
              borderRadius: 999,
              background: "#0e1015",
              color: "#fff",
            }}
          >
            <div style={{ width: 14, height: 14, borderRadius: 999, background: "#cdf24a" }} />
            myhub.site/@имя
          </div>
          <span style={{ color: "rgba(14,16,21,0.6)" }}>Профиль, проекты, резюме в PDF</span>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
