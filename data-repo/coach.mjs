// Zet het advies van de app op een rij en controleert of de teksten van Claude in inbox/coach.json daarbij passen.
// Draai dit voor en na het schrijven: node coach.mjs. Bij een tegenspraak eindigt het met een fout, dan niet bewaren.
import { readFile } from "node:fs/promises";
import { vorige } from "./bewaar.mjs";
import { appAdvice, checkCoach, fromInbox, ownGoals } from "./verslag.mjs";

const lees = (f) => readFile(f, "utf8").then(JSON.parse);
const d = fromInbox(await vorige("garmin"), await vorige("commit"), "Europe/Amsterdam", new Date(), ownGoals((await lees("data/movara.json")).docs));
console.log(JSON.stringify(appAdvice(d), null, 1));
const fout = checkCoach(await lees("inbox/coach.json"), d);
console.log(fout.length ? `\nKlopt niet:\n- ${fout.join("\n- ")}` : "\nAlles klopt met het schema en de rustdagen.");
process.exitCode = fout.length ? 1 : 0;
