// Renders each published film title, and the name of each person given an award, as a PNG in the
// typefaces used on the printed certificates: Perpetua Italic for titles, Perpetua for names.
//
// The certificate typeface is licensed with Microsoft 365 for use on this
// computer. Only the rendered images are written into the site; the font file itself is read in
// place and is never copied into the repository or the built site.
//
// Usage: npm run generate:winner-titles
// Set TITLE_FONT_FILE and NAME_FONT_FILE to use font files at another location.
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { create } from "fontkitten";
import sharp from "sharp";

const root = process.cwd();
const fontFile = process.env.TITLE_FONT_FILE || "/Applications/Microsoft PowerPoint.app/Contents/Resources/DFonts/Perpetua Italic.ttf";
const nameFontFile = process.env.NAME_FONT_FILE || "/Applications/Microsoft PowerPoint.app/Contents/Resources/DFonts/Perpetua.ttf";
const records = JSON.parse(await fs.readFile(path.join(root, "src/content/winners/records.json"), "utf8"));
const manifestPath = path.join(root, "src/content/winners/title-images.json");

// Display size of the title in CSS pixels, and the pixel density the PNG is rendered at so it stays
// sharp on high-density screens.
const fontSize = 48;
const density = 3;
// White, because the results page is set on black.
const ink = "#ffffff";

async function loadCertificateFont(file, variable) {
  try {
    return create(await fs.readFile(file));
  } catch {
    console.error(`The certificate font was not found: ${file}\nSet ${variable} to its location.`);
    process.exit(1);
  }
}
const font = await loadCertificateFont(fontFile, "TITLE_FONT_FILE");
const nameFont = await loadCertificateFont(nameFontFile, "NAME_FONT_FILE");
const scale = (fontSize * density) / font.unitsPerEm;

// The certificate typeface has no Japanese characters. Those are drawn in Hiragino Mincho, which comes
// with macOS; as with the certificate typeface, only the rendered image is written into the site.
const japaneseFontFile = process.env.TITLE_FONT_FILE_JA || "/System/Library/Fonts/ヒラギノ明朝 ProN.ttc";
let japaneseFont;
async function loadJapaneseFont() {
  if (japaneseFont) return japaneseFont;
  const loaded = create(await fs.readFile(japaneseFontFile));
  japaneseFont = loaded.fonts ? loaded.fonts.find((item) => item.postscriptName === "HiraMinProN-W3") ?? loaded.fonts[0] : loaded;
  return japaneseFont;
}
const isJapanese = (character) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u.test(character);
// A numeral directly after a Japanese character belongs to the Japanese title (堪忍愚3).
const splitRuns = (text) => text.split(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+[0-9]*)/u).filter(Boolean);

const slugify = (value) => value.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

async function renderSvg(text, latinFont = font) {
  let pen = 0;
  let minX = 0;
  let maxX = 0;
  const paths = [];
  for (const run of splitRuns(text)) {
    const runFont = isJapanese(run[0]) ? await loadJapaneseFont() : latinFont;
    // Japanese characters fill their whole square, so they are drawn slightly smaller than the Latin type.
    const ratio = (font.unitsPerEm / runFont.unitsPerEm) * (runFont === latinFont ? 1 : 0.86);
    for (const character of run) {
      const glyph = runFont.glyphForCodePoint(character.codePointAt(0));
      const box = glyph.path.bbox;
      if (Number.isFinite(box.minX)) {
        minX = Math.min(minX, pen + box.minX * ratio);
        maxX = Math.max(maxX, pen + box.maxX * ratio);
        paths.push(`<path transform="translate(${pen} 0)${ratio === 1 ? "" : ` scale(${ratio})`}" d="${glyph.path.toSVG()}"/>`);
      }
      pen += glyph.advanceWidth * ratio;
    }
  }
  // Every image uses the same height, from the title font's ascent to its descent, so titles and names,
  // with and without descenders, share one baseline. The width covers the italic overhang of the last letter.
  const left = Math.min(0, minX);
  const right = Math.max(pen, maxX);
  const width = Math.ceil((right - left) * scale);
  const height = Math.ceil((font.ascent - font.descent) * scale);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <g fill="${ink}" transform="translate(${-left * scale} ${font.ascent * scale}) scale(${scale} ${-scale})">${paths.join("")}</g>
</svg>`;
  return { svg, width, height };
}

const manifest = {};
async function writeImage(cycleId, key, slug, text, latinFont) {
  const { svg, width, height } = await renderSvg(text, latinFont);
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(root, "public/images/winners", cycleId, `${slug}.png`));
  manifest[`${cycleId}:${key}`] = {
    src: `/images/winners/${cycleId}/${slug}.png`,
    width: Math.round(width / density),
    height: Math.round(height / density)
  };
  console.log(`${cycleId}  ${text}  →  ${slug}.png (${width}x${height})`);
}
for (const cycle of records) {
  await fs.mkdir(path.join(root, "public/images/winners", cycle.cycleId), { recursive: true });
  // The opening and special screenings are set in the same typeface as the award-winning titles.
  const titles = [...(cycle.awards || []), ...(cycle.openingScreening ? [cycle.openingScreening] : []), ...(cycle.specialScreenings || [])];
  for (const award of titles) {
    // The image shows the title line as printed on the certificate when it differs from the film title.
    await writeImage(cycle.cycleId, award.filmTitle, award.titleSlug || slugify(award.filmTitle), award.displayTitle || award.filmTitle, font);
    if (award.recipientFirst) await writeImage(cycle.cycleId, `recipient:${award.recipientName}`, `recipient-${slugify(award.recipientName)}`, award.recipientName, nameFont);
  }
}
await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${Object.keys(manifest).length} title and name images.`);
