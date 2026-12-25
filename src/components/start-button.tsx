"use client";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { startWorkout } from "@/server/actions/training";
import { useAction } from "./client";
import { Button } from "./ui";

export function StartButton({ planId, children, variant = "primary", ...p }: { planId: string | null } & Omit<ComponentProps<typeof Button>, "onClick">) {
  const router = useRouter(), a = useAction(startWorkout, { success: (d) => (d.resumed ? "Je had nog een training openstaan" : undefined), done: (d) => router.push(`/training/sessie/${d.id}`) });
  return <Button variant={variant} disabled={a.pending} onClick={() => a.run({ planId })} {...p}>{children}</Button>;
}
