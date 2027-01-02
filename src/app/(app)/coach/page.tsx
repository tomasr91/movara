import app from "$app/app.config";
import { navLabel } from "@/app-config";
import { CoachNotes } from "@/components/coach-notes";
import { CoachTabs, CoachWeekCard } from "@/components/coach-week";
import { Empty, LinkButton, PageHeader } from "@/components/ui";
import { coachWeek } from "@/lib/domain/week-ahead";
import { aiAvailable } from "@/server/ai";
import { shownNotes } from "@/server/coach-shown";
import { getContext } from "@/server/context";
import { coachData } from "@/server/queries";

export const metadata = { title: "Lange termijn" };

/** De coach die maanden terug en vooruit kijkt, achter de kaart op Analyse. Deze week staat achter een knop op Home. */
export default async function Coach() {
  const ctx = await getContext(), { long } = await shownNotes(ctx, await coachData(ctx));
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/analyse", label: navLabel(app, "/analyse") }} title="Lange termijn" />
      {long ? <CoachNotes notes={long} /> : <Empty title="Nog niets opgevallen" text="Na een paar weken trainen staat hier wat er over langere tijd opvalt." />}
      {aiAvailable(ctx) && <div className="mt-3 text-center"><LinkButton href="/coach/chat" variant="ghost">Eigen vraag</LinkButton></div>}
    </div>
  );
}
