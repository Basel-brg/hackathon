import type { ReactElement } from "react";

const INK = "#171717";
const IVORY = "#F8F7F4";

/**
 * SLAYY monogram: ivory "S" on a studio-ink tile, with a thin ivory
 * baseline echoing the hanging rail. `size` is the square edge in px.
 */
export function IconMark({ size, rounded }: { size: number; rounded: boolean }): ReactElement {
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: INK,
        borderRadius: rounded ? size * 0.22 : 0,
      }}
    >
      <div
        style={{
          display: "flex",
          color: IVORY,
          fontSize: size * 0.72,
          fontFamily: "Inter",
          fontWeight: 600,
          lineHeight: 1,
          letterSpacing: -size * 0.02,
          marginTop: -size * 0.06,
        }}
      >
        S
      </div>
      <div
        style={{
          display: "flex",
          width: size * 0.46,
          height: Math.max(2, Math.round(size * 0.05)),
          background: IVORY,
          borderRadius: size,
          marginTop: size * 0.02,
        }}
      />
    </div>
  );
}

/** Inter SemiBold (SIL OFL 1.1) for the monogram, loaded at build time. */
export async function loadIconFont(): Promise<{ name: string; data: ArrayBuffer; weight: 600; style: "normal" }> {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const buf = await readFile(join(process.cwd(), "src/app/_brand/Inter-SemiBold.woff"));
  const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return { name: "Inter", data, weight: 600, style: "normal" };
}
