// SPEC 0 "Images": downscale to <= 1568 px, JPEG 0.85, EXIF stripped via canvas re-encode, plus a 320 px thumb.
export interface ProcessedImage {
  blob: Blob;
  thumb: Blob;
  base64: string; // no "data:" prefix
  width: number;
  height: number;
}

export const MAX_EDGE = 1568;
export const THUMB_EDGE = 320;
export const JPEG_QUALITY = 0.85;
/** Reject absurd inputs before decoding (a huge file can exhaust memory on phones). */
export const MAX_INPUT_BYTES = 40 * 1024 * 1024;
/** Decoded pixel cap (~ 100 MP): beyond this, canvas allocation fails or the tab is killed. */
export const MAX_INPUT_PIXELS = 100_000_000;

export class ImageInputError extends Error {}

/** Cheap checks on the raw file, before any decoding. Throws ImageInputError. */
export function assertAcceptableImage(file: Blob): void {
  if (file.type && !file.type.startsWith("image/")) throw new ImageInputError("Not an image");
  if (file.size === 0) throw new ImageInputError("Empty file");
  if (file.size > MAX_INPUT_BYTES) throw new ImageInputError("Image file is too large");
}

export function fitWithin(w: number, h: number, maxEdge: number): { width: number; height: number } {
  const longest = Math.max(w, h);
  if (longest <= maxEdge) return { width: w, height: h };
  const k = maxEdge / longest;
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if ("createImageBitmap" in window) {
    try {
      // imageOrientation "from-image" applies EXIF rotation before we drop the metadata
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall back to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => undefined };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image"))), "image/jpeg", quality),
  );
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const s = String(fr.result);
      resolve(s.slice(s.indexOf(",") + 1));
    };
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}

async function render(src: CanvasImageSource, w: number, h: number, edge: number, quality: number) {
  const { width, height } = fitWithin(w, h, edge);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#fff"; // JPEG has no alpha
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, width, height);
  return { blob: await toBlob(canvas, quality), width, height };
}

export async function processImage(file: Blob): Promise<ProcessedImage> {
  assertAcceptableImage(file);
  const d = await decode(file);
  try {
    if (!d.width || !d.height || d.width * d.height > MAX_INPUT_PIXELS) throw new ImageInputError("Image dimensions not supported");
    const main = await render(d.source, d.width, d.height, MAX_EDGE, JPEG_QUALITY);
    const thumb = await render(d.source, d.width, d.height, THUMB_EDGE, 0.8);
    return { blob: main.blob, thumb: thumb.blob, base64: await blobToBase64(main.blob), width: main.width, height: main.height };
  } finally {
    d.close();
  }
}

export function toImageInput(img: Pick<ProcessedImage, "base64">): { mediaType: "image/jpeg"; data: string } {
  return { mediaType: "image/jpeg", data: img.base64 };
}
