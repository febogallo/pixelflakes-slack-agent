// SPEC 2.3 Memories: 1080x1350 PNG share card drawn on a canvas, shared via Web Share API or downloaded.
export const CARD_W = 1080;
export const CARD_H = 1350;

/** Greedy word wrap. `measure` returns the pixel width of a string. */
export function wrapLines(measure: (s: string) => number, text: string, maxWidth: number, maxLines = Infinity): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next) <= maxWidth || !cur) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].replace(/[\s.,;:!?-]*$/, "") + "…";
    return kept;
  }
  return lines;
}

export interface ShareCardInput {
  title: string;
  body: string;
  dateLabel: string;
  cover: Blob | null;
  badge: string; // short label, e.g. "Milestone" / "Chapter"
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function loadBitmap(blob: Blob): Promise<{ src: CanvasImageSource; w: number; h: number; close: () => void } | null> {
  try {
    const bmp = await createImageBitmap(blob);
    return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
  } catch {
    return null;
  }
}

/** Little Moss badge: fuzzy green ball, two eyes, sprout. Original art, drawn with canvas primitives. */
function drawMoss(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, "#a6c978");
  g.addColorStop(0.6, "#7fa650");
  g.addColorStop(1, "#5e8a3c");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1b1f1d";
  for (const dx of [-0.34, 0.34]) {
    ctx.beginPath();
    ctx.arc(cx + dx * r, cy + 0.05 * r, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#1b1f1d";
  ctx.lineWidth = r * 0.07;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.22, r * 0.18, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = "#3f7a48";
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy - r * 1.25);
  ctx.stroke();
  ctx.fillStyle = "#4f8a4a";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * r * 0.22, cy - r * 1.3, r * 0.22, r * 0.11, s * -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export async function renderShareCard(input: ShareCardInput): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, "#1f4d3a");
  bg.addColorStop(1, "#143528");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // photo frame
  const px = 60, py = 60, pw = CARD_W - 120, ph = 700;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 44);
  ctx.clip();
  const bmp = input.cover ? await loadBitmap(input.cover) : null;
  if (bmp) {
    const k = Math.max(pw / bmp.w, ph / bmp.h);
    const dw = bmp.w * k, dh = bmp.h * k;
    ctx.drawImage(bmp.src, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    bmp.close();
  } else {
    const pg = ctx.createLinearGradient(px, py, px + pw, py + ph);
    pg.addColorStop(0, "#dde7df");
    pg.addColorStop(1, "#a6c978");
    ctx.fillStyle = pg;
    ctx.fillRect(px, py, pw, ph);
    drawMoss(ctx, CARD_W / 2, py + ph / 2 + 40, 190);
  }
  ctx.restore();

  // badge pill over the photo
  ctx.font = "800 34px Nunito, system-ui, sans-serif";
  const bw = ctx.measureText(input.badge).width + 56;
  ctx.fillStyle = "#d9774b";
  roundRect(ctx, px + 28, py + 28, bw, 64, 32);
  ctx.fill();
  ctx.fillStyle = "#1b1f1d";
  ctx.textBaseline = "middle";
  ctx.fillText(input.badge, px + 56, py + 61);

  // title + body
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f6f3ea";
  ctx.font = "800 68px Nunito, system-ui, sans-serif";
  const titleLines = wrapLines((s) => ctx.measureText(s).width, input.title, pw, 2);
  let y = py + ph + 100;
  for (const l of titleLines) {
    ctx.fillText(l, px, y);
    y += 78;
  }
  ctx.fillStyle = "#dde7df";
  ctx.font = "600 38px Nunito, system-ui, sans-serif";
  const bodyLines = wrapLines((s) => ctx.measureText(s).width, input.body, pw, titleLines.length > 1 ? 3 : 4);
  y += 8;
  for (const l of bodyLines) {
    ctx.fillText(l, px, y);
    y += 52;
  }

  // footer
  ctx.fillStyle = "#a6c978";
  ctx.font = "700 34px Nunito, system-ui, sans-serif";
  ctx.fillText(input.dateLabel, px, CARD_H - 76);
  drawMoss(ctx, CARD_W - 250, CARD_H - 100, 34);
  ctx.fillStyle = "#f6f3ea";
  ctx.font = "800 46px Nunito, system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("Verdia", CARD_W - 60, CARD_H - 76);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image"))), "image/png"),
  );
}

export type ShareOutcome = "shared" | "downloaded" | "cancelled";

/** Web Share API with the PNG as a file when supported, otherwise a normal download. */
export async function shareOrDownload(blob: Blob, filename: string, title: string, text: string): Promise<ShareOutcome> {
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (typeof nav.share === "function" && typeof nav.canShare === "function" && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title, text });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // fall through to download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "downloaded";
}
