import { ImageResponse } from "next/og";
import { IconMark, loadIconFont } from "./_brand/icon-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS applies its own rounded mask, so the tile stays square.
export default async function AppleIcon() {
  const font = await loadIconFont();
  return new ImageResponse(<IconMark size={size.width} rounded={false} />, { ...size, fonts: [font] });
}
