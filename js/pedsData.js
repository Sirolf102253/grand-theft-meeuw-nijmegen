// How many people hang around in front of a shop. No browser needed: tested in tools/scatter.test.mjs.
export const PER_SHOP = 2;                 // in front of one shop
export const PER_SPOT = 4, SPOT = 15;      // together in front of shops next to each other, within this many metres
// shop: [x, z, normal x, normal z, …]; standing: people with pos {x, z}
export function roomAtShop(shop, standing) {
  const x = shop[0] + shop[2] * 2.7, z = shop[1] + shop[3] * 2.7;
  let here = 0, near = 0;
  for (const { pos } of standing) {
    const d = Math.hypot(pos.x - x, pos.z - z);
    if (d < 4) here++;
    if (d < SPOT) near++;
  }
  return here < PER_SHOP && near < PER_SPOT;
}
