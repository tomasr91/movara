import { redirect } from "next/navigation";

/** Voeding staat op Home. Oude snelkoppelingen op de telefoon komen hier nog langs. */
export default async function Food({ searchParams }: { searchParams: Promise<{ dag?: string; toevoegen?: string }> }) {
  const { dag, toevoegen } = await searchParams, q = new URLSearchParams({ ...(dag && { dag }), ...(toevoegen && { toevoegen }) });
  redirect(q.size ? `/?${q}` : "/");
}
