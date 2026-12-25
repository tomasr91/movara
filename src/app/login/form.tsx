"use client";
import { useActionState } from "react";
import { Field, Input } from "@/components/client";
import { Button } from "@/components/ui";
import { login } from "@/server/actions/settings";

export function LoginForm({ to }: { to: string }) {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="naar" value={to} />
      <Field label="Wachtwoord">{(id) => <Input id={id} name="password" type="password" autoComplete="current-password" required autoFocus aria-invalid={!!state} />}</Field>
      {state && <p role="alert" className="text-sm text-bad">{state.error}</p>}
      <Button type="submit" variant="primary" className="w-full" disabled={pending}>{pending ? "Controleren" : "Inloggen"}</Button>
    </form>
  );
}
