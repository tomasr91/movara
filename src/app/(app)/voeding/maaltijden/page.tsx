import { FoodManager } from "@/components/food-manager";
import { FoodTabs } from "@/components/tabs";
import { PageHeader } from "@/components/ui";
import { getContext } from "@/server/context";
import { foodLibrary, mealList } from "@/server/nutrition";

export const metadata = { title: "Maaltijden en producten" };
export default async function Meals() { const ctx = await getContext(), [meals, foods] = await Promise.all([mealList(ctx.profileId), foodLibrary(ctx.profileId)]); return <div className="mx-auto max-w-2xl"><PageHeader title="Maaltijden" /><FoodTabs /><FoodManager meals={meals} own={foods.filter((f) => f.own)} today={ctx.today} /></div>; }
