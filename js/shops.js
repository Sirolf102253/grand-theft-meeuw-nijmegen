import { RU_STUDY, STUDY_ITEMS } from './campusData.js';

export const SHOP_GROUPS = {
  food: 'Eten & drinken',
  sport: 'Sport & fiets',
  auto: 'Auto & service',
  style: 'Kleding & accessoires',
  collect: 'Verzamelen',
  weapons: 'Wapens & feest',
  study: 'Studie & skills',
};

const energy = (id, name, icon, price, duration, description) => ({
  kind: 'energy', id, name, icon, price, duration, group: 'food',
  description: `${description} ${duration} seconden energie: tijdelijk 20% sneller lopen en rennen.`,
});
const drink = (id, name, icon, price, description) => ({
  kind: 'drink', id, name, icon, price, group: 'food',
  description: `${description} Eén tipsy-niveau extra; de wereld gaat een beetje wiebelen.`,
});
const collect = (id, name, icon, price, description, group = 'collect') => ({
  kind: 'collectible', id, name, icon, price, group,
  description: `${description} Blijft bewaard in je verzameling.`,
});
const accessory = (id, name, icon, price, description) => ({
  kind: 'accessory', id, name, icon, price, group: 'style',
  description: `${description} Zichtbaar aan je character; tik na aankoop om te wisselen.`,
});
const outfit = (id, name, icon, price, description) => ({
  kind: 'skin', id, name, icon, price, group: 'style', description,
});
const weapon = (id, name, icon, price, description) => ({
  kind: 'weapon', id, name, icon, price, group: 'weapons', description,
});
const upgrade = (id, name, icon, price, group, description) => ({
  kind: 'upgrade', id, name, icon, price, group, description,
});

const MEAL = energy('meal', 'Een goeie lunch', '🥪', 8, 60, 'Een solide Nijmeegse lunch.');
const COFFEE = energy('coffee', 'Koffie', '☕', 3, 45, 'Een warme kop koffie.');
const DRINK = drink('drink', 'Een drankje', '🍺', 5, 'Een drankje naar keuze.');
const PARTY = { kind: 'party', id: 'party', name: 'Rondje voor de zaak', icon: '🎉', price: 20, group: 'food', description: 'Iedereen in de buurt gaat even dansen.' };
const GLADIOOL = weapon('gladiool', 'Gladiool', '🌺', 20, 'Een verse bloem om mee te zwaaien.');
const KNUPPEL = weapon('knuppel', 'Honkbalknuppel', '🏏', 35, 'Voor de sportieve Nijmeegse twist.');
const KIP = weapon('kip', 'Rubberen kip', '🐔', 15, 'Piept bij iedere goeie mep.');
const TAMBOERIJN = weapon('tamboerijn', 'Tamboerijn', '🪘', 30, 'Voor een eigen straatoptreden.');
const KANON = weapon('kanon', 'Frikandelkanon', '🌭', 25, 'Speciaal met uitjes, op afstand.');
const DISCODEL = weapon('discodel', 'Discodel', '🪩', 20, 'Een frikandel met discodip en een feestje.');
const JOPIE_ITEMS = [
  weapon('keukenmes', 'Keukenmes', '🔪', 35, 'Een scherp keukenmes van Nijmeegs Jopie; snel en handig in de rechterhand.'),
  weapon('broodmes', 'Broodmes', '🔪', 30, 'Een lang kartelmes voor brood, met extra bereik bij een Nijmeegse mep.'),
  weapon('zakmes', 'Zakmes', '🗡️', 25, 'Een compact inklapbaar mes voor onderweg; snel te wisselen en te zwaaien.'),
  weapon('vlindermes', 'Vlindermes', '🗡️', 45, 'Twee handvatten en een flinke zwaai; het spectaculairste mes van Jopie.'),
];
const SPORT_SHOES = upgrade('sports_shoes', 'Sportschoenen', '👟', 75, 'sport', 'Permanent 12% sneller lopen en rennen.');
const EBIKE = upgrade('ebike', 'E-bike-motor', '⚡', 180, 'sport', 'Een krachtigere trapondersteuning: Shift gaat naar 58 km/u en accelereert sneller.');
const REPAIR = { kind: 'repair', id: 'repair', name: 'Auto volledig repareren', icon: '🔧', price: 60, group: 'auto', description: 'Herstelt alle schade aan je eigen auto, ook als die geparkeerd staat.' };
const SUNGLASSES = accessory('sunglasses', 'Zonnebril', '🕶️', 25, 'Een klassieke zonnebril.');
const BACKPACK = accessory('backpack', 'Rugzak', '🎒', 45, 'Een stevige rugzak voor looptochten en fietstochten.');
const CHAIN = accessory('chain', 'Gouden ketting', '📿', 90, 'Een beetje bling.');
const CAP = accessory('cap', 'Baseballcap', '🧢', 18, 'Een sportieve cap met een vaste klep.');
const BEANIE = accessory('beanie', 'Wollen muts', '🧶', 16, 'Een warme muts voor een frisse Waalwandeling.');
const SCARF = accessory('scarf', 'Warme sjaal', '🧣', 22, 'Een zachte sjaal met een lange losse eind.');
const HEADPHONES = accessory('headphones', 'Koptelefoon', '🎧', 35, 'Een opvallende over-ear-koptelefoon.');
const APRON = accessory('apron', 'Keukenschort', '🥼', 12, 'Een schort voor de hobbykok.');
const BANDANA = accessory('bandana', 'Hondenbandana', '🐶', 8, 'Een vrolijke bandana voor jou of je viervoeter.');
const WATCH = accessory('watch', 'Polshorloge', '⌚', 65, 'Een klassiek horloge aan je pols.');
const BOOK = collect('book', 'Nijmeegs stripboek', '📚', 30, 'Een strip over de stad en zijn meeuwen.');
const OLD_GULL = collect('old_gull', 'Antieke meeuw', '🕊️', 50, 'Een zeldzaam verzamelobject met een lokale historie.');
const MINI_BRIDGE = collect('mini_bridge', 'Miniatuur Waalbrug', '🌉', 40, 'De Waalbrug in het klein.');
const BOSBRANDJE = weapon('bosbrandje', 'Draagbaar bosbrandje', '🔥', 60, 'Een vuurkorfje met houtblokken en slapstickvlammen. G zet het neer of ruimt het weer op; iedereen springt er vrolijk van weg.');
const RODE_DORP_SHOPS = {
  'de rooie pannen': [
    energy('rooie_pannenbol', 'Rooie-pannenbol', '🍞', 3, 45, 'Een bol met een krokant korstje, vers uit de buurtbakkerij.'),
    energy('esdoorn_appeltaart', 'Esdoornappeltaart', '🍎', 4, 55, 'Appeltaart met kaneel van het Esdoornplein.'),
    collect('rode_dakpan', 'Miniatuur rode dakpan', '🟥', 12, 'Een miniatuur van de hergebruikte pannen van ‘t Rooie Dorp.'),
  ],
  'esdoorn & zo': [
    energy('buurtlimonade', 'Buurtlimonade', '🥤', 3, 35, 'Frisse limonade van de buurtwinkel.'),
    collect('esdoornblaadje', 'Gouden esdoornblaadje', '🍁', 8, 'Een goudkleurig blad van de pleinbomen.'),
    collect('rode_dorp_puzzel', 'Rode Dorp-puzzel', '🧩', 18, 'Een puzzel van de rode daken rond het Esdoornplein.'),
  ],
  'bosbrandje & co': [
    BOSBRANDJE,
    BACKPACK,
    energy('marshmallows', 'Marshmallows', '🍡', 4, 40, 'Om boven je draagbare bosbrandje te roosteren.'),
    collect('esdoorn_hout', 'Geurblokje esdoornhout', '🪵', 6, 'Een geurig blokje voor het vuurkorfje; alleen in de game.'),
  ],
};

