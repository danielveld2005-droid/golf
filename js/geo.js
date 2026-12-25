// Rekenen met posities. Een positie is altijd [breedtegraad, lengtegraad]; afstanden zijn in meters.
const R = 111320;
export const xy = (p, o) => [(p[1] - o[1]) * R * Math.cos((o[0] * Math.PI) / 180), (p[0] - o[0]) * R];
export const vanXy = ([x, y], o) => [o[0] + y / R, o[1] + x / (R * Math.cos((o[0] * Math.PI) / 180))];
export const afstand = (a, b) => Math.hypot(...xy(b, a));

const vakken = new WeakMap();
/** Kleinste rechthoek om een vlak: [zuid, west, noord, oost]. */
export function vak(ring) {
  let v = vakken.get(ring);
  if (!v) { v = [Infinity, Infinity, -Infinity, -Infinity]; for (const [a, b] of ring) { if (a < v[0]) v[0] = a; if (b < v[1]) v[1] = b; if (a > v[2]) v[2] = a; if (b > v[3]) v[3] = b; } vakken.set(ring, v); }
  return v;
}
export function binnen(p, ring) {
  const v = vak(ring); if (p[0] < v[0] || p[0] > v[2] || p[1] < v[1] || p[1] > v[3]) return false;   // scheelt veel rekenwerk
  let r = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [c, d] = ring[j];
    if ((a > p[0]) !== (c > p[0]) && p[1] < ((d - b) * (p[0] - a)) / (c - a) + b) r = !r;
  }
  return r;
}

/** Water, maar niet op een eiland (de greens van Appel 8 en Kersen 5). */
export const inWater = (vlakken, p, water = vlakken.water) => water.some((r) => binnen(p, r)) && !(vlakken.eiland || []).some((r) => binnen(p, r));

/** Afstand langs en dwars op de lijn van -> doel. dwars > 0 = rechts van de lijn. */
export function langsDwars(van, doel, punt) {
  const [dx, dy] = xy(doel, van), [px, py] = xy(punt, van), L = Math.hypot(dx, dy) || 1;
  return { langs: (px * dx + py * dy) / L, dwars: (px * dy - py * dx) / L };
}

/** Punt op `meters` afstand van `van`, in de richting van `doel`, eventueel `dwars` naar rechts. */
export function puntOp(van, doel, meters, dwars = 0) {
  const [dx, dy] = xy(doel, van), L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  return vanXy([ux * meters + uy * dwars, uy * meters - ux * dwars], van);
}

export const lijnLengte = (l) => l.slice(1).reduce((s, p, i) => s + afstand(l[i], p), 0);

/** Voor-, midden- en achterkant van de green, gezien vanaf p. */
export function greenAfstanden(p, hole) {
  const midden = afstand(p, hole.midden), snij = [];
  const o = p, [mx, my] = xy(hole.midden, o), L = Math.hypot(mx, my) || 1, ux = mx / L, uy = my / L;
  const g = hole.green.map((q) => { const [x, y] = xy(q, o); return [x * ux + y * uy, x * uy - y * ux]; });
  g.forEach(([a, b], i) => {
    const [c, d] = g[(i + 1) % g.length];
    if ((b > 0) !== (d > 0)) snij.push(a + ((c - a) * b) / (b - d));
  });
  const rondom = snij.length > 1 ? snij : [midden];
  return { voor: Math.max(0, Math.min(...rondom)), midden, achter: Math.max(...rondom) };
}

/** Het punt langs de speellijn van de hole, `meters` verder dan de plek die het dichtst bij p ligt. */
export function langsHole(p, lijn, meters) {
  let beste = null, cum = 0;
  const stukken = lijn.slice(1).map((b, i) => {
    const a = lijn[i], L = afstand(a, b), t = Math.max(0, Math.min(L, langsDwars(a, b, p).langs));
    const d = afstand(p, puntOp(a, b, t)), s = { a, b, L, begin: cum };
    if (!beste || d < beste.d) beste = { d, op: cum + t };
    cum += L;
    return s;
  });
  const doel = Math.min(cum, beste.op + meters);
  const s = stukken.find((x) => doel <= x.begin + x.L) || stukken.at(-1);
  return doel >= cum ? lijn.at(-1) : puntOp(s.a, s.b, doel - s.begin);
}

/** Yardmarker-tee: de scorekaartlengte teruggemeten vanaf de green langs de speellijn. */
export function teePunt(hole, tee) {
  const terug = [...hole.lijn].reverse(), L = lijnLengte(terug), wil = hole.lengte[tee];
  if (wil >= L) return hole.lijn[0];
  let over = wil;
  for (let i = 1; i < terug.length; i++) {
    const d = afstand(terug[i - 1], terug[i]);
    if (over <= d) return puntOp(terug[i - 1], terug[i], over);
    over -= d;
  }
  return hole.lijn[0];
}
