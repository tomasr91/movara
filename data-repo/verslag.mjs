// src/lib/domain/types.ts
var CATEGORIES = ["strength", "run", "walk", "ride", "swim", "other"];
var CATEGORY_LABEL = {
  strength: "Kracht",
  run: "Hardlopen",
  walk: "Wandelen",
  ride: "Fietsen",
  swim: "Zwemmen",
  other: "Overig"
};
var MUSCLE_IDS = [
  "chest",
  "back",
  "lower_back",
  "shoulders",
  "biceps",
  "triceps",
  "abs",
  "quads",
  "hamstrings",
  "glutes",
  "calves"
];
var MUSCLE_LABEL = {
  chest: "Borst",
  back: "Bovenrug",
  lower_back: "Onderrug",
  shoulders: "Schouders",
  biceps: "Biceps",
  triceps: "Triceps",
  abs: "Buik",
  quads: "Quadriceps",
  hamstrings: "Hamstrings",
  glutes: "Billen",
  calves: "Kuiten"
};
var GOALS = ["muscle", "strength", "fat_loss", "maintain", "endurance"];
var GOAL_LABEL = {
  muscle: "Spieropbouw",
  strength: "Sterker worden",
  fat_loss: "Vet verliezen",
  maintain: "Op peil blijven",
  endurance: "Conditie verbeteren"
};

// src/lib/domain/aims.ts
var BODY_KIND = { weight: "body_weight", muscle: "muscle_mass", fat: "body_fat" };
var BODY_AIMS = Object.keys(BODY_KIND);
function toBodyAim(goals) {
  const of = (id) => {
    const t = goals.find((g) => g.kind === BODY_KIND[id])?.target;
    return typeof t === "number" ? t : null;
  };
  return { weight: of("weight"), muscle: of("muscle"), fat: of("fat") };
}
var RACE_KIND = "run_pace";
function toRace(goals) {
  const g = goals.find((x) => x.kind === RACE_KIND), m = g?.distanceM ?? g?.distance_m;
  return typeof g?.target === "number" && typeof m === "number" && m > 0 ? { km: m / 1e3, pace: g.target } : null;
}
var AIMS = { focus: ["shoulders", "biceps", "triceps"], strength: 2, cardio: 1, minutes: 60, maxReps: 10, body: { weight: null, muscle: null, fat: null }, race: null };
var fewer = (maxReps) => {
  const to = Math.max(Math.min(8, maxReps), Math.round(maxReps * 0.8));
  return { to, text: `${Math.max(1, to - 2)} tot ${to}` };
};
var ENOUGH_SETS = 4;
var KEEP_SETS = 2;
var HELPS = { shoulders: "chest", triceps: "chest", biceps: "back" };
var HELPED = Object.keys(HELPS);
var growing = (focus) => focus.length ? [.../* @__PURE__ */ new Set([...focus, ...focus.flatMap((m) => HELPS[m] ?? [])])] : MUSCLE_IDS.filter((m) => !HELPED.includes(m));
var enoughSets = (m, { focus, strength: strength2 }) => (growing(focus).includes(m) ? ENOUGH_SETS : KEEP_SETS) / (!focus.length && strength2 <= 1 ? 2 : 1);
var setsPerTraining = (primary, focus) => primary.length && growing(focus).includes(primary[0]) ? 2 : 1;
var and = (xs) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} en ${xs.at(-1)}`;
function muscleNames(muscles2) {
  const arms = muscles2.includes("biceps") && muscles2.includes("triceps");
  return and([...arms ? ["armen"] : [], ...muscles2.filter((m) => !arms || m !== "biceps" && m !== "triceps").map((m) => MUSCLE_LABEL[m].toLowerCase())]);
}
var enoughText = ({ focus, strength: strength2 }) => !focus.length ? `${enoughSets("chest", { focus, strength: strength2 })} sets voor elke grote spier en ${enoughSets("biceps", { focus, strength: strength2 })} voor je ${muscleNames(HELPED)}` : `${ENOUGH_SETS} sets voor je ${muscleNames(growing(focus))} en ${KEEP_SETS} voor de rest`;
var toAims = (x, body = AIMS.body, race2 = null) => ({ focus: x.focusMuscles ? MUSCLE_IDS.filter((m) => x.focusMuscles.includes(m)) : AIMS.focus, strength: x.weekStrength, cardio: x.weekCardio, minutes: x.weekMinutes, maxReps: x.maxReps, body, race: race2 });

// src/db/reference/activity-types.ts
var ACTIVITY_TYPES = [
  { slug: "krachttraining", name: "Krachttraining", category: "strength", icon: "strength" },
  { slug: "fitness", name: "Fitness", category: "strength", icon: "strength" },
  { slug: "gewichtstraining", name: "Gewichtstraining", category: "strength", icon: "strength" },
  { slug: "thuisfitness", name: "Thuisfitness", category: "strength", icon: "home" },
  { slug: "hardlopen", name: "Hardlopen", category: "run", icon: "run", distance: true, elevation: true, pace: "min_km" },
  { slug: "trailrunning", name: "Trailrunning", category: "run", icon: "mountain", distance: true, elevation: true, pace: "min_km" },
  { slug: "wandelen", name: "Wandelen", category: "walk", icon: "walk", distance: true, elevation: true, pace: "km_h" },
  { slug: "lange-wandeling", name: "Lange wandeling", category: "walk", icon: "walk", distance: true, elevation: true, pace: "km_h" },
  { slug: "hiken", name: "Hiken", category: "walk", icon: "hike", distance: true, elevation: true, pace: "km_h" },
  { slug: "bergwandelen", name: "Bergwandelen", category: "walk", icon: "mountain", distance: true, elevation: true, pace: "km_h" },
  { slug: "dagelijkse-beweging", name: "Dagelijkse beweging", category: "walk", icon: "walk", distance: true, pace: "km_h", daily: true },
  { slug: "fietsen", name: "Fietsen", category: "ride", icon: "bike", distance: true, elevation: true, pace: "km_h" },
  { slug: "woon-werk-elektrisch", name: "Elektrisch naar werk", category: "ride", icon: "bike", distance: true, pace: "km_h", daily: true },
  { slug: "mountainbiken", name: "Mountainbiken", category: "ride", icon: "bike", distance: true, elevation: true, pace: "km_h" },
  { slug: "zwemmen", name: "Zwemmen", category: "swim", icon: "swim", distance: true, pace: "min_100m" },
  { slug: "voetbal", name: "Voetbal", category: "other", icon: "ball" },
  { slug: "tennis", name: "Tennis", category: "other", icon: "racket" },
  { slug: "padel", name: "Padel", category: "other", icon: "racket" },
  { slug: "basketbal", name: "Basketbal", category: "other", icon: "ball" },
  { slug: "hockey", name: "Hockey", category: "other", icon: "ball" },
  { slug: "yoga", name: "Yoga", category: "other", icon: "yoga" },
  { slug: "groepsles", name: "Groepsles", category: "other", icon: "group" },
  { slug: "overig", name: "Overige sport", category: "other", icon: "activity" }
];

// src/db/reference/exercises.ts
var RAW = `
bench-press|Bench press|Halterstang|c i2.5|chest|triceps,shoulders|dumbbell-bench-press,chest-press-machine,push-up|Lig met je ogen onder de stang, voeten plat op de vloer en schouderbladen naar achteren getrokken.;Laat de stang gecontroleerd zakken tot midden op je borst, ellebogen op ongeveer 45 graden.;Druk omhoog tot je armen gestrekt zijn zonder je schouders naar voren te duwen.
incline-bench-press|Incline bench press|Halterstang|c i2.5|chest|shoulders,triceps|incline-dumbbell-press,landmine-press|Zet de bank op 30 tot 45 graden.;Laat de stang zakken naar de bovenkant van je borst.;Druk recht omhoog en houd je schouderbladen tegen de bank.
dumbbell-bench-press|Dumbbell bench press|Dumbbells|c i2|chest|triceps,shoulders|bench-press,chest-press-machine|Start met de dumbbells boven je borst, handpalmen naar voren.;Zak tot je bovenarmen net onder schouderhoogte zijn.;Druk omhoog en breng de dumbbells licht naar elkaar toe.
incline-dumbbell-press|Incline dumbbell press|Dumbbells|c i2|chest|shoulders,triceps|incline-bench-press,dumbbell-bench-press|Zet de bank op ongeveer 30 graden.;Laat de dumbbells zakken tot naast je bovenborst.;Druk omhoog zonder je onderrug hol te trekken.
chest-press-machine|Chest press (machine)|Machine|c i5|chest|triceps,shoulders|bench-press,dumbbell-bench-press|Stel de zitting zo in dat de handvatten op borsthoogte staan.;Druk uit zonder je ellebogen op slot te zetten.;Kom rustig terug tot je rek voelt op je borst.
cable-fly|Cable fly|Kabel|i2.5|chest|shoulders|pec-deck,dumbbell-bench-press|Zet de katrollen op schouderhoogte en stap naar voren.;Breng je handen in een boog voor je borst samen, ellebogen licht gebogen.;Laat langzaam terugkomen tot je rek voelt.
pec-deck|Pec deck|Machine|i5|chest|shoulders|cable-fly|Zit met je rug vlak tegen de leuning.;Breng de armen samen en knijp kort aan.;Kom in twee tot drie tellen terug.
push-up|Push-up|Lichaamsgewicht|c b i2.5|chest|triceps,shoulders,abs|bench-press,dips|Handen iets breder dan je schouders, lichaam in een rechte lijn.;Zak tot je borst net boven de vloer is.;Duw de vloer weg en houd je buik aangespannen.
dips|Dips|Lichaamsgewicht|c b i2.5|chest,triceps|shoulders|bench-press,triceps-pushdown|Start met gestrekte armen op de brug, romp licht naar voren.;Zak tot je bovenarmen ongeveer horizontaal zijn.;Duw jezelf op zonder te zwaaien.
overhead-press|Overhead press|Halterstang|c i2.5|shoulders|triceps,abs|dumbbell-shoulder-press,shoulder-press-machine|Stang op je sleutelbeen, handen net buiten je schouders, billen en buik aangespannen.;Druk de stang recht omhoog langs je gezicht.;Eindig met de stang boven het midden van je voeten.
dumbbell-shoulder-press|Dumbbell shoulder press|Dumbbells|c i2|shoulders|triceps|overhead-press,shoulder-press-machine|Zit rechtop met de dumbbells op schouderhoogte.;Druk omhoog tot je armen bijna gestrekt zijn.;Zak gecontroleerd tot oorhoogte.
shoulder-press-machine|Shoulder press (machine)|Machine|c i5|shoulders|triceps|dumbbell-shoulder-press,overhead-press|Stel de zitting in zodat de handvatten op schouderhoogte beginnen.;Druk omhoog met je rug tegen de leuning.;Laat rustig zakken.
landmine-press|Landmine press|Halterstang|c i2.5|shoulders|chest,triceps,abs|incline-bench-press,overhead-press|Houd het uiteinde van de stang met één of twee handen voor je schouder.;Druk schuin naar voren en omhoog.;Laat gecontroleerd terugkomen.
lateral-raise|Lateral raise|Dumbbells|i1|shoulders||cable-lateral-raise|Sta rechtop met een lichte buiging in je ellebogen.;Hef je armen zijwaarts tot schouderhoogte.;Laat langzaam zakken zonder te zwaaien.
cable-lateral-raise|Cable lateral raise|Kabel|i1.25|shoulders||lateral-raise|Zet de katrol laag en pak hem met de verste hand.;Hef zijwaarts tot schouderhoogte.;Houd spanning op de kabel tijdens het zakken.
reverse-fly|Reverse fly|Dumbbells|i1|shoulders|back|face-pull|Buig voorover met een rechte rug.;Hef je armen zijwaarts met je pinken omhoog.;Laat rustig zakken.
face-pull|Face pull|Kabel|i2.5|shoulders|back|reverse-fly|Zet de katrol op ooghoogte met een touw.;Trek naar je gezicht en draai je handen naar buiten.;Kom gecontroleerd terug.
deadlift|Deadlift|Halterstang|c i5|lower_back,hamstrings,glutes|quads,back|trap-bar-deadlift,romanian-deadlift|Stang boven het midden van je voeten, heupen omlaag en rug recht.;Duw de vloer weg en houd de stang tegen je benen.;Strek heupen en knieën tegelijk, zak daarna gecontroleerd terug.
trap-bar-deadlift|Trap-bar deadlift|Trap bar|c i5|glutes,quads|hamstrings,lower_back,back|deadlift,back-squat|Ga midden in de bar staan en pak de handvatten.;Borst omhoog en duw de vloer weg.;Kom volledig rechtop en zak met een rechte rug.
barbell-row|Barbell row|Halterstang|c i2.5|back|biceps,lower_back|dumbbell-row,seated-cable-row|Buig voorover tot je romp bijna horizontaal is, rug recht.;Trek de stang naar je navel.;Laat zakken tot je armen gestrekt zijn.
dumbbell-row|Dumbbell row|Dumbbells|c i2|back|biceps|barbell-row,seated-cable-row|Steun met één hand en knie op een bank.;Trek de dumbbell naar je heup.;Laat zakken tot je rek voelt in je rug.
seated-cable-row|Seated cable row|Kabel|c i5|back|biceps|barbell-row,chest-supported-row|Zit rechtop met licht gebogen knieën.;Trek het handvat naar je buik en breng je schouderbladen samen.;Kom langzaam terug zonder voorover te vallen.
chest-supported-row|Chest-supported row|Machine|c i5|back|biceps,shoulders|seated-cable-row,barbell-row|Leun met je borst tegen de steun.;Trek je ellebogen langs je lichaam naar achteren.;Laat rustig uitrekken.
lat-pulldown|Lat pulldown|Kabel|c i5|back|biceps|pull-up,chin-up|Pak de stang iets breder dan je schouders.;Trek naar de bovenkant van je borst met je ellebogen omlaag.;Laat rustig omhoog komen tot je armen gestrekt zijn.
pull-up|Pull-up|Lichaamsgewicht|c b i2.5|back|biceps|lat-pulldown,chin-up|Hang met gestrekte armen, handpalmen van je af.;Trek tot je kin boven de stang is.;Zak volledig en gecontroleerd terug.
chin-up|Chin-up|Lichaamsgewicht|c b i2.5|back,biceps||pull-up,lat-pulldown|Hang met gestrekte armen, handpalmen naar je toe.;Trek je borst naar de stang.;Zak rustig terug.
straight-arm-pulldown|Straight-arm pulldown|Kabel|i2.5|back||lat-pulldown|Sta voor de kabel met bijna gestrekte armen.;Trek de stang in een boog naar je bovenbenen.;Laat terugkomen tot ooghoogte.
back-extension|Back extension|Lichaamsgewicht|b i2.5|lower_back|glutes,hamstrings|romanian-deadlift|Stel de steun net onder je heup in.;Zak met een rechte rug voorover.;Kom omhoog tot je lichaam één lijn vormt.
shrug|Shrug|Dumbbells|i2|back||deadlift|Houd de gewichten langs je lichaam.;Trek je schouders recht omhoog.;Houd kort vast en laat zakken.
barbell-curl|Barbell curl|Halterstang|i2.5|biceps||dumbbell-curl,cable-curl|Houd je ellebogen naast je lichaam.;Curl de stang omhoog zonder te zwaaien.;Laat in twee tot drie tellen zakken.
dumbbell-curl|Dumbbell curl|Dumbbells|i1|biceps||barbell-curl,hammer-curl|Start met gestrekte armen, handpalmen naar voren.;Curl omhoog en houd je bovenarm stil.;Laat volledig zakken.
incline-dumbbell-curl|Incline dumbbell curl|Dumbbells|i1|biceps||dumbbell-curl|Leun achterover op een bank van ongeveer 60 graden.;Laat je armen recht omlaag hangen en curl omhoog.;Zak tot je biceps volledig op rek staat.
hammer-curl|Hammer curl|Dumbbells|i1|biceps||dumbbell-curl|Houd de dumbbells met je duimen omhoog.;Curl omhoog zonder je polsen te draaien.;Laat rustig zakken.
cable-curl|Cable curl|Kabel|i2.5|biceps||barbell-curl|Zet de katrol laag en sta rechtop.;Curl omhoog met je ellebogen vast naast je.;Houd spanning tijdens het zakken.
triceps-pushdown|Triceps pushdown|Kabel|i2.5|triceps||overhead-triceps-extension,skull-crusher|Zet je ellebogen vast naast je lichaam.;Druk omlaag tot je armen gestrekt zijn.;Kom terug tot net boven 90 graden.
overhead-triceps-extension|Overhead triceps extension|Kabel|i2.5|triceps||triceps-pushdown,skull-crusher|Sta met je rug naar de kabel en je handen achter je hoofd.;Strek je armen naar voren en omhoog.;Laat terugkomen tot je rek voelt.
dumbbell-triceps-extension|Overhead triceps extension (dumbbell)|Dumbbell|i1|triceps||overhead-triceps-extension,triceps-pushdown|Zit rechtop en houd één dumbbell met twee handen boven je hoofd.;Laat hem achter je hoofd zakken en houd je ellebogen naar voren.;Strek je armen weer omhoog.
skull-crusher|Skull crusher|Halterstang|i2.5|triceps||overhead-triceps-extension,close-grip-bench-press|Lig met de stang boven je voorhoofd.;Buig alleen je ellebogen en laat zakken.;Strek weer uit zonder je bovenarmen te bewegen.
close-grip-bench-press|Close-grip bench press|Halterstang|c i2.5|triceps|chest,shoulders|skull-crusher,dips|Pak de stang op schouderbreedte.;Laat zakken met je ellebogen dicht langs je lichaam.;Druk omhoog tot je armen gestrekt zijn.
back-squat|Back squat|Halterstang|c i2.5|quads,glutes|hamstrings,abs|front-squat,leg-press,goblet-squat|Stang op je bovenrug, voeten op schouderbreedte.;Zak tussen je heupen tot minimaal horizontaal, knieën in lijn met je tenen.;Duw de vloer weg en houd je borst omhoog.
front-squat|Front squat|Halterstang|c i2.5|quads|glutes,abs|back-squat,goblet-squat|Stang op je voorste schouders met hoge ellebogen.;Zak recht omlaag met een rechte romp.;Kom omhoog zonder je ellebogen te laten zakken.
goblet-squat|Goblet squat|Dumbbells|c i2|quads|glutes,abs|back-squat,leg-press|Houd een dumbbell verticaal tegen je borst.;Zak tussen je knieën.;Kom omhoog via je hele voet.
leg-press|Leg press|Machine|c i10|quads|glutes,hamstrings|back-squat,hack-squat|Voeten op schouderbreedte op het platform.;Zak tot je knieën ongeveer 90 graden zijn, onderrug tegen de leuning.;Duw uit zonder je knieën op slot te zetten.
hack-squat|Hack squat|Machine|c i5|quads|glutes|leg-press,back-squat|Rug en schouders tegen de steun.;Zak diep met je hele voet op het platform.;Duw omhoog in een vloeiende beweging.
bulgarian-split-squat|Bulgarian split squat|Dumbbells|c i2|quads,glutes|hamstrings|walking-lunge,leg-press|Zet je achterste voet op een bank.;Zak recht omlaag tot je voorste bovenbeen horizontaal is.;Duw omhoog via je voorste voet.
walking-lunge|Walking lunge|Dumbbells|c i2|quads,glutes|hamstrings|bulgarian-split-squat|Stap ruim naar voren.;Zak tot je achterste knie bijna de vloer raakt.;Stap door naar de volgende herhaling.
leg-extension|Leg extension|Machine|i5|quads||leg-press|Stel de as gelijk met je knieën in.;Strek je benen en houd kort vast.;Laat langzaam zakken.
romanian-deadlift|Romanian deadlift|Halterstang|c i2.5|hamstrings,glutes|lower_back|lying-leg-curl,deadlift|Sta rechtop met een lichte buiging in je knieën.;Duw je heupen naar achteren en houd de stang dicht bij je benen.;Kom omhoog zodra je hamstrings volledig op rek staan.
lying-leg-curl|Lying leg curl|Machine|i5|hamstrings||seated-leg-curl,romanian-deadlift|Lig met je knieën net voorbij de rand.;Trek je hielen naar je billen.;Laat in drie tellen zakken.
seated-leg-curl|Seated leg curl|Machine|i5|hamstrings||lying-leg-curl|Zet de bovenste steun vast boven je knieën.;Buig je knieën zo ver mogelijk.;Kom rustig terug.
hip-thrust|Hip thrust|Halterstang|c i5|glutes|hamstrings|glute-bridge,romanian-deadlift|Bovenrug tegen een bank, stang op je heupen.;Duw je heupen omhoog tot je romp horizontaal is.;Knijp je billen aan en zak gecontroleerd.
glute-bridge|Glute bridge|Lichaamsgewicht|b i5|glutes|hamstrings|hip-thrust|Lig op je rug met gebogen knieën.;Duw je heupen omhoog via je hielen.;Houd kort vast en zak terug.
cable-kickback|Cable kickback|Kabel|i2.5|glutes|hamstrings|hip-thrust|Bevestig de enkelband en leun licht voorover.;Strek je been naar achteren zonder je rug hol te trekken.;Kom gecontroleerd terug.
hip-abduction|Hip abduction|Machine|i5|glutes||cable-kickback|Zit rechtop met de kussens tegen de buitenkant van je knieën.;Duw je knieën naar buiten.;Kom langzaam terug.
standing-calf-raise|Standing calf raise|Machine|i5|calves||seated-calf-raise|Zet de bal van je voet op de rand.;Kom zo hoog mogelijk op je tenen.;Zak tot je volledige rek voelt.
seated-calf-raise|Seated calf raise|Machine|i5|calves||standing-calf-raise|Zet de steun op je knieën.;Duw omhoog via de bal van je voet.;Zak langzaam tot volledige rek.
plank|Plank (seconden)|Lichaamsgewicht|b i2.5|abs||dead-bug,ab-wheel|Steun op je onderarmen met je lichaam in één lijn.;Span je buik en billen aan.;Noteer het aantal seconden als herhalingen.
dead-bug|Dead bug|Lichaamsgewicht|b i1|abs||plank|Lig op je rug met armen en knieën omhoog.;Strek tegengestelde arm en been.;Houd je onderrug tegen de vloer.
hanging-leg-raise|Hanging leg raise|Lichaamsgewicht|b i1|abs||cable-crunch|Hang aan een stang met gestrekte armen.;Breng je benen omhoog door je bekken te kantelen.;Zak zonder te zwaaien.
cable-crunch|Cable crunch|Kabel|i2.5|abs||hanging-leg-raise|Kniel voor de kabel met het touw naast je hoofd.;Rol je romp omlaag richting je heupen.;Kom rustig terug.
ab-wheel|Ab wheel|Ab wheel|b i1|abs|shoulders,back|plank|Start op je knieën met je armen onder je schouders.;Rol naar voren met aangespannen buik.;Trek jezelf terug zonder je rug hol te trekken.
kettlebell-swing|Kettlebell swing|Kettlebell|c i4|glutes,hamstrings|lower_back|romanian-deadlift|Zwaai de kettlebell tussen je benen met een rechte rug.;Strek je heupen krachtig.;Laat de kettlebell door momentum tot borsthoogte komen.
`;
var EXERCISES = RAW.trim().split("\n").map((line) => {
  const [slug, name2, equipment, flags, primary, secondary, alternatives, steps] = line.split("|");
  const f = flags.split(" ");
  const list3 = (s) => s ? s.split(",") : [];
  return {
    slug,
    name: name2,
    equipment,
    compound: f.includes("c"),
    bodyweight: f.includes("b"),
    increment: Number(f.find((x) => x.startsWith("i")).slice(1)),
    primary: list3(primary),
    secondary: list3(secondary),
    alternatives: list3(alternatives),
    steps: steps.split(";")
  };
});

// src/lib/uuid.ts
function stableId(key) {
  let h = [1779033703, 3144134277, 1013904242, 2773480762];
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    h = [h[1] ^ Math.imul(h[0] ^ c, 596579247), h[2] ^ Math.imul(h[1] ^ c, 2977044465), h[3] ^ Math.imul(h[2] ^ c, 944331445), h[0] ^ Math.imul(h[3] ^ c, 2714995525)];
  }
  const mix = (x) => {
    x = Math.imul(x ^ x >>> 16, 2246822507);
    x = Math.imul(x ^ x >>> 13, 3266489909);
    return (x ^ x >>> 16) >>> 0;
  };
  const sum = h[0] ^ h[1] ^ h[2] ^ h[3], s = h.map((x, i) => mix(x ^ Math.imul(sum, i + 1)).toString(16).padStart(8, "0")).join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-8${s.slice(13, 16)}-${(parseInt(s[16], 16) & 3 | 8).toString(16)}${s.slice(17, 20)}-${s.slice(20)}`;
}

