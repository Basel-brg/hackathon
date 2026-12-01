export interface BackgroundRemovalOptions {
  /** Euclidean RGB distance within which border-connected pixels become fully transparent. */
  tolerance?: number;
  /** Additional RGB distance band for smooth anti-aliased alpha feathering. */
  feather?: number;
  /** Maximum width or height in pixels when exporting transparent PNG. */
  maxDimension?: number;
}

const DEFAULT_TOLERANCE = 38;
const DEFAULT_FEATHER = 22;
const DEFAULT_MAX_DIMENSION = 1600;

function median(values: number[]): number {
  if (values.length === 0) return 255;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 255;
}

function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Removes a uniform studio background using border-connected BFS flood-fill
 * with smooth edge alpha feathering. Preserves interior white/light garment
 * details and skips images that already have transparent borders.
 */
export function removeStudioBackgroundPixels(
  input: Uint8ClampedArray,
  width: number,
  height: number,
  options: BackgroundRemovalOptions = {},
): Uint8ClampedArray {
  const output = new Uint8ClampedArray(input);
  if (width <= 0 || height <= 0 || input.length < width * height * 4) {
    return output;
  }

  const tolerance = options.tolerance ?? DEFAULT_TOLERANCE;
  const feather = options.feather ?? DEFAULT_FEATHER;
  const maxDist = tolerance + feather;

  // Sample border pixels to detect already-transparent PNGs and estimate studio background RGB.
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  let borderCount = 0;
  let transparentBorderCount = 0;

  const sampleBorderPixel = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    const a = input[idx + 3] ?? 255;
    borderCount += 1;
    if (a < 200) {
      transparentBorderCount += 1;
      return;
    }
    rs.push(input[idx] ?? 255);
    gs.push(input[idx + 1] ?? 255);
    bs.push(input[idx + 2] ?? 255);
  };

  for (let x = 0; x < width; x += 1) {
    sampleBorderPixel(x, 0);
    if (height > 1) sampleBorderPixel(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    sampleBorderPixel(0, y);
    if (width > 1) sampleBorderPixel(width - 1, y);
  }

  // Already a transparent cutout PNG — leave untouched.
  if (borderCount > 0 && transparentBorderCount / borderCount > 0.05) {
    return output;
  }

  const bgR = median(rs);
  const bgG = median(gs);
  const bgB = median(bs);

  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const enqueueIfBackground = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const pos = y * width + x;
    if (visited[pos] === 1) return;

    const idx = pos * 4;
    const dist = colorDistance(
      input[idx] ?? 0,
      input[idx + 1] ?? 0,
      input[idx + 2] ?? 0,
      bgR,
      bgG,
      bgB,
    );

    if (dist <= maxDist) {
      visited[pos] = 1;
      if (dist <= tolerance) {
        output[idx + 3] = 0;
        queue[tail] = pos;
        tail += 1;
      } else {
        // Smooth anti-aliased edge feathering without traversing into the garment.
        const ratio = (dist - tolerance) / Math.max(1, feather);
        const origAlpha = output[idx + 3] ?? 255;
        output[idx + 3] = Math.round(origAlpha * ratio);
      }
    }
  };

  // Seed BFS from all 4 outer edges.
  for (let x = 0; x < width; x += 1) {
    enqueueIfBackground(x, 0);
    if (height > 1) enqueueIfBackground(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    enqueueIfBackground(0, y);
    if (width > 1) enqueueIfBackground(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head] ?? 0;
    head += 1;
    const x = pos % width;
    const y = (pos - x) / width;

    enqueueIfBackground(x + 1, y);
    enqueueIfBackground(x - 1, y);
    enqueueIfBackground(x, y + 1);
    enqueueIfBackground(x, y - 1);
  }

  // Secondary pass for enclosed hanger-hook / hanger-triangle pockets in the top 25% of the image.
  const topBandLimit = Math.floor(height * 0.25);
  const tightTolerance = tolerance * 0.8;
  for (let y = 1; y < topBandLimit; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const pos = y * width + x;
      if (visited[pos] === 1) continue;
      const idx = pos * 4;
      const dist = colorDistance(
        input[idx] ?? 0,
        input[idx + 1] ?? 0,
        input[idx + 2] ?? 0,
        bgR,
        bgG,
        bgB,
      );
      if (dist <= tightTolerance) {
        output[idx + 3] = 0;
      }
    }
  }

  return output;
}

function toPngFileName(originalName: string): string {
  const withoutExt = originalName.replace(/\.[^.]+$/, "");
  const cleanBase = withoutExt.trim().length > 0 ? withoutExt.trim() : "product";
  return `${cleanBase}-cutout.png`;
}

/**
 * Browser-side automatic background removal: converts a studio product image
 * into a transparent PNG File ready for Firebase Storage upload.
 */
export async function removeStudioBackgroundFile(
  file: File,
  options: BackgroundRemovalOptions = {},
): Promise<File> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return file;
  }

  const maxDim = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image for background removal."));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx === null) {
      return file;
    }

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const processed = removeStudioBackgroundPixels(imageData.data, width, height, options);
    imageData.data.set(processed);
    ctx.putImageData(imageData, 0, 0);

    // Auto-trim empty transparent margins so hanger hooks always align at the exact same top offset.
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < height; y += 1) {
      const rowOffset = y * width * 4;
      for (let x = 0; x < width; x += 1) {
        if ((processed[rowOffset + x * 4 + 3] ?? 0) > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    let exportCanvas = canvas;
    if (maxX > minX && maxY > minY) {
      const padTop = 6;
      const padBottom = 16;
      const padSide = 16;
      const cropX = Math.max(0, minX - padSide);
      const cropY = Math.max(0, minY - padTop);
      const cropW = Math.min(width - cropX, maxX - minX + 1 + padSide * 2);
      const cropH = Math.min(height - cropY, maxY - minY + 1 + padTop + padBottom);

      const trimmedCanvas = document.createElement("canvas");
      trimmedCanvas.width = cropW;
      trimmedCanvas.height = cropH;
      const trimCtx = trimmedCanvas.getContext("2d");
      if (trimCtx !== null) {
        trimCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
        exportCanvas = trimmedCanvas;
      }
    }

    const blob = await new Promise<Blob | null>((resolve) => {
      exportCanvas.toBlob((result) => resolve(result), "image/png");
    });

    if (blob === null) {
      return file;
    }

    return new File([blob], toPngFileName(file.name), {
      type: "image/png",
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
