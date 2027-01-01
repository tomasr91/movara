import { redirect } from "next/navigation";

/** Doelen staan bij Instellingen. Oude snelkoppelingen op de telefoon komen hier nog langs. */
export default function Goals() { redirect("/instellingen/doelen"); }
