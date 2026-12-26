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
Skyr met smaak|8.5|75|9|0.2|200|schaaltje
Sojayoghurt ongezoet|4|50|1|2.5|150|schaaltje
Eiwityoghurt|10|65|5|0.5|200|schaaltje
Eiwitpudding|10|80|7|1.5|200|bakje
Eiwitdrank|8|60|6|0.8|330|flesje
Eiwitshake met melk|12.5|85|5|2|250|shake
Chocolade-eiwitmelk|7.5|60|6|0.8|330|flesje
Geitenkaas zacht|18|290|1|24|30|portie
Parmezaan|33|400|0|29|20|portie
Feta|16|270|1|22|50|portie
Halloumi|22|320|2|25|80|portie
Gekookt ei|12.5|140|0.8|9.7|55|ei
Omelet|11.5|155|1|12|130|omelet
Kipreepjes gebakken|29|155|0|4|120|portie
Kipschnitzel|17|230|15|12|125|stuk
Kipsaté zonder saus|26|170|3|6|120|portie
Kipshoarma|24|170|1|8|125|portie
Pulled chicken|23|150|5|4|100|portie
Hamburger rund|18|230|2|17|100|stuk
Gehaktbal|17|240|7|16|100|bal
Rosbief|23|115|0.5|2|15|plak
Beef jerky|40|290|15|6|25|zakje
Biltong|50|260|2|6|25|zakje
Zalm gerookt|22|180|0.5|10|50|portie
Sardines in blik|24|200|0|11|85|blikje, uitgelekt
Forel gerookt|22|140|0|5.5|65|filet
Tilapia|20|95|0|1.8|125|stuk
Mosselen gekookt|18|110|4|2.5|150|portie
Surimi|7.5|100|15|1|75|portie
Vegaburger|15|190|10|10|100|stuk
Falafel|8|250|25|12|80|portie
Zwarte bonen|8.5|115|16|0.5|125|portie
Bruine bonen|7.5|110|15|0.6|125|portie
Linzenpasta gekookt|12|155|24|1|200|portie
Eiwitbrood|22|260|10|13|40|snee
Eiwitwrap|20|270|20|9|50|wrap
Pinda's ongezouten|26|610|11|50|25|handje
Pistachenoten|21|600|16|48|25|handje
Pompoenpitten|30|590|8|49|20|handje
Hennepzaad|31|570|5|49|15|eetlepel
Chiazaad|18|450|3|31|15|eetlepel
Edamame geroosterd|40|430|18|18|30|handje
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

/**
 * Samengestelde maaltijden uit een eerdere versie. Ze zijn niet meer te kiezen, maar vastgelegde dagen kunnen ernaar verwijzen,
 * dus ze blijven bestaan. Uitgerekend uit de producten hierboven. naam | portienaam | product:gram, ...
 */
