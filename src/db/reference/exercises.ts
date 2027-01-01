import type { MuscleId } from "@/lib/domain/types";

export const MUSCLES: { id: MuscleId; name: string }[] = [
  { id: "chest", name: "Borst" }, { id: "back", name: "Bovenrug" }, { id: "lower_back", name: "Onderrug" }, { id: "shoulders", name: "Schouders" },
  { id: "biceps", name: "Biceps" }, { id: "triceps", name: "Triceps" }, { id: "abs", name: "Buik" },
  { id: "quads", name: "Quadriceps" }, { id: "hamstrings", name: "Hamstrings" },
  { id: "glutes", name: "Billen" }, { id: "calves", name: "Kuiten" },
];

type ExerciseSeed = {
  slug: string; name: string; equipment: string; compound: boolean; bodyweight: boolean; increment: number;
  primary: MuscleId[]; secondary: MuscleId[]; steps: string[]; alternatives: string[];
};

/** slug | naam | materiaal | flags (c = compound, b = lichaamsgewicht, i=stap) | primair | secundair | alternatieven | uitvoering */
const RAW = `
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

export const EXERCISES: ExerciseSeed[] = RAW.trim().split("\n").map((line) => {
  const [slug, name, equipment, flags, primary, secondary, alternatives, steps] = line.split("|");
  const f = flags.split(" ");
  const list = (s: string) => (s ? s.split(",") : []);
  return {
    slug, name, equipment,
    compound: f.includes("c"), bodyweight: f.includes("b"),
    increment: Number(f.find((x) => x.startsWith("i"))!.slice(1)),
    primary: list(primary) as MuscleId[], secondary: list(secondary) as MuscleId[],
    alternatives: list(alternatives), steps: steps.split(";"),
  };
});
