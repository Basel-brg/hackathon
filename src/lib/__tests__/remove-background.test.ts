import { describe, expect, it } from "vitest";
import { removeStudioBackgroundPixels } from "../remove-background";

function makeRgbaGrid(
  width: number,
  height: number,
  fill: [number, number, number, number],
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return data;
}

function setPixel(
  data: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  rgba: [number, number, number, number],
): void {
  const idx = (y * width + x) * 4;
  data[idx] = rgba[0];
  data[idx + 1] = rgba[1];
  data[idx + 2] = rgba[2];
  data[idx + 3] = rgba[3];
}

function getAlpha(data: Uint8ClampedArray, width: number, x: number, y: number): number {
  return data[(y * width + x) * 4 + 3] ?? -1;
}

describe("removeStudioBackgroundPixels", () => {
  it("removes outer studio ivory background while preserving dark garment and interior white detail", () => {
    const w = 12;
    const h = 12;
    // Ivory studio backdrop #F8F7F4
    const img = makeRgbaGrid(w, h, [248, 247, 244, 255]);

    // Dark garment square from (3,4) to (8,9)
    for (let y = 4; y <= 9; y += 1) {
      for (let x = 3; x <= 8; x += 1) {
        setPixel(img, w, x, y, [40, 44, 48, 255]);
      }
    }
    // White/ivory logo pixel completely inside the garment at (6,7)
    setPixel(img, w, 6, 7, [248, 247, 244, 255]);

    const result = removeStudioBackgroundPixels(img, w, h);

    // Outer background corner becomes fully transparent
    expect(getAlpha(result, w, 0, 0)).toBe(0);
    expect(getAlpha(result, w, 11, 11)).toBe(0);
    // Dark garment stays opaque
    expect(getAlpha(result, w, 4, 5)).toBe(255);
    // Enclosed white detail inside garment stays opaque (not punched out by flood-fill)
    expect(getAlpha(result, w, 6, 7)).toBe(255);
  });

  it("leaves already-transparent PNG cutouts untouched", () => {
    const w = 8;
    const h = 8;
    const img = makeRgbaGrid(w, h, [0, 0, 0, 0]);
    setPixel(img, w, 4, 4, [250, 250, 250, 255]);

    const result = removeStudioBackgroundPixels(img, w, h);
    expect(getAlpha(result, w, 4, 4)).toBe(255);
  });
});
