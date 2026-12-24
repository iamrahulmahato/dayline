// Text is drawn as paths with opentype.js, so the output doesn't depend on installed fonts.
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

// Keep in step with EYES in src/components/logo.tsx.
const EYE = { left: 248, right: 302, y: 230, width: 34, height: 72 };

function eyes(fill, attrs = "") {
  return [EYE.left, EYE.right]
    .map(
      (x) =>
        `<rect ${attrs} x="${x - EYE.width / 2}" y="${EYE.y - EYE.height / 2}" width="${EYE.width}" height="${EYE.height}" rx="${EYE.width / 2}"${fill ? ` fill="${fill}"` : ""}/>`,
    )
    .join("");
}

// The glyph without its tile, on the 512 grid. `ring` is the tile color around the dot.
function glyph({ bowl = PAPER, stem = SIGNAL, ring = INK, eyeAttrs = "" } = {}) {
  return `<path d="M196 136H244A120 120 0 0 1 244 376H196" fill="none" stroke="${bowl}" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M196 136V376" fill="none" stroke="${stem}" stroke-width="40" stroke-linecap="round"/>
<circle cx="364" cy="256" r="58" fill="${stem}" opacity="0.22"/>
<circle cx="364" cy="256" r="34" fill="${stem}" stroke="${ring}" stroke-width="14"/>
${eyes(bowl, eyeAttrs)}`;
}

// The glyph's visual centre (stem plus dot), so it sits centred in a tile.
const CENTRE = { x: 284, y: 256 };

function tileSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<rect width="512" height="512" rx="116" fill="${INK}"/>
<g transform="translate(256 256) scale(0.92) translate(${-CENTRE.x} ${-CENTRE.y})">${glyph()}</g></svg>`;
}

// Full-bleed square for maskable and Apple icons: the system rounds the corners.
function squareSvg(size, scale) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<rect width="512" height="512" fill="${INK}"/>
<g transform="translate(256 256) scale(${scale}) translate(${-CENTRE.x} ${-CENTRE.y})">${glyph()}</g></svg>`;
}

// White silhouette for the Android status bar, which only reads the alpha channel.
function badgeSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
<g transform="translate(256 256) scale(1.1) translate(${-CENTRE.x} ${-CENTRE.y})">
<path d="M196 136H244A120 120 0 0 1 244 376H196M196 136V376" fill="none" stroke="#fff" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="364" cy="256" r="40" fill="#fff"/>${eyes("#fff")}</g></svg>`;
}

// Turns light on dark browser chrome.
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

// An ICO with PNG entries, which every current browser reads.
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
  heavy: loadFont("@fontsource/instrument-sans/files/instrument-sans-latin-700-normal.woff"),
};

// `tracking` is in em.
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

function timelineArt(x, y) {
  const t = { paper: PAPER, surface: SURFACE, ink: INK, ink2: INK_2, line: LINE, signal: SIGNAL };
  const lineX = x + 22;
  const cards = [
    { title: "Morning run", meta: "Done 07:40", kind: "done" },
    { title: "Send the invoice", meta: "Overdue · 09:30", kind: "overdue" },
    { title: "Call the dentist", meta: "10:30–10:45", kind: "next" },
    { title: "Finish the report", meta: "10:45–11:45", kind: "planned" },
  ];
  let svg = `<defs><radialGradient id="glow"><stop offset="0%" stop-color="${t.signal}" stop-opacity="0.55"/><stop offset="100%" stop-color="${t.signal}" stop-opacity="0"/></radialGradient></defs>`;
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
      svg += `<circle cx="${lineX}" cy="${cy}" r="40" fill="url(#glow)"/><circle cx="${lineX}" cy="${cy}" r="10" fill="${t.signal}"/>`;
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

function banner({ width, height, tagline, sub }) {
  const left = Math.round(width * 0.07);
  const markSize = 96;
  const markY = Math.round(height * 0.2);
  const name = text(fonts.heavy, "Dayline", left + markSize + 24, markY + 72, 78, -0.045);
  const tag = text(fonts.heavy, tagline, left, markY + markSize + 96, 46, -0.04);
  const subline = text(fonts.sans, sub, left, markY + markSize + 150, 28);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="${PAPER}"/>
<g transform="translate(${left} ${markY}) scale(${markSize / 512})"><rect width="512" height="512" rx="116" fill="${INK}"/>
<g transform="translate(256 256) scale(0.92) translate(${-CENTRE.x} ${-CENTRE.y})">${glyph()}</g></g>
<path d="${name.d}" fill="${INK}"/>
<path d="${tag.d}" fill="${INK}"/>
<path d="${subline.d}" fill="${INK_2}"/>
<g>${timelineArt(width - 470, Math.round(height / 2) - 190)}</g>
</svg>`;
}

