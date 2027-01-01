// Maakt de video's voor het zwevende venster van de blokkentimer: één beeld per seconde, zonder geluid.
// Bestanden in assets/ blijven op het toestel staan: verhoog v1 hier en in block-timer.tsx als het beeld verandert.
// Alleen nodig als src/lib/domain/blocks.ts verandert: node scripts/blokken.mjs (vraagt om ffmpeg en Playwright).
import { spawn } from "node:child_process";
import { build } from "esbuild";

import { chromium } from "@playwright/test";

const js = (await build({ entryPoints: ["src/lib/domain/blocks.ts"], bundle: true, format: "iife", globalName: "B", write: false })).outputFiles[0].text;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH }), page = await browser.newPage();
await page.setContent(`<canvas width="480" height="270"></canvas><script>${js}</script>`);
for (const count of [6, 8]) {
  const file = `web/public/assets/blokken-${count}-v1.webm`;
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png", "-framerate", "1", "-i", "-", "-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-b:v", "0", "-crf", "38", "-g", "30", "-r", "1", "-deadline", "good", "-cpu-used", "4", file], { stdio: ["pipe", "inherit", "inherit"] });
  const seconds = await page.evaluate((n) => B.planLength(B.blockPlan(n)), count);
  for (let from = 0; from <= seconds; from += 60) {
    const shots = await page.evaluate(([n, a, b]) => {
      const c = document.querySelector("canvas"), x = c.getContext("2d"), plan = B.blockPlan(n), out = [];
      const text = (s, px, y, weight = 700) => { x.font = `${weight} ${px}px Archivo, Arial, sans-serif`; x.fillText(s, 240, y); };
      for (let t = a; t < b; t++) {
        const s = B.blockAt(plan, t), soon = s && s.left <= 10 ? B.nextText(s.now, s.next) : null;
        x.fillStyle = s ? B.BLOCK_COLOR[s.now.kind] : "#2f4858"; x.fillRect(0, 0, 480, 270); x.fillStyle = "#fff"; x.textAlign = "center";
        if (!s) { text("Klaar", 90, 165); out.push(c.toDataURL().split(",")[1]); continue; }
        text(B.BLOCK_TEXT[s.now.kind].title, 58, 66); text(`${Math.floor(s.left / 60)}:${String(s.left % 60).padStart(2, "0")}`, 124, 184);
        if (soon) { x.fillRect(0, 210, 480, 60); x.fillStyle = "#171716"; text(soon, 40, 254); } else text(s.now.block ? `Blok ${s.now.block} van ${n}` : s.now.kind === "warm" ? "Licht" : "Laatste stuk", 32, 246, 500);
        out.push(c.toDataURL().split(",")[1]);
      }
      return out;
    }, [count, from, Math.min(from + 60, seconds + 1)]);
    for (const s of shots) if (!ff.stdin.write(Buffer.from(s, "base64"))) await new Promise((ok) => ff.stdin.once("drain", ok));
  }
  ff.stdin.end(); await new Promise((ok, no) => ff.on("close", (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
}
await browser.close();
