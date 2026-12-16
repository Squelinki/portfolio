import { badge, site } from '../content';
import { qrLinkedIn } from 'virtual:qr';
import { createWaves } from '../lib/waves';

/**
 * Artwork of the 3D badge, drawn on 2D canvases and used as textures:
 * front (photo, name, role), back (QR code to LinkedIn, "if found" note, programme),
 * the printed lanyard strap and the text of the holographic band.
 * Sizes are in canvas pixels; the badge texture is 1024 × 1536 (badge ratio 2:3).
 */

export const ART = { width: 1024, height: 1536 } as const;

/** The colours of my CV: navy, blue, periwinkle (ice) and coral. */
export const COLORS = {
  paper: '#ffffff',
  ink: '#0b1f45',
  night: '#06122c',
  muted: '#5b6175',
  blue: '#2a5fd6',
  blueDeep: '#1f4fc4',
  coral: '#ff4f6e',
  ice: '#a9c6ff',
  soft: '#a3abc2',
} as const;

/** The CV gradient, from blue to coral (deep version, readable on white). */
const GRADIENT = ['#2a5fd6', '#5b4cc4', '#c2457d', '#d63a5e'];

const DISPLAY = '"Rubik", "Noto Sans", system-ui, sans-serif';
const MONO = '"Badge Mono", ui-monospace, Menlo, Consolas, monospace';

