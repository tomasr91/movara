// Maakt een kort verslag van elke nieuwe training en stuurt dat als melding. Doet niets zolang meldingen in Movara uit staan.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { appendFile, readFile, rm, writeFile } from "node:fs/promises";
import { vorige } from "./bewaar.mjs";
import { addDays, fromInbox, newReports, ownGoals, stillBusy } from "./verslag.mjs";
import { stuur } from "./webpush.mjs";

const TOESTEL = "meldingen/toestel.json", STAND = "meldingen/stand.json", TEST = !!process.env.MELD_TEST, EINDE = Date.now() + 150 * 60_000;
const lees = (f) => readFile(f, "utf8").then(JSON.parse).catch(() => null);
const git = (...a) => execFileSync("git", a, { stdio: "ignore" });
function vastleggen(tekst) {
  if (TEST) return;
  // Draait ook in de map van een tweede persoon, waar een van beide nog kan ontbreken.
  for (const map of ["inbox", "meldingen"]) try { git("add", "-A", map); } catch { /* bestaat nog niet */ }
  try { git("diff", "--cached", "--quiet"); return; } catch { /* er is iets veranderd */ }
  git("commit", "-m", tekst);
  // De app kan op hetzelfde moment bewaren, dan is een tweede poging nodig.
  for (let i = 1; ; i++) try { git("pull", "--rebase", "-X", "theirs"); git("push"); return; } catch (e) { if (i === 5) throw e; execFileSync("sleep", [String(i * 2)]); }
}

/** Verstuurt wat er nog niet gemeld is. `bezig`: de training van vandaag kan nog doorgaan, dus daar komt nu niets over. */
async function meld(commit, bezig) {
  const toestel = await lees(TOESTEL);
  if (!toestel?.abonnement) { console.log("Meldingen staan uit."); return false; }
  const eigen = ownGoals((await lees("data/movara.json"))?.docs);
  const alles = fromInbox(await vorige("garmin"), commit, toestel.tijdzone || "Europe/Amsterdam", new Date(), eigen), vanaf = addDays(alles.today, -3), klaar = [];
  const data = bezig ? { ...alles, activities: alles.activities.filter((a) => a.date < alles.today), lifts: alles.lifts.filter((l) => l.date < alles.today) } : alles;
  let stand = await lees(STAND), weg = false, n = 0;
  if (stand?.toestel !== toestel.id && (!stand || toestel.nieuw)) {
    // Zelf net aangezet: één melding als bewijs dat het werkt. Wat er al was, hoeft dan niet meer.
    const nu = Object.fromEntries(newReports(data, {}, vanaf).map((m) => [m.date, m.parts]));
    klaar.push({ m: { title: "Meldingen staan aan", body: "Na je volgende training krijg je hier een kort verslag.", url: "#/" }, na: { toestel: toestel.id, gemeld: nu } });
    // Je telefoon krijgt soms vanzelf een nieuw adres. Dan gaan de verslagen gewoon door waar ze waren.
  } else for (const m of newReports(data, stand.gemeld, vanaf)) klaar.push({ m, na: { toestel: toestel.id, gemeld: { ...stand.gemeld, [m.date]: m.parts } } });

  for (const { m, na } of klaar) {
    const uit = await stuur(toestel, { title: m.title, body: m.body, url: m.url }).catch((e) => { console.log(`Melden lukte niet: ${e.name}.`); return "fout"; });
    if (uit === "weg") { weg = true; break; }
    if (uit === "fout") break;
    n++; stand = { ...na, gemeld: { ...stand?.gemeld, ...na.gemeld } };
  }
  if (stand) { stand.gemeld = Object.fromEntries(Object.entries(stand.gemeld).filter(([d]) => d >= addDays(data.today, -14))); if (n) await writeFile(STAND, JSON.stringify(stand, null, 1)); }
  // Je telefoon kent dit adres niet meer. Movara meldt zich opnieuw aan zodra je de app opent.
  if (weg) await rm(TOESTEL);
  console.log(`${n} ${n === 1 ? "melding" : "meldingen"} verstuurd.`);
  vastleggen("Meldingen bijgewerkt");
  return !weg;
}

let commit = await vorige("commit"), rest = stillBusy(commit), door = await meld(commit, rest > 0);
// Wachten kost minuten, dus dat doet een tweede taak, en alleen als het nodig is.
if (door && rest > 0 && process.env.GITHUB_OUTPUT && !process.env.WACHTEN) { await appendFile(process.env.GITHUB_OUTPUT, "bezig=true\n"); door = false; }
// Net een set of een rit gezien: wacht tot er een tijd niets bij kwam. Pas dan is de training klaar en klopt het verslag.
while (door && rest > 0) {
  console.log(`Mogelijk nog aan het trainen. Over ${Math.ceil(rest / 60_000)} minuten opnieuw kijken.`);
  if (TEST) break;
  await new Promise((ok) => setTimeout(ok, rest + 5000));
  git("pull", "--rebase");
  try { execFileSync("node", [path.join(import.meta.dirname, "commit.mjs")], { stdio: "inherit" }); } catch { console.log("Opnieuw ophalen lukte niet, het verslag gaat uit van wat er al was."); }
  vastleggen("Nieuwe gegevens opgehaald");
  commit = await vorige("commit"); rest = Date.now() < EINDE ? stillBusy(commit) : 0;
  if (rest === 0) door = await meld(commit, false);
}