const SKIN_ITEMS = [
  outfit('geel', 'Nijmeegs geel', '👕', 60, 'Een geel shirt, een gele broek en een bijpassende fiets.'),
  outfit('romein', 'Romeinse legionair', '🛡️', 100, 'Rood en brons voor de grootste Noviomagus-fan.'),
  outfit('nacht', 'Nachtwacht', '🌃', 125, 'Donkere kleding voor wie na sluitingstijd nog op pad gaat.'),
  outfit('meeuw', 'Meeuwenpak', '🕊️', 150, 'Wit en grijs, met een beetje meeuwenverering.'),
  outfit('denim', 'Denim streetwear', '👖', 85, 'Een blauw spijkerjack en een donkere spijkerbroek.'),
  outfit('sport', 'Sportieve training', '🏃', 70, 'Een paars trainingsjack en een zwarte legging.'),
];
const LINGERIE_ITEMS = [
  outfit('lingerie_roze', 'Roze bh-set — Breng-editie', '👙', 55, 'Roze zoals de Nijmeegse Breng-bussen; een niet-expliciete game-outfit met bijpassende broek.'),
  outfit('lingerie_blauw', 'Blauwe bh-set — Waalbrug-editie', '👙', 55, 'Nijmeegs blauw met een knipoog naar de Waalbrug; niet-expliciet en gewoon als game-outfit.'),
  outfit('lingerie_zwart', 'Zwarte kanten set — Vierdaagse-editie', '🖤', 65, 'Zwarte kant voor na de Vierdaagse; een donkere, niet-expliciete game-outfit.'),
  outfit('lingerie_sport', 'Sport-bh en legging — Vierdaagse-editie', '🏃‍♀️', 45, 'Voor de laatste kilometers van de Vierdaagse; een sportieve, niet-expliciete outfit.'),
  outfit('lingerie_sleep', 'Satijnen slaapset — meeuweneditie', '🌙', 60, 'Zacht paars met een verenachte knipoog naar de Nijmeegse meeuwen; niet-expliciet.'),
  outfit('lingerie_robe', 'Fluwelen ochtendjas — Waalkade-editie', '🧥', 80, 'Voor na een frisse wandeling over de Waalkade; een niet-expliciete game-outfit.'),
];
const CLOTHING_ITEMS = [...SKIN_ITEMS, CAP, BEANIE, SCARF];

