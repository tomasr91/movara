import { LinkButton } from "@/components/ui";
export default function NotFound() {
  return <main className="mx-auto max-w-md px-4 py-24 text-center"><h1 className="display text-2xl">Niet gevonden</h1><p className="mt-2 text-fg-2">Deze pagina bestaat niet.</p><LinkButton href="/" className="mt-5">Naar Home</LinkButton></main>;
}
