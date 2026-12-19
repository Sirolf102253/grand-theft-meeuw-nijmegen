export const SHOP_GROUPS = {
  food: 'Eten & drinken',
  sport: 'Sport & fiets',
  auto: 'Auto & service',
  style: 'Kleding & accessoires',
  collect: 'Verzamelen',
  weapons: 'Wapens & feest',
};

const SKIN_ITEMS = [
  { kind: 'skin', id: 'geel', name: 'Nijmeegs geel', icon: '👕', price: 60, group: 'style', description: 'Een geel shirt, een gele broek en een bijpassende fiets.' },
  { kind: 'skin', id: 'romein', name: 'Romeinse legionair', icon: '🛡️', price: 100, group: 'style', description: 'Rood en brons voor de grootste Noviomagus-fan.' },
  { kind: 'skin', id: 'nacht', name: 'Nachtwacht', icon: '🌃', price: 125, group: 'style', description: 'Donkere kleding voor wie na sluitingstijd nog op pad gaat.' },
  { kind: 'skin', id: 'meeuw', name: 'Meeuwenpak', icon: '🕊️', price: 150, group: 'style', description: 'Wit en grijs, met een beetje meeuwenverering.' },
];
const GLADIOOL = { kind: 'weapon', id: 'gladiool', name: 'Gladiool', icon: '🌺', price: 20, group: 'weapons', description: 'Een verse bloem om mee te zwaaien.' };
const KNUPPEL = { kind: 'weapon', id: 'knuppel', name: 'Honkbalknuppel', icon: '🏏', price: 35, group: 'weapons', description: 'Voor de sportieve Nijmeegse twist.' };
const KIP = { kind: 'weapon', id: 'kip', name: 'Rubberen kip', icon: '🐔', price: 15, group: 'weapons', description: 'Piept bij iedere goeie mep.' };
const TAMBOERIJN = { kind: 'weapon', id: 'tamboerijn', name: 'Tamboerijn', icon: '🪘', price: 30, group: 'weapons', description: 'Voor een eigen straatoptreden.' };
const KANON = { kind: 'weapon', id: 'kanon', name: 'Frikandelkanon', icon: '🌭', price: 25, group: 'weapons', description: 'Speciaal met uitjes, op afstand.' };
const DISCODEL = { kind: 'weapon', id: 'discodel', name: 'Discodel', icon: '🪩', price: 20, group: 'weapons', description: 'Een frikandel met discodip en een feestje.' };
const DRINK = { kind: 'drink', id: 'drink', name: 'Een drankje', icon: '🍺', price: 5, group: 'food', description: 'Eén tipsy-niveau extra; de wereld gaat een beetje wiebelen.' };
const PARTY = { kind: 'party', id: 'party', name: 'Rondje voor de zaak', icon: '🎉', price: 20, group: 'food', description: 'Iedereen in de buurt gaat even dansen.' };
const MEAL = { kind: 'energy', id: 'meal', name: 'Een goeie lunch', icon: '🥪', price: 8, duration: 60, group: 'food', description: '60 seconden energie: tijdelijk 20% sneller lopen en rennen.' };
const COFFEE = { kind: 'energy', id: 'coffee', name: 'Koffie', icon: '☕', price: 3, duration: 45, group: 'food', description: '45 seconden energie: tijdelijk 20% sneller lopen en rennen.' };
const SPORT_SHOES = { kind: 'upgrade', id: 'sports_shoes', name: 'Sportschoenen', icon: '👟', price: 75, group: 'sport', description: 'Permanent 12% sneller lopen en rennen.' };
const EBIKE = { kind: 'upgrade', id: 'ebike', name: 'E-bike-motor', icon: '⚡', price: 180, group: 'sport', description: 'Een krachtigere trapondersteuning: Shift gaat naar 58 km/u en accelereert sneller.' };
const REPAIR = { kind: 'repair', id: 'repair', name: 'Auto volledig repareren', icon: '🔧', price: 60, group: 'auto', description: 'Herstelt alle schade aan je eigen auto, ook als die geparkeerd staat.' };
const SUNGLASSES = { kind: 'accessory', id: 'sunglasses', name: 'Zonnebril', icon: '🕶️', price: 25, group: 'style', description: 'Een zichtbare zonnebril die je af en op kunt zetten.' };
const BACKPACK = { kind: 'accessory', id: 'backpack', name: 'Rugzak', icon: '🎒', price: 45, group: 'style', description: 'Een zichtbare rugzak voor looptochten en fietstochten.' };
const CHAIN = { kind: 'accessory', id: 'chain', name: 'Gouden ketting', icon: '📿', price: 90, group: 'style', description: 'Een beetje bling, zichtbaar op je personage.' };
const BOOK = { kind: 'collectible', id: 'book', name: 'Nijmeegs stripboek', icon: '📚', price: 30, group: 'collect', description: 'Een blijvend deel van je verzameling.' };
const OLD_GULL = { kind: 'collectible', id: 'old_gull', name: 'Antieke meeuw', icon: '🕊️', price: 50, group: 'collect', description: 'Een zeldzaam verzamelobject met een lokale historie.' };
const MINI_BRIDGE = { kind: 'collectible', id: 'mini_bridge', name: 'Miniatuur Waalbrug', icon: '🌉', price: 40, group: 'collect', description: 'De Waalbrug in het klein, voor in je verzameling.' };