const SUPERMARKET_ITEMS = [
  energy('milk', 'Verse melk', '🥛', 2, 25, 'Een glas melk bij je ontbijt.'),
  energy('eggs', 'Eieren', '🥚', 3, 30, 'Een eitje voor onderweg.'),
  energy('bread', 'Volkoren brood', '🍞', 3, 40, 'Een vers brood van de bakkerijafdeling.'),
  energy('vegetables', 'Groentepakket', '🥕', 5, 45, 'Een kleurrijke keuze uit de groenteafdeling.'),
  energy('fruit', 'Fruitmand', '🍎', 4, 35, 'Appels, peren en ander vers fruit.'),
  energy('pasta', 'Pastamaaltijd', '🍝', 6, 55, 'Een bord pasta met tomatensaus.'),
  energy('soup', 'Verse soep', '🍲', 4, 40, 'Een dampende kom soep.'),
  energy('chips', 'Chips', '🍟', 2, 20, 'Een zak chips voor op de bank.'),
];
const CONVENIENCE_ITEMS = [
  energy('sandwich', 'Belegd broodje', '🥪', 4, 35, 'Een snel broodje van de toonbank.'),
  energy('yogurt', 'Yoghurt', '🥣', 2, 25, 'Een romige yoghurt.'),
  energy('banana', 'Banaan', '🍌', 1, 20, 'Een stuk fruit voor onderweg.'),
  energy('water', 'Fles water', '💧', 1, 20, 'Een fles bronwater.'),
  energy('chocolate_bar', 'Chocoladereep', '🍫', 2, 25, 'Een reep melkchocolade.'),
];
const BAKERY_ITEMS = [
  energy('white_bread', 'Wit brood', '🍞', 3, 35, 'Een vers wit brood.'),
  energy('rolls', 'Verse bollen', '🥯', 2, 30, 'Een zak verse bollen.'),
  energy('croissant', 'Boter croissant', '🥐', 3, 35, 'Een bladerdeeg croissant met boter.'),
  energy('apple_pie', 'Appeltaart', '🥧', 5, 50, 'Een punt appeltaart met kaneel.'),
  energy('tompouce', 'Tompouce', '🍰', 4, 40, 'Een Nijmeegse klassieker met glazuur.'),
  energy('banketstaaf', 'Banketstaaf', '🍥', 5, 45, 'Een stuk banketstaaf met amandelspijs.'),
];
const PASTRY_ITEMS = [
  energy('slagroomtaart', 'Slagroomtaart', '🍰', 6, 55, 'Een feestelijk stuk slagroomtaart.'),
  energy('moorkop', 'Moorkop', '🧁', 4, 40, 'Een Nederlands gebakje met slagroom.'),
  energy('eclair', 'Eclair', '🍫', 4, 40, 'Een éclair met chocoladeglazuur.'),
  energy('appelbeignet', 'Appelbeignet', '🍎', 4, 35, 'Een warm appelbeignet.'),
  energy('meringue', 'Meringue', '🍥', 3, 30, 'Een luchtig schuimpje.'),
];
const BUTCHER_ITEMS = [
  energy('gehakt', 'Verse gehakt', '🥩', 6, 50, 'Een portie verse gehakt.'),
  energy('kipfilet', 'Kipfilet', '🍗', 7, 55, 'Een sappige kipfilet.'),
  energy('speklappen', 'Speklappen', '🥓', 6, 50, 'Een portie speklappen.'),
  energy('worst', 'Verse worst', '🌭', 5, 45, 'Een worst van de slager.'),
  energy('veggie_burger', 'Vegetarische burger', '🍔', 6, 50, 'Een plantaardige burger.'),
];
const GREENGROCER_ITEMS = [
  energy('apples', 'Appels', '🍎', 3, 30, 'Een zak knapperige appels.'),
  energy('strawberries', 'Aardbeien', '🍓', 4, 35, 'Een bakje zoete aardbeien.'),
  energy('tomatoes', 'Tomaten', '🍅', 3, 30, 'Een tros rijpe tomaten.'),
  energy('salad', 'Verse salade', '🥗', 4, 35, 'Een schaal knapperige salade.'),
  energy('potatoes', 'Aardappelen', '🥔', 3, 40, 'Een zak aardappelen.'),
];
const CHEESE_ITEMS = [
  energy('young_cheese', 'Jonge kaas', '🧀', 5, 40, 'Een stuk mild jonge kaas.'),
  energy('old_cheese', 'Oude kaas', '🧀', 6, 45, 'Een stuk pittige oude kaas.'),
  energy('goat_cheese', 'Geitenkaas', '🧀', 7, 45, 'Een romige geitenkaas.'),
  energy('cheese_board', 'Kaasplankje', '🧀', 9, 60, 'Een selectie van drie kazen.'),
];
const SEAFOOD_ITEMS = [
  energy('kibbeling', 'Kibbeling', '🐟', 6, 45, 'Een portie kibbeling met saus.'),
  energy('shrimps', 'Garnalen', '🦐', 7, 45, 'Een bakje garnalen.'),
  energy('salmon', 'Zalm', '🐟', 9, 60, 'Een stuk verse zalm.'),
  energy('mussels', 'Mosselen', '🦪', 8, 55, 'Een pan mosselen.'),
];
const DELI_ITEMS = [
  energy('deli_sandwich', 'Belegd deli-broodje', '🥖', 6, 50, 'Een broodje met vleeswaren en kaas.'),
  energy('olives', 'Olijven', '🫒', 4, 30, 'Een schaaltje gemarineerde olijven.'),
  energy('antipasti', 'Antipasti', '🍽️', 8, 55, 'Een Italiaanse antipasti-schotel.'),
  energy('deli_soup', 'Soep van de dag', '🍲', 5, 45, 'De dagelijkse soep van de deli.'),
];
const CHOCOLATE_ITEMS = [
  energy('dark_chocolate', 'Pure chocolade', '🍫', 3, 30, 'Een reep pure chocolade.'),
  energy('truffles', 'Chocoladetruffels', '🍬', 6, 40, 'Een doos truffels.'),
  energy('chocolate_letter', 'Chocoladeletter', '🔤', 4, 35, 'Een chocoladeletter voor een feest.'),
  energy('hot_chocolate', 'Warme chocolademelk', '☕', 4, 40, 'Een dikke warme chocolademelk.'),
];
const CONFECTIONERY_ITEMS = [
  energy('drop', 'Nijmeegse drop', '🖤', 3, 30, 'Een zak drop.'),
  energy('wine_gums', 'Winegums', '🍬', 3, 30, 'Een zak fruitige winegums.'),
  energy('marshmallows', 'Marshmallows', '☁️', 3, 25, 'Een zak zachte marshmallows.'),
  energy('licorice', 'Zoete drop', '🍬', 3, 30, 'Een zak zoete drop.'),
];
const HEALTH_FOOD_ITEMS = [
  energy('smoothie', 'Groene smoothie', '🥤', 5, 40, 'Een smoothie met fruit en groente.'),
  energy('nut_mix', 'Notenmix', '🥜', 4, 35, 'Een zak ongebrande noten.'),
  energy('protein_bar', 'Proteïnereep', '🍫', 4, 35, 'Een reep voor na het sporten.'),
  energy('quinoa_salad', 'Quinoasalade', '🥗', 7, 50, 'Een salade met quinoa en groente.'),
];
const FAST_FOOD_ITEMS = [
  energy('frikandel', 'Frikandel speciaal', '🌭', 5, 40, 'Een frikandel met uitjes en saus.'),
  energy('fries', 'Portie friet', '🍟', 4, 35, 'Een portie verse friet.'),
  energy('hamburger', 'Hamburger', '🍔', 7, 55, 'Een hamburger met sla en tomaat.'),
  energy('chicken_snack', 'Kipsnack', '🍗', 6, 45, 'Een krokante kipsnack.'),
  energy('loempia', 'Loempia', '🥟', 4, 35, 'Een loempia met zoete chilisaus.'),
];
const RESTAURANT_ITEMS = [
  energy('stamppot', 'Stamppot', '🥔', 10, 70, 'Een warme stamppot met rookworst.'),
  energy('pasta_dish', 'Pasta van de chef', '🍝', 12, 75, 'De pasta van de dag.'),
  energy('fish_dish', 'Vis van de dag', '🐟', 14, 80, 'Een verse vis met groente.'),
  energy('veggie_dish', 'Vegetarische schotel', '🥗', 11, 70, 'Een kleurrijke vegetarische schotel.'),
  energy('dessert', 'Dessert van de chef', '🍮', 7, 50, 'Een zoet dessert om af te sluiten.'),
];
const ICE_CREAM_ITEMS = [
  energy('soft_ice', 'Softijs', '🍦', 3, 30, 'Een torentje softijs.'),
  energy('scoop_ice', 'Schepijs', '🍨', 4, 35, 'Twee bollen schepijs.'),
  energy('ice_cream_sandwich', 'Icecream sandwich', '🍪', 4, 35, 'Een ijsje tussen twee koekjes.'),
  energy('milkshake', 'Milkshake', '🥤', 5, 45, 'Een romige milkshake.'),
];
const CAFE_ITEMS = [
  energy('cappuccino', 'Cappuccino', '☕', 4, 45, 'Een cappuccino met een laagje schuim.'),
  energy('latte', 'Latte macchiato', '🥛', 4, 45, 'Een zachte latte macchiato.'),
  energy('tea', 'Thee', '🍵', 3, 40, 'Een pot verse thee.'),
  energy('cafe_apple_pie', 'Appeltaart met slagroom', '🥧', 6, 55, 'Een punt appeltaart met slagroom.'),
  drink('pils', 'Pilsje', '🍺', 4, 'Een koel pilsje van de tap.'),
];
const PUB_ITEMS = [
  drink('special_beer', 'Speciaalbier', '🍺', 6, 'Een lokaal speciaalbier.'),
  drink('red_wine', 'Huiswijn rood', '🍷', 5, 'Een glas rode huiswijn.'),
  drink('white_wine', 'Huiswijn wit', '🍷', 5, 'Een glas witte huiswijn.'),
  energy('bitterballen', 'Bitterballen', '🍤', 7, 50, 'Een portie bitterballen met mosterd.'),
  energy('pub_sandwich', 'Kroegbroodje', '🥪', 6, 45, 'Een stevig broodje van de kroeg.'),
];
const BAR_ITEMS = [
  drink('cocktail', 'Cocktail', '🍸', 8, 'Een kleurrijke cocktail.'),
  drink('gin_tonic', 'Gin tonic', '🍸', 7, 'Een gin met tonic en citrus.'),
  drink('prosecco', 'Prosecco', '🥂', 7, 'Een glas bubbels.'),
  energy('bar_snacks', 'Borrelnootjes', '🥜', 3, 25, 'Een schaaltje borrelnootjes.'),
  energy('bar_bitters', 'Bittergarnituur', '🍤', 8, 50, 'Een warme borrelschotel.'),
];
const ALCOHOL_ITEMS = [
  drink('crate_beer', 'Kratje bier', '🍺', 12, 'Een kratje bier om te delen.'),
  drink('craft_beer', 'Craftbeer', '🍻', 6, 'Een fles craftbeer.'),
  drink('liquor', 'Likeur', '🥃', 8, 'Een klein glaasje likeur.'),
  energy('alcohol_free_beer', 'Alcoholvrij bier', '🍺', 3, 30, 'Een alcoholvrij biertje.'),
  energy('soft_drink', 'Frisdrank', '🥤', 2, 25, 'Een blikje frisdrank.'),
];
const WINE_ITEMS = [
  drink('bottle_red', 'Fles rode wijn', '🍷', 14, 'Een fles rode wijn.'),
  drink('bottle_white', 'Fles witte wijn', '🍷', 14, 'Een fles witte wijn.'),
  drink('rose', 'Rosé', '🌸', 12, 'Een fles rosé.'),
  energy('grape_juice', 'Druivensap', '🍇', 3, 30, 'Een glas druivensap zonder alcohol.'),
];
const BEVERAGE_ITEMS = [
  energy('orange_juice', 'Sinaasappelsap', '🍊', 3, 30, 'Een glas verse sinaasappelsap.'),
  energy('lemonade', 'Limonade', '🍋', 3, 30, 'Een glas limonade.'),
  energy('iced_tea', 'Ijsthee', '🧊', 3, 30, 'Een gekoelde ijsthee.'),
  drink('beer_bottle', 'Flesje bier', '🍾', 4, 'Een flesje bier.'),
];
const COFFEE_SHOP_ITEMS = [
  energy('espresso', 'Espresso', '☕', 3, 35, 'Een kleine sterke espresso.'),
  energy('flat_white', 'Flat white', '☕', 4, 45, 'Een flat white met zachte melk.'),
  energy('cold_brew', 'Cold brew', '🧊', 5, 50, 'Een gekoelde cold brew.'),
  energy('coffee_cake', 'Koffiegebak', '🍰', 5, 45, 'Een gebakje bij je koffie.'),
];
const TEA_SHOP_ITEMS = [
  energy('green_tea', 'Groene thee', '🍵', 3, 40, 'Een kop groene thee.'),
  energy('herbal_tea', 'Kruidenthee', '🌿', 3, 40, 'Een kop kruidenthee.'),
  energy('chai', 'Chai latte', '🍵', 4, 45, 'Een kruidige chai latte.'),
  energy('tea_cake', 'Theegebak', '🍪', 4, 40, 'Een koekje bij de thee.'),
];

