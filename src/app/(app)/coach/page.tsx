import app from "$app/app.config";
import { navLabel } from "@/app-config";
import { CoachNotes } from "@/components/coach-notes";
import { Empty, LinkButton, PageHeader } from "@/components/ui";
import { aiAvailable } from "@/server/ai";
import { shownNotes } from "@/server/coach-shown";
import { getContext } from "@/server/context";
import { coachData } from "@/server/queries";

export const metadata = { title: "Coach" };

/** Wat de coach opvalt in je gegevens. */
export default async function Coach() {
  const ctx = await getContext(), notes = await shownNotes(ctx, await coachData(ctx));
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/analyse", label: navLabel(app, "/analyse") }} title="Coach" />
      {notes ? <CoachNotes notes={notes} /> : <Empty title="Nog niets opgevallen" text="Na een paar trainingen staat hier wat er in je gegevens opvalt." />}
      {aiAvailable(ctx) && <div className="mt-3 text-center"><LinkButton href="/coach/chat" variant="ghost">Eigen vraag</LinkButton></div>}
    </div>
  );
}
