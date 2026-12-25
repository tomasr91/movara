import { redirect } from "next/navigation";
import { Logo } from "@/components/icons";
import { authConfig } from "@/lib/auth";
import { LoginForm } from "./form";

export const metadata = { title: "Inloggen" };
export const dynamic = "force-dynamic";
export default async function Login({ searchParams }: { searchParams: Promise<{ naar?: string }> }) {
  const cfg = authConfig();
  if (cfg.mode === "open") redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 pb-24">
      <Logo className="mb-8" />
      {cfg.mode === "misconfigured" ? <p className="text-fg-2">Movara is nog niet ingesteld. {cfg.reason}</p> : <LoginForm to={(await searchParams).naar ?? "/"} />}
    </main>
  );
}