// src/lib/domain/dates.ts
var DAY = 864e5;
var toUtc = (d) => Date.parse(`${d}T00:00:00Z`);
var fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);
var addDays = (d, n2) => fromUtc(toUtc(d) + n2 * DAY);
var diffDays = (a, b) => Math.round((toUtc(a) - toUtc(b)) / DAY);
var isoWeekday = (d) => new Date(toUtc(d)).getUTCDay() || 7;
var weekStart = (d) => addDays(d, 1 - isoWeekday(d));
var monthStart = (d) => `${d.slice(0, 7)}-01`;
function addMonths(d, n2) {
  const [y, m, day] = d.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n2 + 1, 0)).getUTCDate();
  return fromUtc(Date.UTC(y, m - 1 + n2, Math.min(day, last)));
}
var daysInMonth = (d) => diffDays(addMonths(monthStart(d), 1), monthStart(d));
function dayInZone(at2, timeZone) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at2);
}
function zonedToUtc(date, time2, timeZone) {
  const wanted = Date.parse(`${date}T${time2.length === 5 ? `${time2}:00` : time2}Z`);
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      }).formatToParts(new Date(guess)).map((p) => [p.type, p.value])
    );
    const shown = Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`);
    if (shown === wanted) break;
    guess += wanted - shown;
  }
  return new Date(guess);
}

// src/lib/domain/week-goal.ts
var CARDIO_MIN_S = 15 * 60;

// src/lib/domain/activity-stats.ts
var between = (rows2, a, b) => rows2.filter((r) => r.date >= a && r.date <= b);
function totals(rows2) {
  const by = Object.fromEntries(CATEGORIES.map((c) => [c, { count: 0, seconds: 0, meters: 0 }]));
  let seconds2 = 0, meters2 = 0, volumeKg = 0;
  for (const r of rows2) {
    seconds2 += r.durationS;
    meters2 += r.distanceM ?? 0;
    volumeKg += r.volumeKg ?? 0;
    const b = by[r.category];
    b.count++;
    b.seconds += r.durationS;
    b.meters += r.distanceM ?? 0;
  }
  return { count: rows2.length, seconds: seconds2, meters: meters2, days: new Set(rows2.map((r) => r.date)).size, volumeKg, byCategory: by };
}
var inWeek = (rows2, day) => between(rows2, weekStart(day), addDays(weekStart(day), 6));
var inMonth = (rows2, day) => between(rows2, monthStart(day), addDays(addMonths(monthStart(day), 1), -1));
var PLACES = ["gym", "gymCardio", "cardio"];
var GAP = 30 * 6e4;
var GYM_GAP = 2 * 36e5;
var HEAT_KINDS = [...PLACES, "commute"];
var COMMUTE = stableId("sport:woon-werk-elektrisch");
function isDuplicate(a, b) {
  if (a.category !== b.category) return false;
  const as = a.startedAt.getTime(), bs = b.startedAt.getTime();
  const overlap = Math.min(as + a.durationS * 1e3, bs + b.durationS * 1e3) - Math.max(as, bs);
  if (overlap < Math.min(a.durationS, b.durationS) * 1e3 * 0.5) return false;
  if (a.distanceM && b.distanceM) return Math.abs(a.distanceM - b.distanceM) / Math.max(a.distanceM, b.distanceM) <= 0.15;
  return true;
}
function walkCounts(w, min) {
  return w.durationS >= min.minutes * 60 || (w.distanceM ?? 0) >= min.km * 1e3;
}

// src/lib/domain/track-file.ts
function sportSlug(name2, hint = "") {
  const s = `${name2 ?? ""} ${hint}`.toLowerCase().replace(/[_-]/g, " ");
  const map = [
    [/\be ?bike(?! mountain)|elektrisch\w* fiets|woon ?werk|commut/, "woon-werk-elektrisch"],
    [/trail ?run/, "trailrunning"],
    [/run|hardlo|jog|^ ?9 /, "hardlopen"],
    [/mountain ?bik|mtb/, "mountainbiken"],
    [/bik|cycl|ride|fiets/, "fietsen"],
    [/swim|zwem/, "zwemmen"],
    [/mountaineer|bergwandel/, "bergwandelen"],
    [/hik/, "hiken"],
    [/walk|wandel/, "wandelen"],
    [/strength|weight ?train|weight ?lift|kracht/, "krachttraining"],
    [/yoga|pilates/, "yoga"],
    [/padel/, "padel"],
    [/tennis/, "tennis"],
    [/basketball|basketbal/, "basketbal"],
    [/hockey/, "hockey"],
    [/soccer|football|voetbal/, "voetbal"],
    [/fitness equipment|gym|cardio|elliptical/, "fitness"]
  ];
  return map.find(([re]) => re.test(s))?.[1] ?? "overig";
}

// src/lib/domain/commit-parse.ts
var obj = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
var list = (v) => Array.isArray(v) ? v.map(obj) : [];
var text = (v) => typeof v === "string" && v.trim() ? v.trim() : null;
function amount(v) {
  const o = obj(v), n2 = typeof v === "number" ? v : o.value;
  return typeof n2 === "number" && Number.isFinite(n2) && n2 >= 0 ? { n: n2, unit: String(o.unit ?? "").toLowerCase() } : null;
}
var kilos = (v) => {
  const a = amount(v);
  return a ? Math.round((/lb|pound/.test(a.unit) ? a.n * 0.45359237 : a.n) * 4) / 4 : 0;
};
var seconds = (v) => {
  const a = amount(v);
  return a ? Math.round(/^(ms|milli)/.test(a.unit) ? a.n / 1e3 : /^min/.test(a.unit) ? a.n * 60 : /^h/.test(a.unit) ? a.n * 3600 : a.n) : 0;
};
var meters = (v) => {
  const a = amount(v);
  return a && a.n > 0 ? Math.round(/^(km|kilom)/.test(a.unit) ? a.n * 1e3 : /^mi/.test(a.unit) ? a.n * 1609.344 : a.n) : null;
};
function time(v, zone) {
  const t = text(v);
  if (!t || t.startsWith("1970-")) return null;
  if (/(Z|[+-]\d\d:?\d\d)$/.test(t)) return Date.parse(t) || null;
  const m = /^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)/.exec(t);
  try {
    return m ? zonedToUtc(m[1], m[2], zone).getTime() || null : null;
  } catch {
    return null;
  }
}
var own = (slug, name2, primary, secondary = []) => ({ slug: `commit-${slug}`, name: name2, primary, secondary });
var MACHINES = [
  [/reverse (butterfly|fly)|(butterfly|fly) reverse/, own("reverse-fly", "Reverse fly (machine)", ["shoulders"], ["back"])],
  [/butterfly|pec ?deck|chest fly/, { slug: "pec-deck" }],
  [/leg ?press|beinpresse|beenpers/, { slug: "leg-press" }],
  [/leg ?ext|beinstrecker/, { slug: "leg-extension" }],
  [/lying leg ?curl/, { slug: "lying-leg-curl" }],
  [/leg ?curl|beinbeuger/, { slug: "seated-leg-curl" }],
  [/chest ?press|brustpresse|borstpers/, { slug: "chest-press-machine" }],
  [/shoulder ?press|schulterpresse|schouderpers/, { slug: "shoulder-press-machine" }],
  [/lat ?pull|latzug/, { slug: "lat-pulldown" }],
  [/seated row|ruderzug|low row/, own("seated-row", "Seated row (machine)", ["back"], ["biceps"])],
  [/adduct/, own("hip-adduction", "Hip adduction", [])],
  [/abduct/, { slug: "hip-abduction" }],
  [/abdominal|ab ?crunch|bauch/, own("abdominal-crunch", "Abdominal crunch (machine)", ["abs"])],
  [/rotary|rotation|rotator|torso/, own("rotary-torso", "Rotary torso", ["abs"])],
  [/lateral flexion|seitbeuger|side bend/, own("lateral-flexion", "Lateral flexion (machine)", ["abs"])],
  [/back ?ext|r(ü|ue)ckenstrecker|lower back/, own("back-extension", "Back extension (machine)", ["lower_back"], ["glutes"])],
  [/bi[cz]eps/, own("biceps-curl", "Biceps curl (machine)", ["biceps"])],
  [/tri[cz]eps/, own("triceps-press", "Triceps press (machine)", ["triceps"])],
  [/hip ?thrust|glut/, own("hip-thrust", "Hip thrust (machine)", ["glutes"], ["hamstrings"])],
  [/squat|kniebeuge/, own("squat", "Squat (machine)", ["quads", "glutes"], ["hamstrings"])],
  [/seated calf/, { slug: "seated-calf-raise" }],
  [/calf|wade/, own("calf", "Calf press (machine)", ["calves"])],
  [/lateral raise|seitheben/, own("lateral-raise", "Lateral raise (machine)", ["shoulders"])]
];
var OWN_MACHINES = MACHINES.flatMap(([, m]) => "name" in m ? [m] : []);
function machine(label2) {
  const name2 = label2.replace(/^egym\s+/i, "").trim().slice(0, 60), key = name2.toLowerCase();
  const free = /barbell|dumbbell|kettlebell|langhantel|kurzhantel|halter|bodyweight|cable|kabel/.test(key);
  return !free && MACHINES.find(([re]) => re.test(key))?.[1] || own(key.normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "onbekend", name2 || "Onbekende oefening", []);
}
function parseTest(m) {
  const label2 = text(obj(m.exercise).label), at2 = time(m.createdAt, text(m.timezone) ?? "UTC"), kg2 = kilos(m.strength);
  return label2 && at2 !== null && kg2 > 0 && m.source === "fitness_machine" ? { machine: machine(label2), at: new Date(at2), kg: kg2 } : null;
}
var REST_MS = 25 * 6e4;
var lastSeen = (workouts) => Math.max(0, ...workouts.flatMap((w) => {
  const zone = text(w.timezone) ?? "Europe/Amsterdam";
  return [w, ...list(w.exercises)].flatMap((x) => [time(x.completedAt, zone) ?? 0, time(x.createdAt, zone) ?? 0]);
}));
var MAX = 4 * 3600;
var PER_SET = 75;
function parseCommit(w) {
  const none = { session: null, cardio: [] }, code = text(w.code), zone = text(w.timezone) ?? "Europe/Amsterdam", end = time(w.completedAt, zone) ?? time(w.createdAt, zone);
  if (!code || !end) return none;
  const exercises = list(w.exercises).filter((e) => obj(e.source).code !== "connected_app").map((e, i) => {
    const a = obj(e.attributes), sets = list(a.sets_of_reps_and_weight_or_duration_and_weight).map((x) => ({ reps: Math.round(amount(x.reps)?.n ?? 0), weightKg: kilos(x.weight) })).filter((x) => x.reps > 0 && x.reps <= 500 && x.weightKg <= 1e3);
    return { i, e, a, sets, label: text(e.name) ?? "", end: time(e.completedAt, zone), kcal: amount(a.calories)?.n ?? 0 };
  });
  const lifts = exercises.filter((x) => x.sets.length && x.label).sort((x, y) => (x.end ?? 0) - (y.end ?? 0) || x.i - y.i);
  let session = null;
  if (lifts.length) {
    const n2 = lifts.reduce((t, x) => t + x.sets.length, 0), ends = lifts.map((x) => x.end).filter((x) => x !== null), last = ends.length ? Math.max(...ends) : end, first = ends.length ? Math.min(...ends) - PER_SET * 1e3 : last;
    const durationS = Math.min(MAX, Math.max(60, n2 * PER_SET, Math.round((last - first) / 1e3))), kcal = Math.round(lifts.reduce((t, x) => t + x.kcal, 0));
    const by = /* @__PURE__ */ new Map();
    for (const x of lifts) {
      const m = machine(x.label), at2 = by.get(m.slug);
      if (at2) at2.sets.push(...x.sets);
      else by.set(m.slug, { machine: m, sets: [...x.sets] });
    }
    session = { externalId: code, codes: exercises.flatMap((x) => text(x.e.code) ?? []), title: (text(w.workoutPlanLabel) ?? "COMMIT-training").slice(0, 80), startedAt: new Date(last - durationS * 1e3), durationS, calories: kcal || null, exercises: [...by.values()], raw: w };
  }
  const cardio2 = exercises.filter((x) => !x.sets.length).flatMap((x) => {
    const durationS = seconds(x.a.duration), distanceM = meters(x.a.distance), hr = amount(x.a.average_heart_rate)?.n ?? 0;
    if (durationS < 60 || durationS > 172800) return [];
    const key = x.label.toLowerCase(), pace2 = distanceM ? distanceM / durationS : 0;
    const typeSlug = /treadmill|loopband|laufband/.test(key) ? pace2 > 0 && pace2 < 1.9 ? "wandelen" : "hardlopen" : /ergometer/.test(key) && !/row|ruder|cross/.test(key) ? "fietsen" : /cross|ellip|stair|step|row|ruder|roei/.test(key) ? "overig" : sportSlug(key);
    return [{ externalId: `${code}:${text(x.e.code) ?? x.i}`, typeSlug, title: x.label.slice(0, 120) || null, startedAt: new Date((x.end ?? end) - durationS * 1e3), durationS, distanceM: distanceM && distanceM <= 1e6 ? distanceM : null, avgHr: hr >= 25 && hr <= 250 ? Math.round(hr) : null, maxHr: null, calories: x.kcal ? Math.round(x.kcal) : null, elevationM: null, raw: x.e }];
  });
  return { session, cardio: cardio2 };
}

// src/lib/domain/fitness.ts
var trusted = (rows2) => rows2.map((a) => a.gpsOff ? { ...a, distanceM: null, splits: null } : a);
var mean = (n2) => n2.reduce((a, b) => a + b, 0) / n2.length;
function withEasy(rows2, under) {
  return !under ? rows2 : rows2.map((a) => {
    const z = a.hrZones, b = z?.beats;
    if (a.category !== "run" || !z || z.easy === under - 1) return a;
    const beats = b?.seconds.reduce((x, y) => x + y, 0) ?? 0;
    if (!b || !beats || z.seconds.length !== 5) return { ...a, hrZones: null };
    const total = z.seconds.reduce((x, y) => x + y, 0), easy = Math.round(total * b.seconds.reduce((n2, s, i) => b.from + i < under ? n2 + s : n2, 0) / beats), hard = Math.min(total - easy, z.seconds[3] + z.seconds[4]), top2 = Math.min(hard, z.seconds[4]), low = Math.min(easy, z.seconds[0]);
    return { ...a, hrZones: { ...z, easy: under - 1, seconds: [low, easy - low, total - easy - hard, hard - top2, top2] } };
  });
}
function zoneShare(rows2) {
  const zoned = rows2.filter((a) => a.hrZones?.seconds.length === 5), sum = (from) => zoned.reduce((n2, a) => n2 + a.hrZones.seconds.slice(from).reduce((x, y) => x + y, 0), 0), all = sum(0);
  return all >= 1200 ? { above: sum(2) / all, hard: sum(3) / all, easy: zoned.findLast((a) => a.hrZones.easy)?.hrZones.easy ?? null, count: zoned.length } : null;
}
var median = (n2) => {
  const s = [...n2].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
function pacing(a) {
  const k = (a.splits ?? []).filter((s) => s.km >= 0.99).map((s) => s.seconds / s.km);
  if (k.length < 4) return null;
  const third = Math.max(1, Math.floor(k.length / 3)), first = k[0], last = mean(k.slice(-third)), middle = median(k.slice(1, -1)), out = { first, middle, last };
  if (first <= middle * 0.94 && last >= first * 1.06) return { kind: "fast_start", ...out };
  if (last >= middle * 1.08) return { kind: "fade", ...out };
  return k.at(-1) <= middle * 0.9 && k.at(-1) < first ? { kind: "fast_finish", ...out, last: k.at(-1) } : null;
}

// src/lib/domain/garmin-parse.ts
var n = (o, ...keys) => {
  for (const k of keys) if (typeof o[k] === "number" && Number.isFinite(o[k])) return o[k];
  return null;
};
var heart = (v) => v !== null && v >= 25 && v <= 250 ? Math.round(v) : null;
var gpsOff = (d) => !!d?.gps && (d.gps.missing >= 120 || d.gps.jumps >= 5);
function easyHr(zones) {
  const z = zones.find((x) => x.sport === "RUNNING") ?? zones.find((x) => x.sport === "DEFAULT") ?? zones[0], floor = z && heart(n(z, "zone3Floor"));
  return floor ? floor - 1 : void 0;
}
function toActivity(o, detail, easy) {
  const id = o.activityId, start = String(o.startTimeGMT ?? ""), dur = n(o, "duration", "elapsedDuration", "movingDuration");
  const startedAt = new Date(/Z$|[+-]\d\d:?\d\d$/.test(start) ? start : `${start.replace(" ", "T")}Z`);
  if (!id || Number.isNaN(startedAt.getTime()) || !dur || dur < 1) return null;
  const type = o.activityType, key = typeof type === "string" ? type : String(type?.typeKey ?? "");
  const meters2 = n(o, "distance"), calories = n(o, "calories"), up = n(o, "elevationGain");
  const zones = [1, 2, 3, 4, 5].map((i) => Math.round(n(o, `hrTimeInZone_${i}`) ?? 0)), vo2 = n(o, "vO2MaxValue"), run = /run/.test(key);
  return {
    externalId: String(id),
    typeSlug: sportSlug(key),
    title: typeof o.activityName === "string" ? o.activityName.slice(0, 120) : null,
    startedAt,
    durationS: Math.min(172800, Math.round(dur)),
    distanceM: meters2 ? Math.round(meters2) : null,
    avgHr: heart(n(o, "averageHR")),
    maxHr: heart(n(o, "maxHR")),
    calories: calories === null ? null : Math.round(calories),
    elevationM: up === null ? null : Math.round(up),
    raw: o,
    // Een bestand kan ook een oude VO2 max herhalen, zoals bij fietsen. Alleen als Garmin er bij de activiteit zelf een noemt, telt hij.
    vo2max: vo2 && vo2 >= 10 && vo2 < 100 ? detail?.vo2 && Math.abs(detail.vo2 - vo2) <= 1.5 ? detail.vo2 : vo2 : null,
    hrZones: zones.some((x) => x > 0) ? { seconds: zones, ...easy && { easy }, ...run && detail?.beats && { beats: detail.beats } } : null,
    splits: run && detail?.splits?.length ? detail.splits : null,
    gpsOff: run && gpsOff(detail) || null
  };
}

// src/lib/format.ts
var nf = (d, min = 0) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: d, minimumFractionDigits: min });
var dec = (n2, d = 1) => nf(d).format(n2);
var kg = (n2) => `${nf(2).format(n2)} kg`;
var km = (m) => `${nf(m >= 1e5 ? 0 : 1).format(m / 1e3)} km`;
function duration(s) {
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} u`;
}
function clock(s) {
  const t = Math.max(0, Math.round(s)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), r = t % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}
