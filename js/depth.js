// The depth model behind the 3D Wallpaper Engine (Depth Anything V2 Small, run on this computer),
// shared by the engine page and the automatic cut-out (autoCutOut) the new tab uses for any
// photo you add once the engine is installed.
import { note } from './quiet-errors.js';
import * as ort from '../vendor/ort/ort.wasm.min.mjs';
import { loadModelBytes } from './wallstore.js';

ort.env.wasm.wasmPaths = new URL('../vendor/ort/', import.meta.url).href;
ort.env.wasm.numThreads = 1; // extension pages aren't cross-origin isolated, so no worker threads

const errText = (e) => (e && (e.message || String(e))) || 'Unknown error';

export async function createSession() {
  const bytes = await loadModelBytes();
  let first;
  for (const level of ['all', 'basic', 'disabled']) {
    try {
      return await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: level });
    } catch (e) {
      note(`engine: session (${level}) failed, trying the next`, e);
      first = first || e;
    }
  }
  throw new Error('Starting the engine failed: ' + errText(first));
}

export async function estimateDepth(session, photo, side = 518) {
  // Depth Anything expects the short side ≈ 518 px, both sides multiples of 14.
  const w0 = photo.naturalWidth, h0 = photo.naturalHeight;
  const s = side / Math.min(w0, h0);
  const tw = Math.max(14, Math.round((w0 * s) / 14) * 14);
  const th = Math.max(14, Math.round((h0 * s) / 14) * 14);
  const c = document.createElement('canvas');
  c.width = tw; c.height = th;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(photo, 0, 0, tw, th);
  const px = g.getImageData(0, 0, tw, th).data;
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  const n = tw * th;
  const input = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    input[i] = (px[i * 4] / 255 - mean[0]) / std[0];
    input[n + i] = (px[i * 4 + 1] / 255 - mean[1]) / std[1];
    input[2 * n + i] = (px[i * 4 + 2] / 255 - mean[2]) / std[2];
  }
  const feeds = { [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, th, tw]) };
  const results = await session.run(feeds);
  const out = results[session.outputNames[0]] || Object.values(results)[0];
  const dims = out.dims, oh = dims[dims.length - 2], ow = dims[dims.length - 1];
  const d = out.data;

  // Relative inverse depth (bigger = nearer). Normalise with robust percentiles.
  const sorted = Float32Array.from(d).sort();
  const lo = sorted[Math.floor(sorted.length * 0.01)], hi = sorted[Math.floor(sorted.length * 0.995)];
  const span = hi - lo || 1;
  const dc = document.createElement('canvas');
  dc.width = ow; dc.height = oh;
  const dg = dc.getContext('2d');
  const im = dg.createImageData(ow, oh);
  for (let i = 0; i < ow * oh; i++) {
    const v = Math.max(0, Math.min(255, ((d[i] - lo) / span) * 255));
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v;
    im.data[i * 4 + 3] = 255;
  }
  dg.putImageData(im, 0, 0);
  return dc;
}

// Otsu's method on the depth histogram: a good first split between "far" and "near".
export function autoThreshold(dc) {
  const d = dc.getContext('2d').getImageData(0, 0, dc.width, dc.height).data;
  const hist = new Array(256).fill(0);
  for (let i = 0; i < d.length; i += 4) hist[d[i]]++;
  const total = d.length / 4;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, t = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue;
    const wF = total - wB; if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; t = i; }
  }
  return Math.min(0.95, Math.max(0.05, t / 255));
}


/* ---------------- automatic cut-out ---------------- */

let shared = null; // one model session per page, started on first use
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const toBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));
function decode(blob) {
  return new Promise((resolve, reject) => {
    const u = URL.createObjectURL(blob);
    const i = new Image();
    i.onload = () => { URL.revokeObjectURL(u); resolve(i); };
    i.onerror = () => { URL.revokeObjectURL(u); reject(new Error('decode')); };
    i.src = u;
  });
}

/**
 * Where the clock goes: % of the picture's height for the top of the date + clock, so the
 * foreground's top edge (in the middle of the picture) covers the foot of the digits.
 * ponytail: fixed proportions of the Glass clock at Size 100%; a different size or the Classic
 * clock still lands close, and Clock → Position fine-tunes it.
 */
function clockTopFor(alpha, w, h) {
  const x0 = Math.round(w * 0.2), x1 = Math.round(w * 0.8);
  for (let y = 0; y < h; y++) {
    let on = 0;
    for (let x = x0; x < x1; x++) if (alpha[y * w + x] > 0.5) on++;
    if (on / (x1 - x0) > 0.12) {
      const horizon = y / h;
      if (horizon > 0.92) return null;          // no real foreground: nothing to hide behind
      return Math.round(Math.min(30, Math.max(3, (horizon - 0.25) * 100)) * 2) / 2;
    }
  }
  return null;
}

/**
 * Photo (Blob) → { fg: Blob | null, clockTop }: the foreground layer drawn over the clock, as the
 * engine would make it with its automatic settings. fg is null when nothing stands in front.
 * Takes a few seconds the first time on a page (the model starts), then about a second.
 */
export async function autoCutOut(blob, { maxSide = 3840 } = {}) {
  const photo = await decode(blob);
  shared ||= createSession().catch((e) => { shared = null; throw e; });
  const session = await shared;
  let depth;
  for (const side of [518, 392, 266]) {
    try { depth = await estimateDepth(session, photo, side); break; } catch (e) { note(`auto cut-out: depth at ${side}px failed`, e); }
  }
  if (!depth) throw new Error('Finding depth failed');
  const t = autoThreshold(depth) * 255, band = (0.004 + 0.2 * 0.12) * 255;

  // Foreground at the depth map's size: decides the clock's place.
  const dw = depth.width, dh = depth.height;
  const dpx = depth.getContext('2d').getImageData(0, 0, dw, dh).data;
  const small = new Float32Array(dw * dh);
  for (let i = 0; i < dw * dh; i++) small[i] = smooth(t - band, t + band, dpx[i * 4]);
  const clockTop = clockTopFor(small, dw, dh);
  if (clockTop == null) return { fg: null, clockTop: 14 };

  // Full-size layer: the photo with the background made clear.
  const k = Math.min(1, maxSide / Math.max(photo.naturalWidth, photo.naturalHeight));
  const W = Math.round(photo.naturalWidth * k), H = Math.round(photo.naturalHeight * k);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(photo, 0, 0, W, H);
  const im = g.getImageData(0, 0, W, H);
  const dc = document.createElement('canvas');
  dc.width = W; dc.height = H;
  const dg = dc.getContext('2d', { willReadFrequently: true });
  dg.imageSmoothingQuality = 'high';
  dg.drawImage(depth, 0, 0, W, H);
  const dep = dg.getImageData(0, 0, W, H).data;
  for (let i = 0; i < W * H; i++) im.data[i * 4 + 3] = Math.round(smooth(t - band, t + band, dep[i * 4]) * 255);
  g.putImageData(im, 0, 0);
  return { fg: await toBlob(c, 'image/webp', 0.9), clockTop };
}