const PET_ITEMS = [
  collect('dog_food', 'Hondenbrok', '🐕', 12, 'Een zak hondenbrok voor je virtuele hond.'),
  collect('cat_food', 'Kattenbrok', '🐈', 10, 'Een zak kattenbrok voor je virtuele kat.'),
  collect('bird_seed', 'Vogelvoer', '🦜', 6, 'Een zak vogelvoer.'),
  collect('rabbit_hay', 'Knaagdierenhooi', '🐇', 5, 'Een pak hooi voor een konijn.'),
  collect('aquarium_plant', 'Aquariumplant', '🪴', 8, 'Een groene plant voor een aquarium.'),
  collect('dog_toy', 'Hondenspeeltje', '🦴', 7, 'Een kauwspeeltje voor een hond.'),
  BANDANA,
  KIP,
];
const BOOKSHOP_ITEMS = [
  collect('novel', 'Nederlandse roman', '📖', 18, 'Een romantische roman van een Nederlandse schrijver.'),
  collect('cookbook', 'Kookboek', '📗', 22, 'Een kookboek met Nijmeegse recepten.'),
  collect('child_book', 'Kinderboek', '🧒', 12, 'Een geïllustreerd kinderboek.'),
  collect('comic_album', 'Stripalbum', '💬', 15, 'Een nieuw stripalbum.'),
  collect('walking_guide', 'Wandelgids', '🥾', 16, 'Een gids voor wandelingen rond Nijmegen.'),
  collect('magazine', 'Tijdschrift', '📰', 6, 'Het nieuwste tijdschrift.'),
];
const NEWSAGENT_ITEMS = [
  collect('newspaper', 'Dagkrant', '📰', 3, 'De dagelijkse krant.'),
  collect('puzzle_book', 'Puzzelboek', '🧩', 5, 'Een boek met kruiswoordpuzzels.'),
  collect('travel_guide', 'Reisgids', '🗺️', 12, 'Een gids voor een dagje uit.'),
  energy('newsagent_snack', 'Snack voor onderweg', '🍫', 3, 25, 'Een snelle snack van de kiosk.'),
];
const STATIONERY_ITEMS = [
  collect('notebook', 'Notitieboek', '📓', 5, 'Een notitieboek met een harde kaft.'),
  collect('pens', 'Pennen set', '🖊️', 4, 'Een set kleurrijke pennen.'),
  collect('art_print', 'Kunstdruk', '🖼️', 14, 'Een afdruk van een lokale kunstenaar.'),
  collect('photo_book', 'Fotoboek', '📷', 20, 'Een fotoboek om zelf in te vullen.'),
];
const TOY_ITEMS = [
  collect('building_blocks', 'Bouwstenen set', '🧱', 25, 'Een set bouwstenen voor een eigen stad.'),
  collect('board_game', 'Bordspel', '🎲', 20, 'Een bordspel voor een avond met vrienden.'),
  collect('puzzle', 'Puzzel', '🧩', 12, 'Een puzzel van de Nijmeegse skyline.'),
  collect('video_game', 'Game', '🎮', 35, 'Een nieuwe game voor je verzameling.'),
  collect('model_car', 'Modelauto', '🚗', 18, 'Een schaalmodel van een klassieke auto.'),
  collect('craft_kit', 'Knutselpakket', '🎨', 14, 'Een pakket om zelf mee te knutselen.'),
];
const MUSIC_ITEMS = [
  HEADPHONES,
  collect('vinyl', 'Vinylplaat', '💿', 24, 'Een plaat van een lokale band.'),
  collect('cd', 'Cd', '💽', 15, 'Een cd met Nijmeegse muziek.'),
  collect('guitar_strings', 'Gitaarsnaren', '🎸', 9, 'Een set nieuwe gitaarsnaren.'),
  collect('sheet_music', 'Bladmuziek', '🎼', 8, 'Bladmuziek voor een straatoptreden.'),
];
const INSTRUMENT_ITEMS = [
  collect('acoustic_guitar', 'Akoestische gitaar', '🎸', 120, 'Een akoestische gitaar.'),
  collect('ukulele', 'Ukelele', '🎵', 55, 'Een kleine ukelele.'),
  collect('flute', 'Dwarsfluit', '🎶', 85, 'Een dwarsfluit.'),
  collect('drum_kit', 'Drumstel', '🥁', 180, 'Een compact drumstel.'),
  HEADPHONES,
];
const ELECTRONICS_ITEMS = [
  HEADPHONES,
  collect('smartphone', 'Smartphone', '📱', 180, 'Met deze smartphone zie je medespelers op de minimap en grote kaart.'),
  collect('laptop', 'Laptop', '💻', 450, 'Een laptop voor school of werk.'),
  collect('tablet', 'Tablet', '📱', 220, 'Een tablet om op te lezen en te kijken.'),
  collect('speaker', 'Bluetooth speaker', '🔊', 65, 'Een draadloze speaker.'),
  collect('powerbank', 'Powerbank', '🔋', 25, 'Een powerbank voor onderweg.'),
];
const COMPUTER_ITEMS = [
  collect('gaming_laptop', 'Gaming laptop', '💻', 700, 'Een krachtige gaming laptop.'),
  collect('mechanical_keyboard', 'Mechanisch toetsenbord', '⌨️', 90, 'Een mechanisch toetsenbord.'),
  collect('mouse', 'Draadloze muis', '🖱️', 35, 'Een draadloze muis.'),
  collect('monitor', 'Monitor', '🖥️', 160, 'Een scherpe monitor.'),
  HEADPHONES,
];
const PHONE_ITEMS = [
  collect('phone_case', 'Telefoonhoesje', '📱', 15, 'Een hoesje met een Nijmeegs ontwerp.'),
  collect('screen_protector', 'Screenprotector', '📱', 10, 'Een screenprotector.'),
  collect('charger', 'Snellader', '🔌', 20, 'Een snellader voor je telefoon.'),
  collect('smartwatch', 'Smartwatch', '⌚', 120, 'Een smartwatch.'),
  HEADPHONES,
];
const HIFI_ITEMS = [
  collect('turntable', 'Platenspeler', '💿', 180, 'Een platenspeler voor je vinyl.'),
  collect('amplifier', 'Versterker', '🎛️', 220, 'Een versterker voor je installatie.'),
  collect('hifi_speakers', 'Hifi-luidsprekers', '🔊', 250, 'Een set hifi-luidsprekers.'),
  HEADPHONES,
];
const PHOTO_ITEMS = [
  collect('camera', 'Digitale camera', '📷', 300, 'Een digitale camera.'),
  collect('lens', 'Cameralens', '🔍', 180, 'Een verwisselbare cameralens.'),
  collect('tripod', 'Statief', '📐', 45, 'Een statief voor scherpe foto’s.'),
  collect('photo_album', 'Fotoalbum', '📔', 25, 'Een album voor je mooiste foto’s.'),
];
const SPORT_ITEMS = [
  CAP,
  collect('football', 'Voetbal', '⚽', 20, 'Een voetbal voor op het veld.'),
  collect('tennis_racket', 'Tennisracket', '🎾', 55, 'Een tennisracket.'),
  collect('yoga_mat', 'Yogamat', '🧘', 25, 'Een yogamat.'),
  collect('dumbbells', 'Dumbbells', '🏋️', 40, 'Een set dumbbells.'),
];
const OUTDOOR_ITEMS = [
  BACKPACK,
  collect('tent', 'Tent', '⛺', 90, 'Een tent voor een nacht buiten.'),
  collect('sleeping_bag', 'Slaapzak', '🛌', 55, 'Een warme slaapzak.'),
  collect('thermos', 'Thermoskan', '🫖', 25, 'Een thermoskan voor onderweg.'),
  collect('hiking_poles', 'Wandelstokken', '🥾', 35, 'Een paar wandelstokken.'),
];
const SKATE_ITEMS = [
  CAP,
  collect('skateboard', 'Skateboard', '🛹', 65, 'Een skateboard.'),
  collect('skate_helmet', 'Skatehelm', '⛑️', 35, 'Een skatehelm.'),
  collect('skate_shoes', 'Skateschoenen', '👟', 60, 'Stevige skateschoenen.'),
];
const SKI_ITEMS = [
  BEANIE,
  SCARF,
  collect('skis', 'Ski’s', '🎿', 180, 'Een paar ski’s.'),
  collect('ski_goggles', 'Skibril', '🥽', 45, 'Een skibril.'),
];
const BICYCLE_ITEMS = [
  collect('bike_bell', 'Fietsbel', '🔔', 8, 'Een fietsbel voor in de stad.'),
  collect('bike_lock', 'Fietsslot', '🔒', 25, 'Een stevig fietsslot.'),
  collect('bike_light', 'Fietsverlichting', '💡', 18, 'Een set fietsverlichting.'),
  collect('bike_bag', 'Fietstas', '🧳', 30, 'Een fietstas voor je boodschappen.'),
];
const CAR_ITEMS = [
  collect('dashcam', 'Dashcam', '📹', 80, 'Een dashcam voor in de auto.'),
  collect('car_seat_cover', 'Autostoelhoes', '🚗', 35, 'Een hoes voor je autostoel.'),
  collect('windscreen_wipers', 'Ruitenwissers', '🧹', 20, 'Een set ruitenwissers.'),
];
const CAR_PART_ITEMS = [
  REPAIR,
  collect('motor_oil', 'Motorolie', '🛢️', 25, 'Een fles motorolie.'),
  collect('car_battery', 'Accu', '🔋', 90, 'Een accu voor je auto.'),
  collect('tyre', 'Autoband', '🛞', 75, 'Een nieuwe autoband.'),
];
const HOME_ITEMS = [
  collect('desk_lamp', 'Bureaulamp', '💡', 35, 'Een bureaulamp.'),
  collect('cushion', 'Kussens', '🛋️', 18, 'Een set decoratieve kussens.'),
  collect('plant_pot', 'Plantenpot', '🪴', 15, 'Een plantenpot.'),
  collect('picture_frame', 'Fotolijst', '🖼️', 12, 'Een fotolijst.'),
];
const FURNITURE_ITEMS = [
  collect('chair', 'Stoel', '🪑', 70, 'Een comfortabele stoel.'),
  collect('table', 'Tafel', '🪵', 120, 'Een houten tafel.'),
  collect('sofa', 'Bank', '🛋️', 300, 'Een bank voor in de woonkamer.'),
  collect('bookshelf', 'Boekenkast', '📚', 140, 'Een boekenkast.'),
];
const KITCHEN_ITEMS = [
  collect('frying_pan', 'Koekenpan', '🍳', 30, 'Een koekenpan.'),
  collect('knife_set', 'Messenset', '🔪', 45, 'Een messenset.'),
  collect('coffee_maker', 'Koffiezetapparaat', '☕', 65, 'Een koffiezetapparaat.'),
  collect('mixing_bowl', 'Mengkom', '🥣', 15, 'Een grote mengkom.'),
];
const BED_ITEMS = [
  collect('duvet', 'Dekbed', '🛏️', 80, 'Een warm dekbed.'),
  collect('pillow', 'Kussen', '🛌', 25, 'Een zacht kussen.'),
  collect('bed_linen', 'Bedlinnen', '🧺', 35, 'Een set bedlinnen.'),
];
const DIY_ITEMS = [
  collect('hammer', 'Hamer', '🔨', 15, 'Een hamer voor klusjes.'),
  collect('screwdriver_set', 'Schroevendraaierset', '🪛', 20, 'Een set schroevendraaiers.'),
  collect('paint_bucket', 'Verf emmer', '🪣', 25, 'Een emmer verf.'),
  collect('toolbox', 'Gereedschapskist', '🧰', 40, 'Een gereedschapskist.'),
];
const GARDEN_ITEMS = [
  collect('bouquet', 'Boeket bloemen', '💐', 18, 'Een kleurrijk boeket.'),
  collect('houseplant', 'Kamerplant', '🪴', 15, 'Een groene kamerplant.'),
  collect('tulip_bulbs', 'Tulpenbollen', '🌷', 8, 'Een zak tulpenbollen.'),
  collect('garden_gloves', 'Tuinhandschoenen', '🧤', 10, 'Een paar tuinhandschoenen.'),
  collect('plant_food', 'Plantenvoeding', '🌱', 9, 'Voeding voor je planten.'),
];
const FLORIST_ITEMS = [
  collect('roses', 'Rozen', '🌹', 15, 'Een bos rozen.'),
  collect('tulips', 'Tulpen', '🌷', 10, 'Een bos tulpen.'),
  collect('flower_vase', 'Bloemenvaas', '🏺', 20, 'Een vaas voor je bloemen.'),
];
const GIFT_ITEMS = [
  collect('souvenir', 'Nijmeegs souvenir', '🎁', 12, 'Een lokaal souvenir.'),
  collect('mug', 'Mok', '☕', 9, 'Een mok met een stadsgezicht.'),
  collect('keychain', 'Sleutelhanger', '🔑', 5, 'Een sleutelhanger van de Waalbrug.'),
  collect('gift_box', 'Cadeaudoos', '🎀', 16, 'Een feestelijk ingepakte cadeaudoos.'),
];
const ANTIQUE_ITEMS = [
  collect('vintage_clock', 'Antieke klok', '🕰️', 75, 'Een antieke klok.'),
  collect('vintage_postcard', 'Oude ansichtkaart', '✉️', 6, 'Een oude ansichtkaart van Nijmegen.'),
  collect('vintage_coin', 'Oude munt', '🪙', 20, 'Een oude munt voor je verzameling.'),
];
const JEWELRY_ITEMS = [
  WATCH,
  collect('ring', 'Ring', '💍', 45, 'Een ring.'),
  collect('bracelet', 'Armband', '📿', 35, 'Een armband.'),
  collect('earrings', 'Oorbellen', '👂', 25, 'Een paar oorbellen.'),
];
const OPTICIAN_ITEMS = [
  collect('reading_glasses', 'Leesbril', '👓', 35, 'Een leesbril.'),
  collect('contact_lenses', 'Contactlenzen', '👁️', 30, 'Een set contactlenzen.'),
  collect('glasses_case', 'Brillenetui', '👓', 15, 'Een etui voor je bril.'),
];
const BEAUTY_ITEMS = [
  collect('shampoo', 'Shampoo', '🧴', 8, 'Een fles shampoo.'),
  collect('hair_wax', 'Haarwax', '💇', 10, 'Een potje haarwax.'),
  collect('face_cream', 'Gezichtscrème', '🧴', 14, 'Een potje gezichtscrème.'),
  collect('perfume', 'Parfum', '🌸', 45, 'Een fles parfum.'),
];
const CHEMIST_ITEMS = [
  collect('toothpaste', 'Tandpasta', '🪥', 3, 'Een tube tandpasta.'),
  collect('sunscreen', 'Zonnebrand', '🧴', 9, 'Een fles zonnebrand.'),
  collect('vitamins', 'Vitaminen', '💊', 12, 'Een potje vitaminen.'),
  collect('bandages', 'Pleisters', '🩹', 4, 'Een doos pleisters.'),
];
const HAIR_ITEMS = [
  collect('hair_shampoo', 'Kappersshampoo', '🧴', 12, 'Een professionele shampoo.'),
  collect('hair_brush', 'Haarborstel', '💇', 10, 'Een haarborstel.'),
  collect('hair_spray', 'Haarspray', '💨', 9, 'Een bus haarspray.'),
];
const LAUNDRY_ITEMS = [
  collect('detergent', 'Wasmiddel', '🧺', 8, 'Een fles wasmiddel.'),
  collect('stain_remover', 'Vlekverwijderaar', '🧽', 5, 'Een vlekverwijderaar.'),
  collect('laundry_basket', 'Wasmand', '🧺', 18, 'Een wasmand.'),
];
const TRAVEL_ITEMS = [
  collect('suitcase', 'Reiskoffer', '🧳', 75, 'Een reiskoffer.'),
  collect('luggage_label', 'Kofferlabel', '🏷️', 5, 'Een kofferlabel.'),
  collect('travel_guide_big', 'Stadsgids', '🗺️', 18, 'Een gids voor Nijmegen en omgeving.'),
];
const PARTY_ITEMS = [
  collect('party_hat', 'Feesthoed', '🥳', 5, 'Een feesthoed.'),
  collect('confetti', 'Confetti', '🎊', 4, 'Een zak confetti.'),
  collect('balloons', 'Ballonnen', '🎈', 6, 'Een bos ballonnen.'),
];
const CINEMA_ITEMS = [
  collect('film_poster', 'Filmposter', '🎬', 12, 'Een filmposter.'),
  energy('cinema_snack', 'Film snack', '🍿', 5, 25, 'Een snack voor tijdens de film.'),
];
const THEATRE_ITEMS = [
  collect('theatre_program', 'Theaterprogramma', '🎭', 6, 'Het programma van de voorstelling.'),
  collect('theatre_poster', 'Theaterposter', '🎭', 12, 'Een poster van een voorstelling.'),
];

