import { redirect } from "~/navigation";

/** Gewicht en maten staan bij Analyse. Oude snelkoppelingen op de telefoon komen hier nog langs. */
export default function Body() { redirect("/analyse?deel=gewicht"); }
