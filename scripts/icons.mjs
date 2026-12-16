// Exports every icon and the social image from assets/logo.svg.
// Run with `npm run icons`. Text in the social image is converted to paths
// with opentype.js, so the output doesn't depend on installed fonts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import opentype from "opentype.js";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const PAPER = "#F6F5F1";
const INK = "#141414";
const INK_2 = "#5E5E5B";
const LINE = "#E4E2DC";
const SIGNAL = "#FF5A1F";
const SIGNAL_INK = "#C2410C";

const source = readFileSync("assets/logo.svg", "utf8");
const inner = source
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/^[\s\S]*?<svg[^>]*>/, "")
  .replace(/<\/svg>\s*$/, "")
  .trim();

// The mark's visual centre in the 512 grid (circle plus dot).
const CENTRE = { x: 260, y: 255 };

/** The mark at `scale` of the 512 canvas, centred, on an optional background. */
function markSvg({ size, scale = 1, background = null, idSuffix = "" }) {
  const body = inner.replaceAll('id="notch"', `id="notch${idSuffix}"`).replaceAll("url(#notch)", `url(#notch${idSuffix})`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
${background ? `<rect width="512" height="512" fill="${background}"/>` : ""}
<g transform="translate(256 256) scale(${scale}) translate(${-CENTRE.x} ${-CENTRE.y})">${body}</g>
</svg>`;
}

async function png(svg, path) {
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path);
  console.log(`  ${path}`);
}

async function pngBuffer(svg) {
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}

/** ICO with PNG entries (supported by every current browser). */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, at);
    header.writeUInt8(size >= 256 ? 0 : size, at + 1);
    header.writeUInt8(0, at + 2);
    header.writeUInt8(0, at + 3);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

function loadFont(file) {
  const buffer = readFileSync(require.resolve(file));
  return opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
}

/** Path data for a line of text, with tracking in em units (-0.02 = the headings' letter spacing). */
function textPath(font, text, x, y, size, tracking = 0) {
  const scale = size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(text);
  let cursor = x;
  let d = "";
  glyphs.forEach((glyph, i) => {
    d += glyph.getPath(cursor, y, size).toPathData(2);
    cursor += glyph.advanceWidth * scale + tracking * size;
    if (i < glyphs.length - 1) cursor += font.getKerningValue(glyph, glyphs[i + 1]) * scale;
  });
  return { d, width: cursor - x };
}

async function socialImage(path) {
  const serif = loadFont("@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff");
  const sans = loadFont("@fontsource/instrument-sans/files/instrument-sans-latin-400-normal.woff");
  const sansMedium = loadFont("@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff");

  const W = 1200;
  const H = 630;
  const left = 88;
  const title = textPath(serif, "Super To-Do", left, 330, 116, -0.02);
  const line1 = textPath(sans, "A calm to-do list for your phone.", left, 404, 34);
  const line2 = textPath(sans, "It reminds you on time.", left, 450, 34);

  // A few rows drawn the way the app draws them.
  const rowsX = 720;
  const rowW = 400;
  const rows = [
    { title: "Call the dentist", meta: "Due 11:00", tone: "due", dot: true },
    { title: "Finish the report draft", meta: "Due 16:00 · 2/5 steps", tone: "plain" },
    { title: "Book train tickets", meta: "Tomorrow", tone: "plain" },
    { title: "Morning run", meta: "Done 07:40", tone: "done" },
  ];
  let rowsSvg = "";
  rows.forEach((row, i) => {
    const top = 150 + i * 86;
    const cy = top + 34;
    const done = row.tone === "done";
    const ring = row.tone === "due" ? SIGNAL_INK : INK_2;
    rowsSvg += `<line x1="${rowsX}" y1="${top}" x2="${rowsX + rowW}" y2="${top}" stroke="${LINE}" stroke-width="2"/>`;
    if (done) {
      rowsSvg += `<circle cx="${rowsX + 16}" cy="${cy}" r="15" fill="${INK}"/>`;
      rowsSvg += `<path d="M${rowsX + 9} ${cy + 1}l5 5 10-11" fill="none" stroke="${PAPER}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else {
      rowsSvg += `<circle cx="${rowsX + 16}" cy="${cy}" r="14" fill="none" stroke="${ring}" stroke-width="2.2"/>`;
    }
    const t = textPath(sans, row.title, rowsX + 52, cy + 2, 26);
    rowsSvg += `<path d="${t.d}" fill="${done ? INK_2 : INK}"/>`;
    if (done) rowsSvg += `<line x1="${rowsX + 52}" y1="${cy - 7}" x2="${rowsX + 52 + t.width}" y2="${cy - 7}" stroke="${INK_2}" stroke-width="2"/>`;
    const m = textPath(row.tone === "due" ? sansMedium : sans, row.meta, rowsX + 52, cy + 32, 19);
    rowsSvg += `<path d="${m.d}" fill="${row.tone === "due" ? SIGNAL_INK : INK_2}"/>`;
    if (row.dot) rowsSvg += `<circle cx="${rowsX + rowW - 6}" cy="${cy - 8}" r="6" fill="${SIGNAL}"/>`;
  });
  rowsSvg += `<line x1="${rowsX}" y1="${150 + rows.length * 86}" x2="${rowsX + rowW}" y2="${150 + rows.length * 86}" stroke="${LINE}" stroke-width="2"/>`;

  const mark = inner.replaceAll('id="notch"', 'id="notch-og"').replaceAll("url(#notch)", "url(#notch-og)");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${PAPER}"/>
