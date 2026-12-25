// Strategie: welke club geeft vanaf een plek gemiddeld het beste vervolg, met jouw spreiding.
import { afstand, binnen, inWater, puntOp, vak } from "./geo.js";
import { richtpunt, slagenOpHole } from "./reken.js";

const Q = [-1.5, -0.8, -0.25, 0.25, 0.8, 1.5];   // zes even waarschijnlijke uitkomsten van een normale verdeling (bij benadering)
// Zonder eigen slagen: hoe vaak een slag bij een hoge handicap mislukt, en hoe breed hij uitwaaiert. Bewust ruw.
const MIS = { driver: 0.38, hout: 0.3, wedge: 0.15 }, ZIJ = { driver: 0.14, hout: 0.11, ijzer: 0.1, wedge: 0.09 };
const basisMis = (x) => MIS[x.club.soort] ?? Math.min(0.26, Math.max(0.15, 0.16 + (x.normaal - 130) * 0.0015));   // langere ijzers iets vaker
export const missers = (x) => (x.vol >= 8 && x.mis != null ? x.mis : Math.min(0.6, basisMis(x) * (x.ijk || 1)));

// ---------- hoeveel slagen kost het nog vanaf hier ----------
export const PUTTS = 2.2, STAP = 5, VER = 640, onthouden = new Map(), T4 = [-1.15, -0.32, 0.32, 1.15];
/** Tabel met het verwachte aantal slagen tot in de hole, per afstand. Rekent met jouw clubs, spreiding en missers; hindernissen komen er per hole bij. */
export function verwachting(prof) {
  const k = prof.filter((x) => x.normaal), f = k[0]?.ijk || 1, sleutel = k.map((x) => `${x.club.soort[0]}${Math.round(x.normaal)}:${missers(x).toFixed(3)}`).join() + f;
  if (onthouden.has(sleutel)) return onthouden.get(sleutel);
  const n = VER / STAP, gras = new Float64Array(n + 1), club = [], tee = new Float64Array(n + 1), duf = Math.min(0.6, 0.22 * f);
  const lees = (t, d) => { const i = Math.min(n, Math.max(0, d / STAP)), a = Math.floor(i); return a >= n ? t[n] : t[a] + (t[a + 1] - t[a]) * (i - a); };
  for (let i = 0; i <= n; i++) {
    const d = i * STAP, kort = 1 + PUTTS + duf + Math.max(0, d - 20) * 0.006;    // chippen: soms blijft hij kort en moet je nog eens
    let g = d < 80 ? kort : Infinity, t = g;
    if (d >= 60) for (const x of k) {
      const L = x.normaal; if (L > d + 25) continue;
      const m = missers(x); let raak = 0;
      for (const a of T4) for (const b of T4) { const r = Math.hypot(d - L * (1 + a * 0.09), b * L * 0.1); raak += (r < 12 ? PUTTS : lees(gras, Math.min(r, d - STAP)) + 0.12) / 16; }
      const v = 1 + (1 - m) * raak + m * (lees(gras, Math.min(d - STAP, d - L * 0.45)) + 0.12);
      if (v < t) t = v; if (x.club.soort !== "driver" && v < g) { g = v; club[i] = x.club.id; }
    }
    gras[i] = Number.isFinite(g) ? g : gras[i - 1]; tee[i] = Number.isFinite(t) ? t : gras[i];
  }
  const uit = { gras: (d) => lees(gras, d), tee: (d) => lees(tee, d), club: (d) => club[Math.min(n, Math.round(d / STAP))] || null };
  if (onthouden.size > 120) onthouden.clear();
  onthouden.set(sleutel, uit);
  return uit;
}
/** Stemt het aantal missers af op je echte scores: hoeveel keer zo vaak als de ruwe aanname moet je missen om jouw scores te krijgen? */
export function ijk(baan, rs, prof) {
  const l = rs.flatMap((r) => Object.entries(r.holes).filter(([, h]) => h.klaar).map(([ref, h]) => [baan.holes[ref].lengte[r.tee] || baan.holes[ref].lengte.geel, slagenOpHole(h)])).filter(([, s]) => s != null);
  if (l.length < 27 || !prof.some((x) => x.normaal)) return prof;
  const echt = l.reduce((t, [, s]) => t + s, 0) / l.length; let beste = 1, v = Infinity;
  for (let f = 0.6; f <= 2.6; f += 0.1) { const V = verwachting(prof.map((x) => ({ ...x, ijk: f }))), w = Math.abs(l.reduce((t, [d]) => t + V.tee(d) + 0.2, 0) / l.length - echt); if (w < v) { v = w; beste = f; } }
  return prof.map((x) => ({ ...x, ijk: Math.round(beste * 10) / 10 }));
}
/** `kosten` = verwacht aantal slagen tot in de hole als je nu deze club pakt. */
export function vergelijkClubs(baan, hole, van, profielen, V = verwachting(profielen)) {
  const d = afstand(van, hole.midden), dichtbij = (k) => baan.vlakken[k].filter((r) => { const v = vak(r); return van[0] > v[0] - 0.003 && van[0] < v[2] + 0.003 && van[1] > v[1] - 0.0049 && van[1] < v[3] + 0.0049; });   // ruim 330 m eromheen
  const water = dichtbij("water"), bunker = dichtbij("bunker"), fairway = dichtbij("fairway");
  return profielen.filter((x) => x.normaal && x.normaal <= d + 25).map((x) => {
    const doel = richtpunt(hole, van, x.normaal), eigen = x.nDwars >= 8;
    // zonder genoeg eigen slagen: ruwe aanname voor een hoge handicap, 10% opzij en 9% in lengte
    const zij = eigen ? Math.max(5, (x.dwarsRechts - x.dwarsLinks) / 2.56) : x.normaal * (ZIJ[x.club.soort] ?? 0.1), lengte = eigen ? Math.max(5, (x.hoog - x.laag) / 2.56) : x.normaal * (x.club.soort === "driver" ? 0.12 : 0.09), scheef = eigen ? x.dwars : 0;
    let kosten = 0, nat = 0, zand = 0, kort = 0, n = 0;
    for (const a of Q) for (const b of Q) {
      const p = puntOp(van, doel, x.normaal + a * lengte, scheef + b * zij), rest = afstand(p, hole.midden);
      const w = inWater(baan.vlakken, p, water), z = !w && bunker.some((r) => binnen(p, r)), green = binnen(p, hole.green), f = fairway.some((r) => binnen(p, r));
      n++; if (w) nat++; if (z) zand++; if (green || f) kort++;
      kosten += 1 + (green ? PUTTS : V.gras(rest)) + (w ? 1.2 : z ? 0.5 : green || f ? 0 : 0.15);
    }
    // een misser rolt over de grond en blijft op 25, 45 of 65% liggen; komt hij onderweg water tegen, dan ligt hij daarin
    const mis = missers(x); let natMis = 0, kostenMis = 0;
    for (const f of [0.25, 0.45, 0.65]) {
      let eind = x.normaal * f, nat2 = false;
      for (let a = 10; a <= eind; a += 5) if (inWater(baan.vlakken, puntOp(van, doel, a), water)) { nat2 = true; eind = a; }
      if (nat2) natMis++;
      kostenMis += (1 + V.gras(d - eind) + (nat2 ? 1.2 : 0.15)) / 3;
    }
    return { club: x.club, meters: x.normaal, mis, misWater: natMis >= 2, kosten: (1 - mis) * (kosten / n) + mis * kostenMis, water: nat / n, bunker: zand / n, goed: kort / n, rest: Math.max(0, d - x.normaal), eigen, doel };
  }).sort((a, b) => a.kosten - b.kosten);
}
