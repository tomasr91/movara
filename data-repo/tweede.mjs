// Zoekt de map van de tweede persoon, zoals personen/anna. Er hoort één paar geheimen bij, dus bij meer dan één map gebeurt er niets.
import { appendFile, readdir } from "node:fs/promises";

const mappen = (await readdir("personen", { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory() && /^[\w-]+$/.test(d.name));
if (mappen.length > 1) console.log("Er staan meer mappen in personen/. Ophalen werkt voor één tweede persoon.");
if (mappen.length === 1 && process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `map=personen/${mappen[0].name}\n`);
