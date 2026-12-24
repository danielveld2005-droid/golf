// Strategie: welke club geeft vanaf een plek gemiddeld het beste vervolg, met jouw spreiding.
import { afstand, binnen, inWater, puntOp } from "./geo.js";
import { richtpunt } from "./reken.js";

const Q = [-1.5, -0.8, -0.25, 0.25, 0.8, 1.5];   // zes even waarschijnlijke uitkomsten van een normale verdeling (bij benadering)
// Zonder eigen slagen: hoe vaak een slag bij een hoge handicap mislukt, en hoe breed hij uitwaaiert. Bewust ruw.
const MIS = { driver: 0.38, hout: 0.3, wedge: 0.15 }, ZIJ = { driver: 0.14, hout: 0.11, ijzer: 0.1, wedge: 0.09 };
export const missers = (x) => (x.vol >= 8 && x.mis != null ? x.mis : MIS[x.club.soort] ?? Math.min(0.26, Math.max(0.15, 0.16 + (x.normaal - 130) * 0.0015)));   // langere ijzers iets vaker
export function vergelijkClubs(baan, hole, van, profielen, langste) {
  const d = afstand(van, hole.midden), dichtbij = (k) => baan.vlakken[k].filter((r) => r.some((p) => afstand(p, van) < 330) || binnen(van, r));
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
      kosten += (green ? 2 : 2.4 + rest / langste) + (w ? 1.6 : z ? 0.6 : green || f ? 0 : 0.2);
    }
    // een misser rolt over de grond en blijft op 25, 45 of 65% liggen; komt hij onderweg water tegen, dan ligt hij daarin
    const mis = missers(x); let natMis = 0, kostenMis = 0;
    for (const f of [0.25, 0.45, 0.65]) {
      let eind = x.normaal * f, nat2 = false;
      for (let a = 10; a <= eind; a += 5) if (inWater(baan.vlakken, puntOp(van, doel, a), water)) { nat2 = true; eind = a; }
      if (nat2) natMis++;
      kostenMis += (2.4 + (d - eind) / langste + (nat2 ? 1.6 : 0.2)) / 3;
    }
    return { club: x.club, meters: x.normaal, mis, misWater: natMis >= 2, kosten: (1 - mis) * (kosten / n) + mis * kostenMis, water: nat / n, bunker: zand / n, goed: kort / n, rest: Math.max(0, d - x.normaal), eigen, doel };
  }).sort((a, b) => a.kosten - b.kosten);
}
