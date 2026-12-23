// Exports every icon, the social image, and the README banners from the
// Dayline mark (assets/logo.svg). Run with `npm run icons`. Text is turned
// into paths with opentype.js, so the output doesn't depend on installed fonts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import opentype from "opentype.js";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const PAPER = "#FBFAF7";
const SURFACE = "#FFFFFF";
const INK = "#141414";
const INK_2 = "#5E5E5B";
const LINE = "#EBE9E3";
const SIGNAL = "#FF5A1F";
const SIGNAL_INK = "#C2410C";
const DARK = { paper: "#0E0E0D", surface: "#161615", ink: "#EDECE8", ink2: "#A3A29D", line: "#262624", signal: "#FF6A33" };

// The eyes inside the D, as in src/components/logo.tsx (EYES).
const EYE = { left: 248, right: 302, y: 230, width: 34, height: 72 };

/** The two eyes, as rects or with a class instead of a fill. */
function eyes(fill, attrs = "") {
  return [EYE.left, EYE.right]
    .map(
      (x) =>
        `<rect ${attrs} x="${x - EYE.width / 2}" y="${EYE.y - EYE.height / 2}" width="${EYE.width}" height="${EYE.height}" rx="${EYE.width / 2}"${fill ? ` fill="${fill}"` : ""}/>`,
    )
    .join("");
}

/** The glyph without its tile, on the 512 grid. `ring` is the tile color around the dot. */
function glyph({ bowl = PAPER, stem = SIGNAL, ring = INK } = {}) {
  return `<path d="M196 136H244A120 120 0 0 1 244 376H196" fill="none" stroke="${bowl}" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M196 136V376" fill="none" stroke="${stem}" stroke-width="40" stroke-linecap="round"/>
<circle cx="364" cy="256" r="58" fill="${stem}" opacity="0.22"/>
<circle cx="364" cy="256" r="34" fill="${stem}" stroke="${ring}" stroke-width="14"/>
${eyes(bowl)}`;
}

// The glyph's visual centre (stem plus dot), so it sits centred in a tile.
const CENTRE = { x: 284, y: 256 };

function tileSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<rect width="512" height="512" rx="116" fill="${INK}"/>
<g transform="translate(256 256) scale(0.92) translate(${-CENTRE.x} ${-CENTRE.y})">${glyph()}</g></svg>`;
}

/** Full-bleed square for maskable and Apple icons: the system rounds the corners. */
function squareSvg(size, scale) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<rect width="512" height="512" fill="${INK}"/>
<g transform="translate(256 256) scale(${scale}) translate(${-CENTRE.x} ${-CENTRE.y})">${glyph()}</g></svg>`;
}

/** White silhouette for the Android status bar. Android only reads the alpha channel. */
function badgeSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<g transform="translate(256 256) scale(1.1) translate(${-CENTRE.x} ${-CENTRE.y})">
<path d="M196 136H244A120 120 0 0 1 244 376H196M196 136V376" fill="none" stroke="#fff" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="364" cy="256" r="40" fill="#fff"/>${eyes("#fff")}</g></svg>`;
}

/** SVG favicon that turns light on dark browser chrome. */
function faviconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><style>.t{fill:${INK}}.b{stroke:${PAPER}}.e{fill:${PAPER}}.r{stroke:${INK}}@media (prefers-color-scheme: dark){.t{fill:${DARK.ink}}.b{stroke:${DARK.paper}}.e{fill:${DARK.paper}}.r{stroke:${DARK.ink}}}</style>
<rect class="t" width="512" height="512" rx="116"/>
<g transform="translate(256 256) scale(0.92) translate(${-CENTRE.x} ${-CENTRE.y})">
<path class="b" d="M196 136H244A120 120 0 0 1 244 376H196" fill="none" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M196 136V376" fill="none" stroke="${SIGNAL}" stroke-width="40" stroke-linecap="round"/>
<circle class="r" cx="364" cy="256" r="34" fill="${SIGNAL}" stroke-width="14"/>
${eyes(null, 'class="e"')}</g></svg>
`;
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

const fonts = {
  sans: loadFont("@fontsource/instrument-sans/files/instrument-sans-latin-400-normal.woff"),
  medium: loadFont("@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff"),
  // Display text is bold and tight, like the app's titles.
  heavy: loadFont("@fontsource/instrument-sans/files/instrument-sans-latin-700-normal.woff"),
};