// LiveMark's cheer pose as a looping SVG for the README: it hops, pumps its arms, blinks, and smiles.
// Shapes and timings follow src/components/live-mark.tsx and live-mark.module.css.
function mascotSvg(theme) {
  const c =
    theme === "dark"
      ? { ink: DARK.ink, face: DARK.paper, signal: DARK.signal, ground: "#FFFFFF" }
      : { ink: INK, face: PAPER, signal: SIGNAL, ground: "#000000" };
  const smile = (x) =>
    `<path d="M${x - 19} ${EYE.y + 14}Q${x} ${EYE.y - 24} ${x + 19} ${EYE.y + 14}" fill="none" stroke="${c.face}" stroke-width="18" stroke-linecap="round"/>`;
  const confetti = [
    `<circle cx="-92" cy="112" r="13" fill="${c.signal}"/>`,
    `<rect x="-75" y="-17" width="22" height="22" rx="4" fill="#B9A7FF"/>`,
    `<circle cx="-112" cy="262" r="10" fill="#FFD54A"/>`,
    `<rect x="579" y="87" width="22" height="22" rx="4" fill="#8FE0B0"/>`,
    `<circle cx="612" cy="8" r="12" fill="#9DC7FF"/>`,
    `<circle cx="566" cy="252" r="10" fill="#FF9FC2"/>`,
  ]
    .map((piece, i) => piece.replace("/>", ` class="bit" style="animation-delay:${(-0.35 * i).toFixed(2)}s"/>`))
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-140 -120 792 760" width="396" height="380">
<style>
.limb,.body,.eye{transform-box:view-box}
.body{transform-origin:256px 600px;animation:hop .52s cubic-bezier(.33,0,.4,1) infinite alternate}
.leg-l{transform-origin:180px 440px;animation:tuck-l .52s ease-in-out infinite alternate}
.leg-r{transform-origin:332px 440px;animation:tuck-r .52s ease-in-out infinite alternate}
.arm-l{transform-origin:60px 300px;animation:pump-l .26s ease-in-out infinite alternate}
.arm-r{transform-origin:452px 300px;animation:pump-r .26s ease-in-out infinite alternate}
.ground{transform-box:fill-box;transform-origin:center;animation:ground .52s cubic-bezier(.33,0,.4,1) infinite alternate}
.eye{transform-origin:275px 230px;animation:eyes 4.16s infinite}
.smile{opacity:0;animation:smile 4.16s infinite}
.bit{transform-box:fill-box;transform-origin:center;opacity:0;animation:bit 2.1s ease-out infinite}
@keyframes hop{from{transform:translateY(0) scaleY(.96)}to{transform:translateY(-58px) scaleY(1.02)}}
@keyframes tuck-l{from{transform:rotate(0)}to{transform:rotate(14deg)}}
@keyframes tuck-r{from{transform:rotate(0)}to{transform:rotate(-14deg)}}
@keyframes pump-l{from{transform:rotate(-10deg)}to{transform:rotate(12deg)}}
@keyframes pump-r{from{transform:rotate(10deg)}to{transform:rotate(-12deg)}}
@keyframes ground{from{transform:scale(1);opacity:.14}to{transform:scale(.62);opacity:.07}}
@keyframes eyes{0%{opacity:1;transform:scaleY(1)}18%{transform:scaleY(1)}20%{transform:scaleY(.1)}22%{transform:scaleY(1)}46%{opacity:1}50%{opacity:0}92%{opacity:0}96%{opacity:1}100%{opacity:1;transform:scaleY(1)}}
@keyframes smile{0%,46%{opacity:0}50%,92%{opacity:1}96%,100%{opacity:0}}
@keyframes bit{0%{opacity:0;transform:translateY(30px) rotate(0) scale(.5)}25%,70%{opacity:1}100%{opacity:0;transform:translateY(-70px) rotate(150deg) scale(1)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<ellipse class="ground" cx="256" cy="600" rx="200" ry="20" fill="${c.ground}" opacity=".13"/>
${confetti}
<g class="body">
<g class="limb leg-l"><rect x="152" y="410" width="56" height="160" rx="28" fill="${c.ink}"/><ellipse cx="168" cy="570" rx="46" ry="26" fill="${c.ink}"/></g>
<g class="limb leg-r"><rect x="304" y="410" width="56" height="160" rx="28" fill="${c.ink}"/><ellipse cx="344" cy="570" rx="46" ry="26" fill="${c.ink}"/></g>
<g class="limb arm-l"><path d="M60 292C4 262-34 214-46 150" fill="none" stroke="${c.ink}" stroke-width="46" stroke-linecap="round"/><circle cx="-46" cy="150" r="30" fill="${c.ink}"/></g>
<g class="limb arm-r"><path d="M452 292C508 262 546 214 558 150" fill="none" stroke="${c.ink}" stroke-width="46" stroke-linecap="round"/><circle cx="558" cy="150" r="30" fill="${c.ink}"/></g>
<rect width="512" height="512" rx="116" fill="${c.ink}"/>
${glyph({ bowl: c.face, stem: c.signal, ring: c.ink, eyeAttrs: 'class="eye"' })}
<g class="smile">${smile(EYE.left)}${smile(EYE.right)}</g>
</g>
</svg>
`;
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

const social = banner({
  width: 1200,
  height: 630,
  tagline: "Your whole day on one line.",
  sub: "Plans it. Reminds you until it's done.",
});
await png(social, "src/app/opengraph-image.png");
await sharp("src/app/opengraph-image.png").toFile("src/app/twitter-image.png");
console.log("  src/app/twitter-image.png");
writeFileSync("docs/brand/mascot-light.svg", mascotSvg("light"));
writeFileSync("docs/brand/mascot-dark.svg", mascotSvg("dark"));
console.log("  docs/brand/mascot-light.svg, docs/brand/mascot-dark.svg");
writeFileSync("docs/brand/logo.svg", readFileSync("assets/logo.svg"));
console.log("  docs/brand/logo.svg");

const alt = "Dayline: your whole day on one glowing line. It plans your day and reminds you until each task is done.\n";
writeFileSync("src/app/opengraph-image.alt.txt", alt);
writeFileSync("src/app/twitter-image.alt.txt", alt);
console.log("Done.");
