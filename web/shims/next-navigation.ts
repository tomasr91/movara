import { useMemo, useSyncExternalStore } from "react";
import { getLoc, navigate, refresh, subscribe } from "../router";

export class NotFoundError extends Error {}
export class RedirectError extends Error { constructor(public to: string) { super("redirect"); } }
export function notFound(): never { throw new NotFoundError("niet gevonden"); }
export function redirect(to: string): never { throw new RedirectError(to); }
export const isRedirectError = (e: unknown) => e instanceof RedirectError;

const router = {
  push: (href: string, o?: { scroll?: boolean }) => navigate(href, o),
  replace: (href: string, o?: { scroll?: boolean }) => navigate(href, { ...o, replace: true }),
  refresh, back: () => history.back(), forward: () => history.forward(), prefetch: () => {},
};
export const useRouter = () => router;
export const usePathname = () => useSyncExternalStore(subscribe, () => getLoc().path);
export function useSearchParams() { const s = useSyncExternalStore(subscribe, () => getLoc().search); return useMemo(() => new URLSearchParams(s), [s]); }
