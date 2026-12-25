"use client";
import { setDemoMode } from "@/server/actions/settings";
import { useAction } from "./client";
import { Button } from "./ui";

export function DemoButton({ on = true, children = "Demo bekijken" }: { on?: boolean; children?: React.ReactNode }) {
  const a = useAction(setDemoMode);
  return <Button disabled={a.pending} onClick={() => a.run({ on })}>{a.pending ? "Demo laden" : children}</Button>;
}
