import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import tailwind from "@tailwindcss/postcss";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Movara zonder server: dezelfde schermen en regels, met de database in de browser. Zie docs/ARCHITECTUUR.md. */
const root = import.meta.dirname, at = (p: string) => path.resolve(root, p), build = new Date().toISOString().replace(/\D/g, "").slice(0, 14);

/** Bestanden die een server nodig hebben, krijgen hier hun browserversie. */
const SWAP = new Map([["src/db/index.ts", "web/db.ts"], ["src/server/session.ts", "web/session.ts"], ["src/server/keys.ts", "web/keys.ts"], ["src/server/integrations/garmin.ts", "web/garmin.ts"], ["src/components/api.tsx", "web/api.tsx"]].map(([a, b]) => [at(a), at(b)]));
const swap: Plugin = {
  name: "movara-zonder-server", enforce: "pre",
  async resolveId(source, importer, o) { if (!importer) return null; const r = await this.resolve(source, importer, { ...o, skipSelf: true }); return (r && SWAP.get(r.id)) ?? null; },
};
/** Geeft de service worker de lijst met bestanden, zodat alles na het eerste bezoek offline werkt. */
let out = at("dist");
const offline: Plugin = {
  name: "movara-offline", apply: "build",
  configResolved(c) { out = c.build.outDir; },
  closeBundle() {
    const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== "sw.js").map((f) => `./${path.relative(out, path.join(f.parentPath, f.name)).replaceAll("\\", "/")}`);
    writeFileSync(`${out}/sw.js`, readFileSync(`${out}/sw.js`, "utf8").replace("__BUILD__", build).replace("__FILES__", JSON.stringify(files)));
  },
};
const connect: Plugin = { name: "movara-csp", transformIndexHtml: (html) => html.replace("%CONNECT%", ["https://api.github.com", "https://api.anthropic.com", process.env.VITE_GITHUB_URL, process.env.VITE_AI_URL].filter(Boolean).join(" ")) };

export default defineConfig({
  root: at("web"), base: "./", publicDir: at("web/public"), envDir: root,
  plugins: [swap, react(), offline, connect],
  css: { postcss: { plugins: [tailwind({ base: root })] } },
  define: { __BUILD__: JSON.stringify(build), "process.env.NODE_ENV": JSON.stringify("production"), "process.env.COACH_MODEL": "undefined", "process.env": "({})" },
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${at("src")}/` },
      { find: "server-only", replacement: at("web/shims/empty.ts") },
      { find: "next/link", replacement: at("web/shims/next-link.tsx") },
      { find: "next/navigation", replacement: at("web/shims/next-navigation.ts") },
      { find: "next/headers", replacement: at("web/shims/next-headers.ts") },
      { find: "next/cache", replacement: at("web/shims/next-cache.ts") },
      { find: "next/dist/client/components/redirect-error", replacement: at("web/shims/next-navigation.ts") },
    ],
  },
  optimizeDeps: { exclude: ["@electric-sql/pglite"] },
  build: { outDir: at("dist"), emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 1500 },
});
