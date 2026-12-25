/** Maakt de app-iconen uit het merkteken. Draaien met: node scripts/icons.mjs */
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const svg = (pad, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${r}" fill="#d9482b"/><g transform="translate(${pad} ${pad}) scale(${(64 - 2 * pad) / 32})" fill="none" stroke="#fff" stroke-width="4.5"><path d="M5.25 28V18.5a5.25 5.25 0 0 1 10.5 0V28M15.75 18.5V9.75a5.5 5.5 0 0 1 11 0V28"/></g></svg>`;
writeFileSync("src/app/icon.svg", svg(11, 15));
const png = (s, size, out) => sharp(Buffer.from(s), { density: 600 }).resize(size, size).png().toFile(out);
await Promise.all([png(svg(11, 15), 192, "public/icon-192.png"), png(svg(11, 15), 512, "public/icon-512.png"), png(svg(17, 0), 512, "public/icon-maskable.png"), png(svg(12, 0), 180, "src/app/apple-icon.png")]);