/** Path data for a line of text, with tracking in em units. */
function text(font, value, x, y, size, tracking = 0) {
  const scale = size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(value);
  let cursor = x;
  let d = "";
  glyphs.forEach((g, i) => {
    d += g.getPath(cursor, y, size).toPathData(2);
    cursor += g.advanceWidth * scale + tracking * size;
    if (i < glyphs.length - 1) cursor += font.getKerningValue(g, glyphs[i + 1]) * scale;
  });
  return { d, width: cursor - x };
}

/** A small timeline drawn the way the app draws it: glowing line, dots, cards. */
function timelineArt(x, y, theme) {
  const t = theme === "dark" ? DARK : { paper: PAPER, surface: SURFACE, ink: INK, ink2: INK_2, line: LINE, signal: SIGNAL };
  const lineX = x + 22;
  const cards = [
    { title: "Morning run", meta: "Done 07:40", kind: "done" },
    { title: "Send the invoice", meta: "Overdue · 09:30", kind: "overdue" },
    { title: "Call the dentist", meta: "10:30–10:45", kind: "next" },
    { title: "Finish the report", meta: "10:45–11:45", kind: "planned" },
  ];
  let svg = `<defs><radialGradient id="g${theme}"><stop offset="0%" stop-color="${t.signal}" stop-opacity="0.55"/><stop offset="100%" stop-color="${t.signal}" stop-opacity="0"/></radialGradient></defs>`;
  const nowY = y + 2 * 92 + 34;
  svg += `<line x1="${lineX}" y1="${y}" x2="${lineX}" y2="${nowY}" stroke="${t.signal}" stroke-width="18" stroke-linecap="round" opacity="0.14"/>`;
  svg += `<line x1="${lineX}" y1="${y}" x2="${lineX}" y2="${nowY}" stroke="${t.signal}" stroke-width="4" stroke-linecap="round"/>`;
  svg += `<line x1="${lineX}" y1="${nowY}" x2="${lineX}" y2="${y + 4 * 92}" stroke="${t.signal}" stroke-width="3" stroke-dasharray="3 10" stroke-linecap="round" opacity="0.7"/>`;
  cards.forEach((c, i) => {
    const top = y + i * 92;
    const cy = top + 34;
    const cardX = x + 64;
    const w = 330;
    const stroke = c.kind === "next" ? t.signal : c.kind === "overdue" ? SIGNAL_INK : t.line;
    if (c.kind !== "done") {
      svg += `<rect x="${cardX}" y="${top}" width="${w}" height="68" rx="12" fill="${c.kind === "planned" ? "none" : t.surface}" stroke="${stroke}" stroke-width="${c.kind === "next" ? 3 : 2}" ${c.kind === "planned" ? 'stroke-dasharray="6 6"' : ""}/>`;
    }
    if (c.kind === "done") {
      svg += `<circle cx="${lineX}" cy="${cy}" r="11" fill="${t.signal}"/>`;
      svg += `<path d="M${lineX - 5} ${cy + 1}l3.5 3.5 7-7.5" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (c.kind === "next") {
      svg += `<circle cx="${lineX}" cy="${cy}" r="40" fill="url(#g${theme})"/><circle cx="${lineX}" cy="${cy}" r="10" fill="${t.signal}"/>`;
    } else if (c.kind === "overdue") {
      svg += `<path d="M${lineX} ${cy - 30} C${lineX} ${cy - 10}, ${lineX + 10} ${cy}, ${cardX - 14} ${cy}" fill="none" stroke="${SIGNAL_INK}" stroke-width="2.5"/>`;
      svg += `<circle cx="${cardX - 14}" cy="${cy}" r="7" fill="${t.paper}" stroke="${SIGNAL_INK}" stroke-width="2.5"/>`;
    } else {
      svg += `<circle cx="${lineX}" cy="${cy}" r="9" fill="${t.paper}" stroke="${t.ink2}" stroke-width="2" stroke-dasharray="3 3"/>`;
    }
    const metaColor = c.kind === "overdue" ? SIGNAL_INK : c.kind === "next" ? t.signal : t.ink2;
    const m = text(c.kind === "next" || c.kind === "overdue" ? fonts.medium : fonts.sans, c.meta, cardX + 20, top + 28, 17);
    svg += `<path d="${m.d}" fill="${metaColor}"/>`;
    const ti = text(fonts.sans, c.title, cardX + 20, top + 54, 22);
    svg += `<path d="${ti.d}" fill="${c.kind === "done" ? t.ink2 : t.ink}"/>`;
    if (c.kind === "done") svg += `<line x1="${cardX + 20}" y1="${top + 47}" x2="${cardX + 20 + ti.width}" y2="${top + 47}" stroke="${t.ink2}" stroke-width="2"/>`;
  });
  return svg;
}

/** Wide picture with the mark, the name, a line of copy, and the timeline. */
function banner({ width, height, theme, tagline, sub }) {
  const t = theme === "dark" ? DARK : { paper: PAPER, ink: INK, ink2: INK_2, line: LINE, signal: SIGNAL };
  const left = Math.round(width * 0.07);
  const markSize = 96;
  const markY = Math.round(height * 0.2);
  const name = text(fonts.heavy, "Dayline", left + markSize + 24, markY + 72, 78, -0.045);
  // Narrower pictures get a smaller line, so it ends well before the timeline.
  const tag = text(fonts.heavy, tagline, left, markY + markSize + 96, width < 1400 ? 46 : 56, -0.04);
  const subline = text(fonts.sans, sub, left, markY + markSize + 150, 28);
  const tileFill = theme === "dark" ? DARK.ink : INK;
  const bowl = theme === "dark" ? DARK.paper : PAPER;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="${t.paper}"/>
<g transform="translate(${left} ${markY}) scale(${markSize / 512})"><rect width="512" height="512" rx="116" fill="${tileFill}"/>
<g transform="translate(256 256) scale(0.92) translate(${-CENTRE.x} ${-CENTRE.y})">${glyph({ bowl, stem: t.signal, ring: tileFill })}</g></g>
<path d="${name.d}" fill="${t.ink}"/>
<path d="${tag.d}" fill="${t.ink}"/>
<path d="${subline.d}" fill="${t.ink2}"/>
<g>${timelineArt(width - 470, Math.round(height / 2) - 190, theme)}</g>
</svg>`;
}

mkdirSync("public/icons", { recursive: true });
mkdirSync("docs/brand", { recursive: true });
console.log("Exporting the Dayline icons");

writeFileSync("src/app/icon.svg", faviconSvg());
console.log("  src/app/icon.svg");

const icoImages = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await pngBuffer(tileSvg(size)) })));
writeFileSync("src/app/favicon.ico", ico(icoImages));
console.log("  src/app/favicon.ico (16, 32, 48)");