const CATEGORY_ITEMS = {
  supermarket: SUPERMARKET_ITEMS,
  convenience: CONVENIENCE_ITEMS,
  grocery: [...SUPERMARKET_ITEMS.slice(0, 5), ...GREENGROCER_ITEMS.slice(0, 2)],
  wholesale: [...SUPERMARKET_ITEMS.slice(0, 6), ...CONVENIENCE_ITEMS.slice(0, 2)],
  bakery: [...BAKERY_ITEMS, APRON],
  pastry: PASTRY_ITEMS,
  butcher: [...BUTCHER_ITEMS, APRON],
  greengrocer: GREENGROCER_ITEMS,
  cheese: CHEESE_ITEMS,
  seafood: SEAFOOD_ITEMS,
  deli: [...DELI_ITEMS, APRON],
  chocolate: CHOCOLATE_ITEMS,
  confectionery: CONFECTIONERY_ITEMS,
  health_food: HEALTH_FOOD_ITEMS,
  fast_food: FAST_FOOD_ITEMS,
  restaurant: RESTAURANT_ITEMS,
  ice_cream: ICE_CREAM_ITEMS,
  cafe: CAFE_ITEMS,
  pub: PUB_ITEMS,
  bar: BAR_ITEMS,
  alcohol: ALCOHOL_ITEMS,
  wine: WINE_ITEMS,
  beverages: BEVERAGE_ITEMS,
  coffee: COFFEE_SHOP_ITEMS,
  tea: TEA_SHOP_ITEMS,
  pet: PET_ITEMS,
  pet_grooming: [BANDANA, ...BEAUTY_ITEMS.slice(0, 2)],
  books: BOOKSHOP_ITEMS,
  newsagent: NEWSAGENT_ITEMS,
  kiosk: NEWSAGENT_ITEMS,
  stationery: STATIONERY_ITEMS,
  copyshop: STATIONERY_ITEMS,
  printing: STATIONERY_ITEMS,
  printer_ink: [collect('ink_cartridge', 'Inktcartridge', '🖨️', 28, 'Een inktcartridge voor je printer.')],
  toys: TOY_ITEMS,
  games: TOY_ITEMS,
  video_games: TOY_ITEMS,
  hobby: TOY_ITEMS,
  model: TOY_ITEMS,
  craft: [...TOY_ITEMS.slice(5), ...DIY_ITEMS.slice(0, 2)],
  music: MUSIC_ITEMS,
  musical_instrument: INSTRUMENT_ITEMS,
  electronics: ELECTRONICS_ITEMS,
  computer: COMPUTER_ITEMS,
  mobile_phone: PHONE_ITEMS,
  mobile_phone_accessories: PHONE_ITEMS,
  telecommunication: PHONE_ITEMS,
  hifi: HIFI_ITEMS,
  photo: PHOTO_ITEMS,
  camera: PHOTO_ITEMS,
  sports: SPORT_ITEMS,
  outdoor: OUTDOOR_ITEMS,
  skate: SKATE_ITEMS,
  ski: SKI_ITEMS,
  bicycle: BICYCLE_ITEMS,
  car: CAR_ITEMS,
  car_parts: CAR_PART_ITEMS,
  motorcycle: CAR_ITEMS,
  truck: CAR_ITEMS,
  trailer: CAR_ITEMS,
  caravan: CAR_ITEMS,
  tyres: [CAR_PART_ITEMS[3]],
  car_repair: [collect('car_cleaner', 'Auto reiniger', '🧽', 12, 'Een reiniger voor je auto.')],
  truck_repair: [collect('truck_oil', 'Vrachtwagenolie', '🛢️', 35, 'Olie voor een vrachtwagen.')],
  furniture: FURNITURE_ITEMS,
  interior_decoration: HOME_ITEMS,
  houseware: KITCHEN_ITEMS,
  kitchen: [...KITCHEN_ITEMS, APRON],
  bed: BED_ITEMS,
  carpet: [collect('rug', 'Vloerkleed', '🧶', 60, 'Een vloerkleed.')],
  flooring: [collect('floor_sample', 'Vloerstaal', '🪵', 8, 'Een vloerstaal.')],
  lighting: [HOME_ITEMS[0], collect('ceiling_lamp', 'Plafondlamp', '💡', 55, 'Een plafondlamp.')],
  bathroom_furnishing: [collect('towel_set', 'Handdoeken set', '🧺', 25, 'Een set handdoeken.')],
  curtain: [collect('curtains', 'Gordijnen', '🪟', 45, 'Een set gordijnen.')],
  doors: [collect('door_handle', 'Deurklink', '🚪', 22, 'Een deurklink.')],
  tiles: [collect('tile_sample', 'Tegelstaal', '🧱', 5, 'Een tegelstaal.')],
  doityourself: DIY_ITEMS,
  hardware: DIY_ITEMS,
  paint: [DIY_ITEMS[2], collect('paint_roller', 'Verfroller', '🎨', 12, 'Een verfroller.')],
  tool_hire: [DIY_ITEMS[3], collect('drill', 'Boormachine', '🪚', 65, 'Een boormachine.')],
  fabric: [collect('cotton_fabric', 'Katoenen stof', '🧵', 12, 'Een rol katoenen stof.'), collect('wool', 'Wol', '🧶', 16, 'Een bol wol.')],
  sewing: [collect('sewing_thread', 'Naaigaren', '🧵', 5, 'Een set naaigaren.'), collect('sewing_pattern', 'Naaipatroon', '📄', 9, 'Een naaipatroon.')],
  baking_supplies: [collect('flour', 'Bloem', '🌾', 3, 'Een pak bloem.'), collect('baking_cups', 'Bakvormpjes', '🧁', 4, 'Een set bakvormpjes.')],
  florist: FLORIST_ITEMS,
  garden_centre: GARDEN_ITEMS,
  farm: [energy('farm_eggs', 'Boeren eieren', '🥚', 4, 35, 'Eieren van een lokale boer.'), collect('honey', 'Honing', '🍯', 7, 'Een pot lokale honing.')],
  gift: GIFT_ITEMS,
  antiques: ANTIQUE_ITEMS,
  collector: ANTIQUE_ITEMS,
  art: [collect('painting', 'Schilderij', '🖼️', 90, 'Een schilderij van een lokale kunstenaar.'), collect('sculpture', 'Beeldje', '🗿', 65, 'Een klein beeldje.')],
  frame: [HOME_ITEMS[3]],
  jewelry: JEWELRY_ITEMS,
  optician: OPTICIAN_ITEMS,
  hearing_aids: [collect('hearing_aid_batteries', 'Batterijen voor hoortoestel', '🔋', 12, 'Een set batterijen.')],
  beauty: BEAUTY_ITEMS,
  cosmetics: BEAUTY_ITEMS,
  perfumery: [BEAUTY_ITEMS[3], collect('eau_de_toilette', 'Eau de toilette', '🌸', 55, 'Een fles eau de toilette.')],
  chemist: CHEMIST_ITEMS,
  pharmacy: CHEMIST_ITEMS,
  medical_supply: [CHEMIST_ITEMS[3], collect('first_aid_kit', 'EHBO-set', '⛑️', 25, 'Een EHBO-set.')],
  hairdresser: HAIR_ITEMS,
  hairdresser_supply: HAIR_ITEMS,
  massage: [collect('massage_oil', 'Massageolie', '🧴', 14, 'Een fles massageolie.')],
  tattoo: [collect('tattoo_aftercare', 'Tattoo nazorgcreme', '🧴', 12, 'Een crème voor nazorg.')],
  laundry: LAUNDRY_ITEMS,
  dry_cleaning: LAUNDRY_ITEMS,
  shoe_repair: [collect('shoe_polish', 'Schoenpoets', '👞', 8, 'Een bus schoenpoets.'), collect('shoe_laces', 'Veters', '👟', 4, 'Een paar veters.')],
  travel_agency: TRAVEL_ITEMS,
  bag: [BACKPACK, ...TRAVEL_ITEMS],
  luggage: TRAVEL_ITEMS,
  party: PARTY_ITEMS,
  cinema: CINEMA_ITEMS,
  theatre: THEATRE_ITEMS,
  general: [...CONVENIENCE_ITEMS, ...GIFT_ITEMS.slice(0, 2)],
  mall: [...GIFT_ITEMS.slice(0, 2), ...HOME_ITEMS.slice(0, 2)],
  department_store: [...HOME_ITEMS, ...GIFT_ITEMS.slice(0, 2)],
  variety_store: [...CONVENIENCE_ITEMS.slice(0, 3), ...GIFT_ITEMS.slice(0, 2)],
  outlet: [...GIFT_ITEMS.slice(0, 2), CAP],
  second_hand: [collect('vintage_jacket', 'Vintage jas', '🧥', 35, 'Een tweedehands jas.'), collect('vintage_bag', 'Vintage tas', '👜', 25, 'Een tweedehands tas.')],
  tailor: [SCARF, collect('tailored_shirt', 'Overhemd op maat', '👔', 65, 'Een overhemd op maat.'), collect('tailored_trousers', 'Broek op maat', '👖', 55, 'Een broek op maat.')],
  leather: [collect('leather_jacket', 'Leren jas', '🧥', 140, 'Een leren jas.'), collect('leather_belt', 'Leren riem', '👖', 30, 'Een leren riem.')],
  'clothes;shoes': [SPORT_SHOES, collect('leather_shoes', 'Leren schoenen', '👞', 90, 'Een paar leren schoenen.')],
  'clothes;jewelry': [CHAIN, WATCH],
  shoes: [SPORT_SHOES, collect('sneakers', 'Sneakers', '👟', 65, 'Een paar sneakers.'), collect('walking_shoes', 'Wandelschoenen', '🥾', 80, 'Een paar wandelschoenen.'), collect('slippers', 'Slippers', '🩴', 15, 'Een paar slippers.')],
};

