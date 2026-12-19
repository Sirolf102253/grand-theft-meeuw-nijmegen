const SKIN_ITEMS = [
  { kind: 'skin', id: 'geel', name: 'Nijmeegs geel', icon: '👕', price: 60, description: 'Een geel shirt, een gele broek en een bijpassende fiets.' },
  { kind: 'skin', id: 'romein', name: 'Romeinse legionair', icon: '🛡️', price: 100, description: 'Rood en brons voor de grootste Noviomagus-fan.' },
  { kind: 'skin', id: 'nacht', name: 'Nachtwacht', icon: '🌃', price: 125, description: 'Donkere kleding voor wie na sluitingstijd nog op pad gaat.' },
  { kind: 'skin', id: 'meeuw', name: 'Meeuwenpak', icon: '🕊️', price: 150, description: 'Wit en grijs, met een beetje meeuwenverering.' },
];
const GLADIOOL = { kind: 'weapon', id: 'gladiool', name: 'Gladiool', icon: '🌺', price: 20, description: 'Een verse bloem om mee te zwaaien.' };
const KNUPPEL = { kind: 'weapon', id: 'knuppel', name: 'Honkbalknuppel', icon: '🏏', price: 35, description: 'Voor de sportieve Nijmeegse twist.' };
const KIP = { kind: 'weapon', id: 'kip', name: 'Rubberen kip', icon: '🐔', price: 15, description: 'Piept bij iedere goeie mep.' };
const TAMBOERIJN = { kind: 'weapon', id: 'tamboerijn', name: 'Tamboerijn', icon: '🪘', price: 30, description: 'Voor een eigen straatoptreden.' };
const KANON = { kind: 'weapon', id: 'kanon', name: 'Frikandelkanon', icon: '🌭', price: 25, description: 'Speciaal met uitjes, op afstand.' };
const DISCODEL = { kind: 'weapon', id: 'discodel', name: 'Discodel', icon: '🪩', price: 20, description: 'Een frikandel met discodip en een feestje.' };
const DRINK = { kind: 'drink', id: 'drink', name: 'Een drankje', icon: '🍺', price: 5, description: 'Eén tipsy-niveau extra; de wereld gaat een beetje wiebelen.' };
const PARTY = { kind: 'party', id: 'party', name: 'Rondje voor de zaak', icon: '🎉', price: 20, description: 'Iedereen in de buurt gaat even dansen.' };

const CLOTHING = new Set(['clothes', 'shoes', 'department_store', 'variety_store', 'outlet', 'second_hand', 'tailor', 'leather', 'bag', 'fabric', 'clothes;shoes', 'clothes;jewelry']);
const DRINKS = new Set(['restaurant', 'cafe', 'pub', 'bar', 'alcohol', 'wine', 'beverages', 'coffee', 'tea']);
const TOYS = new Set(['toys', 'games', 'video_games', 'hobby', 'model']);
const SPORTS = new Set(['sports', 'outdoor', 'skate']);
const MUSIC = new Set(['music', 'musical_instrument']);

export function itemsForShop(shop) {
  const category = shop[6];
  if (CLOTHING.has(category)) return SKIN_ITEMS;
  if (category === 'florist' || category === 'garden_centre') return [GLADIOOL];
  if (SPORTS.has(category)) return [KNUPPEL];
  if (TOYS.has(category)) return [KIP];
  if (MUSIC.has(category)) return [TAMBOERIJN];
  if (category === 'fast_food') return [KANON, DISCODEL];
  if (category === 'party') return [DISCODEL, PARTY];
  if (DRINKS.has(category)) return [DRINK, PARTY];
  return [];
}

export function nearestShop(world, x, z, maxD = 4) {
  let best = null, bestD = maxD * maxD;
  const ti = Math.floor(x / 1000), tj = Math.floor(z / 1000);
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const list = world.shopsByTile.get((tj + dj) * 17 + ti + di) || [];
    for (const shop of list) {
      const px = shop[0] + shop[2] * 1.8, pz = shop[1] + shop[3] * 1.8;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < bestD && itemsForShop(shop).length) { bestD = d; best = shop; }
    }
  }
  return best;
}
