import { expect, test, type Page } from "@playwright/test";

export const iso = (daysAgo = 0) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam" }).format(Date.now() - daysAgo * 86_400_000);

/** Wat een gebruiker doet, gelijk voor de versie met en zonder server. De tests bouwen op elkaar voort. */
export function flows(o: { page: () => Page; prefix: string; inDemo?: () => Promise<void> }) {
  let page: Page;
  test.beforeEach(() => { page = o.page(); });
  const go = (p: string) => page.goto(o.prefix + p), sheet = () => page.getByRole("dialog");

  const basis = () => {
    test("lege app toont een begin, geen cijfers", async () => {
      await go("/"); await expect(page.getByText("Begin met je eerste gegevens")).toBeVisible();
      for (const p of ["/activiteiten", "/activiteiten/dashboard", "/activiteiten/kalender", "/training", "/training/oefeningen", "/voeding/maaltijden", "/voeding/historie", "/analyse", "/analyse/kracht", "/analyse/spiergroepen", "/analyse/hardlopen", "/analyse/lichaam", "/analyse/herstel", "/analyse/week", "/coach", "/coach/chat?vraag=x", "/coach/adviezen", "/doelen", "/instellingen", "/instellingen/integraties", "/instellingen/gegevens"]) {
        await go(p); await expect(page.locator("main h1").first()).toBeVisible(); await expect(page.getByText(/^(Niet gevonden|Deze pagina laadt niet)$/), p).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${p} loopt buiten beeld`).toBeLessThanOrEqual(0);
      }
    });

    async function addActivity(sport: string, date: string, duration: string, km?: string) {
      await go("/activiteiten/nieuw");
      await page.getByLabel("Sport", { exact: true }).selectOption({ label: sport });
      await page.getByLabel("Datum").fill(date); await page.getByLabel("Starttijd").fill("08:00"); await page.getByLabel("Duur").fill(duration);
      if (km) await page.getByLabel("Afstand").fill(km);
      await page.getByRole("button", { name: "Activiteit opslaan" }).click();
      await expect(page).toHaveURL(/activiteiten\/[0-9a-f-]{36}$/);
    }

    test("activiteit toevoegen, aanpassen en verwijderen", async () => {
      await go("/activiteiten/nieuw"); await page.getByLabel("Duur").fill("abc"); await page.getByRole("button", { name: "Activiteit opslaan" }).click();
      await expect(page.getByText(/Vul de duur in/)).toBeVisible();
      await addActivity("Hardlopen", iso(), "50:00", "10");
      await expect(page.getByText("5:00").first()).toBeVisible();
      await page.goto(`${page.url()}/bewerken`) ; await page.getByLabel("Afstand").fill("8"); await page.getByRole("button", { name: "Wijzigingen opslaan" }).click();
      await expect(page).toHaveURL(/activiteiten\/[0-9a-f-]{36}$/); await expect(page.getByText("6:15").first()).toBeVisible();
      await page.getByRole("button", { name: /verwijderen/i }).click();
      await expect(page).toHaveURL(/\/activiteiten$/); await expect(page.getByRole("button", { name: "Ongedaan maken" })).toBeVisible();
      await addActivity("Hardlopen", iso(), "30:00", "6"); await addActivity("Hardlopen", iso(400), "35:00", "6"); await addActivity("Fietsen", iso(1), "1:30:00", "40");
    });

    test("filters op sport en periode", async () => {
      await go("/activiteiten"); const rows = page.locator('main a[href*="/activiteiten/"][href*="-"]');
      await expect(rows).toHaveCount(3);
      await page.getByLabel("Sport", { exact: true }).selectOption("run"); await expect(rows).toHaveCount(2);
      await go(`/activiteiten?van=${iso(30)}`); await expect(rows).toHaveCount(2);
      await go(`/activiteiten?van=${iso(30)}&sport=ride`); await expect(rows).toHaveCount(1);
      await go("/activiteiten/dashboard?periode=alles"); await expect(page.getByText("3 sportmomenten, alle gegevens")).toBeVisible();
    });

    let planUrl = "";
    test("schema maken", async () => {
      await go("/training/schema/nieuw"); await page.getByLabel("Naam").fill("Push");
      await page.getByRole("button", { name: "Oefening toevoegen" }).click(); await page.getByLabel("Oefening zoeken").fill("bench press"); await sheet().getByRole("button", { name: /^Bench press/ }).first().click();
      await page.getByLabel("Sets").fill("2"); await page.getByLabel("Gewicht").fill("60");
      await page.getByRole("button", { name: "Schema opslaan" }).click(); await expect(page).toHaveURL(/\/training$/); planUrl = page.url();
      await expect(page.getByText("Push").first()).toBeVisible();
    });

    async function train(kg: string, reps: string) {
      await page.goto(planUrl) ; await page.getByRole("button", { name: /^Start Push/ }).click(); await page.waitForURL(/sessie/);
      for (const n of [1, 2]) {
        await page.getByLabel(`Set ${n}, gewicht`).fill(kg); await page.getByLabel(`Set ${n}, herhalingen`).fill(reps);
        await page.getByRole("button", { name: `Set ${n} afvinken` }).click();
      }
      await expect(page.getByText("2 van 2 sets")).toBeVisible();
    }
    test("training uitvoeren, sets overleven herladen, volume en record kloppen", async () => {
      await train("60", "10"); await expect(page.getByLabel("Rusttijd")).toBeVisible();
      await page.waitForTimeout(1500); await page.reload(); await expect(page.getByText("2 van 2 sets")).toBeVisible();
      await page.getByRole("button", { name: "Afronden" }).click(); await expect(sheet().getByText("1.200 kg")).toBeVisible();
      await sheet().getByLabel("Duur").fill("45"); await page.getByRole("button", { name: "Opslaan en afronden" }).click(); await expect(page).toHaveURL(/activiteiten\//);
      await expect(page.locator("dl")).toContainText("1.200");
      await train("70", "8"); await page.getByRole("button", { name: "Afronden" }).click(); await sheet().getByLabel("Duur").fill("40"); await page.getByRole("button", { name: "Opslaan en afronden" }).click(); await expect(page).toHaveURL(/activiteiten\//);
      // Epley: 70 × (1 + 8/30) = 88,7. De eerste training was de nulmeting.
      await expect(page.getByText(/88,7/).first()).toBeVisible();
    });

    test("eiwit wordt opgeteld", async () => {
      await go("/voeding");
      for (const g of ["40", "25"]) {
        await page.getByRole("button", { name: "Voeding toevoegen" }).first().click(); await sheet().getByText("Los eiwit", { exact: true }).click();
        await sheet().getByLabel("Eiwit").fill(g); await sheet().getByRole("button", { name: "Toevoegen", exact: true }).click(); await expect(sheet()).toHaveCount(0);
      }
      await expect(page.locator("main").getByText(/^65/).first()).toBeVisible();
    });

    test("snelknoppen op Home voegen in één tik toe en onthouden je eigen portie", async () => {
      await go("/"); const kwark = page.getByRole("button", { name: /^Kwark toevoegen/ });
      for (const n of ["Yoghurt", "Kwark", "Scoop whey", "Ei"]) await expect(page.getByRole("button", { name: new RegExp(`^${n} toevoegen`) })).toBeVisible();
      await expect(page.getByText("Beste tip van de coach")).toBeVisible();
      await kwark.click(); await expect(kwark).toContainText("1×"); await expect(page.locator("main").getByText("90", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Ongedaan maken" }).last().click(); await expect(kwark).not.toContainText("1×"); await expect(page.locator("main").getByText("65", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Producten en porties" }).click(); await sheet().getByRole("button", { name: /^Kwark/ }).click();
      await sheet().getByRole("button", { name: /Wijzigen/ }).click(); await sheet().getByLabel("Product zoeken").fill("volle kwark"); await sheet().getByRole("button", { name: /^Volle kwark/ }).click();
      await sheet().getByLabel("Standaardportie").fill("200"); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet().getByText("Volle kwark, 200 g")).toBeVisible();
      await sheet().getByRole("button", { name: "Snelknop toevoegen" }).click(); await sheet().getByRole("button", { name: /van het etiket/ }).click();
      await sheet().getByLabel("Naam").fill("Eigen skyr"); await sheet().getByLabel("Eiwit").fill("11"); await sheet().getByLabel("Portie").fill("180"); await sheet().getByRole("button", { name: "Opslaan" }).click();
      await expect(sheet().getByText("Eigen skyr").first()).toBeVisible(); await sheet().getByLabel("Naam op de knop").fill("Skyr"); await sheet().getByLabel("Standaardportie").fill("180"); await sheet().getByRole("button", { name: "Opslaan" }).click();
      await expect(sheet().getByText(/Eigen skyr, /)).toBeVisible(); await page.keyboard.press("Escape");
      await page.reload(); await expect(kwark).toContainText("200 g"); await expect(kwark).toContainText("+15 g"); await expect(page.getByRole("button", { name: /^Skyr toevoegen/ })).toContainText("+20 g");
    });

    test("gewicht en eiwitdoel", async () => {
      await go("/analyse/lichaam"); await page.getByRole("button", { name: /Gewicht/ }).first().click();
      await sheet().getByLabel("Gewicht").fill("80,5"); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet()).toHaveCount(0);
      await expect(page.getByText("80,5").first()).toBeVisible();
      await go("/instellingen"); await page.getByLabel("Gram eiwit per kilo").fill("2"); await expect(page.getByText(/160 g per dag bij 80,5 kg/)).toBeVisible();
      await page.getByRole("button", { name: "Instellingen opslaan" }).click(); await expect(page.getByText("Instellingen opgeslagen")).toBeVisible();
      await go("/voeding"); await expect(page.getByText(/160/).first()).toBeVisible();
    });

    test("grafieken komen uit de database, met vergelijking", async () => {
      await go("/activiteiten/dashboard"); await expect(page.locator(".recharts-surface").first()).toBeVisible();
      await go("/analyse/week"); await expect(page.locator("main")).toContainText(/hardlo|km/i);
    });

    test("doel toevoegen en verwijderen", async () => {
      await go("/doelen"); await page.getByRole("button", { name: "Doel", exact: true }).click();
      await sheet().getByLabel("Doel", { exact: true }).fill("3"); await sheet().getByRole("button", { name: "Toevoegen" }).click();
      await expect(page.getByText("2 van 3 keer")).toBeVisible();
      await page.getByRole("button", { name: /aanpassen$/ }).click(); await sheet().getByRole("button", { name: "Verwijderen" }).click(); await expect(page.getByText("Nog geen doelen")).toBeVisible();
    });
  };
  const coach = () => {
    test("coach beantwoordt vaste en vrije vragen", async () => {
      await go("/coach/chat"); const ask = async (q: string) => { await page.getByLabel("Vraag aan de coach").fill(q); await page.getByRole("button", { name: "Versturen" }).click(); };
      await ask("Zit mijn eiwit goed?"); await expect(page.getByText("Je eiwit zit goed (1).")).toBeVisible();
      await ask("WEIGER dit"); await expect(page.getByText(/geen antwoord geven/)).toBeVisible();
      await page.reload(); await expect(page.getByText("Je eiwit zit goed (1).")).toBeVisible(); await expect(page.getByText("WEIGER dit")).toHaveCount(0);
      await ask("En nu?"); await expect(page.getByText("Je eiwit zit goed (3).")).toBeVisible();
    });

    test("fotoherkenning vult voeding in na controle", async () => {
      await go("/voeding"); await page.getByRole("button", { name: "Voeding toevoegen" }).first().click(); await sheet().getByText("Foto", { exact: true }).click();
      const shot = await page.screenshot({ type: "jpeg" });
      await sheet().getByLabel("Foto van je maaltijd").setInputFiles({ name: "bord.jpg", mimeType: "image/jpeg", buffer: shot });
      await expect(sheet().getByLabel("Product").first()).toHaveValue("Kipfilet"); await sheet().getByRole("button", { name: /toevoegen/i }).last().click();
      await expect(page.locator("main").getByText("Kipfilet").first()).toBeVisible();
    });

    test("demo is apart en raakt eigen gegevens niet", async () => {
      test.setTimeout(90_000);
      await go("/instellingen/gegevens"); await page.getByRole("button", { name: "Demo bekijken" }).click(); await expect(page.getByText("Demo-gegevens.")).toBeVisible({ timeout: 60_000 });
      await go("/coach"); await expect(page.getByText(/belangrijkste verbeterpunten/)).toBeVisible();
      const card = page.locator("details").first(); await card.locator("summary").click(); await card.getByRole("button", { name: "Dit ga ik doen" }).click(); await expect(page.getByText(/Je werkt aan/)).toBeVisible();
      await go("/coach/adviezen"); await expect(page.getByText("Loopt nu")).toBeVisible(); await page.getByRole("button", { name: "Stoppen" }).first().click(); await expect(page.getByText("Loopt nu")).toHaveCount(0);
      await o.inDemo?.();
      await go("/instellingen/gegevens"); await page.getByRole("main").getByRole("button", { name: "Naar mijn gegevens" }).click(); await expect(page.getByText("Demo-gegevens.")).toHaveCount(0);
      await go("/activiteiten?sport=ride"); await expect(page.locator('main a[href*="/activiteiten/"][href*="-"]')).toHaveCount(1);
    });

    test("wissen vraagt bevestiging en laat een lege app achter", async () => {
      await go("/instellingen/gegevens"); await page.getByRole("button", { name: "Alles wissen" }).click(); await expect(sheet().getByRole("button", { name: "Definitief wissen" })).toBeDisabled();
      await sheet().getByLabel(/Typ WIS ALLES/).fill("WIS ALLES"); await sheet().getByRole("button", { name: "Definitief wissen" }).click(); await expect(page.getByText("Alles is gewist")).toBeVisible();
      await go("/"); await expect(page.getByText("Begin met je eerste gegevens")).toBeVisible();
    });
  };
  return { basis, coach };
}
