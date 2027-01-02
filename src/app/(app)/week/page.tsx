import { CoachNotes } from "@/components/coach-notes";
import { CoachWeekCard } from "@/components/coach-week";
import { Empty, PageHeader } from "@/components/ui";
import { coachWeek } from "@/lib/domain/week-ahead";
import { shownNotes } from "@/server/coach-shown";
import { getContext } from "@/server/context";
import { coachData } from "@/server/queries";

export const metadata = { title: "Coach" };

/** De coach voor nu, achter het advies op Home: wat je deed, wat eraan komt en waar je rekening mee houdt. */
export default async function Week({ searchParams }: { searchParams: Promise<{ punt?: string }> }) {
  const ctx = await getContext(), { punt } = await searchParams, d = await coachData(ctx), { week } = await shownNotes(ctx, d);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/", label: "Home" }} title="Coach" sub="Deze week" />
      <div className="space-y-4"><CoachWeekCard week={coachWeek(d, ctx.weekGoal)} today={ctx.today} />{week ? <CoachNotes notes={week} open={punt} /> : <Empty title="Nog niets opgevallen" text="Na je volgende training staat hier wat er deze week opviel." />}</div>
    </div>
  );
}
