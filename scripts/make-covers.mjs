// Draws the sample covers: tile patterns built from the eight-point star. Run by hand; the results are kept in public/covers.
import { mkdirSync } from "node:fs";
import sharp from "sharp";

mkdirSync("public/covers", { recursive: true });
const W = 1500, H = 1000, S = 250;
const star = (cx, cy, r, inner) => {
  const p = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const d = i % 2 ? r * inner : r;
    p.push(`${(cx + d * Math.cos(a)).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`);
  }
  return p.join(" ");
};
const nuqta = (x, y, r, fill) => `<path d="M${x} ${y - r}l${r} ${r}-${r} ${r}-${r}-${r}z" fill="${fill}"/>`;

const covers = {
  bookshop: { ground: "#0f6f78", star: "#f4f7f8", core: "#1b3a8c", dot: "#f2b632", inner: 0.765, r: 0.5 },
  tea: { ground: "#f2b632", star: "#1b3a8c", core: "#f4f7f8", dot: "#a43a1f", inner: 0.62, r: 0.5 },
  letter: { ground: "#dfe9f0", star: "#0f6f78", core: "#f2b632", dot: "#1b3a8c", inner: 0.765, r: 0.46 },
  ghazal: { ground: "#1b3a8c", star: "#3fa7ae", core: "#f4f7f8", dot: "#f2b632", inner: 0.55, r: 0.52 },
};
for (const [name, c] of Object.entries(covers)) {
  let s = "";
  for (let y = 0; y <= H / S; y++) for (let x = 0; x <= W / S; x++) {
    const [cx, cy] = [x * S, y * S];
    s += `<polygon points="${star(cx, cy, S * c.r, c.inner)}" fill="${c.star}"/><polygon points="${star(cx, cy, S * c.r * 0.55, c.inner)}" fill="${c.core}"/>`;
    s += nuqta(cx, cy, 16, c.dot) + [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => nuqta(cx + S / 2 + a * 24, cy + S / 2 + b * 24, 15, c.dot)).join("");
  }
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="${c.ground}"/>${s}</svg>`)).webp({ quality: 85 }).toFile(`public/covers/${name}.webp`);
}
