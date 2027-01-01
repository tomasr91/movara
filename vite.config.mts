import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import tailwind from "@tailwindcss/postcss";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import tempo from "./apps/tempo/app.config";
import movara from "./src/app/app.config";

/** Movara draait helemaal in de browser, ook de database. Zie docs/ARCHITECTUUR.md. */

/** Welke app gebouwd wordt: `APP=tempo npx vite build`. Zonder keuze Movara zelf. Zie docs/APPS.md. */
const APPS = { movara: { config: movara, dir: "src/app", out: "dist" }, tempo: { config: tempo, dir: "apps/tempo", out: "dist/tempo" } };
const picked = process.env.APP || "movara";
if (!(picked in APPS)) throw new Error(`APP: kies uit ${Object.keys(APPS).join(", ")}.`);
const { config: app, dir, out: target } = APPS[picked as keyof typeof APPS], appId = app.id;
// Zonder streepje, want daarna komt een volgnummer.
if (!/^[a-z][a-z0-9]*$/.test(appId)) throw new Error("De id van een app bestaat uit kleine letters en cijfers.");
const root = import.meta.dirname, at = (p: string) => path.resolve(root, p), build = new Date().toISOString().replace(/\D/g, "").slice(0, 14);

/** Geeft de service worker de lijst met bestanden, zodat alles na het eerste bezoek offline werkt. */
let out = at(target);
const offline: Plugin = {
  name: "movara-offline", apply: "build",
  configResolved(c) { out = c.build.outDir; },
  closeBundle() {
    // Eigen icoon en manifest van de app, over de gedeelde bestanden heen.
    if (existsSync(at(`${dir}/public`))) cpSync(at(`${dir}/public`), out, { recursive: true });
    const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== "sw.js" && !f.name.endsWith(".apk")).map((f) => `./${path.relative(out, path.join(f.parentPath, f.name)).replaceAll("\\", "/")}`);
    writeFileSync(`${out}/sw.js`, readFileSync(`${out}/sw.js`, "utf8").replaceAll("__BUILD__", build).replaceAll("__APP__", appId).replace("__FILES__", JSON.stringify(files)));
  },
};
const connect: Plugin = { name: "movara-csp", transformIndexHtml: (html) => html.replaceAll("%NAME%", app.name).replace("%DESCRIPTION%", app.description).replace("%LIGHT%", app.background[0]).replace("%DARK%", app.background[1]).replace("%CONNECT%", ["https://api.github.com", "https://api.anthropic.com", process.env.VITE_GITHUB_URL, process.env.VITE_AI_URL].filter(Boolean).join(" ")) };

export default defineConfig({
  root: at("web"), base: "./", publicDir: at("web/public"), envDir: root,
  plugins: [react(), offline, connect],
  css: { postcss: { plugins: [tailwind({ base: root })] } },
  define: { __BUILD__: JSON.stringify(build), "process.env.NODE_ENV": JSON.stringify("production"), "process.env": "({})" },
  resolve: {
    alias: [
      { find: /^\$app\//, replacement: `${at(dir)}/` },
      { find: /^@\//, replacement: `${at("src")}/` },
      { find: /^~\//, replacement: `${at("web")}/` },
    ],
  },
  optimizeDeps: { exclude: ["@electric-sql/pglite"] },
  build: { outDir: out, emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 1500 },
});
