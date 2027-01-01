import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import tailwind from "@tailwindcss/postcss";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Movara zonder server: dezelfde schermen en regels, met de database in de browser. Zie docs/ARCHITECTUUR.md. */
/** De naam van deze variant, zie web/app-id.ts. Zonder streepje, want daarna komt een volgnummer. */
const appId = process.env.VITE_APP_ID || "movara";
if (!/^[a-z][a-z0-9]*$/.test(appId)) throw new Error("VITE_APP_ID: alleen kleine letters en cijfers.");
const root = import.meta.dirname, at = (p: string) => path.resolve(root, p), build = new Date().toISOString().replace(/\D/g, "").slice(0, 14);

/** `npm run build:demo`: een losse demo met alleen verzonnen gegevens, die niets bewaart en nergens verbinding mee maakt. */
const demo = process.env.VITE_DEMO === "1", outDir = at(demo ? "dist-demo" : "dist");

/** Bestanden die een server nodig hebben, krijgen hier hun browserversie. */
const SWAP = new Map([["src/db/index.ts", "web/db.ts"], ["src/server/session.ts", "web/session.ts"], ["src/server/keys.ts", demo ? "web/demo/keys.ts" : "web/keys.ts"], ["src/server/integrations/garmin.ts", "web/garmin.ts"], ["src/components/api.tsx", "web/api.tsx"], ...(demo ? [] : [["src/components/updated.tsx", "web/updated.tsx"]]), ...(demo ? [["src/components/demo-bar.tsx", "web/demo/bar.tsx"], ["web/pages/gegevens.tsx", "web/demo/gegevens.tsx"], ["web/pages/integraties.tsx", "web/demo/integraties.tsx"]] : [])].map(([a, b]) => [at(a), at(b)]));
const swap: Plugin = {
  name: "movara-zonder-server", enforce: "pre",
  async resolveId(source, importer, o) { if (!importer) return null; const r = await this.resolve(source, importer, { ...o, skipSelf: true }); return (r && SWAP.get(r.id)) ?? null; },
};
/** Geeft de service worker de lijst met bestanden, zodat alles na het eerste bezoek offline werkt. */
let out = outDir;
const offline: Plugin = {
  name: "movara-offline", apply: "build",
  configResolved(c) { out = c.build.outDir; },
  closeBundle() {
    const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== "sw.js" && !f.name.endsWith(".apk")).map((f) => `./${path.relative(out, path.join(f.parentPath, f.name)).replaceAll("\\", "/")}`);
    writeFileSync(`${out}/sw.js`, readFileSync(`${out}/sw.js`, "utf8").replaceAll("__BUILD__", build).replaceAll("__APP__", appId).replace("__FILES__", JSON.stringify(files)));
  },
};
/** De demo staat in een kader met eigen beveiligingsregels. Opslag kan daar ontbreken; dan volstaat het geheugen. */
const STORE = `<script>try{localStorage.getItem("x");sessionStorage.getItem("x")}catch{for(const n of["localStorage","sessionStorage"]){const m=new Map;Object.defineProperty(window,n,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>void m.set(k,String(v)),removeItem:k=>void m.delete(k)}})}}</script>`;
const demoHtml = (html: string) => html.replace(/ *<meta http-equiv="Content-Security-Policy".*\n/, "").replace(/ *<link rel="manifest".*\n/, "")
  .replace("<title>Movara</title>", `<title>Movara demo</title>\n    <meta name="claude:search" content="Werkende demo van Movara, een Nederlandse sportapp voor krachttraining, cardio, voeding en herstel, met verzonnen gegevens. Je kunt trainingen starten, sets en maaltijden vastleggen, grafieken bekijken en adviezen van de coach lezen. Na sluiten begint de demo opnieuw." />\n    ${STORE}`)
  .replace("Movara wordt geopend", "De demo wordt klaargezet. Dat duurt enkele seconden.");
/** Het kader levert alleen bekende bestandssoorten, dus het .data-bestand van PGlite gaat ingepakt mee als JSON. web/demo/bundle.ts pakt het uit. */
const bundle: Plugin = {
  name: "movara-demo-bestanden", apply: "build",
  closeBundle() {
    writeFileSync(`${out}/assets/pglite.json`, JSON.stringify(gzipSync(readFileSync(`${out}/assets/pglite.data`), { level: 9 }).toString("base64")));
    for (const f of ["assets/pglite.data", "sw.js", "weegschaal.apk", "manifest.webmanifest", "icon-512.png", "icon-maskable.png", "assets/blokken-6-v1.webm", "assets/blokken-8-v1.webm"]) rmSync(`${out}/${f}`, { force: true });
  },
};
const connect: Plugin = { name: "movara-csp", transformIndexHtml: (html) => demo ? demoHtml(html) : html.replace("%CONNECT%", ["https://api.github.com", "https://api.anthropic.com", process.env.VITE_GITHUB_URL, process.env.VITE_AI_URL].filter(Boolean).join(" ")) };

export default defineConfig({
  root: at("web"), base: "./", publicDir: at("web/public"), envDir: root,
  plugins: [swap, react(), ...(demo ? [bundle] : [offline]), connect],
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
  build: { outDir, emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 1500, ...(demo ? { rolldownOptions: { output: { codeSplitting: false, entryFileNames: "app.js", assetFileNames: "assets/[name][extname]" } } } : {}) },
});