const NIJMEEGSE_ITEMS = {
  supermarket: [
    energy('vierdaagse_ontbijt', 'Vierdaagse-ontbijt', '🍳', 6, 60, 'Eieren, brood en een pep talk voor de Nijmeegse heuvels.'),
    energy('meeuw_vriendelijke_muesli', 'Meeuw-vriendelijke muesli', '🥣', 4, 35, 'Voor jou; de meeuwen jatten nog steeds liever friet.'),
  ],
  bakery: [
    energy('waalbrug_tompouce', 'Waalbrug-tompouce', '🍰', 5, 45, 'Roze glazuur en een boog van banket: de Waalbrug in gebak.'),
    energy('mariken_meringue', 'Mariken-meringue', '🍥', 4, 35, 'Een luchtig gebakje voor de stad van Mariken.'),
    energy('vierdaagse_appeltaart', 'Vierdaagse appeltaart', '🥧', 6, 60, 'Extra kaneel voor de laatste kilometers en de eerste blaren.'),
  ],
  fast_food: [
    energy('discodip_frikandel', 'Frikandel met discodip', '🪩', 6, 45, 'De Nijmeegse klassieker met een feestelijke dip.'),
    energy('hezelstraat_hap', 'Hezelstraat-hap', '🍟', 5, 40, 'Een snelle hap voor je volgende meeuw-achtervolging.'),
  ],
  restaurant: [
    energy('waalbrug_stamppot', 'Waalbrug-stamppot', '🥔', 11, 75, 'Een stevige stamppot met uitzicht op de brug.'),
    energy('noviomagus_pasta', 'Noviomagus-pasta', '🍝', 12, 75, 'Een Romeinse pasta voor de oude stad.'),
  ],
  ice_cream: [
    energy('meeuw_ijs', 'Meeuw-ijs', '🍦', 4, 35, 'Twee grijze bollen; gelukkig smaakt het niet naar de echte vogel.'),
  ],
  cafe: [
    energy('waalkade_koffie', 'Waalkade-koffie', '☕', 4, 50, 'Koffie met Waalzicht; de meeuw krijgt gelukkig geen slok.'),
    energy('de_bastei_brownie', 'De Bastei-brownie', '🍫', 5, 45, 'Een stevige brownie naast de rivier.'),
  ],
  pub: [
    drink('nijmeegse_kroegentocht', 'Kroegentocht-bier', '🍺', 5, 'Eén tussenstop in een Nijmeegse kroegentocht.'),
  ],
  florist: [
    collect('vierdaagse_gladiolen', 'Vierdaagse-gladiolen', '🌺', 12, 'Voor de finish; de gladiool als wapen blijft apart.'),
    collect('waalbrug_boeket', 'Waalbrug-boeket', '💐', 16, 'Een boeket in de kleuren van de brug.'),
  ],
  sports: [
    collect('blarenpleisters', 'Vierdaagse-blarenpleisters', '🩹', 5, 'Het belangrijkste sportartikel van Nijmegen.'),
    collect('nec_trainingsbal', 'NEC-trainingsbal', '⚽', 22, 'Rood-groen, met een denkbeeldige meeuw op de naad.'),
  ],
  outdoor: [
    collect('vierdaagse_wandelstokken', 'Vierdaagse-wandelstokken', '🥾', 30, 'Voor als de Waalkade opeens een berg blijkt.'),
  ],
  gift: [
    collect('meeuw_knuffel', 'Nijmeegse meeuw-knuffel', '🕊️', 14, 'Een aaibare meeuw die geen friet jat.'),
    collect('waalbrug_sneeuwbol', 'Waalbrug-sneeuwbol', '🌉', 18, 'Schudden voor een minieme Waalbrug-storm.'),
    collect('vierdaagse_medaille', 'Vierdaagse-medaille', '🏅', 20, 'Voor als je de Nijmeegse heuvels overleeft.'),
    collect('frikandel_brelok', 'Frikandel-brelok', '🌭', 6, 'Altijd een snack bij de hand, nooit een echte.'),
  ],
  pet: [
    collect('hondenpoepzakjes', 'Hondenpoepzakjes', '💩', 4, 'Voor een nette wandeling langs de Waal.'),
    collect('meeuw_hondenspeeltje', 'Meeuw-hondenspeeltje', '🕊️', 9, 'Piept als een meeuw; de echte vogels blijven buiten schot.'),
  ],
  books: [
    collect('meeuwengids', 'De grote Nijmeegse meeuwengids', '📚', 16, 'Alles over friet, daken en de Waal.'),
    collect('stadslegenden', 'Nijmeegse stadslegenden', '📖', 18, 'Van Mariken tot de pratende Waalbrug.'),
  ],
  electronics: [
    collect('meeuw_detector', 'Meeuw-detector', '📡', 35, 'Piept alleen als er friet in de buurt is.'),
    collect('breng_simulator', 'Breng-bus simulator', '🚌', 28, 'Voor als de echte roze bus net voor je neus vertrekt.'),
  ],
  music: [
    collect('meeuw_en_de_waal_vinyl', 'Meeuw en de Waal — vinyl', '💿', 22, 'Een lokaal album met veel gekras en één friet-sol.'),
  ],
  toys: [
    collect('meeuw_bouwpakket', 'Meeuw-bouwpakket', '🕊️', 20, 'Bouw je eigen frietjattende stadsvogel.'),
  ],
  bicycle: [
    collect('breng_fietsbel', 'Breng-fietsbel', '🔔', 9, 'Roze en blauw; voor de fiets die op een bus lijkt.'),
  ],
  clothes: [
    collect('vierdaagse_shirt', 'Vierdaagse-loopshirt', '👕', 25, 'Ademend, met een denkbeeldig startnummer en ruimte voor blarenpleisters.', 'style'),
    collect('nec_sjaal', 'NEC-supportersjaal', '🧣', 20, 'Rood-groen voor het Goffertstadion; de meeuw zingt mee.', 'style'),
  ],
  shoes: [
    collect('vierdaagse_schoenen', 'Vierdaagse-wandelschoenen', '🥾', 85, 'Al ingelopen, anders krijg je Nijmeegse blaren.'),
  ],
};

