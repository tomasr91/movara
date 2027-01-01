import { redirect } from "~/navigation";

/** Geen eigen pagina meer: toevoegen doe je op Home, wat opvalt staat bij Analyse. Oude snelkoppelingen komen hier nog langs. */
export default async function Food({ searchParams }: { searchParams: Promise<{ dag?: string; toevoegen?: string }> }) {
  const { dag, toevoegen } = await searchParams, q = new URLSearchParams({ ...(dag && { dag }), ...(toevoegen && { toevoegen }) });
  redirect(q.size ? `/?${q}` : "/");
}
