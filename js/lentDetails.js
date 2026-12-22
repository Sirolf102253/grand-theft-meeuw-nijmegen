export const LENT_DETAIL = Object.freeze({
  dormerChance: 0.78,
  chimneyChance: 0.82,
  solarChance: 0.75,
  pitchedSolarChance: 0.68,
});

export function pitchedPanelCorners({ cx, cz, rx, rz, nx, nz, el, rise, ridge, along, t, dt }) {
  const point = (alongOffset, slopeOffset) => {
    const alongAt = along + alongOffset, slopeAt = t + slopeOffset;
    return [cx + rx * alongAt + nx * el * slopeAt, ridge - rise * slopeAt + 0.12, cz + rz * alongAt + nz * el * slopeAt];
  };
  return [point(-0.8, -dt), point(0.8, -dt), point(0.8, dt), point(-0.8, dt)];
}

export function areaContains(area, x, z) {
  if (!area || !Array.isArray(area.r) || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  return area.r.some(ring => {
    let inside = false;
    for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) {
      const a = ring[m], b = ring[k];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  });
}
