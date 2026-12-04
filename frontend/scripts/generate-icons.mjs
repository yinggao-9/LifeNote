// Generates the PWA icon PNGs (black rounded square + white checkmark).
// Zero dependencies: writes raw PNG chunks with node's zlib.
// Run: node scripts/generate-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');

// ---- PNG encoding -------------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0; // filter: none
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- drawing ------------------------------------------------------------
const BG = [0x18, 0x18, 0x1b, 255]; // near black
const FG = [0xff, 0xff, 0xff, 255]; // white
const TRANSPARENT = [0, 0, 0, 0];

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Sample the icon at canvas coords x,y in 0..1.
// radius: corner radius of the background square (0 = sharp corners).
// safe: half-width of the box the checkmark is drawn in.
function sample(x, y, radius, safe) {
  // rounded rectangle background over the full canvas
  const dx = Math.max(Math.abs(x - 0.5) - (0.5 - radius), 0);
  const dy = Math.max(Math.abs(y - 0.5) - (0.5 - radius), 0);
  if (radius > 0 && Math.hypot(dx, dy) > radius) return TRANSPARENT;
  if (radius === 0 && (x < 0 || x > 1 || y < 0 || y > 1)) return TRANSPARENT;

  // map into the safe box, draw the checkmark in 0..1 coords there
  const u = (x - (0.5 - safe)) / (2 * safe);
  const v = (y - (0.5 - safe)) / (2 * safe);
  const stroke = 0.09;
  const d = Math.min(
    distToSegment(u, v, 0.22, 0.53, 0.42, 0.73),
    distToSegment(u, v, 0.42, 0.73, 0.79, 0.28)
  );
  return d <= stroke ? FG : BG;
}

function drawIcon(size, radius, safe) {
  const ss = 3; // supersampling for smooth edges
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0, 0];
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const c = sample((x + (sx + 0.5) / ss) / size, (y + (sy + 0.5) / ss) / size, radius, safe);
          acc[0] += c[0];
          acc[1] += c[1];
          acc[2] += c[2];
          acc[3] += c[3];
        }
      }
      const n = ss * ss;
      const i = (y * size + x) * 4;
      rgba[i] = Math.round(acc[0] / n);
      rgba[i + 1] = Math.round(acc[1] / n);
      rgba[i + 2] = Math.round(acc[2] / n);
      rgba[i + 3] = Math.round(acc[3] / n);
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync(OUT_DIR, { recursive: true });

const targets = [
  // name, size, corner radius, safe half-width for the check
  ['icon-192.png', 192, 0.18, 0.3],
  ['icon-512.png', 512, 0.18, 0.3],
  // maskable: sharp corners get masked by the launcher, keep art in safe zone
  ['icon-512-maskable.png', 512, 0.0, 0.26],
  // iOS home screen icon: full-bleed square (iOS rounds it itself)
  ['apple-touch-icon.png', 180, 0.0, 0.28],
];

for (const [name, size, radius, safe] of targets) {
  const png = drawIcon(size, radius, safe);
  writeFileSync(join(OUT_DIR, name), png);
  console.log(`wrote ${name} (${size}x${size}, ${png.length} bytes)`);
}
