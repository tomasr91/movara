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

export const metadata = { title: "Coach" };

/** Twee coaches: wat je deze week deed en wat eraan komt, en wat er over maanden opvalt. */
export default async function Coach({ searchParams }: { searchParams: Promise<{ deel?: string }> }) {
  const ctx = await getContext(), { deel } = await searchParams, d = await coachData(ctx), { week, long } = await shownNotes(ctx, d);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/analyse", label: navLabel(app, "/analyse") }} title="Coach" />
      <CoachTabs key={deel ?? "week"} start={deel === "lang" ? "lang" : "week"}
        week={<div className="space-y-4"><CoachWeekCard week={coachWeek(d, ctx.weekGoal)} today={ctx.today} />{week ? <CoachNotes notes={week} /> : <Empty title="Nog niets opgevallen" text="Na je volgende training staat hier wat er deze week opviel." />}</div>}
        long={long ? <CoachNotes notes={long} /> : <Empty title="Nog niets opgevallen" text="Na een paar weken trainen staat hier wat er over langere tijd opvalt." />} />
      {aiAvailable(ctx) && <div className="mt-3 text-center"><LinkButton href="/coach/chat" variant="ghost">Eigen vraag</LinkButton></div>}
    </div>
  );
}
