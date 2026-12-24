// Strategie: welke club geeft vanaf een plek gemiddeld het beste vervolg, met jouw spreiding.
import { afstand, binnen, inWater, puntOp } from "./geo.js";
import { richtpunt } from "./reken.js";

const Q = [-1.5, -0.8, -0.25, 0.25, 0.8, 1.5];   // zes even waarschijnlijke uitkomsten van een normale verdeling (bij benadering)
export function vergelijkClubs(baan, hole, van, profielen, langste) {
  const d = afstand(van, hole.midden), dichtbij = (k) => baan.vlakken[k].filter((r) => r.some((p) => afstand(p, van) < 330) || binnen(van, r));
  const water = dichtbij("water"), bunker = dichtbij("bunker"), fairway = dichtbij("fairway");
  return profielen.filter((x) => x.normaal && x.normaal <= d + 25).map((x) => {
    const doel = richtpunt(hole, van, x.normaal), eigen = x.nDwars >= 8;
    // zonder genoeg eigen slagen: ruwe aanname voor een hoge handicap, 10% opzij en 9% in lengte
    const zij = eigen ? Math.max(5, (x.dwarsRechts - x.dwarsLinks) / 2.56) : x.normaal * 0.1, lengte = eigen ? Math.max(5, (x.hoog - x.laag) / 2.56) : x.normaal * 0.09, scheef = eigen ? x.dwars : 0;
    let kosten = 0, nat = 0, zand = 0, kort = 0, n = 0;
    for (const a of Q) for (const b of Q) {
      const p = puntOp(van, doel, x.normaal + a * lengte, scheef + b * zij), rest = afstand(p, hole.midden);
      const w = inWater(baan.vlakken, p, water), z = !w && bunker.some((r) => binnen(p, r)), green = binnen(p, hole.green), f = fairway.some((r) => binnen(p, r));
      n++; if (w) nat++; if (z) zand++; if (green || f) kort++;
      kosten += (green ? 2 : 2.4 + rest / langste) + (w ? 1.6 : z ? 0.6 : green || f ? 0 : 0.2);
    }
    return { club: x.club, meters: x.normaal, kosten: kosten / n, water: nat / n, bunker: zand / n, goed: kort / n, rest: Math.max(0, d - x.normaal), eigen, doel };
  }).sort((a, b) => a.kosten - b.kosten);
}
