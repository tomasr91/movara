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
      for (const p of ["/activiteiten", "/instellingen/voeding", "/analyse", "/lichaam", "/coach", "/coach/chat?vraag=x", "/coach/adviezen", "/doelen", "/instellingen", "/instellingen/integraties", "/instellingen/gegevens"]) {
        await go(p); await expect(page.locator("main h1").first()).toBeVisible(); await expect(page.getByText(/^(Niet gevonden|Deze pagina laadt niet)$/), p).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${p} loopt buiten beeld`).toBeLessThanOrEqual(0);
      }
    });

    async function addActivity(sport: string, date: string, duration: string, km?: string, time = "08:00") {
      await go("/activiteiten/nieuw");
      await page.getByLabel("Sport", { exact: true }).selectOption({ label: sport });
      await page.getByLabel("Datum").fill(date); await page.getByLabel("Starttijd").fill(time); await page.getByLabel("Duur").fill(duration);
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

    test("heatmap opent een dag, met gemiddelde en trend eronder", async () => {
      await go("/activiteiten"); const rows = page.locator('main a[href*="/activiteiten/"][href*="-"]:not([href*="nieuw"])');
      await expect(rows).toHaveCount(1); await expect(page.getByRole("navigation", { name: "Onderdelen" })).toHaveCount(0);
      await go(`/activiteiten?dag=${iso(400)}`); await expect(rows).toHaveCount(1); await page.getByRole("link", { name: "Vorige dag" }).click(); await expect(rows).toHaveCount(0);
      await go(`/activiteiten?dag=${iso(1)}`); await expect(rows).toHaveCount(1); await expect(rows).toContainText("Fietsen"); await rows.click(); await page.getByRole("link", { name: "Activiteiten", exact: true }).first().click(); 
      const cell = page.getByTestId("heatmap").locator(`a[href$="dag=${iso(1)}"]`); await go("/activiteiten"); await expect(cell).toHaveAccessibleName(/, cardio$/); await cell.click(); await expect(rows).toContainText("Fietsen"); await expect(cell).toHaveAttribute("aria-current", "date");
      // Elektrisch naar werk krijgt een eigen soort en telt niet als sportmoment.
      const mean = page.locator("dd").first(); await go("/activiteiten"); const before = await mean.innerText(); await addActivity("Elektrisch naar werk", iso(3), "25:00", "9"); await go("/activiteiten"); await expect(page.getByTestId("heatmap").locator(`a[href$="dag=${iso(3)}"]`)).toHaveAccessibleName(/, elektrisch naar werk$/); await expect(mean).toHaveText(before);
      await go("/activiteiten"); await expect(page.locator("dt").getByText(/maand$/)).toHaveText(["Deze maand", "Vorige maand"]); await expect(page.locator(".recharts-surface").first()).toBeVisible();
      await page.getByRole("button", { name: "Toon als tabel" }).last().click(); await expect(page.getByRole("row")).toHaveCount(7);
    });

    test("krachttraining toevoegen kan, trainen in de app niet", async () => {
      await addActivity("Krachttraining", iso(), "45:00", undefined, "00:05"); await addActivity("Krachttraining", iso(), "40:00", undefined, "04:00");
      for (const p of ["/", "/activiteiten"]) { await go(p); await expect(page.locator("main h1").first()).toBeVisible(); await expect(page.locator("main")).not.toContainText(/schema|start training/i); }
      await expect(page.locator('main a[href*="/activiteiten/"][href*="-"]:not([href*="nieuw"])')).toHaveCount(3);
      await page.getByRole("button", { name: "Iets toevoegen" }).click(); await expect(sheet().getByRole("button", { name: "Activiteit" })).toBeVisible(); await expect(sheet()).not.toContainText(/start/i); await page.keyboard.press("Escape");
    });

    test("eiwit wordt opgeteld", async () => {
      await go("/");
      for (const g of ["40", "25"]) {
        await page.getByRole("button", { name: "Iets anders" }).click(); await sheet().getByText("Los eiwit", { exact: true }).click();
        await sheet().getByLabel("Eiwit").fill(g); await sheet().getByRole("button", { name: "Toevoegen", exact: true }).click(); await expect(sheet()).toHaveCount(0);
      }
      await expect(page.locator("main").getByText(/^65/).first()).toBeVisible();
    });

    test("vaste porties in één tik, met grammen eiwit en ongedaan maken", async () => {
      await go("/"); const total = (n: string) => expect(page.getByTestId("eiwit")).toHaveText(n), kwark = page.getByRole("button", { name: /^Kwark toevoegen/ });
      const undo = async (text: string) => { await page.locator("li").filter({ hasText: text }).getByRole("button", { name: "Ongedaan maken" }).click(); };
      for (const n of ["Yoghurt", "Kwark", "Scoop whey", "Ei"]) await expect(page.getByRole("button", { name: new RegExp(`^${n} toevoegen, \\d+ g eiwit`) })).toBeVisible();
      await expect(page.locator("main")).not.toContainText(/tip van de coach/i); await expect(page.getByRole("navigation", { name: "Hoofdmenu" }).first()).not.toContainText("Voeding");
      await expect(kwark).toContainText("25 g"); await kwark.click(); await total("90"); await undo("Kwark toegevoegd"); await total("65");
      // Een andere vaste portie, en een eigen product van het etiket als knop.
      await page.getByRole("button", { name: "Knoppen aanpassen" }).click(); await sheet().getByRole("button", { name: /^Kwark/ }).click();
      await sheet().getByRole("button", { name: /Wijzigen/ }).click(); await sheet().getByLabel("Product zoeken").fill("volle kwark"); await sheet().getByRole("button", { name: /^Volle kwark/ }).click();
      await sheet().getByLabel("Vaste portie").fill("200"); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet().getByText("Volle kwark, 200 g")).toBeVisible();
      await sheet().getByRole("button", { name: "Knop toevoegen" }).click(); await sheet().getByRole("button", { name: /van het etiket/ }).click();
      await sheet().getByLabel("Naam").fill("Eigen skyr"); await sheet().getByLabel("Eiwit").fill("11"); await sheet().getByLabel("Portie").fill("180"); await sheet().getByRole("button", { name: "Opslaan" }).click();
      await expect(sheet().getByText("Eigen skyr").first()).toBeVisible(); await sheet().getByLabel("Naam op de knop").fill("Skyr"); await sheet().getByLabel("Vaste portie").fill("180"); await sheet().getByRole("button", { name: "Opslaan" }).click();
      await expect(sheet().getByText(/Eigen skyr, /)).toBeVisible(); await page.keyboard.press("Escape");
      // Volle kwark 7,5 en eigen skyr 11 per 100 gram, boven op 65.
      await page.reload();
      for (const [name, n] of [["Kwark", "80"], ["Skyr", "85"]]) { await page.getByRole("button", { name: new RegExp(`^${name} toevoegen`) }).click(); await total(n); await undo(`${name} toegevoegd`); await total("65"); }
    });

    test("nieuw product vanaf Home staat meteen op de dag en als knop", async () => {
      await go("/"); const total = (n: string) => expect(page.getByTestId("eiwit")).toHaveText(n), pudding = page.getByRole("button", { name: /^Pudding toevoegen/ });
      await expect(page.getByRole("button", { name: "Meer", exact: true })).toHaveCount(0);
      await page.getByRole("button", { name: "Iets anders" }).click(); await sheet().getByLabel("Product zoeken").fill("Pudding"); await sheet().getByRole("button", { name: "Nieuw product" }).click(); await expect(sheet().getByLabel("Naam")).toHaveValue("Pudding");
      await sheet().getByLabel("Vaste portie").fill("150"); await sheet().getByLabel("Eiwit").fill("200"); await sheet().getByRole("button", { name: "Toevoegen", exact: true }).click(); await expect(page.getByText(/niet meer eiwit in zitten/)).toBeVisible();
      await sheet().getByLabel("Eiwit").fill("20"); await sheet().getByRole("button", { name: "Toevoegen", exact: true }).click(); await expect(sheet()).toHaveCount(0); await total("85"); await expect(pudding).toContainText("20 g");
      await page.locator("main").getByRole("button", { name: /^Pudding\s*150 g/ }).click(); await sheet().getByRole("button", { name: "Verwijderen" }).click(); await total("65");
      // Naar Meer verplaatsen, daar gebruiken en weghalen.
      await page.getByRole("button", { name: "Knoppen aanpassen" }).click(); await sheet().getByRole("button", { name: /^Pudding/ }).click(); await sheet().getByLabel("Bovenaan").click(); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet().getByText("Onder Meer", { exact: true })).toBeVisible(); await page.keyboard.press("Escape");
      await expect(pudding).toHaveCount(0); await page.getByRole("button", { name: "Meer", exact: true }).click(); await expect(pudding).toBeVisible();
      await page.getByRole("button", { name: "Pudding aanpassen" }).click(); await sheet().getByRole("button", { name: "Knop weghalen" }).click(); await expect(sheet()).toHaveCount(0); await expect(page.getByRole("button", { name: "Meer", exact: true })).toHaveCount(0);
    });

    test("gisteren alsnog invullen met wat je elke dag neemt", async () => {
      await go("/"); await page.reload(); const total = (n: string) => expect(page.getByTestId("eiwit")).toHaveText(n), daily = page.getByRole("button", { name: "Dagelijkse dingen toevoegen" });
      await page.getByRole("button", { name: "Knoppen aanpassen" }).click(); await sheet().getByRole("button", { name: /^Yoghurt/ }).click(); await sheet().getByLabel("Elke dag").click(); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet().getByText(/elke dag$/)).toBeVisible(); await page.keyboard.press("Escape");
      // Een bestaand product, meteen als knop bewaard en daarna op elke dag gezet.
      await page.getByRole("button", { name: "Iets anders" }).click(); await sheet().getByLabel("Product zoeken").fill("gemengde noten"); await sheet().getByRole("button", { name: /^Ongezouten gemengde noten\s*18 g/ }).click(); await sheet().getByLabel("Knop op Home").click(); await sheet().getByRole("button", { name: "Toevoegen", exact: true }).click(); await expect(sheet()).toHaveCount(0); await total("70");
      await page.locator("main").getByRole("button", { name: /^Ongezouten gemengde noten\s*25 g/ }).click(); await sheet().getByRole("button", { name: "Verwijderen" }).click(); await total("65");
      await page.getByRole("button", { name: "Knoppen aanpassen" }).click(); await sheet().getByRole("button", { name: /^Ongezouten gemengde noten/ }).click(); await sheet().getByLabel("Naam op de knop").fill("Noten"); await sheet().getByLabel("Elke dag").click(); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet().getByRole("button", { name: /^Noten/ })).toBeVisible(); await page.keyboard.press("Escape");
      await page.getByRole("link", { name: "Vorige dag" }).click(); await expect(page.getByRole("heading", { name: "Gisteren" })).toBeVisible(); await total("0"); await expect(daily).toContainText("Yoghurt en noten");
      // 150 g yoghurt is 15 g eiwit, 25 g noten 4,5 g.
      await daily.click(); await total("20"); await expect(daily).toHaveCount(0);
      await expect(page.locator("main").getByRole("button", { name: /^Ongezouten gemengde noten\s*25 g/ })).toBeVisible();
      await page.locator("li").filter({ hasText: "dagelijkse dingen toegevoegd" }).getByRole("button", { name: "Ongedaan maken" }).click(); await total("0"); await expect(daily).toBeVisible();
      await page.getByRole("link", { name: "Volgende dag" }).click(); await expect(page.getByRole("heading", { name: "Vandaag" })).toBeVisible(); await total("65");
      await go("/voeding?toevoegen=1"); await expect(sheet().getByText("Voeding toevoegen")).toBeVisible(); await page.keyboard.press("Escape"); await expect(sheet()).toHaveCount(0);
    });

    test("gewicht en eiwitdoel", async () => {
      await go("/"); await expect(page.getByRole("button", { name: "Bereken met je gewicht" })).toBeVisible();
      await go("/lichaam"); await page.mouse.move(1, 1); await expect(page.locator("[data-sonner-toast]")).toHaveCount(0, { timeout: 15_000 }); await page.getByRole("button", { name: /Gewicht/ }).first().click();
      await sheet().getByLabel("Gewicht").fill("80,5"); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet()).toHaveCount(0);
      await expect(page.getByText("80,5").first()).toBeVisible();
      await go("/instellingen"); await page.getByLabel("Gram eiwit per kilo").fill("2"); await expect(page.getByText(/160 g per dag bij 80,5 kg/)).toBeVisible();
      await page.getByRole("button", { name: "Instellingen opslaan" }).click(); await expect(page.getByText("Instellingen opgeslagen")).toBeVisible();
      // Op Home rekent een ander gewicht meteen door, en het staat daarna ook bij Lichaam.
      await go("/"); await page.getByRole("button", { name: "van 160 g eiwit" }).click(); await expect(sheet()).toContainText("80,5 kg × 2 g per kilo"); await expect(sheet().getByRole("button", { name: "Opslaan" })).toBeDisabled();
      await sheet().getByLabel("Gewicht").fill("90"); await expect(sheet()).toContainText("180 g eiwit per dag"); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet()).toHaveCount(0);
      await expect(page.getByRole("button", { name: "van 180 g eiwit" })).toBeVisible(); await go("/lichaam"); await expect(page.getByText("90").first()).toBeVisible();
      await go("/"); await page.getByRole("button", { name: "van 180 g eiwit" }).click(); await sheet().getByLabel("Gewicht").fill("80,5"); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(page.getByRole("button", { name: "van 160 g eiwit" })).toBeVisible();
    });

    test("een venster blijft boven het toetsenbord", async () => {
      await page.setViewportSize({ width: 412, height: 840 }); await go("/lichaam"); await page.getByRole("button", { name: /Gewicht/ }).first().click();
      const save = sheet().getByRole("button", { name: "Opslaan" }), bottom = async () => { const b = (await save.boundingBox())!; return b.y + b.height; };
      // Een echt toetsenbord is er in de test niet: alleen het zichtbare deel wordt kleiner, net als op Android.
      const keyboard = (h: number) => page.evaluate((h) => { const v = window.visualViewport!; Object.defineProperty(v, "height", { configurable: true, get: () => window.innerHeight - h }); v.dispatchEvent(new Event("resize")); }, h);
      expect(await bottom()).toBeGreaterThan(700); await keyboard(390); await expect.poll(bottom).toBeLessThan(450); expect((await sheet().boundingBox())!.y).toBeGreaterThanOrEqual(0);
      await keyboard(0); await expect.poll(bottom).toBeGreaterThan(700); await page.keyboard.press("Escape"); await expect(sheet()).toHaveCount(0);
    });

    test("grafieken komen uit de database, met vergelijking", async () => {
      // Op Home staan de cijfers alleen in beeld zolang je een spier ingedrukt houdt.
      await go("/"); const figure = page.getByRole("img", { name: /^Aandacht per spiergroep/ }), tip = page.getByRole("tooltip"); await expect(figure).toBeVisible(); await expect(tip).toHaveCount(0);
      await figure.evaluate((e) => e.scrollIntoView({ block: "center" })); const thigh = (await figure.locator('[data-muscle="quads"]').first().boundingBox())!, at = { clientX: thigh.x + thigh.width / 2, clientY: thigh.y + thigh.height / 2, pointerType: "touch", pointerId: 1, isPrimary: true, bubbles: true };
      await figure.dispatchEvent("pointerdown", at); await expect(tip).toContainText("Quadriceps"); await expect(tip).toContainText("2:00 u"); await figure.dispatchEvent("pointerup", at); await expect(tip).toHaveCount(0);
      const only = page.getByRole("button", { name: "Cardio", exact: true }); await expect(only).toHaveAttribute("aria-pressed", "false"); await expect(figure).toHaveAccessibleName(/cardio en kracht samen/);
      await only.click(); await expect(figure).toHaveAccessibleName(/dagen, cardio$/); await only.click(); await expect(figure).toHaveAccessibleName(/cardio en kracht samen/);
      await go("/analyse"); await expect(page.getByRole("img", { name: /^Aandacht per spiergroep/ })).toBeVisible(); await expect(page.getByRole("navigation", { name: "Onderdelen" })).toHaveCount(0);
      // 30 minuten hardlopen vandaag en 90 minuten fietsen gisteren: 30 × 1 + 90 × 1 voor de quadriceps.
      await expect(page.getByRole("listitem").filter({ hasText: "Quadriceps" })).toContainText("2:00 u");
      await page.getByRole("radio", { name: "Kracht" }).click(); await expect(page.getByText("2 krachttrainingen zonder sets tellen niet mee.")).toBeVisible();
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

    test("demo is apart en raakt eigen gegevens niet", async () => {
      test.setTimeout(90_000);
      await go("/instellingen/gegevens"); await page.getByRole("button", { name: "Demo bekijken" }).click(); await expect(page.getByText("Demo-gegevens.")).toBeVisible({ timeout: 60_000 });
      await go("/coach"); await expect(page.getByText(/belangrijkste verbeterpunten/)).toBeVisible();
      const card = page.locator("details").first(); await card.locator("summary").click(); await card.getByRole("button", { name: "Dit ga ik doen" }).click(); await expect(page.getByText(/Je werkt aan/)).toBeVisible();
      await go("/coach/adviezen"); await expect(page.getByText("Loopt nu")).toBeVisible(); await page.getByRole("button", { name: "Stoppen" }).first().click(); await expect(page.getByText("Loopt nu")).toHaveCount(0);
      await o.inDemo?.();
      await go("/instellingen/gegevens"); await page.getByRole("main").getByRole("button", { name: "Naar mijn gegevens" }).click(); await expect(page.getByText("Demo-gegevens.")).toHaveCount(0);
      await go(`/activiteiten?dag=${iso(1)}`); await expect(page.locator('main a[href*="/activiteiten/"][href*="-"]:not([href*="nieuw"])')).toHaveCount(1);
    });

    test("wissen vraagt bevestiging en laat een lege app achter", async () => {
      await go("/instellingen/gegevens"); await page.getByRole("button", { name: "Alles wissen" }).click(); await expect(sheet().getByRole("button", { name: "Definitief wissen" })).toBeDisabled();
      await sheet().getByLabel(/Typ WIS ALLES/).fill("WIS ALLES"); await sheet().getByRole("button", { name: "Definitief wissen" }).click(); await expect(page.getByText("Alles is gewist")).toBeVisible();
      await go("/"); await expect(page.getByText("Begin met je eerste gegevens")).toBeVisible();
    });
  };
  return { basis, coach };
}