<g transform="translate(${left - 6} 92) scale(0.21)">${mark}</g>
<path d="${title.d}" fill="${INK}"/>
<path d="${line1.d}" fill="${INK_2}"/>
<path d="${line2.d}" fill="${INK_2}"/>
<rect x="${left}" y="520" width="240" height="4" fill="${LINE}"/>
<rect x="${left}" y="520" width="150" height="4" fill="${SIGNAL}"/>
${rowsSvg}
</svg>`;
  await png(svg, path);
}

/** White silhouette for the Android status bar. Android only reads the alpha channel. */
function badgeSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<defs><mask id="badge"><rect width="512" height="512" fill="#fff"/>
<path d="M170 280l46 46 92-100" fill="none" stroke="#000" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="372" cy="146" r="78" fill="#000"/></mask></defs>
<g transform="translate(256 256) scale(0.98) translate(${-CENTRE.x} ${-CENTRE.y})">
<circle cx="236" cy="276" r="148" fill="#fff" mask="url(#badge)"/>
<circle cx="372" cy="146" r="60" fill="#fff"/></g></svg>`;
}

/** SVG favicon that switches to light marks on dark browser chrome. */
function faviconSvg() {
  const body = inner.replace(
    "<defs>",
    `<style>@media (prefers-color-scheme: dark){.disc{fill:#EDECE8}.check{stroke:#0E0E0D}.dot{fill:#FF6A33}}</style><defs>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="translate(256 256) scale(1.04) translate(${-CENTRE.x} ${-CENTRE.y})">${body}</g></svg>\n`;
}

mkdirSync("public/icons", { recursive: true });
console.log("Exporting icons from assets/logo.svg");

writeFileSync("src/app/icon.svg", faviconSvg());
console.log("  src/app/icon.svg");

const icoSizes = [16, 32, 48];
const icoImages = await Promise.all(
  icoSizes.map(async (size) => ({ size, data: await pngBuffer(markSvg({ size, scale: 1.04, idSuffix: `-ico${size}` })) })),
);
writeFileSync("src/app/favicon.ico", ico(icoImages));
console.log("  src/app/favicon.ico (16, 32, 48)");

await png(markSvg({ size: 192, scale: 0.86, background: PAPER }), "public/icons/icon-192.png");
await png(markSvg({ size: 512, scale: 0.86, background: PAPER }), "public/icons/icon-512.png");
// Maskable: the mark stays inside the 80% safe circle whatever shape the launcher cuts.
await png(markSvg({ size: 512, scale: 0.7, background: PAPER }), "public/icons/maskable-512.png");
// iOS rounds the corners itself and fills transparency with black, so no transparency here.
await png(markSvg({ size: 180, scale: 0.76, background: PAPER }), "src/app/apple-icon.png");
await png(badgeSvg(96), "public/icons/badge-96.png");

await socialImage("src/app/opengraph-image.png");
await sharp("src/app/opengraph-image.png").toFile("src/app/twitter-image.png");
console.log("  src/app/twitter-image.png");
const alt = "Super To-Do: a calm to-do list for your phone that reminds you on time.\n";
writeFileSync("src/app/opengraph-image.alt.txt", alt);
writeFileSync("src/app/twitter-image.alt.txt", alt);
console.log("Done.");
