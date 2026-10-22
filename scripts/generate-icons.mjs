#!/usr/bin/env node
/**
 * Generate BlackVant favicons & PWA icons from the master dragon mark.
 *
 * Output is a perfect circular icon: transparent outside the circle, deep
 * brand black (#07070A) inside, with the gold mark centred and clipped.
 *
 * Usage: npm run icons
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const SOURCE = path.join(PUBLIC_DIR, 'branding', 'logo-mark.png');
const SURFACE = '#07070A';
/** Render at 1024 and downscale once per target for crisp anti-aliasing. */
const MASTER = 1024;

const TARGETS = [
  { file: 'favicon-16x16.png', size: 16 },
  { file: 'favicon-32x32.png', size: 32 },
  { file: 'favicon-48x48.png', size: 48 },
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
];

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/** Find the opaque bounds so the mark is centred rather than the raw canvas. */
async function measureOpaqueBounds(file) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0 || maxY < 0) throw new Error(`No opaque pixels found in ${file}`);

  return {
    width: info.width,
    height: info.height,
    left: minX,
    top: minY,
    sourceWidth: maxX - minX + 1,
    sourceHeight: maxY - minY + 1,
  };
}

/** Build a multi-resolution ICO containing PNG payloads (Vista+ / all browsers). */
function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(entries.length, 4);

  let offset = 6 + entries.length * 16;
  const directory = [];

  for (const { size, png } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette colours
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    directory.push(entry);
  }

  return Buffer.concat([header, ...directory, ...entries.map((entry) => entry.png)]);
}

async function main() {
  const bounds = await measureOpaqueBounds(SOURCE);
  const side = Math.max(bounds.sourceWidth, bounds.sourceHeight);

  if (side > Math.min(bounds.width, bounds.height)) {
    throw new Error(`Source ${SOURCE} is too tight for a square crop.`);
  }

  const centreX = bounds.left + bounds.sourceWidth / 2;
  const centreY = bounds.top + bounds.sourceHeight / 2;
  const left = clamp(Math.round(centreX - side / 2), 0, bounds.width - side);
  const top = clamp(Math.round(centreY - side / 2), 0, bounds.height - side);

  const mark = await sharp(SOURCE)
    .extract({ left, top, width: side, height: side })
    .resize(MASTER, MASTER, { fit: 'fill', kernel: 'lanczos3' })
    .png()
    .toBuffer();

  const radius = MASTER / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${MASTER}" height="${MASTER}" viewBox="0 0 ${MASTER} ${MASTER}">
  <defs>
    <clipPath id="sphere"><circle cx="${radius}" cy="${radius}" r="${radius}"/></clipPath>
  </defs>
  <g clip-path="url(#sphere)">
    <rect width="${MASTER}" height="${MASTER}" fill="${SURFACE}"/>
    <image href="data:image/png;base64,${mark.toString('base64')}" width="${MASTER}" height="${MASTER}" preserveAspectRatio="xMidYMid slice"/>
  </g>
</svg>`;

  const master = await sharp(Buffer.from(svg)).png().toBuffer();

  await mkdir(PUBLIC_DIR, { recursive: true });

  const generated = new Map();
  for (const target of TARGETS) {
    const png = await sharp(master)
      .resize(target.size, target.size, { kernel: 'lanczos3', fit: 'fill' })
      .png({ compressionLevel: 9 })
      .toBuffer();

    await writeFile(path.join(PUBLIC_DIR, target.file), png);
    generated.set(target.size, png);
    console.log(`✓ ${target.file} (${target.size}×${target.size})`);
  }

  const ico = buildIco(
    [16, 32, 48].map((size) => ({ size, png: generated.get(size) })),
  );
  await writeFile(path.join(PUBLIC_DIR, 'favicon.ico'), ico);
  console.log('✓ favicon.ico (16/32/48)');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
