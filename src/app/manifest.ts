import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Movara", short_name: "Movara", description: "Persoonlijk sport- en prestatieplatform", lang: "nl", start_url: "/", display: "standalone", background_color: "#121213", theme_color: "#121213",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "Activiteit toevoegen", url: "/activiteiten/nieuw" }, { name: "Eiwit toevoegen", url: "/voeding?toevoegen=1" }],
  };
}
