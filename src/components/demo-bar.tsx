"use client";
import { setDemoMode } from "@/server/actions/settings";
import { useAction } from "./client";

export function DemoBar() {
  const a = useAction(setDemoMode);
  return <div className="flex items-center justify-between gap-3 bg-fg px-4 py-2 text-sm text-bg sm:px-6"><span><strong className="font-semibold">Demo-gegevens.</strong> <span className="opacity-80 max-sm:hidden">Niets hiervan is van jou.</span></span><button type="button" disabled={a.pending} onClick={() => a.run({ on: false })} className="-my-1 h-9 shrink-0 font-medium underline underline-offset-4">Naar mijn gegevens</button></div>;
}
