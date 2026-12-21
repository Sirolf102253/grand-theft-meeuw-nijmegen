export const TRAVEL_STORAGE_KEY = 'nijmegen3d.reizen';
export const DISCOVERY_RADIUS = 160;

export function placeId(name) {
  return String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function readTravelUnlocks(text, places, existingGame = false) {
  const all = new Set(places.map(place => placeId(place[0])));
  const safe = new Set(places.filter(place => place[4] === 'safehouse').map(place => placeId(place[0])));
  if (text == null && existingGame) return all;
  let saved = [];
  try {
    const value = JSON.parse(text || '[]');
    if (Array.isArray(value)) saved = value;
  } catch {}
  return new Set([...safe, ...saved.filter(id => typeof id === 'string' && all.has(id))]);
}

export function availableTravelPlaces(places, unlocked) {
  return places.filter(place => unlocked.has(placeId(place[0])));
}

export function discoverTravelPlace(places, unlocked, x, z, radius = DISCOVERY_RADIUS) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) return null;
  let best = null, bestD = Infinity;
  for (const place of places) {
    if (unlocked.has(placeId(place[0]))) continue;
    const d = Math.hypot(x - place[1], z - place[2]);
    if (d <= radius && d < bestD) { best = place; bestD = d; }
  }
  return best;
}
