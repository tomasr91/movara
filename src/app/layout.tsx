import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";

const archivo = localFont({ src: "./archivo.woff2", variable: "--font-archivo", weight: "100 900", declarations: [{ prop: "font-stretch", value: "62% 125%" }], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Movara", template: "%s · Movara" }, description: "Persoonlijk sport- en prestatieplatform", applicationName: "Movara",
  appleWebApp: { capable: true, title: "Movara", statusBarStyle: "default" }, robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f7f7f6" }, { media: "(prefers-color-scheme: dark)", color: "#121213" }] };

/** Zet het thema vóór de eerste weergave, zodat er niets flitst. */
const THEME = `(()=>{const f=()=>{let t=null;try{t=localStorage.getItem("movara-theme")}catch{}document.documentElement.classList.toggle("dark",t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))};f();matchMedia("(prefers-color-scheme: dark)").addEventListener("change",f);addEventListener("movara-theme",f)})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl" className={archivo.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>{children}<Toaster position="top-center" toastOptions={{ classNames: { toast: "!rounded-xl !border-line !bg-card !text-fg !font-sans !shadow-[0_4px_20px_rgb(0_0_0/0.14)]" } }} /></body>
    </html>
  );
}
