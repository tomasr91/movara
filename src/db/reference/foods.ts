/**
 * Afgeronde richtwaarden per 100 gram voor veelgebruikte producten.
 * Merken wijken af; het etiket is leidend en waarden zijn in de app aan te passen.
 * naam | eiwit | kcal | koolhydraten | vet | portie in gram | portienaam
 */
const RAW = `
Magere kwark|10|57|4|0.2|250|schaaltje
Halfvolle kwark|8.5|72|4|2.5|250|schaaltje
Volle kwark|7.5|115|3.5|8|250|schaaltje
Skyr naturel|10.5|62|4|0.2|200|schaaltje
Griekse yoghurt|5|120|4|9.5|150|schaaltje
Griekse yoghurt 0%|10|57|3.5|0.3|150|schaaltje
Magere yoghurt|4.5|37|4.2|0.1|150|schaaltje
Halfvolle yoghurt|4.3|50|4.5|1.5|150|schaaltje
Halfvolle melk|3.5|47|4.7|1.5|200|glas
Magere melk|3.6|35|4.8|0.1|200|glas
Karnemelk|3.1|30|3.8|0.2|200|glas
Sojadrink ongezoet|3.3|33|0.3|1.8|200|glas
Cottage cheese|11.5|95|2.5|4.5|100|half bakje
Huttenkase|12|98|2|4.5|100|half bakje
Kaas 48+|24|370|0|31|20|plak
Kaas 30+|30|290|0|19|20|plak
Mozzarella|18|255|1|20|62|halve bol
Ei|12.5|140|0.8|9.7|55|ei
Eiwit (van ei)|11|50|0.7|0.2|33|eiwit
Whey-eiwitpoeder|78|390|7|6|30|schep
Caseïnepoeder|76|365|6|2|30|schep
Vegan eiwitpoeder|73|385|6|6|30|schep
Eiwitreep|33|360|33|11|55|reep
Kipfilet|23|110|0|1.8|150|stuk, rauw
Kipfilet gebakken|30|160|0|4|120|stuk
Kipdijfilet|18|155|0|9|125|stuk, rauw
Kipgehakt|19|150|0|8|125|portie
Kalkoenfilet|24|110|0|1.2|125|portie
Rundergehakt mager|21|150|0|7|125|portie
Rundergehakt|19|210|0|15|125|portie
Biefstuk|22|120|0|3|150|stuk
Varkenshaas|22|115|0|3|125|stuk
Varkensfiletlapje|22|125|0|4|125|stuk
Zalm|20|205|0|14|125|moot
Tonijn in water|25|110|0|1|110|blikje, uitgelekt
Kabeljauw|18|78|0|0.7|150|stuk
Makreel gerookt|19|300|0|25|75|portie
Garnalen|18|80|0.5|0.8|100|bakje
Haring|18|195|0|13.5|80|stuk
Kipfilet vleeswaren|20|100|1.5|1.5|15|plak
Rookvlees|20|100|1|2|10|plak
Achterham|19|110|1|3.5|15|plak
Tofu|13|125|1.5|7.5|125|portie
Tempé|19|175|4|8|100|portie
Vegetarische stukjes|18|150|6|5|90|portie
Seitan|22|130|5|1.5|100|portie
Volkorenbrood|11|235|39|2.5|35|snee
Bruinbrood|10.5|240|42|2|35|snee
Witbrood|9|255|48|2|30|snee
Roggebrood|6|200|37|1.5|45|snee
Volkoren wrap|8.5|290|46|7|62|wrap
Cracker volkoren|11|370|65|5|10|cracker
Havermout|13.5|370|59|7|50|portie
Muesli|10|370|60|8|45|portie
Granola|10|450|58|18|45|portie
Witte rijst gekookt|2.7|130|28|0.3|180|portie
Zilvervliesrijst gekookt|3|140|29|1|180|portie
Pasta gekookt|5.5|155|30|1|200|portie
Volkoren pasta gekookt|6|145|26|1.2|200|portie
Couscous gekookt|4.5|130|26|0.5|180|portie
Quinoa gekookt|4.4|120|19|2|180|portie
Aardappelen gekookt|2|80|17|0.1|200|portie
Zoete aardappel|1.6|86|18|0.1|200|portie
Kikkererwten|7.5|125|17|2.5|125|portie
Linzen gekookt|9|115|17|0.5|125|portie
Kidneybonen|8|110|15|0.6|125|portie
Edamame|11|125|7|5.5|100|portie
Doperwten|5.5|75|10|0.6|150|portie
Pindakaas|24|640|13|52|20|eetlepel
Amandelen|21|610|7|52|25|handje
Walnoten|15|690|6|66|25|handje
Cashewnoten|18|600|27|47|25|handje
Ongezouten gemengde noten|18|630|12|54|25|handje
Hummus|7|270|11|21|30|portie
Avocado|2|190|2|19|80|half
Banaan|1.2|95|20|0.3|120|stuk
Appel|0.3|55|12|0.2|135|stuk
Blauwe bessen|0.7|50|10|0.3|100|bakje
Broccoli|3.3|30|2.5|0.5|150|portie
Spinazie|2.6|22|0.8|0.6|150|portie
Pizza margherita|10|240|30|8|330|pizza
Chocolademelk halfvol|3.4|70|10|1.7|250|glas
Bier|0.4|43|3|0|250|glas
`;

export type FoodSeed = {
  slug: string; name: string; protein: number; kcal: number; carbs: number; fat: number; servingG: number; servingLabel: string;
};

export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const FOODS: FoodSeed[] = RAW.trim().split("\n").map((l) => {
  const [name, p, k, c, f, g, label] = l.split("|");
  return { slug: slugify(name), name, protein: +p, kcal: +k, carbs: +c, fat: +f, servingG: +g, servingLabel: label };
});
