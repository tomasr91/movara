"use client";
import type { ComponentProps } from "react";

/** Verzoeken aan de eigen routes. De versie zonder server (web/) vervangt dit bestand. */
export const callApi = (path: string, init?: RequestInit) => fetch(path, init);
export const ApiDownload = ({ href, ...p }: ComponentProps<"a"> & { href: string }) => <a href={href} download {...p} />;
// eslint-disable-next-line @next/next/no-img-element -- privéfoto achter de login, niet via de beeldoptimalisatie
export const ApiImage = ({ src, alt, ...p }: ComponentProps<"img"> & { src: string }) => <img src={src} alt={alt ?? ""} loading="lazy" {...p} />;
