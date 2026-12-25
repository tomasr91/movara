import type { ComponentProps } from "react";
import { hrefFor, navigate } from "../router";

export default function Link({ href, scroll, replace, onClick, prefetch: _, ...p }: Omit<ComponentProps<"a">, "href"> & { href: string; scroll?: boolean; replace?: boolean; prefetch?: boolean }) {
  return <a {...p} href={hrefFor(href)} onClick={(e) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !href.startsWith("/") || p.target) return;
    e.preventDefault(); navigate(href, { scroll, replace });
  }} />;
}