var at = (d) => /* @__PURE__ */ new Date(`${d}T12:00:00Z`);
var df = (o) => new Intl.DateTimeFormat("nl-NL", { timeZone: "UTC", ...o });
var dateLong = (d) => df({ weekday: "long", day: "numeric", month: "long" }).format(at(d));
var dateShort = (d) => df({ day: "numeric", month: "short" }).format(at(d));

// src/lib/domain/body.ts
function movingAverage(points, window = 7) {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((p) => {
    const from = addDays(p.date, 1 - window);
    const w = sorted.filter((q) => q.date >= from && q.date <= p.date);
    return { date: p.date, value: w.reduce((n2, q) => n2 + q.value, 0) / w.length };
  });
}
function weeklySlope(points) {
  if (points.length < 5) return null;
  const s = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const days2 = diffDays(s.at(-1).date, s[0].date);
  if (days2 < 14) return null;
  const xs = s.map((p) => diffDays(p.date, s[0].date)), ys = s.map((p) => p.value);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const num = xs.reduce((n2, x, i) => n2 + (x - mx) * (ys[i] - my), 0), den = xs.reduce((n2, x) => n2 + (x - mx) ** 2, 0);
  return { perWeek: num / den * 7, n: s.length, days: days2 };
}
var WEIGHT_BAND = {
  muscle: [1e-3, 5e-3],
  strength: [-1e-3, 5e-3],
  fat_loss: [-0.01, -25e-4],
  maintain: [-2e-3, 2e-3],
  endurance: null
};
var SLOW_LOSS = -14e-4;
function weightVerdict(goal, weight2, perWeek, hasAim = false) {
  const own2 = WEIGHT_BAND[goal], band = own2 && hasAim && goal === "fat_loss" ? [own2[0], SLOW_LOSS] : own2;
  if (!band) return null;
  const r = perWeek / weight2;
  return r < band[0] ? "below" : r > band[1] ? "above" : "ok";
}
var muscleKg = (p) => p.lean !== null && p.bone !== null ? p.lean - p.bone : null;
var PART = {
  muscle: muscleKg,
  fat: (p) => p.fat
};
var OF = { weight: (p) => p.value, ...PART };

// src/lib/domain/race.ts
var WINDOW = 42;
var RIEGEL = 1.06;
var MIN_KM = 3;
var FULL = 0.99;
var TOO_FAST = 200;
var kmh = (pace2) => 3600 / pace2;
var paceAt = (run, km2) => run.km >= km2 * FULL ? run.pace : run.pace * (km2 / run.km) ** (RIEGEL - 1);
var holdsFor = (run, pace2) => run.km * (pace2 / run.pace) ** (1 / (RIEGEL - 1));
var holdKm = (run, aim) => Math.min(aim.km, Math.floor(holdsFor(run, aim.pace) * 2) / 2);
var raceRuns = (rows2, today) => trusted(rows2).filter((a) => a.category === "run" && a.date <= today && !!a.distanceM && a.durationS > 0).sort((a, b) => a.startedAt.localeCompare(b.startedAt)).map((a) => ({ id: a.id, date: a.date, km: a.distanceM / 1e3, pace: a.durationS / (a.distanceM / 1e3) })).filter((r) => r.pace >= TOO_FAST);
function raceView(rows2, today, aim) {
  const all = raceRuns(rows2, today), near = all.filter((r) => r.date > addDays(today, -WINDOW));
  const best2 = near.filter((r) => r.km >= MIN_KM).sort((a, b) => paceAt(a, aim.km) - paceAt(b, aim.km))[0];
  return {
    aim,
    longest: near.reduce((m, r) => !m || r.km > m.km ? r : m, null),
    speed: best2 ? { pace: paceAt(best2, aim.km), from: best2, rough: best2.km < aim.km / 2 } : null,
    hold: best2 ? holdKm(best2, aim) : null,
    reached: all.find((r) => r.km >= aim.km * FULL && Math.round(r.pace) <= Math.round(aim.pace))?.date ?? null
  };
}

// src/lib/domain/strength.ts
var E1RM_MAX_REPS = 12;
var SECONDARY_SET_FACTOR = 0.5;
var round = (n2, d = 1) => Math.round((n2 + Number.EPSILON) * 10 ** d) / 10 ** d;
var workSets = (s) => s.sets.filter((x) => !x.isWarmup && x.reps > 0);
function e1rm(weightKg, reps) {
  if (weightKg <= 0 || reps < 1 || reps > E1RM_MAX_REPS) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}
var volume = (sets) => sets.reduce((sum, s) => s.isWarmup ? sum : sum + s.weightKg * s.reps, 0);
function summarize(session) {
  const sets = workSets(session);
  const est = session.bodyweight ? [] : sets.map((s) => e1rm(s.weightKg, s.reps)).filter((x) => x !== null);
  return {
    topWeight: Math.max(0, ...sets.map((s) => s.weightKg)),
    topReps: Math.max(0, ...sets.map((s) => s.reps)),
    totalReps: sets.reduce((n2, s) => n2 + s.reps, 0),
    volume: volume(session.sets),
    e1rm: est.length ? Math.max(...est) : null,
    sets: sets.length
  };
}
function performance(session) {
  const s = summarize(session);
  if (!s.sets) return null;
  if (session.bodyweight) return s.topWeight > 0 ? null : s.topReps;
  return s.e1rm;
}
function stagnation(history, minDays = 28, minSessions = 3) {
  const pts = history.map((s) => ({ date: s.date, v: performance(s) })).filter((p) => p.v !== null).sort((a, b) => a.date.localeCompare(b.date));
  if (pts.length < 4) return null;
  let best2 = pts[0];
  for (const p of pts) if (p.v > best2.v * 1.005) best2 = p;
  const last = pts.at(-1);
  const days2 = Math.round((Date.parse(last.date) - Date.parse(best2.date)) / 864e5);
  const sinceBest = pts.filter((p) => p.date > best2.date).length;
  return { stalled: days2 >= minDays && sinceBest >= minSessions, days: days2, best: best2.v, bestDate: best2.date, sessions: pts.length, sinceBest };
}
function progress(history, today, windowDays = 84) {
  const from = addDays(today, -windowDays);
  const pts = history.map((s) => ({ date: s.date, v: performance(s) })).filter((p) => p.v !== null && p.date >= from);
  if (pts.length < 4) return null;
  const first = pts[0].date;
  const early = pts.filter((p) => p.date <= addDays(first, 14));
  const late = pts.filter((p) => p.date >= addDays(pts.at(-1).date, -14) && !early.includes(p));
  if (!late.length) return null;
  const a = Math.max(...early.map((p) => p.v)), b = Math.max(...late.map((p) => p.v));
  return { from: a, to: b, change: (b - a) / a, sessions: pts.length };
}
function muscleStats(sessions) {
  const out = Object.fromEntries(MUSCLE_IDS.map((m) => [m, { muscle: m, sets: 0, directSets: 0, volume: 0, sessions: 0 }]));
  const seen = /* @__PURE__ */ new Map();
  for (const s of sessions) {
    const n2 = workSets(s).length;
    if (!n2) continue;
    const v = volume(s.sets);
    for (const m of s.primary) {
      out[m].sets += n2;
      out[m].directSets += n2;
      out[m].volume += v;
      (seen.get(m) ?? seen.set(m, /* @__PURE__ */ new Set()).get(m)).add(s.workoutId);
    }
    for (const m of s.secondary) {
      out[m].sets += n2 * SECONDARY_SET_FACTOR;
      out[m].volume += v * SECONDARY_SET_FACTOR;
    }
  }
  for (const [m, set] of seen) out[m].sessions = set.size;
  return out;
}
function weeklyMuscleSets(sessions, today, weeks = 4) {
  const end = weekStart(today), start = addDays(end, -7 * weeks);
  const stats = muscleStats(sessions.filter((s) => s.date >= start && s.date < end));
  return Object.fromEntries(MUSCLE_IDS.map((m) => [m, {
    sets: round(stats[m].sets / weeks, 1),
    direct: round(stats[m].directSets / weeks, 1),
    frequency: round(stats[m].sessions / weeks, 1),
    volume: Math.round(stats[m].volume / weeks)
  }]));
}

// src/lib/domain/strength-tests.ts
var BACK = 91;
var MIN_GAP = 28;
var RECENT = 70;
var WINDOW2 = 182;
var STALL_DAYS = 56;
var SAME = 0.03;
var days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
function strengthTrends(tests, today) {
  const by = /* @__PURE__ */ new Map();
  for (const t of [...tests].filter((x) => x.date <= today).sort((a, b) => a.date.localeCompare(b.date))) (by.get(t.exerciseId) ?? by.set(t.exerciseId, []).get(t.exerciseId)).push(t);
  const out = [];
  for (const [id, h] of by) {
    const points = h.map((t) => ({ date: t.date, value: t.kg })), last = points.at(-1);
    if (last.date < addDays(today, -RECENT)) continue;
    const old = points.filter((p) => p.date <= addDays(today, -BACK)).at(-1) ?? points[0], from = days(old.date, last.date) >= MIN_GAP ? old : null;
    let best2 = points.find((p) => p.date >= addDays(today, -WINDOW2));
    for (const p of points) if (p.date > best2.date && p.value > best2.value) best2 = p;
    const since = points.filter((p) => p.date > best2.date).length, stalled = since >= 2 && days(best2.date, today) >= STALL_DAYS;
    out.push({ id, slug: h[0].exerciseSlug, name: h[0].exerciseName.replace(/ \(machine\)$/, ""), points, now: last.value, date: last.date, from, change: from && last.value / from.value - 1, best: best2, stalledWeeks: stalled ? Math.floor(days(best2.date, today) / 7) : null });
  }
  return out.sort((a, b) => (b.change ?? -9) - (a.change ?? -9) || a.name.localeCompare(b.name));
}
function effort(lifts, exerciseId, until) {
  const n2 = lifts.filter((l) => l.exerciseId === exerciseId && l.date > addDays(until, -28) && l.date <= until).map((l) => workSets(l).length).filter((x) => x > 0);
  return { sessions: n2.length, sets: n2.length ? round(n2.reduce((a, b) => a + b, 0) / n2.length) : 0 };
}