const CLOTHING = new Set(['clothes', 'shoes', 'department_store', 'variety_store', 'outlet', 'second_hand', 'tailor', 'leather', 'bag', 'fabric', 'clothes;shoes', 'clothes;jewelry']);
const FOOD = new Set(['supermarket', 'convenience', 'bakery', 'pastry', 'butcher', 'greengrocer', 'cheese', 'chocolate', 'deli', 'fast_food', 'restaurant', 'ice_cream', 'health_food', 'grocery', 'seafood', 'confectionery']);
const DRINKS = new Set(['restaurant', 'cafe', 'pub', 'bar', 'alcohol', 'wine', 'beverages', 'coffee', 'tea']);
const COFFEE_SHOPS = new Set(['cafe', 'coffee', 'tea', 'restaurant']);
const TOYS = new Set(['toys', 'games', 'video_games', 'hobby', 'model']);
const SPORTS = new Set(['sports', 'outdoor', 'skate']);
const MUSIC = new Set(['music', 'musical_instrument']);
const REPAIR_SHOPS = new Set(['car_repair', 'truck_repair']);
const ANTIQUES = new Set(['antiques', 'collector']);

export function itemsForShop(shop) {
  const category = shop[6];
  const items = [];
  if (CLOTHING.has(category)) items.push(...SKIN_ITEMS);
  if (FOOD.has(category)) items.push(MEAL);
  if (COFFEE_SHOPS.has(category)) items.push(COFFEE);
  if (DRINKS.has(category)) items.push(DRINK, PARTY);
  if (category === 'florist' || category === 'garden_centre') items.push(GLADIOOL);
  if (SPORTS.has(category)) items.push(KNUPPEL, SPORT_SHOES);
  if (category === 'outdoor' || category === 'bag') items.push(BACKPACK);
  if (category === 'bicycle') items.push(EBIKE);
  if (REPAIR_SHOPS.has(category)) items.push(REPAIR);
  if (category === 'optician') items.push(SUNGLASSES);
  if (category === 'jewelry') items.push(CHAIN);
  if (category === 'books') items.push(BOOK);
  if (ANTIQUES.has(category)) items.push(OLD_GULL);
  if (category === 'gift') items.push(MINI_BRIDGE);
  if (TOYS.has(category)) items.push(KIP);
  if (MUSIC.has(category)) items.push(TAMBOERIJN);
  if (category === 'fast_food') items.push(KANON, DISCODEL);
  if (category === 'party') items.push(DISCODEL, PARTY);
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