/** Badge layout, shared with the 3D scene (in canvas pixels, from the top-left corner). */
export const LAYOUT = {
  /** Centre of the slot punched through the badge (the clip ring goes through it). */
  slotY: 112,
  slotW: 268,
  slotH: 58,
  /** Holographic band. */
  bandY: 1318,
  bandH: 108,
  bandInset: 56,
} as const;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tracking(ctx: CanvasRenderingContext2D, px: number) {
  // letterSpacing is supported by modern browsers; older ones simply ignore it.
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

/** Deterministic pseudo-random generator, so the barcode is identical on every load. */
function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function barcode(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seedText: string, color: string) {
  const rnd = seeded(seedText);
  ctx.fillStyle = color;
  let cx = x;
  while (cx < x + w) {
    const bar = 2 + Math.floor(rnd() * 4) * 2;
    const gap = 2 + Math.floor(rnd() * 3) * 2;
    if (cx + bar > x + w) break;
    ctx.fillRect(cx, y, bar, h);
    cx += bar + gap;
  }
}

function slotRing(ctx: CanvasRenderingContext2D, color: string) {
  const { slotY, slotW, slotH } = LAYOUT;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  roundRect(ctx, ART.width / 2 - slotW / 2 - 12, slotY - slotH / 2 - 12, slotW + 24, slotH + 24, (slotH + 24) / 2);
  ctx.stroke();
  ctx.restore();
}

/** Draws an image so it covers the box, like CSS object-fit: cover. */
function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

export function drawFront(canvas: HTMLCanvasElement, photo: HTMLImageElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: W, height: H } = ART;
  canvas.width = W;
  canvas.height = H;

  // Card stock.
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, W, H);

  // Header band: the navy banner of my CV, with its ribbons of light.
  const headerH = 360;
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, W, headerH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, headerH);
  ctx.clip();
  createWaves({ start: 0, strands: 12, particles: 46, step: 4, lineWidth: 2.4 }).draw(ctx, W, headerH, 7.5);
  ctx.restore();
  slotRing(ctx, 'rgba(255,255,255,0.85)');

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 30px ${MONO}`;
  tracking(ctx, 5);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(badge.number, 64, 236);
  ctx.textAlign = 'right';
  ctx.fillText(badge.city, W - 64, 236);
  tracking(ctx, 0);

  // Photo, overlapping the header.
  const pw = 500;
  const ph = 625;
  const px = (W - pw) / 2;
  const py = 262;
  ctx.save();
  ctx.shadowColor = 'rgba(10,20,60,0.28)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, px - 14, py - 14, pw + 28, ph + 28, 40);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 28);
  ctx.clip();
  drawCover(ctx, photo, px, py, pw, ph);
  ctx.restore();

  // Name.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 166px ${DISPLAY}`;
  tracking(ctx, -3);
  ctx.fillText(site.firstName.toUpperCase(), W / 2, 1052);
  // Last name in the CV gradient.
  const last = site.lastName.toUpperCase();
  const half = ctx.measureText(last).width / 2;
  const gradient = ctx.createLinearGradient(W / 2 - half, 0, W / 2 + half, 0);
  GRADIENT.forEach((color, index) => gradient.addColorStop(index / (GRADIENT.length - 1), color));
  ctx.fillStyle = gradient;
  ctx.fillText(last, W / 2, 1192);
  tracking(ctx, 0);

  ctx.fillStyle = COLORS.ink;
  ctx.font = `600 40px ${DISPLAY}`;
  ctx.fillText(site.role, W / 2, 1250);
  ctx.fillStyle = COLORS.muted;
  ctx.font = `700 28px ${MONO}`;
  tracking(ctx, 5);
  ctx.fillText(site.company.toUpperCase(), W / 2, 1294);
  tracking(ctx, 0);

  // Band placeholder (covered by the holographic layer in 3D).
  const { bandY, bandH, bandInset } = LAYOUT;
  ctx.fillStyle = '#e4ebff';
  roundRect(ctx, bandInset, bandY, W - bandInset * 2, bandH, 18);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 56px ${MONO}`;
  tracking(ctx, 10);
  ctx.fillText(badge.pass, W / 2, bandY + bandH / 2 + 20);
  tracking(ctx, 0);

  // Footer: barcode and LinkedIn.
  barcode(ctx, 64, 1452, 330, 50, site.linkedin, COLORS.ink);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.muted;
  ctx.font = `700 24px ${MONO}`;
  ctx.fillText(site.linkedinLabel, W - 64, 1488);
}

export function drawBack(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: W, height: H } = ART;
  canvas.width = W;
  canvas.height = H;

  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 20; y < H; y += 24) for (let x = 20; x < W; x += 24) ctx.fillRect(x, y, 3, 3);
  slotRing(ctx, 'rgba(255,255,255,0.35)');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.soft;
  ctx.font = `700 26px ${MONO}`;
  tracking(ctx, 5);
  ctx.fillText(badge.back.found, W / 2, 228);
  tracking(ctx, 0);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 88px ${DISPLAY}`;
  tracking(ctx, -1);
  ctx.fillText(site.name, W / 2, 318);
  tracking(ctx, 0);
  ctx.fillStyle = COLORS.ice;
  ctx.font = `700 27px ${MONO}`;
  ctx.fillText(site.email, W / 2, 372);

  // QR code (2-module quiet zone inside the white tile), as large as the card allows.
  const size = 664;
  const qx = (W - size) / 2;
  const qy = 424;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, qx, qy, size, size, 36);
  ctx.fill();
  const n = qrLinkedIn.length;
  const quiet = 2;
  const cell = size / (n + quiet * 2);
  ctx.fillStyle = COLORS.ink;
  for (let y = 0; y < n; y++) {
    const row = qrLinkedIn[y];
    for (let x = 0; x < n; x++) {
      if (row[x] === '1') ctx.fillRect(qx + (x + quiet) * cell, qy + (y + quiet) * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 36px ${MONO}`;
  tracking(ctx, 7);
  ctx.fillText(badge.back.scan, W / 2, 1150);
  tracking(ctx, 0);
  ctx.fillStyle = COLORS.soft;
  ctx.font = `700 24px ${MONO}`;
  ctx.fillText(site.linkedinLabel, W / 2, 1190);

  // Programme.
  const left = 120;
  const right = W - 120;
  let y = 1262;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ice;
  ctx.font = `700 24px ${MONO}`;
  tracking(ctx, 5);
  ctx.fillText(badge.back.programme, left, y);
  tracking(ctx, 0);
  y += 22;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(left, y, right - left, 2);
  for (const { time, label } of badge.back.slots) {
    y += 44;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 26px ${MONO}`;
    ctx.fillText(time, left, y);
    ctx.fillStyle = '#d5dbea';
    ctx.font = `500 30px ${DISPLAY}`;
    ctx.textAlign = 'right';
    ctx.fillText(label, right, y);
  }
}

/** Printed lanyard strap, repeated along its length (texture runs vertically). */
export function drawStrap(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = 256;
  const H = 2048;
  canvas.width = W;
  canvas.height = H;
  const strap = ctx.createLinearGradient(0, 0, 0, H);
  ['#2a5fd6', '#5b4cc4', '#e23d62', '#5b4cc4', '#2a5fd6'].forEach((color, index, all) => strap.addColorStop(index / (all.length - 1), color));
  ctx.fillStyle = strap;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(14, 0, 5, H);
  ctx.fillRect(W - 19, 0, 5, H);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, 8, H);
  ctx.fillRect(W - 8, 0, 8, H);

  ctx.save();
  ctx.translate(W / 2, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 100px ${DISPLAY}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  tracking(ctx, 0);
  const phrase = `${site.name.toUpperCase()}  ✦  ${badge.pass}  ✦  `;
  const step = ctx.measureText(phrase).width;
  // Exactly fill the strip length so the texture repeats seamlessly.
  const count = Math.max(1, Math.round(H / step));
  const scale = H / (step * count);
  ctx.scale(scale, 1);
  for (let i = 0; i < count; i++) ctx.fillText(phrase, i * step, 4);
  ctx.restore();
}

/** Text of the holographic band: white on transparent, read as a mask by the shader. */
export function drawHoloText(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = 1024;
  const H = 128;
  canvas.width = W;
  canvas.height = H;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 64px ${MONO}`;
  tracking(ctx, 12);
  ctx.fillText(`✦ ${badge.pass} ✦`, W / 2, H / 2 + 4);
}

/** Waits for the fonts used on the canvases (with a time limit, so the badge never waits forever). */
export async function loadArtFonts(timeout = 2500) {
  if (!('fonts' in document)) return;
  const wanted = [`700 166px ${DISPLAY}`, `400 30px ${DISPLAY}`, `700 30px ${MONO}`];
  await Promise.race([
    Promise.all(wanted.map((font) => document.fonts.load(font).catch(() => undefined))),
    new Promise((resolve) => setTimeout(resolve, timeout)),
  ]);
}
