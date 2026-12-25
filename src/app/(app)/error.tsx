"use client";
import { Button } from "@/components/ui";
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="display text-2xl">Deze pagina laadt niet</h1>
      <p className="mt-2 text-fg-2">Je gegevens zijn veilig. Vaak is de verbinding met de database even weg.</p>
      {error.digest && <p className="mt-1 text-2xs text-fg-3">Foutcode {error.digest}</p>}
      <Button variant="primary" className="mt-5" onClick={reset}>Probeer opnieuw</Button>
    </div>
  );
}
