import { LinkButton } from "@/components/ui";
export default function NotFound() {
  return <div className="mx-auto max-w-md py-16 text-center"><h1 className="display text-2xl">Niet gevonden</h1><p className="mt-2 text-fg-2">Dit onderdeel bestaat niet of is verwijderd.</p><LinkButton href="/" className="mt-5">Naar Home</LinkButton></div>;
}