// src/lib/domain/insights.ts
var n1 = (n2, d = 1) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: d }).format(n2);
var avg = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
var list2 = (xs) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} en ${xs.at(-1)}`;
function liftsByExercise(lifts) {
  const map = /* @__PURE__ */ new Map();
  for (const l of [...lifts].sort((a, b) => a.date.localeCompare(b.date) || a.workoutId.localeCompare(b.workoutId))) {
    (map.get(l.exerciseId) ?? map.set(l.exerciseId, []).get(l.exerciseId)).push(l);
  }
  return map;
}
var unit = (l) => l.bodyweight ? "herh." : "kg";
var untested = (d) => {
  const ids = new Set(d.tests.map((t) => t.exerciseId));
  return [...liftsByExercise(d.lifts).values()].filter((h) => !ids.has(h[0].exerciseId));
};
function testStall(d) {
  const all = strengthTrends(d.tests, d.today).filter((t2) => t2.stalledWeeks !== null).sort((a, b) => b.stalledWeeks - a.stalledWeeks || (a.change ?? 0) - (b.change ?? 0)), t = all[0];
  if (!t) return null;
  const was = effort(d.lifts, t.id, t.best.date), now = effort(d.lifts, t.id, d.today), fewerSets = now.sets > 0 && was.sets - now.sets >= 0.5, fewer2 = now.sessions < was.sessions * 0.75;
  const keep = setsPerTraining(d.lifts.find((l) => l.exerciseId === t.id)?.primary ?? [], d.aims.focus) === 1;
  const less = [fewer2 && `trainde je dit apparaat ${was.sessions} keer, nu ${now.sessions} keer`, fewerSets && `deed je gemiddeld ${n1(was.sets)} sets per keer, nu ${n1(now.sets)}`].filter((x) => !!x);
  return {
    key: `teststall:${t.slug}`,
    tone: "attention",
    priority: 80 + Math.min(t.stalledWeeks, 8),
    topic: "kracht",
    title: `${t.name} staat ${t.stalledWeeks} weken stil`,
    observation: `Je beste krachtmeting was ${n1(t.best.value)} kg, ${t.stalledWeeks} weken geleden. De laatste was ${n1(t.now)} kg.`,
    evidence: all.slice(0, 4).map((x) => ({ label: x.name, value: `${n1(x.now)} kg, beste ${n1(x.best.value)} kg` })),
    cause: less.length ? `Mogelijk krijgt de spier minder prikkel. In de vier weken tot je beste meting ${less.join(", en ")}.` : "Mogelijk is de prikkel al een tijd hetzelfde. Een meting schommelt ook van dag tot dag.",
    confidence: t.points.length >= 6 ? "high" : "medium",
    confidenceReason: `Gebaseerd op ${t.points.length} krachtmetingen van EGYM op dit apparaat.`,
    nextStep: keep ? now.sessions < 8 ? "Train dit apparaat de komende vier weken twee keer per week." : "Zet het gewicht de komende vier weken een kleine stap hoger. Eén set per keer is hier genoeg." : now.sets > 0 && now.sets < 1.5 ? "Doe de komende vier weken twee sets op dit apparaat in plaats van één." : now.sessions < 8 ? "Train dit apparaat de komende vier weken twee keer per week." : "Doe de komende vier weken een extra set op dit apparaat, of zet het gewicht een kleine stap hoger.",
    metric: `test:${t.slug}`
  };
}
function testGain(d) {
  const t = strengthTrends(d.tests, d.today).find((x) => x.stalledWeeks === null && x.change !== null && x.change >= SAME);
  if (!t?.from) return null;
  return {
    key: `testgain:${t.slug}`,
    tone: "positive",
    priority: 36,
    topic: "kracht",
    title: `${t.name} gaat vooruit`,
    observation: `Je krachtmeting ging van ${n1(t.from.value)} naar ${n1(t.now)} kg in ongeveer ${Math.round((Date.parse(t.date) - Date.parse(t.from.date)) / 6048e5)} weken.`,
    evidence: [{ label: "Vooruitgang", value: `+${n1(t.change * 100, 0)}%` }, { label: "Metingen", value: String(t.points.length) }],
    cause: "Je traint dit apparaat regelmatig.",
    confidence: t.points.length >= 6 ? "high" : "medium",
    confidenceReason: `Gebaseerd op ${t.points.length} krachtmetingen van EGYM. Een meting schommelt enkele procenten.`,
    nextStep: "Ga zo door.",
    metric: `test:${t.slug}`
  };
}
function stalls(d) {
  const out = [];
  for (const h of untested(d)) {
    const l = h.at(-1);
    if (l.date < addDays(d.today, -21)) continue;
    const s = stagnation(h);
    if (!s?.stalled) continue;
    const weeks = Math.floor(s.days / 7);
    const recent = d.protein.filter((p) => p.date > addDays(d.today, -14));
    const proteinLow = recent.length >= 5 && avg(recent.map((p) => p.grams / p.goal)) < 0.9;
    const causes = [proteinLow && "je eiwitinname, die onder je doel ligt"].filter((x) => !!x);
    out.push({
      key: `stall:${l.exerciseSlug}`,
      tone: "attention",
      priority: (l.compound ? 80 : 60) + Math.min(weeks, 8),
      topic: "kracht",
      title: `${l.exerciseName} staat ${weeks} weken stil`,
      observation: `Sinds ${weeks} weken is er geen betere prestatie bij ${l.exerciseName}, terwijl je er wel ${s.sinceBest} keer op trainde.`,
      evidence: [
        { label: l.bodyweight ? "Beste herhalingen" : "Beste geschatte 1RM", value: `${n1(s.best)} ${unit(l)}` },
        { label: "Trainingen sindsdien", value: String(s.sinceBest) },
        ...performance(l) === null ? [] : [{ label: "Laatste keer", value: `${n1(performance(l))} ${unit(l)}` }]
      ],
      cause: causes.length ? `Mogelijk speelt ${list2(causes)} mee. Ook steeds hetzelfde gewicht en dezelfde rep-range geeft op den duur minder prikkel.` : "Mogelijk geeft hetzelfde gewicht in dezelfde rep-range te weinig nieuwe prikkel, of is de vermoeidheid te hoog om vooruitgang te laten zien.",
      confidence: s.sinceBest >= 6 ? "high" : "medium",
      confidenceReason: `Gebaseerd op ${s.sessions} trainingen van deze oefening.`,
      nextStep: l.bodyweight ? "Voeg drie weken lang één set toe, of maak de oefening zwaarder met extra gewicht." : `Doe één week met ongeveer 10% minder gewicht. Werk daarna drie weken in een lagere rep-range, bijvoorbeeld 5 tot 8.`,
      metric: `e1rm:${l.exerciseSlug}`
    });
  }
  return out.sort((a, b) => b.priority - a.priority);
}
function protein(d) {
  const days2 = d.protein.filter((p) => p.date > addDays(d.today, -15) && p.date < d.today);
  if (days2.length < 5) return null;
  const mean4 = avg(days2.map((p) => p.grams)), goal = avg(days2.map((p) => p.goal)), hit = days2.filter((p) => p.grams >= p.goal).length;
  const base = {
    topic: "voeding",
    evidence: [
      { label: "Gemiddeld per dag", value: `${Math.round(mean4)} g` },
      { label: "Doel", value: `${Math.round(goal)} g` },
      { label: "Doel gehaald", value: `${hit} van ${days2.length} dagen` }
    ],
    confidence: days2.length >= 11 ? "high" : "medium",
    confidenceReason: `Je registreerde ${days2.length} van de laatste 14 dagen.`,
    metric: "protein_avg"
  };
  const gap = Math.round(goal - mean4);
  if (mean4 < goal * 0.9) return {
    ...base,
    key: "protein_low",
    tone: "attention",
    priority: d.goal === "endurance" ? 55 : 85,
    title: `Je zit gemiddeld ${gap} g onder je eiwitdoel`,
    observation: `De afgelopen twee weken at je gemiddeld ${Math.round(mean4)} g eiwit per dag, terwijl je doel ${Math.round(goal)} g is.`,
    cause: "Meestal is één eiwitarme maaltijd de oorzaak. Vergeten registraties kunnen het gemiddelde ook drukken.",
    nextStep: gap <= 30 ? `Voeg één vast moment toe met ongeveer ${Math.ceil(gap / 5) * 5} g eiwit, bijvoorbeeld een schaal magere kwark.` : `Verdeel het gat van ${gap} g over twee vaste momenten, bijvoorbeeld kwark bij het ontbijt en een shake na het trainen.`
  };
  if (mean4 >= goal * 0.97) return {
    ...base,
    key: "protein_ok",
    tone: "positive",
    priority: 25,
    title: "Je eiwitinname is op orde",
    observation: `Je haalt gemiddeld ${Math.round(mean4)} g per dag en zit daarmee op je doel.`,
    cause: "Je vaste maaltijden dekken je behoefte.",
    nextStep: "Houd dit vast. Meer eiwit levert vanaf hier waarschijnlijk weinig extra op."
  };
  return null;
}
function muscles(d) {
  const end = weekStart(d.today), recent = d.lifts.filter((l) => l.date >= addDays(end, -28) && l.date < end);
  const sessions = new Set(recent.filter((l) => !l.loose).map((l) => l.workoutId)).size;
  if (sessions < 4) return null;
  const w = weeklyMuscleSets(d.lifts, d.today, 4);
  const behind = MUSCLE_IDS.filter((m) => w[m].sets < enoughSets(m, d.aims)).sort((a, b) => +growing(d.aims.focus).includes(b) - +growing(d.aims.focus).includes(a) || w[a].sets - w[b].sets).slice(0, 3);
  if (!behind.length) return null;
  const names = behind.map((m) => MUSCLE_LABEL[m].toLowerCase());
  return {
    key: `muscles:${behind[0]}`,
    tone: "attention",
    priority: 62,
    topic: "spieren",
    title: `${names.length === 1 ? `${MUSCLE_LABEL[behind[0]]} krijgt` : `${list2(names).replace(/^./, (c) => c.toUpperCase())} krijgen`} weinig sets`,
    observation: `In de laatste vier volledige weken bleef het aantal sets voor ${list2(names)} onder wat genoeg is: ${enoughText(d.aims)} per week.`,
    evidence: behind.map((m) => ({ label: MUSCLE_LABEL[m], value: `${n1(w[m].sets)} van ${enoughSets(m, d.aims)} sets per week` })),
    cause: "Je trainingen bevatten er weinig directe oefeningen voor, of die oefeningen vallen vaker af.",
    confidence: sessions >= 8 ? "high" : "medium",
    confidenceReason: `Gebaseerd op ${sessions} trainingen in vier weken. Secundaire spiergroepen tellen voor een halve set.`,
    nextStep: `Doe ${d.aims.strength <= 1 ? "één keer" : "twee keer"} per week ${setsPerTraining([behind[0]], d.aims.focus) > 1 ? "2 sets" : "1 set"} speciaal voor ${names[0]}.`,
    metric: `sets:${behind[0]}`
  };
}
function weight(d) {
  if (d.aims.body.muscle !== null || d.aims.body.fat !== null) return null;
  const pts = d.weights.filter((w) => w.date > addDays(d.today, -35));
  const s = weeklySlope(pts);
  if (!s) return null;
  const cur = movingAverage(pts).at(-1).value, aim = d.aims.body.weight, v = weightVerdict(d.goal, cur, s.perWeek, aim !== null);
  if (!v || aim !== null && d.goal === "fat_loss" && cur <= aim) return null;
  const change = `${s.perWeek >= 0 ? "+" : "−"}${n1(Math.abs(s.perWeek), 2)} kg per week`;
  const base = {
    topic: "gewicht",
    evidence: [{ label: "Trend", value: change }, { label: "Gemiddelde laatste 7 dagen", value: `${n1(cur)} kg` }, { label: "Doel", value: aim === null ? GOAL_LABEL[d.goal] : `${n1(aim)} kg` }],
    confidence: s.n >= 12 ? "high" : s.n >= 8 ? "medium" : "low",
    confidenceReason: `Gebaseerd op ${s.n} wegingen in ${s.days} dagen. Vocht en maaginhoud geven dagelijks ruis.`,
    metric: "weight_slope"
  };
  if (v === "ok" && d.food === false) return { ...base, key: "weight_ok", tone: "positive", priority: 40, title: "Je gewicht gaat de goede kant op", observation: `Je gewicht beweegt met ${change}.`, cause: "Je verbruikt ongeveer wat bij je doel past.", nextStep: "Ga zo door en kijk over vier weken opnieuw." };
  if (v === "ok") return {
    ...base,
    key: "weight_ok",
    tone: "positive",
    priority: 22,
    title: "Je gewichtstrend past bij je doel",
    observation: `Je gewicht beweegt met ${change}.`,
    cause: "Je energie-inname sluit aan bij je doel.",
    nextStep: "Houd je voeding zoals hij is en kijk over vier weken opnieuw."
  };
  const flat = Math.abs(s.perWeek) < cur * 1e-3, less = v === "above";
  const active = d.food === false && { cause: less ? "Je verbruikt op dit moment niet meer dan je binnenkrijgt." : "Je verbruikt veel meer dan je binnenkrijgt. Dan verlies je mogelijk ook spier.", nextStep: less ? "Maak je rustige loop steeds iets langer, of wandel er twee keer per week een half uur bij. Kijk over drie weken opnieuw." : "Eet rond je trainingen iets meer en kijk over twee weken opnieuw." };
  return {
    ...base,
    key: `weight_${v}`,
    tone: "attention",
    priority: 70,
    title: flat ? "Je gewicht beweegt niet" : less ? "Je gewicht stijgt sneller dan bij je doel past" : "Je gewicht daalt sneller dan bij je doel past",
    observation: `Je doel is ${GOAL_LABEL[d.goal].toLowerCase()}, maar je gewicht verandert met ${change}.`,
    cause: less ? "Je eet waarschijnlijk meer energie dan dit doel vraagt." : "Je eet waarschijnlijk minder energie dan dit doel vraagt.",
    nextStep: less ? "Eet ongeveer 200 kcal per dag minder, met hetzelfde eiwit, en beoordeel na drie weken." : "Eet ongeveer 200 kcal per dag extra, vooral rond je training, en beoordeel na drie weken.",
    ...active
  };
}
function loadSpike(d) {
  const last = totals(d.activities.filter((a) => a.date > addDays(d.today, -7) && a.date <= d.today));
  const before = d.activities.filter((a) => a.date > addDays(d.today, -35) && a.date <= addDays(d.today, -7));
  if (new Set(before.map((a) => weekStart(a.date))).size < 3) return null;
  const prev = totals(before);
  const runNow = last.byCategory.run.meters / 1e3, runAvg = prev.byCategory.run.meters / 4e3;
  if (runAvg >= 5 && runNow > runAvg * 1.5 && runNow - runAvg >= 5) return {
    key: "load_run",
    tone: "attention",
    priority: 75,
    topic: "belasting",
    title: "Je loopt ineens veel meer kilometers",
    observation: `De afgelopen 7 dagen liep je ${n1(runNow)} km, tegenover gemiddeld ${n1(runAvg)} km per week in de vier weken ervoor.`,
    evidence: [{ label: "Laatste 7 dagen", value: `${n1(runNow)} km` }, { label: "Gemiddelde ervoor", value: `${n1(runAvg)} km` }, { label: "Toename", value: `${Math.round((runNow / runAvg - 1) * 100)}%` }],
    cause: "Een extra of langere loop dan je gewend bent.",
    confidence: "medium",
    confidenceReason: "De toename is gemeten. Hoe goed je die verdraagt verschilt per persoon.",
    nextStep: `Houd volgende week ongeveer ${Math.round(runAvg * 1.2)} km aan en maak minstens de helft rustig.`,
    metric: "run_km"
  };
  const now = last.seconds / 3600, avgH = prev.seconds / 4 / 3600;
  if (avgH >= 2 && now > avgH * 1.5 && now - avgH >= 2) return {
    key: "load_total",
    tone: "attention",
    priority: 66,
    topic: "belasting",
    title: "Je trainingsbelasting stijgt snel",
    observation: `Je was de afgelopen 7 dagen ${n1(now)} uur actief, tegenover gemiddeld ${n1(avgH)} uur per week.`,
    evidence: [{ label: "Laatste 7 dagen", value: `${n1(now)} u` }, { label: "Gemiddelde ervoor", value: `${n1(avgH)} u` }],
    cause: "Meer of langere activiteiten dan je gewend bent.",
    confidence: "medium",
    confidenceReason: "Actieve tijd zegt niets over intensiteit; een lange wandeling weegt minder dan een zware training.",
    nextStep: "Plan de komende week één extra rustdag en let op spierpijn.",
    metric: null
  };
  return null;
}
function recovery(d) {
  const scores = d.recovery.filter((r) => r.date > addDays(d.today, -7));
  const feel = avg(scores.map((r) => r.recovery).filter((x) => x !== null));
  const hrNow = avg(scores.map((r) => r.restingHr).filter((x) => x !== null));
  const hrBase = d.recovery.filter((r) => r.date <= addDays(d.today, -7) && r.date > addDays(d.today, -42)).map((r) => r.restingHr).filter((x) => x !== null);
  const signals = [];
  if (scores.length >= 3 && feel !== null && feel <= 2.5) signals.push({ label: "Ervaren herstel", value: `${n1(feel)} van 5` });
  if (hrNow !== null && hrBase.length >= 7 && hrNow - avg(hrBase) >= 5) signals.push({ label: "Rusthartslag", value: `${Math.round(hrNow)}, normaal ${Math.round(avg(hrBase))}` });
  if (!signals.length) return null;
  return {
    key: "recovery_low",
    tone: "attention",
    priority: 58 + signals.length * 10,
    topic: "herstel",
    title: signals.length > 1 ? "Meerdere signalen wijzen op matig herstel" : "Je herstel blijft achter",
    observation: "Je herstelgegevens van deze week liggen lager dan wenselijk is naast je training.",
    evidence: signals,
    cause: "Een drukke periode of meer training dan je gewend bent.",
    confidence: signals.length > 1 ? "medium" : "low",
    confidenceReason: "Dit zijn aanwijzingen op basis van eigen registraties, geen medische beoordeling.",
    nextStep: "Plan deze week een extra rustdag en houd je trainingen licht tot je je weer hersteld voelt.",
    metric: null
  };
}
function strengthFrequency(d) {
  if (d.goal === "endurance") return null;
  const end = weekStart(d.today), s = d.activities.filter((a) => a.category === "strength" && a.date < end);
  const recent = s.filter((a) => a.date >= addDays(end, -14)).length / 2;
  const older = s.filter((a) => a.date < addDays(end, -14) && a.date >= addDays(end, -56)).length / 6;
  if (older < 1.5 || recent > older * 0.6) return null;
  return {
    key: "strength_drop",
    tone: "attention",
    priority: 72,
    topic: "frequentie",
    title: "Je traint minder vaak kracht dan voorheen",
    observation: `De laatste twee weken deed je gemiddeld ${n1(recent)} krachttrainingen per week. In de zes weken ervoor waren dat er ${n1(older)}.`,
    evidence: [{ label: "Laatste 2 weken", value: `${n1(recent)} per week` }, { label: "6 weken ervoor", value: `${n1(older)} per week` }],
    cause: "Drukte, vakantie of trainingen die niet zijn geregistreerd.",
    confidence: "high",
    confidenceReason: "Dit is een directe telling van je geregistreerde trainingen.",
    nextStep: "Kies twee vaste trainingsdagen in de week en begin met de kortste training.",
    metric: "strength_per_week"
  };
}
function runVersusStrength(d) {
  if (d.goal !== "muscle" && d.goal !== "strength") return null;
  const t = totals(d.activities.filter((a) => a.date > addDays(d.today, -28)));
  const run = t.byCategory.run.seconds / 3600 / 4, str = t.byCategory.strength.seconds / 3600 / 4;
  if (run < 2 || run < str * 1.5) return null;
  return {
    key: "run_vs_strength",
    tone: "attention",
    priority: 64,
    topic: "belasting",
    title: "Hardlopen neemt meer ruimte in dan kracht",
    observation: `Je loopt ${n1(run)} uur per week en doet ${n1(str)} uur krachttraining, terwijl je doel ${GOAL_LABEL[d.goal].toLowerCase()} is.`,
    evidence: [{ label: "Hardlopen", value: `${n1(run)} u per week` }, { label: "Kracht", value: `${n1(str)} u per week` }],
    cause: "Je weekindeling legt de nadruk op conditie.",
    confidence: "medium",
    confidenceReason: "De uren zijn gemeten. Het effect op spieropbouw hangt ook af van voeding en herstel.",
    nextStep: "Vervang één loop per week door een krachttraining, of loop na je krachttraining in plaats van ervoor.",
    metric: "strength_per_week"
  };
}
function improving(d) {
  let best2 = null;
  for (const h of untested(d)) {
    if (h.at(-1).date < addDays(d.today, -21) || stagnation(h)?.stalled) continue;
    const p2 = progress(h, d.today);
    if (p2 && p2.change >= 0.03 && (!best2 || p2.change + (h[0].compound ? 0.05 : 0) > best2.p.change + (best2.l.compound ? 0.05 : 0))) best2 = { l: h.at(-1), p: p2 };
  }
  if (!best2) return null;
  const { l, p } = best2;
  return {
    key: `improving:${l.exerciseSlug}`,
    tone: "positive",
    priority: 35,
    topic: "kracht",
    title: `${l.exerciseName} gaat vooruit`,
    observation: `In twaalf weken ging je van ${n1(p.from)} naar ${n1(p.to)} ${l.bodyweight ? "herhalingen" : "kg geschatte 1RM"}.`,
    evidence: [{ label: "Vooruitgang", value: `+${n1(p.change * 100)}%` }, { label: "Trainingen", value: String(p.sessions) }],
    cause: "Je verhoogt regelmatig je herhalingen of gewicht.",
    confidence: p.sessions >= 8 ? "high" : "medium",
    confidenceReason: `Gebaseerd op ${p.sessions} trainingen. Een 1RM-schatting heeft een marge van enkele procenten.`,
    nextStep: "Ga door met dezelfde opbouw: eerst herhalingen, dan gewicht.",
    metric: `e1rm:${l.exerciseSlug}`
  };
}
function runMonth(d) {
  const day = Number(d.today.slice(8));
  if (day < 7) return null;
  const prevStart = addMonths(monthStart(d.today), -1);
  const now = totals(inMonth(d.activities, d.today)).byCategory.run;
  const prev = totals(d.activities.filter((a) => a.date >= prevStart && a.date <= addDays(prevStart, Math.min(day, daysInMonth(prevStart)) - 1))).byCategory.run;
  if (prev.meters < 5e3 || now.meters < prev.meters * 1.1) return null;
  return {
    key: "run_up",
    tone: "positive",
    priority: 30,
    topic: "conditie",
    title: "Je loopt meer dan vorige maand",
    observation: `Tot nu toe deze maand liep je ${n1(now.meters / 1e3)} km. Vorige maand stond je op dit moment op ${n1(prev.meters / 1e3)} km.`,
    evidence: [{ label: "Deze maand", value: `${n1(now.meters / 1e3)} km in ${now.count} keer` }, { label: "Vorige maand tot deze dag", value: `${n1(prev.meters / 1e3)} km in ${prev.count} keer` }],
    cause: "Je loopt vaker of verder.",
    confidence: "high",
    confidenceReason: "Dit is een directe telling, met hetzelfde aantal dagen vergeleken.",
    nextStep: "Verhoog je weekafstand rustig, met ongeveer 10% per week.",
    metric: "run_km"
  };
}
function thisWeek(d) {
  const t = totals(inWeek(d.activities, d.today));
  if (t.byCategory.strength.count < 2) return null;
  const n2 = t.byCategory.strength.count;
  return {
    key: "week_strength",
    tone: "positive",
    priority: 15,
    topic: "frequentie",
    title: `Al ${n2} krachttrainingen deze week`,
    observation: `Je deed deze week ${n2} krachttrainingen en was in totaal ${n1(t.seconds / 3600)} uur actief.`,
    evidence: [{ label: "Krachttrainingen", value: String(n2) }, { label: "Actieve tijd", value: `${n1(t.seconds / 3600)} u` }],
    cause: "Je houdt je ritme vast.",
    confidence: "high",
    confidenceReason: "Dit is een directe telling.",
    nextStep: "Laat minstens één dag rust tussen trainingen van dezelfde spiergroep.",
    metric: "strength_per_week"
  };
}
function race(d) {
  const aim = d.aims.race;
  if (!aim) return [];
  const now = raceView(d.activities, d.today, aim), old = raceView(d.activities, addDays(d.today, -28), aim), name2 = `${n1(aim.km)} km`, base = { topic: "conditie", metric: null, confidence: "medium" };
  if (now.reached) return [{ ...base, key: "race_done", tone: "positive", priority: 90, title: `Je doel is gehaald: ${name2} op ${n1(kmh(aim.pace))} km/u`, observation: "Je liep de hele afstand in je doeltempo of sneller.", evidence: [], cause: "Je bouwde afstand en tempo op.", confidence: "high", confidenceReason: "Dit is gemeten.", nextStep: "Kies bij Instellingen, Doelen een nieuwe afstand of een hoger tempo." }];
  const out = [];
  if (now.speed && old.speed && !now.speed.rough) {
    const gain = Math.round((old.speed.pace - now.speed.pace) * aim.km), time2 = (p) => clock(p * aim.km), up = gain > 0;
    if (Math.abs(gain) >= old.speed.pace * aim.km * 0.01) out.push({
      ...base,
      key: up ? "race_faster" : "race_slower",
      tone: up ? "positive" : "attention",
      priority: up ? 45 : 57,
      title: `Je ${name2} is naar schatting ${clock(Math.abs(gain))} ${up ? "sneller" : "langzamer"}`,
      observation: `Je loopt ${name2} nu naar schatting in ${time2(now.speed.pace)}. Vier weken geleden was dat ${time2(old.speed.pace)}.`,
      evidence: [{ label: "Nu", value: time2(now.speed.pace) }, { label: "Vier weken geleden", value: time2(old.speed.pace) }, { label: "Doel", value: time2(aim.pace) }],
      cause: up ? "Je liep de laatste weken sneller of verder." : "Je snelste loop is langer dan zes weken geleden. Liep je vooral rustig, dan zegt dit weinig.",
      confidenceReason: "Een schatting uit je snelste loop van zes weken.",
      nextStep: up ? "Houd je rustige loops rustig, dan blijf je dit volhouden." : "Loop een keer een stuk in je doeltempo als het schema dat vraagt."
    });
  }
  if (now.longest && old.longest && now.longest.km - old.longest.km >= 0.5) out.push({ ...base, key: "race_further", tone: "positive", priority: 42, title: `Je loopt ${n1(now.longest.km - old.longest.km)} km verder dan vier weken geleden`, observation: `Je verste loop ging van ${n1(old.longest.km)} naar ${n1(now.longest.km)} km.`, evidence: [{ label: "Verste loop", value: `${n1(now.longest.km)} km` }, { label: "Doel", value: name2 }], cause: "Je maakte je loops stap voor stap langer.", confidence: "high", confidenceReason: "Dit is gemeten.", nextStep: "Maak je rustige loop steeds vijf minuten langer." });
  return out;
}
function analyse(d) {
  return [testStall(d), testGain(d), ...stalls(d), protein(d), muscles(d), weight(d), loadSpike(d), recovery(d), strengthFrequency(d), runVersusStrength(d), improving(d), runMonth(d), thisWeek(d), ...race(d)].filter((x) => x !== null).sort((a, b) => b.priority - a.priority);
}

// src/lib/domain/blocks.ts
function blockPlan(count, warm = 5) {
  const out = [], add = (kind, seconds2, block) => {
    const from = out.at(-1)?.to ?? 0;
    out.push({ kind, from, to: from + seconds2, block });
  };
  add("warm", warm * 60, null);
  for (let i = 1; i <= count; i++) {
    add("hard", 60, i);
    add("easy", 120, i);
  }
  add("cool", 120, null);
  return out;
}
var steadyPlan = (minutes2) => [{ kind: "easy", from: 0, to: minutes2 * 60, block: null }];
var runWalk = () => Array.from({ length: 15 }, (_, i) => ({ kind: i % 2 ? "cool" : "easy", from: i * 60, to: (i + 1) * 60, block: null }));
var planLength = (plan) => plan.at(-1).to;

// src/lib/domain/sport-tip.ts
var STRENGTH = "/analyse?deel=kracht";
var CARDIO = "/analyse?deel=cardio";
var median2 = (n2) => {
  const s = [...n2].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
var and2 = (n2) => n2.length > 1 ? `${n2.slice(0, -1).join(", ")} en ${n2.at(-1)}` : n2[0];
var label = (name2) => name2.replace(/ \(machine\)$/, "").toLowerCase();
function top(l, maxReps) {
  const sets = workSets(l);
  if (!sets.length || l.bodyweight) return null;
  const weight2 = Math.max(...sets.map((s) => s.weightKg)), main = sets.filter((s) => s.weightKg === weight2), rirs = main.flatMap((s) => s.rir === null ? [] : [s.rir]);
  return weight2 > 0 ? { slug: l.exerciseSlug, id: l.exerciseId, name: label(l.exerciseName), date: l.date, weight: weight2, reps: Math.min(...main.map((s) => s.reps)), first: main[0].reps, target: l.repMax ?? maxReps, sets: sets.length, step: l.incrementKg, rir: rirs.length ? Math.min(...rirs) : null, planned: l.repMin !== null, primary: l.primary } : null;
}
var fit = (n2, t) => {
  const s = t.step > 0 && Number.isInteger(t.weight / t.step) ? t.step : 1;
  return Math.round(n2 / s) * s;
};
var heavier = (t) => {
  const s = fit(t.weight * 1.05, t);
  return s > t.weight ? s : t.weight + (t.step > 0 && Number.isInteger(t.weight / t.step) ? t.step : 1);
};
function push(h, maxReps) {
  const t = h.at(-1);
  if (t.reps < Math.min(t.target, maxReps)) return null;
  if (t.primary[0] !== "lower_back") return { move: "heavier", weight: heavier(t), reps: fewer(maxReps).to, build: false };
  const near = h.filter((x) => x.date > addDays(t.date, -42)), most = Math.max(...near.map((x) => x.weight)), step = Math.max(fit(t.weight * 1.025, t), t.weight + Math.max(1, fit(1, t)));
  if (t.weight < most) return { move: "heavier", weight: Math.min(most, step), reps: maxReps, build: true };
  return near.some((x) => x.weight <= t.weight * 0.93) ? null : { move: "lighter", weight: fit(t.weight * 0.9, t), reps: maxReps, build: false };
}
var MISSING = [["shoulders", "de shoulder press", "shoulder-press-machine"], ["biceps", "een bicepsoefening", "commit-biceps-curl"], ["triceps", "een tricepsoefening", "commit-triceps-press"], ["back", "roeien of de lat pulldown", "lat-pulldown"], ["chest", "de chest press", "chest-press-machine"], ["quads", "de leg press", "leg-press"], ["hamstrings", "de leg curl", "seated-leg-curl"], ["abs", "een buikapparaat", "commit-abdominal-crunch"], ["lower_back", "de back extension", "commit-back-extension"]];
var MUSCLE = { back: "bovenrug", chest: "borst", quads: "bovenbenen", hamstrings: "hamstrings", shoulders: "schouders", abs: "buik", lower_back: "onderrug", triceps: "triceps", biceps: "biceps" };
var onDay = (day, slug) => {
  const l = day.lifts.find((x) => x.exerciseSlug === slug);
  return l ? top(l, Infinity) : null;
};
var found = (parts) => {
  const p = parts.filter((x) => x !== null);
  return p.length ? and2(p) : null;
};
var moved = (t, now) => `je ging op de ${t.name} van ${kg(t.weight)} naar ${kg(now.weight)}`;
function judge({ lifts, tests, today, aims: { focus, maxReps } }) {
  const recent = lifts.filter((l) => l.date > addDays(today, -28) && l.date <= today && workSets(l).length), by = /* @__PURE__ */ new Map();
  const perKilo = new Set(lifts.filter((l) => l.incrementKg > 0 && workSets(l).some((s) => !Number.isInteger(s.weightKg / l.incrementKg))).map((l) => l.exerciseSlug));
  for (const t of lifts.filter((l) => l.date > addDays(today, -70) && l.date <= today).map((l) => top(perKilo.has(l.exerciseSlug) ? { ...l, incrementKg: 1 } : l, maxReps))) if (t) (by.get(t.slug) ?? by.set(t.slug, []).get(t.slug)).push(t);
  const all = [...by.values()].map((h) => h.sort((a, b) => a.date.localeCompare(b.date))).filter((h) => h.at(-1).date > addDays(today, -28));
  const heavy = all.flatMap((h) => {
    const t = h.at(-1), same = all.flatMap((x) => x.filter((y) => y.date === t.date && y.slug !== t.slug && !y.planned)), goal = !t.planned && same.length >= 3 ? Math.min(maxReps, median2(same.map((y) => y.reps))) : 0;
    return goal && t.first < goal && t.reps <= goal - 3 && t.reps <= 8 ? [{ ...t, goal: Math.round(goal), next: fit(t.weight * (1 + t.reps / 30) / (1 + goal / 30), t) }] : [];
  }).filter((t) => t.next < t.weight).sort((a, b) => b.date.localeCompare(a.date) || a.reps - b.reps), used = new Set(heavy.map((t) => t.slug));
  const trends = strengthTrends(tests, today), careful = new Set(trends.filter((t) => t.stalledWeeks !== null && by.get(t.slug)?.at(-1)?.primary[0] === "lower_back").map((t) => t.slug));
  const light = all.flatMap((h) => {
    const t = h.at(-1), i = h.findLastIndex((x) => x.weight !== t.weight || x.reps < t.target || x.rir !== null && x.rir < 1), run = h.slice(i + 1);
    return !used.has(t.slug) && !careful.has(t.slug) && run.length >= 3 && diffDays(t.date, run[0].date) >= 10 ? [{ ...t, times: run.length }] : [];
  }).sort((a, b) => b.times - a.times || b.weight - a.weight);
  for (const t of light) used.add(t.slug);
  const back = all.flatMap((h) => {
    const t = h.at(-1), b = h.filter((x) => x.reps >= t.reps && x.weight >= t.weight * 1.1).sort((x, y) => y.weight - x.weight || y.date.localeCompare(x.date))[0];
    return b && !used.has(t.slug) && !careful.has(t.slug) ? [{ t, b }] : [];
  }).sort((x, y) => y.b.weight / y.t.weight - x.b.weight / x.t.weight);
  const sets = (id) => {
    const n2 = recent.filter((l) => l.exerciseId === id).map((l) => workSets(l).length);
    return n2.length ? n2.reduce((a, b) => a + b, 0) / n2.length : 0;
  };
  const weak = trends.filter((t) => t.change !== null && t.change < SAME && sets(t.id) > 0 && sets(t.id) < 1.7 && setsPerTraining(recent.find((l) => l.exerciseId === t.id).primary, focus) > 1);
  const stuck = trends.filter((t) => t.stalledWeeks !== null && sets(t.id) > 0 && !used.has(t.slug) && !weak.some((w) => w.id === t.id)).sort((a, b) => b.stalledWeeks - a.stalledWeeks).flatMap((t) => {
    const h = by.get(t.slug), next = h?.length ? push(h, maxReps) : null;
    return next ? [{ ...t, next }] : [];
  });
  return { recent, by, all, heavy, light, back, weak, stuck };
}
function strengthTips(d) {
  const { focus, maxReps } = d.aims, j = judge(d), { recent, by } = j, heavy = j.heavy.slice(0, 2), light = j.light.slice(0, 2), back = j.back[0], weak = j.weak.at(-1), stuck = j.stuck[0], out = [];
  if (!recent.length) return out;
  if (heavy.length) out.push({
    key: "lighter",
    machines: heavy.map((t) => t.slug),
    title: `Zet de ${and2(heavy.map((t) => t.name))} iets lichter`,
    href: STRENGTH,
    why: `Je haalde ${and2(heavy.map((t) => `${t.reps} herhalingen op de ${t.name}`))}, op je andere oefeningen die dag ongeveer ${heavy[0].goal}.`,
    step: `Probeer ${and2(heavy.map((t) => `${kg(t.next)} in plaats van ${kg(t.weight)}`))}, zodat je de hele set netjes afmaakt.`,
    done: (day) => found(heavy.map((t) => {
      const now = onDay(day, t.slug);
      return now && now.weight < t.weight && now.reps > t.reps ? `je haalde ${now.reps} herhalingen op de ${t.name} met ${kg(now.weight)}` : null;
    }))
  });
  if (light.length) out.push({
    key: "heavier",
    machines: light.map((t) => t.slug),
    title: `Zet de ${and2(light.map((t) => t.name))} wat zwaarder`,
    href: STRENGTH,
    why: `Je haalde de laatste ${light.at(-1).times} keer al je herhalingen met hetzelfde gewicht.`,
    step: `Probeer ${and2(light.map((t) => `${kg(heavier(t))} op de ${t.name}`))}. Een paar herhalingen minder is dan prima.`,
    done: (day) => found(light.map((t) => {
      const now = onDay(day, t.slug);
      return now && now.weight > t.weight ? moved(t, now) : null;
    }))
  });
  if (back) out.push({
    key: "back_up",
    machines: [back.t.slug],
    title: `Er kan meer op de ${back.t.name}`,
    href: STRENGTH,
    why: `Op ${dateShort(back.b.date)} deed je ${back.b.reps} keer ${kg(back.b.weight)}, de laatste keer ${back.t.reps} keer ${kg(back.t.weight)}.`,
    step: `Ga de volgende keer naar ${kg(fit((back.b.weight + back.t.weight) / 2, back.t))}. Had je een reden om te verlagen, zoals pijn, laat het dan zo.`,
    done: (day) => {
      const now = onDay(day, back.t.slug);
      return now && now.weight > back.t.weight * 1.05 && now.reps >= Math.min(8, back.t.reps - 2) ? moved(back.t, now) : null;
    }
  });
  if (weak) out.push({
    key: "second_set",
    machines: [weak.slug],
    title: `Doe een tweede set op de ${label(weak.name)}`,
    href: STRENGTH,
    why: `Je doet er meestal één set en je krachtmeting ging van ${kg(weak.from.value)} naar ${kg(weak.now)}.`,
    step: "Neem twee minuten rust en doe daarna dezelfde set nog een keer.",
    done: (day) => {
      const l = day.lifts.find((x) => x.exerciseId === weak.id), n2 = l ? workSets(l).length : 0;
      return n2 >= 2 ? `je deed ${n2} sets op de ${label(weak.name)}` : null;
    }
  });
  if (stuck) out.push({
    key: "stuck",
    machines: [stuck.slug],
    title: stuck.next.build ? `Zet de ${label(stuck.name)} weer een stapje zwaarder` : stuck.next.move === "lighter" ? `Zet de ${label(stuck.name)} even wat lichter` : `Doe de ${label(stuck.name)} zwaarder, met ${fewer(maxReps).text} herhalingen`,
    href: STRENGTH,
    why: `Je kracht staat daar al ${stuck.stalledWeeks} weken stil.`,
    step: stuck.next.build ? `Neem nu ${kg(stuck.next.weight)} en ga elke training een klein stapje omhoog.` : stuck.next.move === "lighter" ? `Doe ${stuck.next.reps} herhalingen met ${kg(stuck.next.weight)} en ga daarna elke training een klein stapje omhoog.` : `Neem ${kg(stuck.next.weight)}. Haal je daar ${maxReps} herhalingen mee, dan kan het weer zwaarder.`,
    done: (day) => {
      const old = by.get(stuck.slug)?.at(-1), now = onDay(day, stuck.slug);
      return old && now && now.reps >= 6 && (stuck.next.move === "heavier" ? now.weight > old.weight : now.weight < old.weight) ? moved(old, now) : null;
    }
  });
  const gap = new Set(recent.map((l) => l.date)).size >= 3 && /* Wat in het rondje al meewerkt, vraagt alleen met nadruk een eigen oefening, net als bij `EXTRAS` in plan.ts. */
  MISSING.filter(([m]) => focus.includes(m) || !HELPED.includes(m)).sort(([a], [b]) => +focus.includes(b) - +focus.includes(a)).find(([m]) => !recent.some((l) => l.primary.includes(m)));
  if (gap) out.push({
    key: `add:${gap[0]}`,
    machines: gap[2] ? [gap[2]] : [],
    title: `Doe er een oefening voor je ${MUSCLE[gap[0]]} bij`,
    href: STRENGTH,
    why: `In de laatste vier weken deed je geen oefening speciaal voor je ${MUSCLE[gap[0]]}.`,
    step: `Neem bijvoorbeeld ${gap[1]} mee, ${setsPerTraining([gap[0]], focus) > 1 ? "twee sets" : "één set"} van ${maxReps}.`,
    done: (day) => day.lifts.some((l) => l.primary.includes(gap[0]) && workSets(l).length) ? `je trainde je ${MUSCLE[gap[0]]}` : null
  });
  const setsFor = (rows2, m) => rows2.filter((l) => l.primary.some((x) => m.includes(x))).reduce((n2, l) => n2 + workSets(l).length, 0), PUSH = ["chest", "shoulders", "triceps"], PULL = ["back", "biceps"];
  const count = (m) => setsFor(recent, m), push2 = count(PUSH), pull = count(PULL);
  if (!gap && push2 + pull >= 8 && Math.max(push2, pull) >= Math.min(push2, pull) * 1.75) out.push(push2 > pull ? { key: "pull", title: "Doe er een trekoefening bij", href: STRENGTH, why: `Je deed de laatste vier weken ${push2} sets duwen en ${pull} sets trekken.`, step: `Neem bijvoorbeeld roeien of de lat pulldown mee, twee sets van ${maxReps}.`, done: (day) => setsFor(day.lifts, PULL) >= 2 && setsFor(day.lifts, PULL) >= setsFor(day.lifts, PUSH) ? "je trok evenveel of meer dan je duwde" : null } : { key: "push", title: "Doe er een duwoefening bij", href: STRENGTH, why: `Je deed de laatste vier weken ${pull} sets trekken en ${push2} sets duwen.`, step: `Neem bijvoorbeeld de chest press${focus.includes("shoulders") ? " of shoulder press" : ""} mee, twee sets van ${maxReps}.`, done: (day) => setsFor(day.lifts, PUSH) >= 2 && setsFor(day.lifts, PUSH) >= setsFor(day.lifts, PULL) ? "je duwde evenveel of meer dan je trok" : null });
  const reps = recent.flatMap((l) => workSets(l).map((s) => s.reps)), usual = median2(reps), days2 = new Set(recent.map((l) => l.date)), down = usual > 8 && maxReps <= AIMS.maxReps;
  if (days2.size >= 4 && (down || usual <= maxReps - 3) && reps.filter((r) => Math.abs(r - usual) <= 1).length >= reps.length * 0.9) out.push({
    key: "reps",
    title: down ? "Doe eens minder herhalingen met meer gewicht" : `Doe eens ${maxReps} herhalingen met iets minder gewicht`,
    href: STRENGTH,
    why: `Bijna al je sets van de laatste vier weken waren rond de ${Math.round(usual)} herhalingen.`,
    step: down ? "Doe een training met sets van 6 tot 8 en zet het gewicht ongeveer 10% hoger." : `Doe een training met sets van ${maxReps} en zet het gewicht ongeveer 10% lager.`,
    done: (day) => {
      const n2 = day.lifts.flatMap((l) => workSets(l).map((x) => x.reps)), m = n2.length ? median2(n2) : usual;
      return (down ? m <= usual - 2 : m >= usual + 2) ? `je deed je sets nu met ongeveer ${Math.round(m)} herhalingen in plaats van ${Math.round(usual)}` : null;
    }
  });
  return out;
}
var minutes = (a) => a.durationS / 60;
var steady = (rows2) => {
  const v = rows2.flatMap((a) => a.distanceM ? [a.distanceM / a.durationS] : []);
  return v.length >= 3 && v.length >= rows2.length * 0.7 && Math.max(...v) - Math.min(...v) <= median2(v) * 0.12 ? median2(v) : null;
};
var BLOCKS = "Fiets vijf minuten licht in, rond 80 rpm. Zet de fiets dan zes keer één minuut 2 tot 4 standen zwaarder bij 80 tot 90 rpm, met steeds twee minuten licht ertussen. Kom je onder 70 rpm, dan staat hij te zwaar. Fiets twee minuten uit.";
function cardioTips({ activities, today, aims }) {
  const recent = activities.filter((a) => a.date > addDays(today, -42) && a.date <= today && minutes(a) >= 5).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const runs = recent.filter((a) => a.category === "run"), rides = recent.filter((a) => a.category === "ride"), out = [];
  if (!recent.length) return out;
  const zones = zoneShare(runs), these = zones && (zones.count > 1 ? `je laatste ${zones.count} loopjes` : "je laatste loop"), last = runs.at(-1);
  if (zones && zones.above >= 0.6) out.push({
    key: "run_easier",
    title: "Loop eens een stuk rustiger",
    href: CARDIO,
    why: `In ${these} zat je hartslag ${Math.round(zones.above * 100)}% van de tijd boven je rustige zone.`,
    step: zones.easy ? `Blijf een hele loop onder de ${zones.easy + 1} slagen per minuut. Wandel gerust een stukje als hij te hoog wordt.` : "Loop zo langzaam dat je hele zinnen kunt praten, ook als dat traag voelt.",
    done: (day) => {
      const z = zoneShare(day.runs);
      return z && z.above < 0.5 && z.above < zones.above ? `je hartslag zat ${Math.round((1 - z.above) * 100)}% van je loop in je rustige zone` : null;
    }
  });
  const evenRun = (day) => day.runs.some((a) => (a.splits ?? []).filter((x) => x.km >= 0.99).length >= 4 && !pacing(a)) ? "je liep van begin tot eind gelijkmatig" : null;
  const split = last && pacing(last), per = (n2) => `${clock(n2)} per kilometer`;
  if (split?.kind === "fast_start") out.push({ key: "run_even", title: "Begin je loop rustiger", href: `/activiteiten/${last.id}`, why: `Op ${dateShort(last.date)} liep je de eerste kilometer in ${clock(split.first)} en aan het eind ${per(split.last)}.`, step: `Loop de eerste kilometer rond de ${clock(split.middle)}. Versnel pas als je halverwege bent.`, done: evenRun });
  if (split?.kind === "fade") out.push({ key: "run_even", title: "Kies een tempo dat je volhoudt", href: `/activiteiten/${last.id}`, why: `Op ${dateShort(last.date)} zakte je tempo aan het eind van ${clock(split.middle)} naar ${per(split.last)}.`, step: `Loop de volgende keer vanaf het begin rond de ${clock(split.middle * 1.04)} per kilometer.`, done: evenRun });
  if (split?.kind === "fast_finish") out.push({ key: "run_even", title: "Loop het middenstuk iets sneller", href: `/activiteiten/${last.id}`, why: `Op ${dateShort(last.date)} liep je de laatste kilometer in ${clock(split.last)}, terwijl je ervoor rond de ${clock(split.middle)} zat. Mogelijk had je nog wat over.`, step: `Probeer op een dag dat je stevig wilt lopen het middenstuk rond de ${clock(split.middle * 0.96)} per kilometer.`, done: evenRun });
  if (aims.cardio && rides.length >= 3) out.push({ key: "ride_harder", title: "Fiets na je kracht in korte blokken", href: "/sportschool/training", why: `Je laatste ${rides.length} ritten duurden gemiddeld ${Math.round(rides.reduce((n2, a) => n2 + minutes(a), 0) / rides.length)} minuten. Afwisselen in tempo is een sterkere prikkel voor je conditie.`, step: BLOCKS });
  if (aims.cardio && !runs.length) out.push({ key: "run_start", title: rides.length ? "Ga eens hardlopen in plaats van fietsen" : "Ga eens hardlopen", href: CARDIO, why: "Dat deed je de laatste zes weken niet. Je belast er je kuiten en je conditie anders mee.", step: "Begin op de loopband: wissel een kwartier lang één minuut hardlopen af met één minuut wandelen.", done: (day) => day.runs.length ? "je ging hardlopen" : null });
  if (runs.length >= 3) {
    const far = runs.flatMap((a) => a.distanceM ? [a.distanceM] : []), speed = steady(runs);
    if (far.length >= 3 && Math.max(...far) <= median2(far) * 1.3) out.push({ key: "run_longer", title: "Maak één loopje langer", href: CARDIO, why: `Je loopjes zijn allemaal ongeveer ${km(median2(far))}.`, step: `Loop er één van ${km(Math.max(...far) * 1.1)} en doe die rustiger dan je andere.`, done: (day) => {
      const m = Math.max(0, ...day.runs.map((a) => a.distanceM ?? 0));
      return m >= Math.max(...far) * 1.05 ? `je liep ${km(m)}` : null;
    } });
    if (speed && !zones) out.push({ key: "run_easier", title: "Loop eens een stuk rustiger", href: CARDIO, why: "Je loopt bijna elke keer in hetzelfde tempo. Rustige loopjes geven je ruimte om vaker en langer te lopen.", step: "Loop zo langzaam dat je hele zinnen kunt praten, ook als dat traag voelt." });
    if (zones ? zones.hard < 0.1 : speed) out.push({ key: "run_harder", title: "Loop eens harder, in blokken", href: CARDIO, why: zones ? `In ${these} zat je hartslag maar ${Math.round(zones.hard * 100)}% van de tijd in een hoge zone. Van korte snelle stukken word je sneller.` : "Je loopt bijna elke keer in hetzelfde tempo. Van korte snelle stukken word je sneller.", step: "Loop tien minuten in. Doe dan zes keer één minuut hard en twee minuten rustig.", done: (day) => {
      const z = zoneShare(day.runs);
      return z && z.hard >= 0.15 ? `je zat ${Math.round(z.hard * 100)}% van je loop in een hoge zone` : null;
    } });
  }
  return out;
}
var mean2 = (n2) => n2.reduce((a, b) => a + b, 0) / n2.length;
function bodyTip({ weights, tests, lifts, today, aims }) {
  if (!lifts.some((l) => l.date > addDays(today, -28) && l.date <= today)) return null;
  const href = "/analyse?deel=gewicht", slope = weeklySlope(weights.filter((w) => w.date > addDays(today, -35))), kgNow = weights.at(-1)?.value;
  const weaker = strengthTrends(tests, today).filter((t) => t.change !== null), falls = weaker.length >= 2 && median2(weaker.map((t) => t.change)) < -SAME;
  if (slope && kgNow && slope.perWeek < -0.01 * kgNow && falls) return { key: "too_fast", title: "Blijf zwaar trainen nu je afvalt", href, why: "Je valt snel af en je kracht loopt terug.", step: "Houd je gewichten gelijk en haal liever een set weg. Val ook wat langzamer af." };
  const fat = weights.filter((w) => w.fat), now = fat.filter((w) => w.date > addDays(today, -14)), old = fat.filter((w) => w.date > addDays(today, -56) && w.date <= addDays(today, -28));
  if (now.length < 4 || old.length < 4) return null;
  const kilos3 = mean2(now.map((w) => w.value)) - mean2(old.map((w) => w.value)), pct = mean2(now.map((w) => w.fat)) - mean2(old.map((w) => w.fat));
  if (aims.body.muscle !== null || aims.body.fat !== null || aims.body.weight !== null) {
    const keep = aims.body.muscle === null && aims.body.weight !== null;
    const lean = (xs) => {
      const m = xs.flatMap((w) => w.muscle ?? []);
      return m.length >= 4 ? mean2(m) : null;
    }, a = lean(old), b = lean(now), muscle = a === null || b === null ? null : b - a;
    const one = (n2) => dec(Math.abs(n2)), fell = pct <= -0.5;
    if (muscle !== null && muscle <= -0.7) return { key: "too_fast", title: keep ? "Blijf zwaar trainen, zo verlies je vet en geen spier" : "Blijf zwaar trainen, je wilt spier erbij", href, why: `Je spiermassa daalde mogelijk ${one(muscle)} kg in ongeveer zes weken.`, step: keep ? "Houd je gewichten gelijk of iets zwaarder, en val wat langzamer af." : "Houd je gewichten gelijk of iets zwaarder, en sla geen eiwit over." };
    if (pct >= 1) return { key: "fat_gain", title: "Fiets of loop wat langer na je krachttraining", href, why: `Je vetpercentage steeg mogelijk ${one(pct)} punt, en je wilt minder vet.`, step: "Plak er een kwartier rustig fietsen of lopen aan vast." };
    if (fell && muscle !== null) return { key: "lean_gain", title: "Houd je krachttraining zo vast", href, why: `Je vetpercentage daalde mogelijk ${one(pct)} punt en je ${muscle >= 0.5 ? `kreeg er ${one(muscle)} kg spier bij` : "hield je spier"}.`, step: "Verhoog steeds één apparaat tegelijk, zodra je alle herhalingen haalt." };
    return null;
  }
  if (kilos3 < 0.5) return null;
  if (Math.abs(pct) < 1) return { key: "lean_gain", title: "Houd je krachttraining zo vast", href, why: `Je werd ongeveer ${kg(Math.round(kilos3 * 10) / 10)} zwaarder en je vetpercentage bleef ongeveer gelijk. Mogelijk is een deel daarvan spier.`, step: "Verhoog steeds één apparaat tegelijk, zodra je alle herhalingen haalt." };
  return pct >= 1 ? { key: "fat_gain", title: "Fiets of loop wat langer na je krachttraining", href, why: "Je werd zwaarder en je vetpercentage steeg mogelijk mee.", step: "Plak er een kwartier rustig fietsen of lopen aan vast." } : null;
}
function tooMuch({ activities, today }) {
  const runs = activities.filter((a) => a.category === "run" && a.distanceM && a.date <= today), sum = (from, to) => runs.filter((a) => a.date > addDays(today, -from) && a.date <= addDays(today, -to)).reduce((n2, a) => n2 + a.distanceM, 0);
  const now = sum(7, 0), before = sum(35, 7) / 4, weeks = [1, 2, 3, 4].filter((w) => sum(w * 7 + 7, w * 7) > 0).length;
  return weeks >= 3 && now > before * 1.5 && now - before > 3e3 ? { key: "run_less", title: "Houd je volgende loop kort", href: CARDIO, why: `Je liep in zeven dagen ${km(now)}, tegenover gemiddeld ${km(before)} per week ervoor.`, step: "Loop de volgende keer hooguit de helft van je langste loop, in een rustig tempo." } : null;
}
var COMEBACK = 3;
function runRest(d) {
  const days2 = [...new Set(d.activities.filter((a) => a.category === "run" && a.date <= d.today && a.durationS >= CARDIO_MIN_S).map((a) => a.date))].sort(), last = days2.at(-1);
  if (!last) return null;
  const week = days2.filter((x) => x > addDays(last, -7)).length, before = days2.filter((x) => x > addDays(last, -35) && x <= addDays(last, -7)).length, sudden = week >= COMEBACK && before <= 1 || !!tooMuch(asOf(d, last));
  return { from: addDays(last, sudden ? 3 : 2), sudden };
}
function asOf(d, date) {
  const cut = (x) => x.filter((y) => y.date <= date);
  return { ...d, today: date, activities: cut(d.activities), lifts: cut(d.lifts), tests: cut(d.tests), weights: cut(d.weights), recovery: cut(d.recovery), protein: cut(d.protein) };
}
var upper = (t) => t[0].toUpperCase() + t.slice(1);
function followed(d, date) {
  const before = asOf(d, addDays(date, -1)), on = (x) => x.filter((y) => y.date === date), acts = on(d.activities);
  const day = { lifts: on(d.lifts), runs: acts.filter((a) => a.category === "run"), rides: acts.filter((a) => a.category === "ride") };
  const much = !!tooMuch(asOf(d, date));
  return [...strengthTips(before), ...cardioTips(before)].filter((t) => !much || !["run_longer", "run_harder"].includes(t.key)).flatMap((t) => {
    const what = t.done?.(day);
    return what ? [{ key: `won:${t.key}`, title: `Goed bezig, ${what}`, why: `Dat was de tip "${t.title}".`, step: "Het advies voor je volgende keer houdt hier al rekening mee.", href: `/verslag?dag=${date}` }] : [];
  }).map((t) => ({ ...t, title: upper(t.title) }));
}
function tipsFor(d, kind) {
  const more = tooMuch(d), body = bodyTip(d), rules = kind === "strength" ? [...strengthTips(d), ...body ? [body] : []] : [...more ? [more] : [], ...cardioTips(d).filter((t) => !more || !t.key.startsWith("run_") || t.key === "run_easier")];
  return rules.map(plain).sort((a, b) => Number(b.key.startsWith(kind)) - Number(a.key.startsWith(kind)));
}
var plain = ({ key, title, why, step, href, machines }) => ({ key, title, why, step, href, ...machines?.length ? { machines } : {} });
var rest = (i) => i.key === "load_total" || i.key === "recovery_low" && i.confidence !== "low";
var calmTip = (i) => ({ key: "calm", title: "Doe je volgende training rustiger", why: i.observation, step: "Haal er een set af of kies een lichter gewicht. Fiets of loop in een tempo waarin je makkelijk praat.", href: "/" });

// src/lib/domain/run-analysis.ts
var mean3 = (n2) => n2.reduce((a, b) => a + b, 0) / n2.length;
var full = (a) => (a.splits ?? []).filter((s) => s.km >= 0.99 && s.hr).map((s, i) => ({ km: i + 1, pace: s.seconds / s.km, hr: s.hr }));
var easyUnder = (a, own2) => own2 ?? (a.hrZones?.easy ? a.hrZones.easy + 1 : null);
function easyPace(raw, own2) {
  const [a] = trusted([raw]), under = easyUnder(a, own2), kms = full(a);
  if (!under || kms.length < 2) return null;
  const list3 = kms.map((k) => ({ ...k, easy: k.hr < under })), slow = list3.filter((k) => k.easy);
  return { under, kms: list3, pace: slow.length >= 2 ? Math.round(mean3(slow.map((k) => k.pace)) / 5) * 5 : null };
}
var PACE_DAYS = 90;
function lastEasyPace(rows2, today, own2) {
  for (const a of rows2.filter((r) => r.category === "run" && r.date <= today && r.date > addDays(today, -PACE_DAYS)).sort((x, y) => y.startedAt.localeCompare(x.startedAt))) {
    const p = easyPace(a, own2)?.pace;
    if (p) return p;
  }
  return null;
}
var HELD = 0.05;
var FADED = 0.1;
function heldUp(raw) {
  const [a] = trusted([raw]), kms = full(a), half = kms.length >> 1, paces = kms.map((k) => k.pace);
  if (kms.length < 4 || Math.max(...paces) > Math.min(...paces) * 1.2) return null;
  const per = (x) => x.length * 1e3 / x.reduce((n2, k) => n2 + k.pace * k.hr / 60, 0), first = per(kms.slice(0, half)), second = per(kms.slice(-half)), change = second / first - 1;
  return { first, second, change, level: change >= -HELD ? "yes" : change >= -FADED ? "almost" : "no" };
}
function nextMinutes(last, most = 45) {
  const base = last ? Math.min(most, Math.max(30, Math.round(last.durationS / 300) * 5)) : 30, longer = !!last && base < most && last.durationS >= 1650 && heldUp(last)?.level === "yes" && !pacing(last);
  return { minutes: longer ? base + 5 : base, longer };
}

// src/lib/domain/race-plan.ts
var HREF = "/analyse?deel=cardio";
var SUDDEN_MAX = 40;
var BASE_RUNS = 4;
var NEARLY = 0.97;
function paceBlocks(n2, pace2) {
  const out = [], add = (kind, minutes2, block) => {
    const from = out.at(-1)?.to ?? 0;
    out.push({ kind, from, to: from + minutes2 * 60, block });
  };
  add("warm", 10, null);
  for (let i = 1; i <= n2; i++) {
    add("hard", Math.max(1, Math.round(pace2 / 60)), i);
    if (i < n2) add("easy", 2, i);
  }
  add("cool", 5, null);
  return out;
}
var firm = (a, aim) => (a.splits ?? []).filter((s) => s.km >= 0.99 && s.seconds / s.km <= aim.pace * 1.03).length >= 2 || !!a.hrZones && a.hrZones.seconds[3] + a.hrZones.seconds[4] >= 300;
function racePlan(d, aim, signals = []) {
  const calm = signals.find(rest), first = calm ? calmTip(calm) : null, legs = runRest(d), tips = tipsFor(d, "run"), less = tips.find((t) => t.key === "run_less");
  const runs = d.activities.filter((a) => a.category === "run" && a.date <= d.today).sort((a, b) => b.startedAt.localeCompare(a.startedAt)), l = runs[0], near = !!l && diffDays(d.today, l.date) < 42;
  const v = raceView(d.activities, d.today, aim), easyAt = lastEasyPace(d.activities, d.today, d.easyHr), limit = d.easyHr ? d.easyHr - 1 : zoneShare(runs.slice(0, 5))?.easy ?? null;
  const long = runs.filter((a) => a.date > addDays(d.today, -21) && !firm(a, aim)).sort((a, b) => b.durationS - a.durationS)[0] ?? l, most = Math.min(90, Math.max(45, Math.ceil(aim.km * (easyAt ?? aim.pace * 1.2) / 300) * 5));
  const grown = nextMinutes(long, most), far = first ? { minutes: 30, longer: false } : less ? { minutes: 20, longer: false } : legs?.sudden ? { minutes: Math.min(SUDDEN_MAX, grown.longer ? grown.minutes - 5 : grown.minutes), longer: false } : grown;
  const month = new Set(runs.filter((a) => a.date > addDays(d.today, -28)).map((a) => a.date)).size, goal = `${dec(aim.km)} km op ${dec(kmh(aim.pace))} km/u`, blocked = !!first || !!less || !!legs?.sudden;
  const share = v.longest ? v.longest.km / aim.km : 0, quick = v.speed ? aim.pace / v.speed.pace : 0, base = month >= BASE_RUNS && share >= 0.5, recent = runs.some((a) => a.date > addDays(d.today, -7) && firm(a, aim));
  const calmly = limit ? `${easyAt ? `Loop rond ${clock(easyAt)} per kilometer. ` : ""}Blijf onder de ${limit + 1} slagen per minuut. Wandel gerust een stukje als je hartslag te hoog wordt.` : "Loop zo langzaam dat je hele zinnen kunt praten, ook als dat traag voelt.";
  let today, shape, pace2 = easyAt;
  if (less) {
    today = less;
    shape = steadyPlan(far.minutes);
  } else if (!near) {
    today = { key: "run_start", title: "Begin rustig", why: runs.length ? "Je laatste loop is een tijd geleden." : `Dit is de eerste stap naar ${goal}.`, step: "Wissel een kwartier lang één minuut hardlopen af met één minuut wandelen.", href: HREF };
    shape = runWalk();
  } else if (!blocked && !v.reached && base && !recent && share >= NEARLY && quick >= NEARLY) {
    today = { key: "run_goal", title: `Probeer ${goal}`, why: `Je liep al ${km(v.longest.km * 1e3)}, en naar schatting haal je nu ${dec(kmh(v.speed.pace))} km/u op ${dec(aim.km)} km.`, step: `Loop de eerste twee kilometer iets rustiger dan ${clock(aim.pace)} en ga daarna naar dat tempo. Kies een dag waarop je uitgerust bent.`, href: HREF };
    shape = steadyPlan(Math.round(aim.km * aim.pace / 60));
    pace2 = aim.pace;
  } else if (!blocked && base && !recent && !firm(l, aim) && quick < 1) {
    const n2 = Math.min(4, Math.max(2, Math.round(v.longest.km / 2.5)));
    today = { key: "run_pace", title: `Loop ${n2} keer 1 kilometer in je doeltempo`, why: `Je kunt al ${km(v.longest.km * 1e3)} lopen. Nu went je lichaam aan ${dec(kmh(aim.pace))} km/u, in stukken die je goed aankunt.`, step: `Loop 10 minuten rustig in. Loop dan ${n2} keer 1 kilometer in ${clock(aim.pace)}, met steeds 2 minuten heel rustig ertussen. Loop 5 minuten uit.`, href: HREF };
    shape = paceBlocks(n2, aim.pace);
    pace2 = aim.pace;
  } else {
    today = { key: "run_easier", title: `Loop ${far.minutes} minuten rustig`, why: first ? "Je herstel vraagt om een lichte training. Korter mag ook." : `${far.longer ? "Je hield je langste loop goed vol, dus er kan vijf minuten bij. " : ""}${share < 1 ? `Met rustige loops die steeds iets langer worden kom je aan ${dec(aim.km)} km.` : "Rustige loops houden je afstand vast en kosten weinig herstel."}`, step: calmly, href: HREF };
    shape = steadyPlan(far.minutes);
  }
  const later = blocked ? [] : tips.filter((t) => t.key === "run_even");
  return { from: legs && legs.from > d.today ? legs.from : null, first, today, later, shape, length: `${Math.round(planLength(shape) / 60)} min`, pace: pace2, lastHr: l?.avgHr ?? null, limit, last: l ? { date: l.date, text: l.distanceM ? `${km(l.distanceM)}, ${clock(l.durationS / (l.distanceM / 1e3))} per kilometer` : `${Math.round(l.durationS / 60)} minuten` } : null };
}

// src/lib/domain/plan.ts
var MOVE_LABEL = { lighter: "Lichter", heavier: "Zwaarder", more_sets: "Extra set", same: "Zo laten" };
var CARDIO2 = "/analyse?deel=cardio";
var ROUND = ["chest-press-machine", "leg-extension", "commit-seated-row", "leg-press", "commit-abdominal-crunch", "lat-pulldown", "seated-leg-curl", "commit-back-extension"];
var EXTRAS = [
  { muscle: "shoulders", slug: "shoulder-press-machine", name: "Shoulder press" },
  { muscle: "biceps", slug: "dumbbell-curl", name: "Dumbbell curl", home: true },
  { muscle: "triceps", slug: "dumbbell-triceps-extension", name: "Overhead triceps extension", home: true }
];
var place = (id) => ROUND.indexOf(id) + 1 || ROUND.length + 1;
var LEGS = ["quads", "hamstrings", "glutes", "calves"];
function dropsOff(l) {
  const s = l ? workSets(l) : [], first = s[0], last = s.at(-1);
  return s.length >= 3 && first.weightKg === last.weightKg && last.reps <= first.reps * 0.6 ? { sets: s.length, first: first.reps, last: last.reps } : null;
}
var roundHow = ({ focus }) => focus.length ? `Doe eerst het hele rondje en daarna de apparaten met 2x nog een keer. Zo ligt de nadruk op je ${muscleNames(focus)}.` : "Doe het hele rondje twee keer.";
function lastRound(d, until) {
  const by = /* @__PURE__ */ new Map();
  for (const l of d.lifts) if (ROUND.includes(l.exerciseSlug) && l.date <= until && workSets(l).length) by.set(l.date, (by.get(l.date) ?? /* @__PURE__ */ new Set()).add(l.exerciseSlug));
  return [...by].filter(([, m]) => m.size >= 5).map(([date]) => date).sort().at(-1) ?? null;
}
var DONE_MS = 45 * 6e4;
var trainingNow = (d, now) => d.activities.some((a) => a.date === d.today && a.source === "commit" && !a.loose && Math.abs(now - Date.parse(a.startedAt) - a.durationS * 1e3) < DONE_MS);
function pace(d, tired) {
  const last = lastRound(d, addDays(d.today, -1)), ago2 = last ? diffDays(d.today, last) : null;
  if (tired) return { easy: true, how: "Je herstel vraagt om een lichte training, dus vandaag alles 1x." };
  if (ago2 === 1) return { easy: true, how: "Je trainde gisteren ook al kracht, dus vandaag alles 1x. Een dag wachten mag ook." };
  if (ago2 !== null && ago2 >= 21) return { easy: true, how: `Je laatste krachttraining is ${Math.floor(ago2 / 7)} weken geleden. Begin met alles 1x en bouw daarna weer op.` };
  return { easy: false, how: roundHow(d.aims) };
}
function settled(lifts, today) {
  const l = [...lifts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  return l.length === 4 && l.every((x) => workSets(x).length >= 2) && diffDays(l[0].date, l[3].date) >= 14 && l[3].date > addDays(today, -42) && !dropsOff(l[0]);
}
function gymPlan(all, signals = [], mine = [], now = Date.now()) {
  const busy = trainingNow(all, now), d = busy ? { ...all, lifts: all.lifts.filter((l) => l.date < all.today || l.loose) } : all;
  const { focus } = d.aims, j = judge(d), calm = signals.find(rest), first = calm ? calmTip(calm) : null, roundDone = lastRound(d, d.today) === d.today, today = pace(d, !!first), own2 = new Set(mine.map((m) => m.exerciseId));
  const later = roundDone ? { easy: false, how: roundHow(d.aims) } : today;
  const skipped = [...j.by.values()].filter((h) => ROUND.includes(h[0].slug) && !j.all.includes(h)), known = [...j.all, ...skipped];
  const ran = roundDone ? void 0 : d.activities.find((a) => a.category === "run" && a.durationS >= CARDIO_MIN_S && a.date <= d.today && a.date > addDays(d.today, -2));
  const advise = (h) => {
    const t = h.at(-1), mineToo = own2.has(t.id), { easy } = mineToo ? today : later, lifts = d.lifts.filter((l) => l.exerciseSlug === t.slug && (mineToo ? l.date < d.today : l.date <= d.today)), base = setsPerTraining(t.primary, focus), three = !easy && focus.includes(t.primary[0]) && settled(lifts, d.today), times = easy ? 1 : three ? 3 : base;
    const heavy = j.heavy.find((x) => x.slug === t.slug), reps = mineToo ? t.reps : Math.min(t.reps, d.aims.maxReps);
    const as = (move, now2, why, value, was = kg(t.weight), label2 = move === "same" ? null : MOVE_LABEL[move]) => ({ id: t.slug, name: t.name[0].toUpperCase() + t.name.slice(1), times, move, label: label2, now: now2, set: value?.includes("×") ? value : `${heavy ? Math.min(heavy.goal, d.aims.maxReps) : reps} × ${value?.endsWith("kg") ? value : kg(t.weight)}`, why, ...value && { next: { value, was: `was ${was}` } } }), usual = `${reps} ${reps === 1 ? "herhaling" : "herhalingen"} met ${kg(t.weight)}`;
    const light = j.light.find((x) => x.slug === t.slug), back = j.back.find((x) => x.t.slug === t.slug), stuck = j.stuck.find((x) => x.slug === t.slug), weak = j.weak.find((x) => x.slug === t.slug);
    if (skipped.includes(h)) return as("same", usual, `Dit deed je al ${Math.floor(diffDays(d.today, t.date) / 7)} weken niet. Begin gerust iets lichter.`);
    if (heavy) return as("lighter", `${kg(heavy.next)} in plaats van ${kg(t.weight)}`, `Vorige keer haalde je ${t.reps} herhalingen, op je andere apparaten ongeveer ${heavy.goal}.`, kg(heavy.next));
    if (first) return as("same", usual, "Vandaag liever niet zwaarder of meer.");
    if (ran && LEGS.includes(t.primary[0]) && (light || back || weak || stuck?.next.move === "heavier")) return as("same", usual, `Je liep ${ran.date === d.today ? "vandaag" : "gisteren"}, dus je benen zijn nog moe. Zwaarder komt de volgende keer.`);
    if (light) return as("heavier", `${kg(heavier(t))} in plaats van ${kg(t.weight)}`, `Je haalde ${light.times} keer op rij al je herhalingen.`, kg(heavier(t)));
    if (back) return as("heavier", `${kg(fit((back.b.weight + t.weight) / 2, t))} in plaats van ${kg(t.weight)}`, `Op ${dateShort(back.b.date)} deed je ${back.b.reps} keer ${kg(back.b.weight)}. Had je een reden om te verlagen, laat het dan zo.`, kg(fit((back.b.weight + t.weight) / 2, t)));
    if (weak) return as(easy ? "same" : "more_sets", usual, `Je deed er meestal één set en je krachtmeting ging van ${kg(weak.from.value)} naar ${kg(weak.now)}.`, easy ? void 0 : `${times}x`, "1x");
    if (three) return as("same", usual, "Twee sets gaan al een paar weken goed. Lukt de derde niet helemaal, dan is dat prima.");
    const drop = dropsOff(lifts.sort((a, b) => a.date.localeCompare(b.date)).at(-1));
    if (drop) return as("same", usual, `Bij ${drop.sets} sets zakte je van ${drop.first} naar ${drop.last} herhalingen. Minder sets is hier genoeg.`);
    if (stuck) {
      const { move, weight: weight2, reps: n2, build } = stuck.next, still = `Je kracht staat hier ${stuck.stalledWeeks} weken stil.`, was = `${t.reps} × ${kg(t.weight)}`;
      return build ? as(move, `${n2} herhalingen met ${kg(weight2)}`, "Bouw rustig weer op, elke training een klein stapje.", `${n2} × ${kg(weight2)}`, was) : move === "lighter" ? as(move, `${n2} herhalingen met ${kg(weight2)}`, `${still} Ga daarna elke training een klein stapje omhoog.`, `${n2} × ${kg(weight2)}`, was) : as(move, `${fewer(d.aims.maxReps).text} herhalingen met ${kg(weight2)}`, `${still} Minder herhalingen met meer gewicht geeft een nieuwe prikkel.`, `${n2} × ${kg(weight2)}`, was, `Zwaarder, ${n2} keer`);
    }
    return as("same", usual, t.reps < t.target ? `Haal eerst ${t.target} herhalingen, dan kan het zwaarder.` : "Haal je dit nog een paar keer, dan kan het zwaarder.");
  };
  const machines = known.filter((h) => !own2.has(h.at(-1).id)).map(advise).sort((a, b) => place(a.id) - place(b.id) || a.name.localeCompare(b.name));
  const ours = mine.map((m) => {
    const h = known.find((x) => x.at(-1).id === m.exerciseId), l = d.lifts.find((x) => x.exerciseId === m.exerciseId), advice = h ? advise(h) : null, primary = l?.primary ?? [];
    return {
      slug: l?.exerciseSlug ?? "",
      name: m.name,
      times: advice?.times ?? (today.easy ? 1 : setsPerTraining(primary, focus)),
      mine: m,
      /* Na je eerste set van vandaag gaat dit advies al over de volgende keer. */
      advice: m.today.length ? null : advice,
      done: false,
      muscle: primary[0]
    };
  });
  const egym = new Set(j.all.filter((h) => !own2.has(h.at(-1).id)).map((h) => h.at(-1).primary[0])), chosen = /* @__PURE__ */ new Set();
  const wanted = (home2) => EXTRAS.filter((e) => !!e.home === home2 && focus.includes(e.muscle)).flatMap((e) => {
    const m = ours.find((x) => x.muscle === e.muscle && (!e.home || x.mine?.home));
    if (m) chosen.add(m);
    return m ? [m] : egym.has(e.muscle) ? [] : [{ slug: e.slug, name: e.name, times: today.easy ? 1 : 2, mine: null, advice: null, done: false }];
  });
  const tidy = ({ slug, name: name2, times, mine: mine2, advice }) => ({ slug, name: name2, times, mine: mine2, advice, done: (mine2?.today.length ?? 0) >= times }), extras = wanted(false).map(tidy), home = wanted(true).map(tidy), extra = ours.filter((x) => !chosen.has(x)).map(tidy);
  const phase = roundDone ? "after" : "round";
  const general = tipsFor(d, "strength").filter((t) => ["too_fast", "lean_gain", "fat_gain"].includes(t.key) || !first && (t.key === "reps" || t.key.startsWith("add:") && !EXTRAS.some((e) => t.key === `add:${e.muscle}`)));
  const cardio2 = first ? { key: "ride_easy", title: "Fiets een kwartier in een rustig tempo", why: "Doe het na je kracht en laat de blokken vandaag zitten.", step: "Je moet er hele zinnen bij kunnen praten.", href: CARDIO2 } : { key: "ride_blocks", title: "Fiets na je kracht in korte blokken", why: "Dit verbetert je conditie in weinig tijd. Doe het na de apparaten, dan zijn je benen daar nog fris voor.", step: `${BLOCKS} Gaat dat goed, doe er dan de volgende keer acht.`, href: CARDIO2 };
  return { first, phase, roundDone, how: later.how, machines, extras, home, own: extra, strength: general, cardio: [cardio2], rode: d.activities.filter((a) => a.date === d.today && a.source === "commit" && a.category === "ride" && a.durationS >= CARDIO_MIN_S).reduce((n2, a) => n2 + a.durationS, 0) };
}
function hardDone(d) {
  const week = d.activities.filter((a) => a.date > addDays(d.today, -7) && a.date <= d.today);
  if (week.some((a) => a.source === "commit" && a.category === "ride" && a.durationS >= CARDIO_MIN_S)) return "ride";
  return week.some((a) => a.category === "run" && a.hrZones && a.hrZones.seconds[3] + a.hrZones.seconds[4] >= 300) ? "run" : null;
}
var LONG_RUN = 60;
var SUDDEN_MAX2 = 40;
var fatToGo = ({ aims, weights }) => {
  const now = weights.flatMap((w) => w.fat ?? []).at(-1);
  return aims.body.fat !== null && (now ?? Infinity) > aims.body.fat ? aims.body.fat : null;
};
function runPlan(d, signals = []) {
  if (d.aims.race) return racePlan(d, d.aims.race, signals);
  const calm = signals.find(rest), first = calm ? calmTip(calm) : null, runs = d.activities.filter((a) => a.category === "run" && a.date <= d.today).sort((a, b) => b.startedAt.localeCompare(a.startedAt)), l = runs[0];
  const all = tipsFor(d, "run").filter((t) => t.key.startsWith("run_")), limit = d.easyHr ? d.easyHr - 1 : zoneShare(runs.slice(0, 5))?.easy ?? null, near = l && diffDays(d.today, l.date) < 42;
  const start = { key: "run_start", title: "Begin rustig", why: runs.length ? "Je laatste loop is een tijd geleden." : "Je hebt nog geen loop in Movara staan.", step: "Wissel een kwartier lang één minuut hardlopen af met één minuut wandelen.", href: CARDIO2 };
  const fat = fatToGo(d), hard = hardDone(d), legs = runRest(d), grown = nextMinutes(l, fat === null ? void 0 : LONG_RUN), far = first ? { minutes: 30, longer: false } : legs?.sudden ? { minutes: Math.min(SUDDEN_MAX2, grown.longer ? grown.minutes - 5 : grown.minutes), longer: false } : grown, easyAt = lastEasyPace(d.activities, d.today, d.easyHr);
  const easy = { key: "run_easier", title: `Loop ${far.minutes} minuten rustig`, why: `${far.longer ? "Je hield je laatste loop goed vol, dus er kan vijf minuten bij. " : ""}${first ? "Je herstel vraagt om een lichte training. Korter mag ook." : all.find((t) => t.key === "run_easier")?.why ?? `${hard === "ride" ? "Je fietste deze week al stevig in de gym. " : hard === "run" ? "Je liep deze week al een keer stevig. " : ""}${fat === null ? "Rustig lopen is de basis van een betere conditie." : "Rustig lopen houd je langer vol."}`}${fat === null || first ? "" : ` Hoe langer je loopt, hoe meer je verbruikt, en dat helpt bij je doel van ${dec(fat)}% vet.`}`, step: limit ? `${easyAt ? `Loop rond ${clock(easyAt)} per kilometer. ` : ""}Blijf onder de ${limit + 1} slagen per minuut. Wandel gerust een stukje als je hartslag te hoog wordt.` : "Loop zo langzaam dat je hele zinnen kunt praten, ook als dat traag voelt.", href: CARDIO2 };
  const blocks = { key: "run_blocks", title: "Loop in korte blokken", why: "Je deed de blokken op de fiets de laatste 7 dagen niet. Zo pak je de stevige training van de week alsnog mee.", step: "Loop 10 minuten rustig in. Loop dan 6 keer 1 minuut hard, met steeds 2 minuten rustig ertussen. Hard is zo snel dat je nog maar een paar woorden kunt zeggen.", href: CARDIO2 };
  const less = all.find((t) => t.key === "run_less"), today = less ?? (!near ? start : first || hard || fat !== null ? easy : blocks), later = first || less ? [] : all.filter((t) => !["run_easier", "run_start", ...legs?.sudden ? ["run_longer", "run_harder"] : [], ...today === blocks || fat !== null ? ["run_harder"] : []].includes(t.key));
  const pace2 = l?.distanceM ? `${km(l.distanceM)}, ${clock(l.durationS / (l.distanceM / 1e3))} per kilometer` : l ? `${Math.round(l.durationS / 60)} minuten` : "";
  const shape = today.key === "run_start" ? runWalk() : today === blocks ? blockPlan(6, 10) : steadyPlan(less ? 20 : far.minutes), length = today.key === "run_start" ? "15 min" : today === blocks ? "30 min" : less ? "Kort" : `${far.minutes} min`;
  return { from: legs && legs.from > d.today ? legs.from : null, first, today, later, shape, length, pace: easyAt, lastHr: l?.avgHr ?? null, last: l ? { date: l.date, text: `${pace2}${l.avgHr ? `, hartslag gemiddeld ${l.avgHr}` : ""}` } : null, limit };
}

// src/lib/domain/report.ts
var name = (n2) => n2.replace(/ \(machine\)$/, "");
var plural = (n2, one, more) => `${n2} ${n2 === 1 ? one : more}`;
var best = (l) => {
  const s = workSets(l), weight2 = Math.max(0, ...s.map((x) => x.weightKg));
  return { weight: weight2, reps: Math.max(0, ...s.filter((x) => x.weightKg === weight2).map((x) => x.reps)) };
};
function strength(d, date) {
  const day = d.lifts.filter((l) => l.date === date && workSets(l).length);
  if (day.every((l) => l.loose)) return null;
  const compared = day.flatMap((l) => {
    const old = d.lifts.filter((x) => x.exerciseId === l.exerciseId && x.date < date && workSets(x).length).sort((a, b) => b.date.localeCompare(a.date))[0];
    return old && !l.bodyweight ? [{ name: name(l.exerciseName), now: best(l), old: best(old) }] : [];
  });
  const more = compared.filter(({ now, old }) => now.weight > old.weight && now.reps >= old.reps || now.weight >= old.weight && now.reps > old.reps).sort((a, b) => b.now.weight / b.old.weight - a.now.weight / a.old.weight);
  const tests = d.tests.filter((t) => t.date === date).flatMap((t) => {
    const old = d.tests.filter((x) => x.exerciseId === t.exerciseId && x.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    return old ? [{ name: name(t.exerciseName), now: t.kg, change: t.kg - old.kg }] : [];
  }).sort((a, b) => b.change / b.now - a.change / a.now);
  const notes = [
    ...more.slice(0, 3).map((x) => `${x.name}: ${x.now.reps} keer ${kg(x.now.weight)}, vorige keer ${x.old.reps} keer ${kg(x.old.weight)}`),
    ...tests.slice(0, 3).map((t) => `Krachtmeting ${t.name.toLowerCase()}: ${kg(t.now)}${Math.abs(t.change) < 0.5 ? ", gelijk aan vorige keer" : `, ${kg(Math.abs(t.change))} ${t.change > 0 ? "meer" : "minder"} dan vorige keer`}`)
  ];
  return { part: "strength", label: "Kracht", value: `${plural(day.length, "oefening", "oefeningen")}, ${plural(day.reduce((n2, l) => n2 + workSets(l).length, 0), "set", "sets")}`, notes: notes.length ? notes : compared.length ? ["Nergens zwaarder dan de vorige keer"] : [] };
}
function cardio(a, d) {
  const old = d.activities.filter((x) => x.category === a.category && x.date < a.date && diffDays(a.date, x.date) <= 90 && x.distanceM && x.durationS >= 300).sort((x, y) => y.startedAt.localeCompare(x.startedAt))[0], run = a.category === "run";
  const speed = (x) => x.distanceM ? run ? `${clock(x.durationS / (x.distanceM / 1e3))} per kilometer` : `${dec(x.distanceM / x.durationS * 3.6)} km/u` : null, now = ["run", "ride", "walk"].includes(a.category) ? speed(a) : null, zones = zoneShare([a]);
  return {
    part: "cardio",
    label: CATEGORY_LABEL[a.category] === "Overig" ? a.title ?? a.typeName : CATEGORY_LABEL[a.category],
    value: `${a.distanceM ? `${km(a.distanceM)} in ` : ""}${duration(a.durationS)}`,
    notes: [a.gpsOff ? "Gps werkte niet goed, dus afstand en tempo tellen niet mee" : null, now && `${now}${old ? `, vorige keer ${speed(old)}` : ""}`, zones ? `Hartslag gemiddeld ${a.avgHr ?? "onbekend"}, ${Math.round((1 - zones.above) * 100)}% van de tijd rustig` : a.avgHr ? `Hartslag gemiddeld ${a.avgHr}` : null, a.vo2max ? `VO2 max ${dec(a.vo2max)}` : null].filter((x) => x !== null)
  };
}
function trainingReport(all, date) {
  const d = asOf(all, date), acts = d.activities.filter((a) => a.date === date && a.category !== "strength").sort((a, b) => b.durationS - a.durationS), lift = strength(d, date);
  const enough = acts.reduce((n2, a) => n2 + a.durationS, 0) >= CARDIO_MIN_S, parts = [...lift ? ["strength"] : [], ...enough ? ["cardio"] : []];
  if (!parts.length) return null;
  const main = acts[0]?.category, kind = main === "run" || main === "ride" ? main : "other", yesterday = asOf(all, addDays(date, -1)), plan = (x) => runPlan(x, analyse(x)), told = plan(yesterday), run = plan(d), keys = (p) => [p.today, ...p.later].map((t) => t.key);
  const won = followed(all, date).filter((t) => !t.key.startsWith("won:run_") || keys(told).includes(t.key.slice(4))).slice(0, 2);
  const s = lift ? tipsFor(d, "strength") : [], c = enough ? kind === "run" ? [run.today] : tipsFor(d, kind).filter((t) => t.key !== "run_start" && (!t.key.startsWith("run_") || keys(run).includes(t.key))) : [], next = lift && enough ? [s[0], c[0]] : [...s, ...c].slice(0, 2);
  return { date, title: lift && enough ? "Je krachttraining en cardio" : lift ? "Je krachttraining" : `Je ${acts.length === 1 && kind === "run" ? "loop" : acts.length === 1 && kind === "ride" ? "rit" : "cardio"}`, parts, results: [...lift ? [lift] : [], ...acts.map((a) => cardio(a, d))], won, next: next.filter((t) => !!t), runFrom: run.from };
}
function reportPush(r, part) {
  const rows2 = r.results.filter((x) => !part || x.part === part), first = rows2[0] ?? r.results[0];
  const next = part === "cardio" && r.next.find((t) => /^(run|ride)_/.test(t.key)) || r.next[0];
  const good = r.won[0]?.title ?? first.notes[0];
  return { title: `Verslag van ${dateLong(r.date).split(" ")[0]}: ${first.label.toLowerCase()}`, body: [`${first.value}.`, good && `${good}.`, next && `Volgende keer: ${next.title[0].toLowerCase()}${next.title.slice(1)}${next.key.startsWith("run_") && r.runFrom ? `, vanaf ${dateLong(r.runFrom).split(" ")[0]}` : ""}.`].filter(Boolean).join("\n") };
}

// src/lib/domain/coach-notes.ts
var NOTES_MAX = 12;
var text2 = (v, max) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
function toNotes(raw) {
  const d = raw, list3 = d && typeof d === "object" && Array.isArray(d.items) ? d.items : null, on = text2(d?.on, 10);
  if (!list3 || !on || !/^\d{4}-\d\d-\d\d$/.test(on)) return null;
  const keys = /* @__PURE__ */ new Set();
  const items = list3.flatMap((x) => {
    const key = text2(x?.key, 40), title = text2(x?.title, 80), observation = text2(x?.observation, 400), step = text2(x?.step, 240);
    if (!key || !title || !observation || !step || keys.has(key)) return [];
    keys.add(key);
    const bars = (Array.isArray(x.bars) ? x.bars : []).flatMap((b) => {
      const label2 = text2(b?.label, 30), value = text2(b?.value, 16);
      return label2 && value && typeof b.n === "number" && b.n >= 0 ? [{ label: label2, value, n: b.n }] : [];
    }).slice(0, 4);
    return [{ key, title, observation, step, now: text2(x.now, 60) ?? "", topic: text2(x.topic, 20) ?? "", measure: text2(x.measure, 80) ?? "", bars, tone: x.tone === "attention" || x.tone === "positive" ? x.tone : "neutral" }];
  }).slice(0, NOTES_MAX);
  return { on, items };
}
var toLongNotes = (raw) => toNotes(raw?.long);

// src/lib/domain/next-up.ts
var RUNS = 1;
var runsOf = (d, goal) => d.aims.race ? Math.max(RUNS, goal.cardio) : RUNS;
var ago = (n2) => n2 === 0 ? "vandaag" : n2 === 1 ? "gisteren" : `${n2} dagen geleden`;
function helps(key, { aims, goal }) {
  if (key === "gym") return `Kracht brengt je dichter bij ${aims.body.muscle !== null ? `${dec(aims.body.muscle)} kg spier` : `je doel, ${GOAL_LABEL[goal].toLowerCase()}`}`;
  if (aims.race) return `Hardlopen brengt je dichter bij ${dec(aims.race.km)} km op ${dec(kmh(aims.race.pace))} km/u`;
  return `Hardlopen brengt je dichter bij ${aims.body.fat !== null ? `${dec(aims.body.fat)}% vet` : aims.body.weight !== null ? `${dec(aims.body.weight)} kg` : "een betere conditie"}`;
}
function nextUp(d, goal) {
  const acts = d.activities.filter((a) => a.date <= d.today), days2 = (key) => [...new Set(acts.filter((a) => key === "gym" ? a.category === "strength" && !a.loose : a.category === "run" && a.durationS >= CARDIO_MIN_S).map((a) => a.date))].sort().reverse();
  const gym = days2("gym"), run = days2("run"), since = (x) => x.length ? diffDays(d.today, x[0]) : Infinity, week = (x) => x.filter((y) => y > addDays(d.today, -7)).length;
  const reason = (key) => {
    const n2 = since(key === "gym" ? gym : run);
    return n2 === Infinity ? key === "gym" ? "Je hebt nog geen krachttraining in Movara staan" : "Je hebt nog geen loop in Movara staan" : key === "gym" && n2 >= 2 ? `Je spieren hebben ${n2} dagen rust gehad` : key === "gym" && since(run) === 0 ? "Je liep vandaag al" : `Je laatste ${key === "gym" ? "keer kracht was" : "loop was"} ${ago(n2)}`;
  };
  const pick = (key, why = reason(key)) => ({ key, reason: why, helps: helps(key, d) });
  if (!gym.length && !run.length) return pick("gym");
  const legs = runRest(d);
  if (legs?.sudden && d.today < legs.from || tipsFor(d, "run").some((t) => t.key === "run_less")) return pick("gym", "Je liep de laatste tijd ineens veel meer, dus je benen kunnen rust gebruiken");
  if (since(gym) <= 1 && since(run) > 0) return pick("run", `Je was ${ago(since(gym))} in de gym, dus je spieren herstellen nog`);
  const noGym = week(gym) < goal.strength, noRun = week(run) < runsOf(d, goal);
  if (noGym !== noRun) return pick(noGym ? "gym" : "run");
  return pick(since(run) > since(gym) ? "run" : "gym");
}
var STREAK = 4;
function holdOff(d, key, signals = []) {
  const acts = d.activities.filter((a) => a.date <= d.today && !a.loose && a.category !== "walk" && (a.category === "strength" || a.durationS >= CARDIO_MIN_S)), on = (n2, category) => acts.some((a) => a.date === addDays(d.today, -n2) && (!category || a.category === category));
  let streak = 0;
  for (let n2 = on(0) ? 0 : 1; on(n2); n2++) streak++;
  if (key === "gym" && on(0, "strength")) return "Je deed vandaag al kracht. Je spieren groeien juist in de rust erna, dus overmorgen is beter";
  if (key === "gym" && on(1, "strength")) return "Je was gisteren in de gym. Je spieren herstellen nog, dus morgen is beter";
  const legs = key === "run" ? runRest(d) : null;
  if (legs?.sudden && d.today < legs.from) return `Je liep in een week ineens veel meer dan je gewend was. Je kuiten en pezen hebben twee dagen rust nodig, dus vanaf ${dateLong(legs.from)} is beter`;
  if (key === "run" && (on(0, "run") || on(1, "run"))) return `Je liep ${on(0, "run") ? "vandaag al" : "gisteren"}. Je kuiten en pezen hebben een dag rust nodig, dus ${on(0, "run") ? "overmorgen" : "morgen"} is beter`;
  if (streak >= STREAK) return `Je sportte ${streak} dagen achter elkaar. Een rustdag levert je nu meer op, dus ${on(0) ? "overmorgen" : "morgen"} is beter`;
  if (key === "gym" && on(0, "run")) return "Je liep vandaag al. Je benen zijn nog moe, dus morgen is beter";
  if (key === "run" && on(0, "strength")) return "Je deed vandaag al kracht. Met frissere benen loopt het makkelijker, dus morgen is beter";
  const s = signals.find(rest);
  return s && (on(0) || on(1)) ? `${s.observation.replace(/\.$/, "")}. Neem eerst een rustdag` : null;
}

// src/lib/domain/session-brief.ts
var text3 = (v, max) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
function toSessionTips(raw) {
  const next = raw?.next;
  if (!next || typeof next !== "object") return [];
  return ["gym", "run"].flatMap((session) => {
    const x = next[session], after = text3(x?.after, 10), keys = /* @__PURE__ */ new Set();
    if (!after || !/^\d{4}-\d\d-\d\d$/.test(after) || !Array.isArray(x?.tips)) return [];
    return x.tips.flatMap((t) => {
      const key = text3(t?.key, 40), title = text3(t?.title, 70), body = text3(t?.text, 200);
      if (!key || !title || !body || keys.has(key)) return [];
      keys.add(key);
      return [{ session, after, key, title, text: body }];
    }).slice(0, 3);
  });
}
var lastSession = (acts, s, today) => acts.filter((a) => a.date <= today && !a.loose && a.category === (s === "gym" ? "strength" : "run")).map((a) => a.date).sort().at(-1) ?? null;
var kilos2 = (t) => [...t.matchAll(/(\d+(?:,\d+)?) kg/g)].map((m) => Number(m[1].replace(",", ".")));
function againstRest(ask, from) {
  if (!/\b(?:hard)?lo(?:op|pen|ops|opje|opjes)\b/i.test(ask)) return false;
  if (/\bvaker\b|\bextra (?:loop|hardlo)/i.test(ask) && !/\b(?:niet|geen)\b/i.test(ask)) return true;
  const day = /\bvanaf (?:[a-z]+dag )?(\d{1,2} [a-z]+)/i.exec(ask)?.[1], says = !!day || /\b(?:dag|dagen|week|weken) rust\b/i.test(ask);
  return says && (!from || !day || !dateLong(from).endsWith(` ${day.toLowerCase()}`));
}
function contradicts(ask, text4, { machines, run }) {
  if (againstRest(ask, run.from)) return true;
  const named = (t) => machines.filter((m) => t.toLowerCase().includes(m.name.toLowerCase())), main = named(`${ask} ${text4}`);
  const off = (part, said) => {
    const about = named(part).length ? named(part) : named(ask).length ? named(ask) : main;
    return about.length > 0 && said.some((n2) => !about.some((m) => kilos2(m.set).includes(n2)));
  };
  if (off(ask, kilos2(ask)) || text4.split(/[.,;] /).some((x) => off(x, kilos2((x.match(/naar \d+(?:,\d+)? kg/g) ?? []).join(" "))))) return true;
  const pace2 = [...ask.matchAll(/\b(\d{1,2}):(\d\d)\b/g)].map((m) => Number(m[1]) * 60 + Number(m[2])), planned = Number(/^(\d+) min$/.exec(run.length)?.[1]), long = [...ask.matchAll(/(\d+) minuten/g)].map((m) => Number(m[1]));
  return /\blo(?:op|pen)\b/i.test(ask) && (run.pace !== null && pace2.some((p) => p < run.pace - 5) || planned > 0 && long.some((n2) => n2 > planned));
}

// src/lib/domain/coach-check.ts
var AHEAD = 4;
function withGym(d) {
  const days2 = [...new Set(d.lifts.filter((l) => !l.loose).map((l) => l.date))].filter((x) => !d.activities.some((a) => a.date === x && a.category === "strength"));
  return { ...d, activities: [...d.activities, ...days2.map((date) => ({ id: `kracht${date}`, date, category: "strength", startedAt: `${date}T12:00:00Z`, durationS: 0, distanceM: null, source: "commit" }))] };
}
var planOn = (d, n2) => {
  const on = { ...d, today: addDays(d.today, n2) }, s = analyse(on);
  return { machines: gymPlan(on, s, [], Infinity).machines, run: runPlan(on, s) };
};
function appAdvice(raw) {
  const d = withGym(raw), s = analyse(d), { machines, run } = planOn(d, 0);
  return {
    vandaag: d.today,
    volgende: nextUp(d, { strength: d.aims.strength, cardio: d.aims.cardio }),
    nu_liever_niet: { gym: holdOff(d, "gym", s), hardlopen: holdOff(d, "run", s) },
    apparaten: machines.map((m) => ({ naam: m.name, keer: m.times, set: m.set, waarom: m.why })),
    loop: { advies: run.today.title, duur: run.length, tempo: run.pace === null ? null : clock(run.pace), hartslag_onder: run.limit === null ? null : run.limit + 1, pas_vanaf: run.from, uitleg: run.today.step }
  };
}
function checkCoach(raw, data) {
  const d = withGym(data), now = planOn(d, 0), plans = [now, ...Array.from({ length: AHEAD }, (_, i) => ({ ...planOn(d, i + 1), run: now.run }))], out = [];
  const check = (name2, ask, text4) => {
    if (plans.some((p) => contradicts(ask, text4, p))) out.push(`${name2}: "${ask}" zegt iets anders dan het schema of de rustdagen`);
  };
  const notes = toNotes(raw), tips = toSessionTips(raw);
  if (!notes) return ["het bestand heeft geen geldige vorm"];
  for (const n2 of notes.items) {
    check(`items/${n2.key}`, n2.step, n2.title);
    if (n2.now) check(`items/${n2.key} (now)`, n2.now, n2.title);
  }
  if (notes.items.length && !notes.items.some((n2) => n2.now)) out.push("items: geen enkel punt heeft een kort advies (now) voor Home");
  const long = toLongNotes(raw);
  if (raw.long && !long) out.push("long: geen geldige vorm");
  for (const n2 of long?.items ?? []) {
    check(`long/${n2.key}`, n2.step, n2.title);
    if (n2.now) check(`long/${n2.key} (now)`, n2.now, n2.title);
    else out.push(`long/${n2.key}: heeft geen kort advies (now)`);
    if (notes.items.some((x) => x.key === n2.key)) out.push(`long/${n2.key}: staat ook bij deze week`);
  }
  for (const t of tips) {
    check(`next/${t.session}/${t.key}`, t.title, t.text);
    const last = lastSession(d.activities, t.session, d.today);
    if (t.after !== last) out.push(`next/${t.session}/${t.key}: "after" hoort ${last} te zijn`);
  }
  const points = raw.reports?.[d.today];
  for (const p of Array.isArray(points) ? points : []) if (/volgende keer|volgende training|volgende loop|probeer|\bneem\b/i.test(`${p?.title} ${p?.text}`)) out.push(`reports/${d.today}/${p?.key}: geeft advies, maar hoort alleen terug te kijken`);
  return out;
}

// src/lib/domain/inbox.ts
var rows = (v) => Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];
var TYPES = new Map(ACTIVITY_TYPES.map((t) => [t.slug, t]));
var LIBRARY = new Map(EXERCISES.map((e) => [e.slug, e]));
var WALK = { minutes: 20, km: 1.5 };
function exercise(m) {
  const e = "name" in m ? null : LIBRARY.get(m.slug);
  return { exerciseId: m.slug, exerciseSlug: m.slug, exerciseName: "name" in m ? m.name : e?.name ?? m.slug, primary: "name" in m ? m.primary : e?.primary ?? [], secondary: "name" in m ? m.secondary : e?.secondary ?? [], compound: e?.compound ?? false, incrementKg: e?.increment ?? 2.5, bodyweight: e?.bodyweight ?? false };
}
function ownGoals(docs) {
  const all = (table) => Object.entries(docs ?? {}).flatMap(([k, v]) => k.startsWith(`${table}/`) && v.row ? [v.row] : []), row = (table) => all(table)[0], n2 = (v, or) => typeof v === "number" ? v : or;
  const s = row("user_settings") ?? {}, live = all("user_goals").filter((r) => !r.archived_at), goal = GOALS.find((g) => g === row("user_profiles")?.primary_goal) ?? "muscle";
  return { goal, easyHr: typeof s.easy_hr === "number" ? s.easy_hr : null, aims: toAims({ focusMuscles: Array.isArray(s.focus_muscles) ? s.focus_muscles.map(String) : null, weekStrength: n2(s.week_strength, AIMS.strength), weekCardio: n2(s.week_cardio, AIMS.cardio), weekMinutes: n2(s.week_minutes, AIMS.minutes), maxReps: n2(s.max_reps, AIMS.maxReps) }, toBodyAim(live), toRace(live)) };
}
function fromInbox(garmin, commit, tz, now = /* @__PURE__ */ new Date(), { goal, easyHr: easyUnder2, aims } = ownGoals(void 0)) {
  const easy = easyHr(rows(garmin?.zones)), parsed = rows(commit?.workouts).map(parseCommit), sessions = parsed.flatMap((x) => x.session ? [x.session] : []);
  const incoming = [...rows(garmin?.activities).map((a) => toActivity(a, garmin?.details?.[String(a.activityId)], easy)).filter((x) => x !== null), ...parsed.flatMap((x) => x.cardio)];
  const activities = [], kept = [];
  for (const a of incoming) {
    const type = TYPES.get(a.typeSlug) ?? TYPES.get("overig"), one = { id: a.externalId, category: type.category, startedAt: a.startedAt, durationS: a.durationS, distanceM: a.distanceM };
    if (type.daily || type.category === "walk" && !walkCounts(a, WALK) || kept.some((k) => isDuplicate(one, k))) continue;
    kept.push(one);
    activities.push({ ...one, startedAt: a.startedAt.toISOString(), date: dayInZone(a.startedAt, tz), typeId: type.slug, typeName: type.name, icon: type.icon, paceUnit: type.pace ?? null, title: a.title, avgHr: a.avgHr, vo2max: a.vo2max, hrZones: a.hrZones, splits: a.splits, gpsOff: a.gpsOff, elevationM: a.elevationM, source: "", volumeKg: null, setCount: null });
  }
  const lifts = [...sessions].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime()).flatMap((s) => s.exercises.map((e) => ({
    ...exercise(e.machine),
    workoutId: s.externalId,
    activityId: s.externalId,
    date: dayInZone(s.startedAt, tz),
    repMin: null,
    repMax: null,
    targetRir: null,
    sets: e.sets.map((x) => ({ ...x, rir: null, isWarmup: false }))
  })));
  const tests = new Map(rows(commit?.strength).map(parseTest).filter((t) => t !== null).sort((a, b) => a.at.getTime() - b.at.getTime()).map((t) => {
    const e = exercise(t.machine), date = dayInZone(t.at, tz);
    return [`${e.exerciseId}:${date}`, { exerciseId: e.exerciseId, exerciseSlug: e.exerciseSlug, exerciseName: e.exerciseName, date, kg: t.kg }];
  }));
  return { today: dayInZone(now, tz), goal, aims, easyHr: easyUnder2, activities: withEasy(trusted(activities), easyUnder2).sort((a, b) => b.startedAt.localeCompare(a.startedAt)), lifts, tests: [...tests.values()], protein: [], proteinGoal: 0, weights: [], recovery: [] };
}
function stillBusy(commit, now = Date.now()) {
  const left = lastSeen(rows(commit?.workouts)) + REST_MS - now;
  return left > 0 && left <= REST_MS ? left : 0;
}
var message = (r, parts) => ({ date: r.date, parts: r.parts, ...reportPush(r, parts.length === 1 ? parts[0] : void 0), url: `#/verslag?dag=${r.date}` });
function newReports(d, sent, since) {
  const days2 = [...new Set([...d.activities, ...d.lifts].map((x) => x.date))].filter((x) => x >= since && x <= d.today).sort();
  return days2.flatMap((date) => {
    const r = trainingReport(d, date), fresh = r?.parts.filter((p) => !sent[date]?.includes(p)) ?? [];
    return r && fresh.length ? [message(r, fresh)] : [];
  });
}
export {
  addDays,
  appAdvice,
  checkCoach,
  fromInbox,
  newReports,
  ownGoals,
  stillBusy
};
