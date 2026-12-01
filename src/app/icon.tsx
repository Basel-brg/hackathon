import { ImageResponse } from "next/og";
import { IconMark, loadIconFont } from "./_brand/icon-mark";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon() {
  const font = await loadIconFont();
  return new ImageResponse(<IconMark size={size.width} rounded />, { ...size, fonts: [font] });
}