await png(tileSvg(192), "public/icons/icon-192.png");
await png(tileSvg(512), "public/icons/icon-512.png");
// Maskable: the glyph stays inside the 80% safe circle whatever shape the launcher cuts.
await png(squareSvg(512, 0.7), "public/icons/maskable-512.png");
// iOS rounds the corners itself and fills transparency with black, so no transparency here.
await png(squareSvg(180, 0.84), "src/app/apple-icon.png");
await png(badgeSvg(96), "public/icons/badge-96.png");

const copy = { tagline: "Your whole day on one line.", sub: "Plans it. Reminds you until it's done." };
await png(banner({ width: 1200, height: 630, theme: "light", ...copy }), "src/app/opengraph-image.png");
await sharp("src/app/opengraph-image.png").toFile("src/app/twitter-image.png");
console.log("  src/app/twitter-image.png");
await png(banner({ width: 1600, height: 640, theme: "light", ...copy }), "docs/brand/banner-light.png");
await png(banner({ width: 1600, height: 640, theme: "dark", ...copy }), "docs/brand/banner-dark.png");
writeFileSync("docs/brand/logo.svg", readFileSync("assets/logo.svg"));
console.log("  docs/brand/logo.svg");

const alt = "Dayline: your whole day on one glowing line. It plans your day and reminds you until each task is done.\n";
writeFileSync("src/app/opengraph-image.alt.txt", alt);
writeFileSync("src/app/twitter-image.alt.txt", alt);
console.log("Done.");
