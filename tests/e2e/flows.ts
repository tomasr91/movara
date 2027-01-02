import { expect, test, type Page } from "@playwright/test";

export const iso = (daysAgo = 0) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam" }).format(Date.now() - daysAgo * 86_400_000);

/** Wat een gebruiker doet. De tests bouwen op elkaar voort. */
export function flows(o: { page: () => Page }) {
  let page: Page;
  test.beforeEach(() => { page = o.page(); });
  const go = (p: string) => page.goto(`/#${p}`), sheet = () => page.getByRole("dialog");
  const advanced = () => page.getByText("Geavanceerd", { exact: true }).click();
  const eaten = async () => { const d = page.getByTestId("gegeten"); if ((await d.getAttribute("open")) === null) await d.locator("summary").click(); };

  const basis = () => {
    test("lege app toont een begin, geen cijfers", async () => {
      await go("/"); await expect(page.getByText("Begin met je eerste gegevens")).toBeVisible();
      for (const p of ["/activiteiten", "/instellingen/voeding", "/analyse", "/lichaam", "/coach", "/coach/chat", "/doelen", "/instellingen", "/instellingen/doelen", "/instellingen/integraties", "/instellingen/gegevens"]) {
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
      // In de eerste dagen van een maand telt de grafiek die maand nog niet mee, dus ook iets in een eerdere maand.
      await addActivity("Fietsen", iso(45), "1:00:00", "25");
    });

    test("heatmap opent een dag, met gemiddelde en trend eronder", async () => {
      await go("/activiteiten"); const rows = page.getByTestId("rij");
      await expect(rows).toHaveCount(1); await expect(page.getByRole("navigation", { name: "Onderdelen" })).toHaveCount(0);
      await go(`/activiteiten?dag=${iso(400)}`); await expect(rows).toHaveCount(1); await page.getByRole("link", { name: "Vorige dag" }).click(); await expect(rows).toHaveCount(0);
      await go(`/activiteiten?dag=${iso(1)}`); await expect(rows).toHaveCount(1); await expect(rows).toContainText("Fietsen"); await expect(rows).toContainText("Verslag"); await rows.click(); await expect(page).toHaveURL(/verslag/); await page.getByText("Details en aanpassen").click(); await page.getByTestId("rij").click(); await expect(page).toHaveURL(/activiteiten\/0/);
      const cell = page.getByTestId("heatmap").locator(`a[href$="dag=${iso(1)}"]`); await go("/activiteiten"); await expect(cell).toHaveAccessibleName(/, cardio$/); await cell.click(); await expect(rows).toContainText("Fietsen"); await expect(cell).toHaveAttribute("aria-current", "date");
      // Elektrisch naar werk krijgt een eigen soort en telt niet als sportmoment.
      const counts = async () => { await go("/activiteiten"); await page.getByRole("button", { name: "Toon als tabel" }).last().click(); return page.getByRole("table").last().innerText(); }, before = await counts(); await addActivity("Elektrisch naar werk", iso(3), "25:00", "9"); await go("/activiteiten"); await expect(page.getByTestId("heatmap").locator(`a[href$="dag=${iso(3)}"]`)).toHaveAccessibleName(/, elektrisch naar werk$/); expect(await counts()).toBe(before);
      await go("/"); await go("/activiteiten"); await expect(page.locator(".recharts-surface").first()).toBeVisible();
      await page.getByRole("button", { name: "Toon als tabel" }).last().click(); await expect(page.getByRole("row")).toHaveCount(7);
    });

    test("krachttraining toevoegen kan, trainen in de app niet", async () => {
      await addActivity("Krachttraining", iso(), "45:00", undefined, "00:05"); await addActivity("Krachttraining", iso(), "40:00", undefined, "04:00");
      for (const p of ["/", "/activiteiten"]) { await go(p); await expect(page.locator("main h1").first()).toBeVisible(); await expect(page.locator("main")).not.toContainText(/schema|start training/i); }
      await expect(page.getByTestId("rij")).toHaveCount(3);
      // Geen zwevende knop. Een pagina die past scrollt niet, een langere stopt vlak onder de inhoud.
      const size = page.viewportSize()!, room = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      if (size.width < 1024) {
        await go("/"); await expect(page.getByRole("button", { name: /toevoegen$/i }).and(page.locator(".fixed *"))).toHaveCount(0);
        await expect(page.getByText("Afgelopen 7 dagen")).toBeVisible();
        await expect.poll(() => page.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); return innerHeight - 60 - document.querySelector("main")!.lastElementChild!.getBoundingClientRect().bottom; })).toBeLessThan(24);
        await page.setViewportSize({ ...size, height: 700 }); await go("/coach"); await expect(page.locator("main h1").first()).toBeVisible(); await expect.poll(room).toBe(0); await page.setViewportSize(size);
      }
    });

    test("eiwit wordt opgeteld", async () => {
      await go("/");
      for (const g of ["40", "25"]) {
        await page.getByRole("button", { name: "Gram eiwit" }).click();
        await sheet().getByLabel("Eiwit").fill(g); await sheet().getByRole("button", { name: "Toevoegen", exact: true }).click(); await expect(sheet()).toHaveCount(0);
      }
      await expect(page.locator("main").getByText(/^70/).first()).toBeVisible();
      // Zonder product, en weer weg te halen via de melding of de lijst.
      await page.getByRole("button", { name: "Gram eiwit" }).click(); await sheet().getByLabel("Eiwit").fill("12"); await page.keyboard.press("Enter"); await expect(page.getByTestId("eiwit")).toHaveText("82"); await expect(page.getByTestId("gegeten")).toContainText("12 g");
      await page.locator("li").filter({ hasText: "12 g eiwit toegevoegd" }).getByRole("button", { name: "Ongedaan maken" }).click(); await expect(page.getByTestId("eiwit")).toHaveText("70");
      // Een maaltijd in twee tikken.
      await page.getByRole("button", { name: "Maaltijd", exact: true }).click(); await expect(sheet().getByRole("listitem")).toHaveCount(3); await sheet().getByRole("button", { name: "Gewoon toevoegen, 30 g eiwit" }).click(); await expect(sheet()).toHaveCount(0); await expect(page.getByTestId("eiwit")).toHaveText("100"); await expect(page.getByTestId("gegeten")).toContainText(/Maaltijd\s*30 g/);
      await page.locator("li").filter({ hasText: "Maaltijd toegevoegd" }).getByRole("button", { name: "Ongedaan maken" }).click(); await expect(page.getByTestId("eiwit")).toHaveText("70");
    });

    test("vaste porties in één tik, met grammen eiwit en ongedaan maken", async () => {
      await go("/"); const total = (n: string) => expect(page.getByTestId("eiwit")).toHaveText(n), kwark = page.getByRole("button", { name: /^Kwark toevoegen/ });
      const undo = async (text: string) => { await page.locator("li").filter({ hasText: text }).getByRole("button", { name: "Ongedaan maken" }).click(); };
      for (const n of ["Yoghurt", "Kwark", "Scoop whey", "Ei"]) await expect(page.getByRole("button", { name: new RegExp(`^${n} toevoegen, \\d+ g eiwit`) })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Hoofdmenu" }).locator("visible=true").getByRole("link")).toHaveText(["Home", "Activiteiten", "Analyse"]);
      await expect(kwark).toContainText("25 g"); await kwark.click(); await total("95"); await undo("Kwark toegevoegd"); await total("70");
      // Een andere vaste portie, en een eigen product van het etiket als knop.
      await expect(page.getByText(/^Nog \d+ g$/)).toHaveCount(0); await expect(page.getByRole("button", { name: "Knoppen aanpassen" })).toHaveCount(0);
      await go("/instellingen/voeding"); const main = page.getByRole("main"); await main.getByRole("button", { name: /^Kwark/ }).click();
      await sheet().getByRole("button", { name: /Wijzigen/ }).click(); await sheet().getByLabel("Product zoeken").fill("volle kwark"); await sheet().getByRole("button", { name: /^Volle kwark/ }).click();
      await sheet().getByLabel("Vaste portie").fill("200"); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(main.getByText("Volle kwark, 200 g")).toBeVisible(); await expect(sheet()).toHaveCount(0);
      await main.getByRole("button", { name: "Knop", exact: true }).click(); await sheet().getByRole("button", { name: /van het etiket/ }).click();
      await sheet().getByLabel("Naam").fill("Eigen skyr"); await sheet().getByLabel("Eiwit").fill("11"); await sheet().getByLabel("Portie").fill("180"); await sheet().getByRole("button", { name: "Opslaan" }).click();
      await expect(sheet().getByText("Eigen skyr").first()).toBeVisible(); await sheet().getByLabel("Naam op de knop").fill("Skyr"); await sheet().getByLabel("Vaste portie").fill("180"); await sheet().getByRole("button", { name: "Opslaan" }).click();
      await expect(main.getByText(/Eigen skyr, /)).toBeVisible(); await expect(sheet()).toHaveCount(0);
      // Volle kwark 7,5 en eigen skyr 11 per 100 gram, boven op 70.
      await go("/"); await page.reload();
      for (const [name, n] of [["Kwark", "85"], ["Skyr", "90"]]) { await page.getByRole("button", { name: new RegExp(`^${name} toevoegen`) }).click(); await total(n); await undo(`${name} toegevoegd`); await total("70"); }
    });

    test("eigen product als knop, ook onder Meer", async () => {
      await go("/"); const total = (n: string) => expect(page.getByTestId("eiwit")).toHaveText(n), pudding = page.getByRole("button", { name: /^Pudding toevoegen/ });
      await expect(page.getByRole("button", { name: "Meer", exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Iets anders" })).toHaveCount(0);
      await go("/instellingen/voeding"); const main = page.getByRole("main"); await main.getByRole("button", { name: "Knop", exact: true }).click(); await sheet().getByRole("button", { name: /van het etiket/ }).click();
      await sheet().getByLabel("Naam").fill("Pudding"); await sheet().getByLabel("Eiwit").fill("13,33"); await sheet().getByLabel("Portie").fill("150"); await sheet().getByRole("button", { name: "Opslaan" }).click(); await sheet().getByLabel("Naam op de knop").fill("Pudding"); await sheet().getByLabel("Vaste portie").fill("150"); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(main.getByRole("button", { name: /^Pudding\s*Pudding/ })).toBeVisible();
      await go("/"); await expect(pudding).toContainText("20 g"); await pudding.click(); await total("90");
      await eaten(); await page.locator("main").getByRole("button", { name: /^Pudding\s*150 g/ }).click(); await sheet().getByRole("button", { name: "Verwijderen" }).click(); await total("70");
      // Naar Meer verplaatsen, daar gebruiken en weghalen.
      await go("/instellingen/voeding"); await page.getByRole("main").getByRole("button", { name: /^Pudding\s*Pudding/ }).click(); await sheet().getByLabel("Bovenaan").click(); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(page.getByText("Onder Meer", { exact: true })).toBeVisible(); await go("/"); await expect(page.getByTestId("eiwit")).toBeVisible();
      await expect(pudding).toHaveCount(0); await page.getByRole("button", { name: "Meer", exact: true }).click(); await expect(pudding).toBeVisible();
      await page.getByRole("button", { name: "Pudding aanpassen" }).click(); await sheet().getByRole("button", { name: "Knop weghalen" }).click(); await expect(sheet()).toHaveCount(0); await expect(page.getByRole("button", { name: "Meer", exact: true })).toHaveCount(0);
    });

    test("gisteren alsnog invullen met wat je elke dag neemt", async () => {
      await go("/"); await page.reload(); const total = (n: string) => expect(page.getByTestId("eiwit")).toHaveText(n), daily = page.getByRole("button", { name: "Dagelijkse dingen toevoegen" });
      const main = page.getByRole("main"); await go("/instellingen/voeding"); await main.getByRole("button", { name: /^Yoghurt/ }).click(); await sheet().getByLabel("Elke dag").click(); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(main.getByText(/elke dag$/)).toBeVisible(); await go("/");
      // Een bestaand product, als knop bewaard en op elke dag gezet.
      await go("/instellingen/voeding"); await main.getByRole("button", { name: "Knop", exact: true }).click(); await sheet().getByLabel("Product zoeken").fill("gemengde noten"); await sheet().getByRole("button", { name: /^Ongezouten gemengde noten\s*18 g/ }).click(); await sheet().getByLabel("Naam op de knop").fill("Noten"); await sheet().getByLabel("Vaste portie").fill("25"); await sheet().getByLabel("Elke dag").click(); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(main.getByRole("button", { name: /^Noten/ })).toBeVisible(); await go("/");
      await page.getByRole("link", { name: "Vorige dag" }).click(); await expect(page.getByRole("heading", { name: "Gisteren" })).toBeVisible(); await total("0"); await expect(daily).toContainText("Yoghurt en noten");
      // 150 g yoghurt is 15 g eiwit, 25 g noten 4,5 g.
      await daily.click(); await total("25"); await expect(daily).toHaveCount(0);
      await eaten(); await expect(page.locator("main").getByRole("button", { name: /^Ongezouten gemengde noten\s*25 g/ })).toBeVisible();
      await page.locator("li").filter({ hasText: "dagelijkse dingen toegevoegd" }).getByRole("button", { name: "Ongedaan maken" }).click(); await total("0"); await expect(daily).toBeVisible();
      await page.getByRole("link", { name: "Volgende dag" }).click(); await expect(page.getByRole("heading", { name: "Vandaag" })).toBeVisible(); await total("70");
      await go("/voeding?toevoegen=1"); await expect(sheet().getByText("Gram eiwit toevoegen")).toBeVisible(); await page.keyboard.press("Escape"); await expect(sheet()).toHaveCount(0);
    });

    test("instellingen bewaren meteen", async () => {
      await go("/instellingen"); await expect(page.getByRole("button", { name: /opslaan/i })).toHaveCount(0); const height = page.getByLabel("Lengte"), old = await height.inputValue();
      await height.fill("181"); await height.blur(); await expect(page.getByText("Bewaard", { exact: true }).first()).toBeVisible(); await go("/"); await go("/instellingen"); await expect(height).toHaveValue("181");
      // Een onmogelijke waarde wordt niet bewaard.
      await height.fill("20"); await height.blur(); await expect(page.getByText("Controleer je lengte.").first()).toBeVisible(); await go("/"); await go("/instellingen"); await expect(height).toHaveValue("181");
      await height.fill(old); await height.blur(); await go("/"); await go("/instellingen"); await expect(height).toHaveValue(old);
    });

    test("eiwitdoel staat bij Doelen en stuurt Home", async () => {
      await go("/"); await expect(page.getByTestId("eiwit")).toBeVisible(); await page.getByRole("link", { name: /^van \d+ tot \d+ g eiwit$/ }).click(); await expect(page).toHaveURL(/instellingen\/doelen$/);
      await page.getByRole("button", { name: /^Eiwit per dag/ }).click(); await expect(sheet()).toContainText("Er is nog geen gewicht."); await sheet().getByText("Zelf kiezen").click(); await sheet().getByLabel("Eiwit per dag, hooguit").fill("160"); await expect(sheet()).toContainText("Je dag is goed vanaf 105 g."); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet()).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^Eiwit per dag/ })).toContainText("105 tot 160 g"); await go("/"); await expect(page.getByRole("link", { name: "van 105 tot 160 g eiwit" })).toBeVisible();
      // Een gewicht invullen kan niet meer: dat komt van de weegschaal.
      await go("/lichaam"); await expect(page.getByText("Je gewicht komt vanzelf binnen via je weegschaal.")).toBeVisible();
    });

    test("een venster blijft boven het toetsenbord", async () => {
      await page.setViewportSize({ width: 412, height: 840 }); await go("/instellingen/doelen"); await page.getByRole("button", { name: /^Rustig lopen/ }).click();
      const save = sheet().getByRole("button", { name: "Opslaan" }), bottom = async () => { const b = (await save.boundingBox())!; return b.y + b.height; };
      // Een echt toetsenbord is er in de test niet: alleen het zichtbare deel wordt kleiner, net als op Android.
      const keyboard = (h: number) => page.evaluate((h) => { const v = window.visualViewport!; Object.defineProperty(v, "height", { configurable: true, get: () => window.innerHeight - h }); v.dispatchEvent(new Event("resize")); }, h);
      expect(await bottom()).toBeGreaterThan(700); await keyboard(390); await expect.poll(bottom).toBeLessThan(450); expect((await sheet().boundingBox())!.y).toBeGreaterThanOrEqual(0);
      await keyboard(0); await expect.poll(bottom).toBeGreaterThan(700); await page.keyboard.press("Escape"); await expect(sheet()).toHaveCount(0);
    });

    test("grafieken komen uit de database, met vergelijking", async () => {
      // Een melding sluit pas als de muis er niet op staat. Op een telefoon is er geen muis.
      await page.mouse.move(5, 500);
      // Op Home staan de cijfers alleen in beeld zolang je een spier ingedrukt houdt.
      await go("/"); const figure = page.getByRole("img", { name: /^Aandacht per spiergroep/ }), tip = page.getByRole("tooltip"); await expect(figure).toBeVisible(); await expect(tip).toHaveCount(0);
      await figure.evaluate((e) => e.scrollIntoView({ block: "center" })); const thigh = (await figure.locator('[data-muscle="quads"]').first().boundingBox())!, at = { clientX: thigh.x + thigh.width / 2, clientY: thigh.y + thigh.height / 2, pointerType: "touch", pointerId: 1, isPrimary: true, bubbles: true };
      await figure.dispatchEvent("pointerdown", at); await expect(tip).toContainText("Quadriceps"); await expect(tip).toContainText("Genoeg"); await figure.dispatchEvent("pointerup", at); await expect(tip).toHaveCount(0);
      const only = page.getByRole("button", { name: "Cardio", exact: true }); await expect(only).toHaveAttribute("aria-pressed", "false"); await expect(figure).toHaveAccessibleName(/cardio en kracht samen/);
      await only.click(); await expect(figure).toHaveAccessibleName(/dagen, cardio$/); await only.click(); await expect(figure).toHaveAccessibleName(/cardio en kracht samen/);
      // Een dashboard met vier onderwerpen, elk met een eigen pagina erachter.
      const part = (name: string) => page.getByRole("link", { name: new RegExp(`^${name}`) }), back = () => page.getByRole("main").getByRole("link", { name: "Analyse", exact: true }).click();
      await go("/analyse"); await expect(page.getByTestId("onderdeel")).toHaveCount(4); await expect(page.getByRole("radio")).toHaveCount(0); await expect(page.getByTestId("onderdeel").filter({ hasText: "Voeding" })).not.toContainText(/doel/i); await page.getByTestId("onderdeel").filter({ hasText: "Voeding" }).click(); await expect(page.getByRole("heading", { name: "Voeding" })).toBeVisible(); await back();
      // 30 minuten hardlopen vandaag en 90 minuten fietsen gisteren.
      await part("Conditie").click(); await expect(page.getByRole("heading", { name: "Conditie" })).toBeVisible(); await expect(page.getByRole("heading", { name: "Cardio per week" })).toBeVisible(); await expect(page.locator(".recharts-xAxis-tick-labels").first()).toHaveText(/^[a-z]+$/); await back();
      await part("Kracht").click(); await expect(page.getByTestId("gymweken")).toContainText(/van 2 keer.*Laatste keer: /); await expect(page.getByRole("img", { name: /^Keer gym per week, van oud naar nieuw: (\d, ){7}\d\. Doel 2$/ })).toBeVisible(); await back();
      await part("Lichaam").click(); await expect(page).toHaveURL(/deel=gewicht/); await expect(page.getByText("Je gewicht komt vanzelf binnen via je weegschaal.")).toBeVisible();
    });

    test("weekdoel op Home, zonder tip", async () => {
      // Twee krachttrainingen vandaag zijn samen één keer. De rit van gisteren en de loop van vandaag zijn twee keer cardio.
      await go("/"); await expect(page.getByRole("button", { name: "Weekdoel aanpassen. Kracht 1 van 2, Cardio 2 van 1" })).toBeVisible(); await expect(page.getByText(/tip gelukt|vraag de coach/i)).toHaveCount(0); await expect(page.getByRole("link", { name: /aangeraden voor je volgende keer$/ })).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Waar op letten" }).getByRole("link")).toHaveCount(2); await go("/voeding"); await expect(page.getByTestId("eiwit")).toBeVisible(); await go("/sportschool"); await expect(page.getByTestId("waarom")).toHaveText("Nu liever niet: je deed vandaag al kracht. Je spieren groeien juist in de rust erna, dus overmorgen is beter."); await go("/");
      await page.getByRole("link", { name: /^Gym/ }).click(); await expect(page.getByRole("heading", { name: "Gym", exact: true })).toBeVisible(); await expect(page.getByText("Nog geen apparaten")).toBeVisible();
      // Een set buiten EGYM: eerst via het formulier, daarna met één tik, en ook weer weg te halen.
      const loose = page.getByTestId("losse-sets"); await expect(loose.getByTestId("extra")).toHaveText([/Shoulder press.*2x/]); await expect(page.getByTestId("thuis").getByTestId("extra")).toHaveText([/Dumbbell curl.*2x/, /Overhead triceps extension.*2x/]); await loose.getByRole("button", { name: "Andere", exact: true }).click(); await sheet().getByLabel("Oefening zoeken").fill("shoulder press"); await expect(sheet().getByRole("listitem")).toHaveCount(2); await page.keyboard.press("Escape"); await expect(sheet()).toHaveCount(0); await loose.getByRole("button", { name: "Set Shoulder press toevoegen" }).click();
      await sheet().getByLabel("Gewicht in totaal").fill("20"); await sheet().getByRole("button", { name: "Set toevoegen" }).click(); await expect(sheet()).toHaveCount(0); await expect(loose.getByRole("button", { name: "Haal 10 keer 20 kg weg" })).toHaveCount(1); await expect(loose.getByTestId("extra")).toHaveCount(1); await expect(loose.getByRole("heading", { name: "Schouders", exact: true })).toBeVisible(); await expect(loose.getByRole("img", { name: "Klaar" })).toHaveCount(0); await expect(loose.getByTestId("extra").first()).toContainText("1x");
      await loose.getByRole("button", { name: /^Nog een set Shoulder press/ }).click(); await expect(loose.getByRole("button", { name: "Haal 10 keer 20 kg weg" })).toHaveCount(2); await expect(loose.getByRole("img", { name: "Klaar" })).toHaveCount(1); await go("/"); await expect(page.getByRole("button", { name: "Weekdoel aanpassen. Kracht 1 van 2, Cardio 2 van 1" })).toBeVisible(); await go("/sportschool/training");
      for (const n of [1, 0]) { await loose.getByRole("button", { name: "Haal 10 keer 20 kg weg" }).first().click(); await expect(loose.getByRole("button", { name: "Haal 10 keer 20 kg weg" })).toHaveCount(n); } await expect(page.getByText("Nog geen apparaten")).toBeVisible();
      await page.getByRole("radio", { name: "Cardio" }).click(); await expect(page.getByRole("img", { name: /^Tijdlijn van 25 minuten/ })).toBeVisible(); await page.getByRole("radio", { name: "8 blokken" }).click(); await expect(page.getByRole("img", { name: /^Tijdlijn van 31 minuten/ })).toBeVisible(); await page.getByRole("radio", { name: "6 blokken" }).click();
      await page.getByRole("button", { name: /^Uitleg/ }).click(); await expect(sheet()).toContainText("80 tot 90 rpm"); await page.keyboard.press("Escape"); await expect(sheet()).toHaveCount(0);
      // De timer: elke wissel hoorbaar klaargezet, en hij loopt door als het scherm dicht is of je van tabje wisselt.
      await page.evaluate(() => { const w = window as unknown as { starts: number[] }, start = OscillatorNode.prototype.start; w.starts = []; OscillatorNode.prototype.start = function (at = 0) { w.starts.push(at); start.call(this, at); }; });
      await page.getByRole("button", { name: "Start de timer" }).click(); await expect(page.getByTestId("blok")).toContainText("Infietsen"); await expect.poll(() => page.evaluate(() => (window as unknown as { starts: number[] }).starts.length)).toBeGreaterThanOrEqual(74);
      await sheet().getByRole("button", { name: "Volgende stuk" }).click(); await expect(page.getByTestId("blok")).toContainText("Blok 1 van 6"); await expect(page.getByTestId("blok")).toContainText("2 tot 4 standen zwaarder");
      await page.keyboard.press("Escape"); await page.getByRole("radio", { name: "Kracht" }).click(); await page.getByRole("radio", { name: "Cardio" }).click(); await page.getByRole("button", { name: /^Zwaar, nog 0:5/ }).click(); await sheet().getByRole("button", { name: "Pauze" }).click(); await expect(sheet().getByRole("button", { name: "Verder" })).toBeVisible();
      await sheet().getByRole("button", { name: "Stoppen" }).click(); await expect(page.getByRole("button", { name: "Start de timer" })).toBeVisible();
      await go("/"); await page.getByRole("link", { name: /^Hardlopen/ }).click(); await expect(page.getByTestId("samenvatting")).toContainText("Loop in korte blokken"); await page.getByRole("link", { name: "Start training" }).click(); await expect(page.getByTestId("loop")).toContainText("Loop in korte blokken"); await expect(page.getByRole("link", { name: /^Laatste loop/ })).toBeVisible(); await go("/");
      await page.getByRole("button", { name: /^Weekdoel aanpassen/ }).click(); await sheet().getByRole("radiogroup", { name: "Kracht" }).getByRole("radio", { name: "1", exact: true }).click(); await sheet().getByRole("radiogroup", { name: "Cardio" }).getByRole("radio", { name: "3", exact: true }).click(); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet()).toHaveCount(0);
      await expect(page.getByRole("button", { name: /Kracht 1 van 1, Cardio 2 van 3$/ })).toBeVisible();
      await go("/analyse"); await page.getByRole("link", { name: "Vraag de coach" }).click(); await expect(page.getByRole("heading", { name: "Coach", exact: true })).toBeVisible(); await expect(page.getByTestId("keuze")).toHaveCount(0);
    });

    test("doelen sturen de tips", async () => {
      const goal = async (name: RegExp, label: string, value: string) => { await go("/instellingen/doelen"); await page.getByRole("button", { name }).click(); await sheet().getByLabel(label, { exact: true }).fill(value); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet()).toHaveCount(0); };
      await goal(/^Minuten cardio per week/, "Per week", "90"); await expect(page.getByRole("button", { name: /^Minuten cardio per week/ })).toContainText("90 min"); await go("/analyse"); await expect(page.getByTestId("onderdeel").filter({ hasText: "Conditie" })).toContainText("doel 90");
      await goal(/^Minuten cardio per week/, "Per week", "60");
      await page.getByRole("button", { name: /^Nadruk/ }).click(); await expect(sheet().getByRole("button", { name: "Schouders" })).toHaveAttribute("aria-pressed", "true"); for (const m of ["Schouders", "Biceps", "Triceps"]) await sheet().getByRole("button", { name: m }).click(); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(sheet()).toHaveCount(0); await expect(page.getByRole("button", { name: /^Nadruk/ })).toContainText("Alles even belangrijk");
      await page.getByRole("button", { name: /^Nadruk/ }).click(); for (const m of ["Schouders", "Biceps", "Triceps"]) await sheet().getByRole("button", { name: m }).click(); await sheet().getByRole("button", { name: "Opslaan" }).click(); await expect(page.getByRole("button", { name: /^Nadruk/ })).toContainText("Armen en schouders");
      // De oude pagina met losse doelen stuurt door.
      await go("/doelen"); await expect(page).toHaveURL(/instellingen\/doelen/);
    });
  };
  const coach = () => {
    test("coach beantwoordt vrije vragen", async () => {
      await go("/coach/chat"); const ask = async (q: string) => { await page.getByLabel("Vraag aan de coach").fill(q); await page.getByRole("button", { name: "Versturen" }).click(); };
      await ask("Zit mijn eiwit goed?"); await expect(page.getByText("Je eiwit zit goed (1).")).toBeVisible();
      await ask("WEIGER dit"); await expect(page.getByText(/geen antwoord geven/)).toBeVisible();
      await page.reload(); await expect(page.getByText("Je eiwit zit goed (1).")).toBeVisible(); await expect(page.getByText("WEIGER dit")).toHaveCount(0);
      await ask("En nu?"); await expect(page.getByText("Je eiwit zit goed (3).")).toBeVisible();
    });

    test("demo is apart en raakt eigen gegevens niet", async () => {
      test.setTimeout(90_000);
      await go("/instellingen/gegevens"); await advanced(); await page.getByRole("button", { name: "Demo bekijken" }).click(); await expect(page.getByText("Demo-gegevens.")).toBeVisible({ timeout: 60_000 });
      await go("/coach"); await expect(page.getByTestId("keuze")).toHaveCount(0);
      await page.getByRole("link", { name: "Word ik sterker?" }).click(); await expect(page.getByTestId("oordeel")).toBeVisible(); await expect(page.getByRole("button", { name: /Leg extension/ })).toBeVisible();
      await go("/coach?vraag=genoeg"); await expect(page.getByText(/^Krijgen je .* genoeg\?$/)).toBeVisible();
      // Een balk legt zichzelf uit, met een tik en met ingedrukt houden. Het menu van de browser blijft weg.
      const bar = page.getByRole("button", { name: /^Triceps/, includeHidden: true }), info = page.getByRole("dialog"); await bar.click(); await expect(info.getByTestId("bron").filter({ hasText: "telt half" }).first()).toBeVisible(); await page.getByRole("button", { name: "Sluiten" }).click(); await expect(info).toHaveCount(0);
      const touch = { clientX: 100, clientY: 100, pointerType: "touch", pointerId: 1, isPrimary: true, bubbles: true }; await bar.dispatchEvent("pointerdown", touch); await expect(info).toBeVisible(); await bar.dispatchEvent("pointerup", touch); await expect(info).toBeVisible();
      await page.getByRole("button", { name: "Sluiten" }).click(); await expect(info).toHaveCount(0); expect(await bar.evaluate((e) => e.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })))).toBe(false);
      await bar.dispatchEvent("pointerdown", touch); await bar.dispatchEvent("pointermove", { ...touch, clientY: 130 }); await page.waitForTimeout(450); await expect(info).toHaveCount(0);
      await go("/analyse?deel=voeding"); await expect(page.getByTestId("patroon").first()).toContainText("Streepje is je doel");
      await go("/sportschool/training"); await expect(page.getByTestId("apparaat").first()).toBeVisible();
      await page.getByTestId("apparaat").first().click(); await expect(sheet().locator("animate").first()).toBeAttached(); await page.keyboard.press("Escape"); await expect(sheet()).toHaveCount(0);
      await go("/instellingen/gegevens"); await advanced(); await page.getByRole("main").getByRole("button", { name: "Naar mijn gegevens" }).click(); await expect(page.getByText("Demo-gegevens.")).toHaveCount(0);
      await go(`/activiteiten?dag=${iso(1)}`); await expect(page.getByTestId("rij")).toHaveCount(1);
    });

    test("wissen vraagt bevestiging en laat een lege app achter", async () => {
      await go("/instellingen/gegevens"); await advanced(); await page.getByRole("button", { name: "Alles wissen" }).click(); await expect(sheet().getByRole("button", { name: "Definitief wissen" })).toBeDisabled();
      await sheet().getByLabel(/Typ WIS ALLES/).fill("WIS ALLES"); await sheet().getByRole("button", { name: "Definitief wissen" }).click(); await expect(page.getByText("Alles is gewist")).toBeVisible();
      await go("/"); await expect(page.getByText("Begin met je eerste gegevens")).toBeVisible();
    });
  };
  return { basis, coach };
}