const CLOTHING = new Set(['clothes', 'shoes', 'department_store', 'variety_store', 'outlet', 'second_hand', 'tailor', 'leather', 'clothes;shoes', 'clothes;jewelry']);
const FOOD = new Set(['supermarket', 'convenience', 'bakery', 'pastry', 'butcher', 'greengrocer', 'cheese', 'chocolate', 'deli', 'fast_food', 'restaurant', 'ice_cream', 'health_food', 'grocery', 'seafood', 'confectionery']);
const DRINKS = new Set(['restaurant', 'cafe', 'pub', 'bar', 'alcohol', 'wine', 'beverages', 'coffee', 'tea']);
const COFFEE_SHOPS = new Set(['cafe', 'coffee', 'tea', 'restaurant']);
const HOSPITALITY = new Set(['restaurant', 'cafe', 'pub', 'bar', 'party']);
const TOYS = new Set(['toys', 'games', 'video_games', 'hobby', 'model']);
const SPORTS = new Set(['sports', 'outdoor', 'skate', 'ski']);
const MUSIC = new Set(['music', 'musical_instrument']);
const REPAIR_SHOPS = new Set(['car_repair', 'truck_repair']);
const ANTIQUES = new Set(['antiques', 'collector']);

const SHOP_ITEM_CACHE = new WeakMap();
export function itemsForShop(shop) {
  const cached = SHOP_ITEM_CACHE.get(shop);
  if (cached) return cached;
  const category = shop[6], name = shop[7] || '';
  let items;
  const custom = shop === RU_STUDY.shop || name.trim().toLowerCase() === RU_STUDY.name.toLowerCase() ? STUDY_ITEMS : RODE_DORP_SHOPS[name.trim().toLowerCase()];
  if (custom) {
    items = [...custom];
  } else if (name.trim().toLowerCase() === 'nijmeegs jopie') {
    items = [...JOPIE_ITEMS];
  } else if (category === 'lingerie' || /hunkem|lingerie/i.test(name)) {
    items = [...LINGERIE_ITEMS];
  } else {
    items = [];
    const add = list => {
      if (!list) return;
      for (const item of list) if (!items.some(other => other.kind === item.kind && other.id === item.id)) items.push(item);
    };
    if (CLOTHING.has(category)) add(CLOTHING_ITEMS);
    if (FOOD.has(category)) add([MEAL]);
    if (COFFEE_SHOPS.has(category)) add([COFFEE]);
    if (DRINKS.has(category)) add([DRINK]);
    if (HOSPITALITY.has(category)) add([PARTY]);
    if (category === 'florist' || category === 'garden_centre') add([GLADIOOL]);
    if (SPORTS.has(category)) add([KNUPPEL, SPORT_SHOES]);
    if (category === 'outdoor' || category === 'bag') add([BACKPACK]);
    if (category === 'bicycle') add([EBIKE]);
    if (REPAIR_SHOPS.has(category)) add([REPAIR]);
    if (category === 'optician') add([SUNGLASSES]);
    if (category === 'jewelry') add([CHAIN]);
    if (category === 'books') add([BOOK]);
    if (ANTIQUES.has(category)) add([OLD_GULL]);
    if (category === 'gift') add([MINI_BRIDGE]);
    if (TOYS.has(category)) add([KIP]);
    if (MUSIC.has(category)) add([TAMBOERIJN]);
    if (category === 'fast_food') add([KANON, DISCODEL]);
    if (category === 'party') add([DISCODEL]);
    add(CATEGORY_ITEMS[category]);
    add(NIJMEEGSE_ITEMS[category]);
  }
  SHOP_ITEM_CACHE.set(shop, items);
  return items;
}

export function nearestShop(world, x, z, maxD = 4) {
  let best = null, bestD = maxD * maxD;
  const ti = Math.floor(x / 1000), tj = Math.floor(z / 1000);
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const list = world.shopsByTile.get((tj + dj) * 17 + ti + di) || [];
    for (const shop of list) {
      if (!itemsForShop(shop).length) continue;
      const geometry = world.shopGeometry(shop);
      if (!geometry) continue;
      const access = world.shopAccess(geometry, x, z, maxD);
      if (access && access.d2 < bestD) { bestD = access.d2; best = shop; }
    }
  }
  return best;
}