const DISHES = `
Kwark met muesli en fruit|kom|magere-kwark:250,muesli:40,blauwe-bessen:75
Kwark met whey en banaan|kom|magere-kwark:250,whey-eiwitpoeder:30,banaan:120
Yoghurt met granola en noten|kom|griekse-yoghurt-0:200,granola:30,ongezouten-gemengde-noten:15
Skyr met fruit en noten|kom|skyr-naturel:250,blauwe-bessen:75,walnoten:15
Havermout met melk en whey|kom|havermout:50,halfvolle-melk:250,whey-eiwitpoeder:30
Overnight oats met kwark|kom|havermout:50,magere-kwark:200,halfvolle-melk:100,chiazaad:10
Eiwitpannenkoeken|bord|havermout:50,ei:110,magere-kwark:100,banaan:60
Brood met ei|2 sneeën|volkorenbrood:70,gekookt-ei:110
Brood met kipfilet|2 sneeën|volkorenbrood:70,kipfilet-vleeswaren:60
Brood met huttenkase|2 sneeën|volkorenbrood:70,huttenkase:100
Brood met tonijn|2 sneeën|volkorenbrood:70,tonijn-in-water:80
Brood met pindakaas|2 sneeën|volkorenbrood:70,pindakaas:40
Tosti kaas en ham|tosti|volkorenbrood:70,kaas-30:40,achterham:30
Omelet met kaas en ham|bord|ei:165,kaas-30:30,achterham:30
Uitsmijter met ham en kaas|bord|volkorenbrood:70,ei:110,achterham:30,kaas-30:20
Wrap met kip|wrap|volkoren-wrap:62,kipreepjes-gebakken:100,hummus:20
Wrap met zalm|wrap|volkoren-wrap:62,zalm-gerookt:75,huttenkase:50
Kipsalade|bord|kipreepjes-gebakken:125,spinazie:100,avocado:40,feta:25
Tonijnsalade|bord|tonijn-in-water:110,gekookt-ei:55,kidneybonen:75,spinazie:75
Kip met rijst en broccoli|bord|kipfilet-gebakken:140,witte-rijst-gekookt:200,broccoli:200
Kip teriyaki met rijst|bord|kipreepjes-gebakken:140,witte-rijst-gekookt:200,doperwten:75
Kipcurry met rijst|bord|kipreepjes-gebakken:130,zilvervliesrijst-gekookt:200,kikkererwten:75,spinazie:100
Pasta bolognese|bord|volkoren-pasta-gekookt:250,rundergehakt-mager:125,parmezaan:10
Pasta met kip en spinazie|bord|volkoren-pasta-gekookt:250,kipreepjes-gebakken:120,spinazie:150
Pasta met tonijn|bord|volkoren-pasta-gekookt:250,tonijn-in-water:110,mozzarella:30
Zalm met aardappelen|bord|zalm:125,aardappelen-gekookt:250,broccoli:200
Kabeljauw met aardappelen|bord|kabeljauw:180,aardappelen-gekookt:250,spinazie:200
Biefstuk met aardappelen|bord|biefstuk:150,aardappelen-gekookt:250,broccoli:200
Chili con carne met rijst|bord|rundergehakt-mager:125,kidneybonen:125,witte-rijst-gekookt:150
Burrito bowl met kip|kom|kipreepjes-gebakken:125,zwarte-bonen:100,zilvervliesrijst-gekookt:150,avocado:40
Pokebowl met zalm|kom|zalm:100,witte-rijst-gekookt:180,edamame:60,avocado:40
Roerbak met garnalen|bord|garnalen:150,witte-rijst-gekookt:180,doperwten:75,broccoli:100
Shoarma met kip en rijst|bord|kipshoarma:150,witte-rijst-gekookt:180,magere-yoghurt:50
Hamburger op brood|stuk|hamburger-rund:100,volkorenbrood:70,kaas-30:20
Tofu roerbak met rijst|bord|tofu:150,zilvervliesrijst-gekookt:180,edamame:50,broccoli:150
Linzensoep|kom|linzen-gekookt:200,aardappelen-gekookt:75,spinazie:75
Linzencurry met rijst|bord|linzen-gekookt:200,zilvervliesrijst-gekookt:150,spinazie:100
`;

export type FoodSeed = {
  slug: string; name: string; protein: number; kcal: number; carbs: number; fat: number; servingG: number; servingLabel: string;
};

export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const PRODUCTS: FoodSeed[] = RAW.trim().split("\n").map((l) => {
  const [name, p, k, c, f, g, label] = l.split("|");
  return { slug: slugify(name), name, protein: +p, kcal: +k, carbs: +c, fat: +f, servingG: +g, servingLabel: label };
});

const bySlug = new Map(PRODUCTS.map((p) => [p.slug, p]));
export const DISH_FOODS: (FoodSeed & { parts: { name: string; grams: number }[] })[] = DISHES.trim().split("\n").map((l) => {
  const [name, label, list] = l.split("|"), parts = list.split(",").map((x) => {
    const [slug, g] = x.split(":"), food = bySlug.get(slug);
    if (!food) throw new Error(`Onbekend product ${slug} in ${name}`);
    return { food, grams: +g };
  });
  const total = parts.reduce((n, x) => n + x.grams, 0), per100 = (k: "protein" | "kcal" | "carbs" | "fat") => Math.round((parts.reduce((n, x) => n + x.food[k] * x.grams, 0) / total) * 100) / 100;
  return { slug: slugify(name), name, protein: per100("protein"), kcal: per100("kcal"), carbs: per100("carbs"), fat: per100("fat"), servingG: total, servingLabel: label, parts: parts.map((x) => ({ name: x.food.name, grams: x.grams })) };
});

export const FOODS: FoodSeed[] = [...PRODUCTS, ...DISH_FOODS.map((d) => ({ slug: d.slug, name: d.name, protein: d.protein, kcal: d.kcal, carbs: d.carbs, fat: d.fat, servingG: d.servingG, servingLabel: d.servingLabel }))];
