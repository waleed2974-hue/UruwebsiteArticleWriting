// Runs before dev and build: copies open-licensed fonts into place and writes ads.txt.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { config } from "dotenv";
import wawoff2 from "wawoff2";

config({ path: [".env.local", ".env"], quiet: true });
for (const d of ["public/fonts", "assets/fonts"]) mkdirSync(d, { recursive: true });

const m = "node_modules/";
const files = {
  // Small files made by scripts/make-fonts.py.
  "Literata.woff2": "assets/web-fonts/Literata.woff2",
  "Inter.woff2": "assets/web-fonts/Inter.woff2",
  "NotoNastaliqUrdu.woff2": "assets/web-fonts/NotoNastaliqUrdu.woff2",
  "NotoNastaliqUrdu-Bold.woff2": "assets/web-fonts/NotoNastaliqUrdu-Bold.woff2",
  // The whole font, for rare letters of other languages.
  "NotoNastaliqUrdu-Full.woff2": `${m}@fontsource-variable/noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-wght-normal.woff2`,
  "Literata-Italic.woff2": `${m}@fontsource-variable/literata/files/literata-latin-wght-italic.woff2`,
  "AtkinsonHyperlegible.woff2": `${m}@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2`,
  "AtkinsonHyperlegible-Bold.woff2": `${m}@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2`,
  "OpenDyslexic.woff2": `${m}@fontsource/opendyslexic/files/opendyslexic-latin-400-normal.woff2`,
  "OpenDyslexic-Bold.woff2": `${m}@fontsource/opendyslexic/files/opendyslexic-latin-700-normal.woff2`,
};
for (const [name, from] of Object.entries(files)) copyFileSync(from, `public/fonts/${name}`);

// Social images are drawn with Pango, which needs TTF files.
const ttf = { "Literata.ttf": `${m}@fontsource-variable/literata/files/literata-latin-wght-normal.woff2`, "NotoNastaliqUrdu.ttf": `${m}@fontsource-variable/noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-wght-normal.woff2` };
for (const [name, from] of Object.entries(ttf)) {
  if (!existsSync(`assets/fonts/${name}`)) writeFileSync(`assets/fonts/${name}`, await wawoff2.decompress(readFileSync(from)));
}
const hasJameel = existsSync("public/fonts/JameelNooriNastaleeq.woff2");
writeFileSync("lib/urduFont.json", JSON.stringify({ hasJameel }) + "\n");
console.log(hasJameel ? "Urdu font: Jameel Noori Nastaleeq" : "Urdu font: Noto Nastaliq Urdu (public/fonts/JameelNooriNastaleeq.woff2 not supplied)");

const client = /^ca-(pub-\d+)$/.exec(process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "")?.[1];
writeFileSync("public/ads.txt", client ? `google.com, ${client}, DIRECT, f08c47fec0942fa0\n` : "# Set NEXT_PUBLIC_ADSENSE_CLIENT and rebuild to publish the AdSense line.\n");
