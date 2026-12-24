// Rekenwerk voor speelplan, richtscore, matchplay, handicapverloop, "wat als", prestaties en seizoen. Geen scherm en geen opslag.
import { afstand, binnen, puntOp, teePunt } from "./geo.js";
import { baanHcp, combinatie, dagresultaat, handicapSlagen, holesVan, rondeStand, slagenOpHole, stableford } from "./reken.js";
import { vergelijkClubs } from "./slim.js";

const gem = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null);

// ---------- richtscore en matchplay ----------
/** Met welke score je hier 2 punten haalt, en wat je er in andere rondes gemiddeld slaat. */
export function richtscore(baan, r, hole, alle) {
  const l = alle.filter((x) => x.id !== r.id && x.holes[hole.ref]?.klaar).map((x) => slagenOpHole(x.holes[hole.ref])).filter((x) => x != null);
  return { twee: hole.par + handicapSlagen(baan, r.lussen, r.baanhcp)[hole.ref], gem: gem(l), n: l.length };
}
/** Matchplay tegen jezelf: per hole tegen je afgeronde gemiddelde uit eerdere rondes. Zonder eerdere ronde telt de score voor 2 punten. */
export function matchplay(baan, r, alle) {
  const eerder = alle.filter((x) => x.id < r.id);
  let stand = 0, gespeeld = 0;
  const rijen = rondeStand(baan, r).rijen.map((x) => {
    const q = richtscore(baan, r, x.hole, eerder), tegen = q.n ? Math.round(q.gem) : q.twee;
    let uit = null;
    if (x.klaar) { uit = x.score == null ? -1 : Math.sign(tegen - x.score); stand += uit; gespeeld++; }
    return { hole: x.hole, tegen, eigen: q.n > 0, uit };
  });
  return { rijen, stand, gespeeld };
}
export const matchTekst = (m) => (m.stand ? `${Math.abs(m.stand)} ${m.stand > 0 ? "voor" : "achter"}` : "gelijk");

// ---------- moeilijkste holes en speelplan ----------
/** Holes waar je het verst boven par zit, moeilijkste eerst. Holes met minder dan `min` beurten tellen pas mee als er te weinig andere zijn. */
export function moeilijk(baan, rs, min = 5) {
  const l = Object.values(baan.holes).map((hole) => {
    const x = rs.filter((r) => r.holes[hole.ref]?.klaar).map((r) => {
      const k = handicapSlagen(baan, r.lussen, r.baanhcp)[hole.ref], score = slagenOpHole(r.holes[hole.ref]);
      return { score, over: score == null ? 2 + k : score - hole.par, punten: stableford(score, hole.par, k) };   // een streep telt als 0 punten
    });
    return { hole, n: x.length, over: gem(x.map((y) => y.over)), punten: gem(x.map((y) => y.punten)), score: gem(x.map((y) => y.score).filter((y) => y != null)) };
  }).filter((x) => x.n);
  const vaak = [min, 3].map((g) => l.filter((x) => x.n >= g)).find((x) => x.length >= 3);   // één slechte beurt maakt een hole nog niet moeilijk
  return (vaak || l).sort((a, b) => b.over - a.over || b.n - a.n);
}
export function slagenMee(baan, hole, i) {
  const bh = baanHcp(baan, i.hcp, [hole.lus], i.tee, i.tabel || "heren");
  return handicapSlagen(baan, [hole.lus], bh ?? Math.round(i.hcp / 2))[hole.ref];
}
const RUSTIG = 155;   // langere clubs vanaf het gras alleen als het anders niet past
/** Beste club vanaf p: rustig als het kan, langer als je anders te weinig slagen overhoudt. `over` = slagen die je nog hebt tot op de green. */
export function kiesClub(baan, hole, p, prof, eerste, over) {
  const met = prof.filter((x) => x.normaal), d = afstand(p, hole.midden);
  if (!met.length) return null;
  const langste = Math.max(120, ...met.map((x) => x.normaal)), kortste = [...met].sort((a, b) => a.normaal - b.normaal)[0];
  if (d < kortste.normaal * 0.85) return null;
  const grens = eerste ? Infinity : Math.max(RUSTIG, d / Math.max(1, over) + 10);
  let kan = met.filter((x) => (eerste || x.club.soort !== "driver") && x.normaal <= grens && x.normaal <= d + 25);
  // op een par 4 of 5 niet korter afslaan dan ijzer 7: dat wint op papier soms een fractie, maar kost je een hele slag
  if (eerste && hole.par > 3) { const lang = kan.filter((x) => x.normaal >= 145); if (lang.length) kan = lang; }
  if (!kan.length) kan = [kortste];
  return vergelijkClubs(baan, hole, p, kan, langste)[0];
}
/** Rustig plan voor 2 punten: twee putts, en de rest van de slagen om op de green te komen. */
export function speelplan(baan, hole, i, prof) {
  const tee = teePunt(hole, i.tee), doel = hole.par + slagenMee(baan, hole, i), naarGreen = doel - 2, met = prof.filter((x) => x.normaal), stappen = [];
  if (!met.length) return null;
  const kortste = [...met].sort((a, b) => a.normaal - b.normaal)[0];
  let p = tee;
  while (stappen.length < 9) {
    const d = afstand(p, hole.midden), eerste = !stappen.length;
    if (!eerste && binnen(p, hole.green)) break;
    if (d < kortste.normaal * 0.85) { stappen.push({ club: kortste.club, meters: d, half: true, rest: 0, water: 0, bunker: 0, van: p }); break; }
    const k = kiesClub(baan, hole, p, met, eerste, naarGreen - stappen.length), klaar = d <= k.meters + 15;
    stappen.push({ club: k.club, meters: Math.min(k.meters, d), half: false, rest: klaar ? 0 : k.rest, water: k.water, bunker: k.bunker, misWater: k.misWater, van: p });
    if (klaar) break;
    p = puntOp(p, k.doel, k.meters);
  }
  return { tee, doel, stappen, over: naarGreen - stappen.length };
}

// ---------- handicapverloop ----------
/** golf.nl vult 9 holes aan met een verwachte score die bij je handicap hoort; nagerekend op tien echte kaarten. */
export const verwacht9 = (hcp) => 0.52 * hcp + 1.197;
export function halfResultaat(baan, r) {   // dagresultaat over 9 holes, zonder die aanvulling
  if (r.lussen.length !== 1) return null;
  const s = rondeStand(baan, r), w = baan.rating[r.lussen[0]][r.tabel]?.[r.tee];
  if (s.gespeeld !== 9 || !w) return null;
  const bruto = s.rijen.reduce((t, x) => { const max = x.hole.par + 2 + x.krijgt; return t + (x.score == null ? max : Math.min(x.score, max)); }, 0);
  return ((bruto - w[0]) * 113) / w[1];
}
export function resultaat(baan, r) {
  const d = dagresultaat(baan, r);
  if (d != null) return d;
  const h = halfResultaat(baan, r);
  return h == null || r.hcp == null ? null : Math.round((h + verwacht9(r.hcp)) * 10) / 10;
}
/** Handicap op de dag van de ronde: ingevuld, of teruggerekend uit het dagresultaat van golf.nl (op ongeveer 0,1 nauwkeurig). */
export function hcpToen(baan, r) {
  if (r.hcp != null) return r.hcp;
  const h = r.sd != null ? halfResultaat(baan, r) : null;
  return h == null ? null : Math.round(((r.sd - h - 1.197) / 0.52) * 10) / 10;
}
export const verloop = (baan, rs) => [...rs].sort((a, b) => a.id - b.id).map((r) => ({ r, sd: resultaat(baan, r), hcp: hcpToen(baan, r) })).filter((x) => x.sd != null);
/** De beste 8 van je laatste 20: pas te berekenen als er 20 zijn. */
export function geschat(v) {
  const l = v.slice(-20).map((x) => x.sd);
  return l.length < 20 ? null : Math.round(gem(l.sort((a, b) => a - b).slice(0, 8)) * 10) / 10;
}
/** Hoogste aantal slagen, en de punten die daarbij horen, voor een dagresultaat van hooguit `doel`. */
export function nodig(baan, hcp, lussen, tee, tabel, doel) {
  const w = baan.rating[combinatie(lussen)][tabel]?.[tee], bh = baanHcp(baan, hcp, lussen, tee, tabel);
  if (!w || bh == null) return null;
  const par = holesVan(baan, lussen).reduce((s, h) => s + h.par, 0), d = lussen.length === 1 ? doel - verwacht9(hcp) : doel;
  const slagen = Math.floor(w[0] + ((d + 0.049) * w[1]) / 113);
  return { slagen, punten: lussen.length * 18 + par + bh - slagen };
}

// ---------- wat als ----------
export const ALS = [[5, "Eén slag minder op elke par 5"], [4, "Eén slag minder op elke par 4"], [3, "Eén slag minder op elke par 3"], [0, "Minstens 1 punt op elke hole"]];
export function watAls(baan, rs) {
  const l = rs.flatMap((r) => rondeStand(baan, r).rijen).filter((x) => x.klaar);
  if (!l.length) return null;
  const per18 = (f) => (l.reduce((s, x) => s + f(x), 0) / l.length) * 18;
  return { holes: l.length, nu: per18((x) => x.punten), rijen: ALS.map(([par, naam]) => ({ par, naam, n: per18((x) => (par ? x.hole.par === par : !x.punten)),
    winst: per18((x) => (par ? (x.hole.par === par && x.score != null ? stableford(x.score - 1, x.hole.par, x.krijgt) - x.punten : 0) : x.punten ? 0 : 1)) })) };
}

// ---------- prestaties ----------
/** Alle volledig gespeelde lussen van negen holes. */
export function lussenVan(baan, r) {
  const rijen = rondeStand(baan, r).rijen;
  return r.lussen.map((lus) => { const h = rijen.filter((x) => x.hole.lus === lus); return { lus, h, vol: h.length === 9 && h.every((x) => x.klaar), slagen: h.every((x) => x.score != null) ? h.reduce((s, x) => s + x.score, 0) : null, punten: h.reduce((s, x) => s + (x.punten || 0), 0), putts: h.every((x) => x.hs?.putts != null) ? h.reduce((s, x) => s + x.hs.putts, 0) : null }; }).filter((x) => x.vol);
}
export function prestaties(baan, rs) {
  const op = [...rs].sort((a, b) => a.id - b.id), info = op.map((r) => { const s = rondeStand(baan, r); return { r, s, k: s.rijen.filter((x) => x.klaar), l: lussenVan(baan, r) }; });
  const uit = [], min = (l) => (l.length ? Math.min(...l) : null), max = (l) => (l.length ? Math.max(...l) : null);
  const voeg = (id, groep, naam, test, stand = "") => { const x = info.find(test); uit.push({ id, groep, naam, ronde: x?.r || null, stand: x ? "" : stand }); };
  for (const lus of ["P", "A", "K"]) for (const g of [55, 50, 45]) {
    const b = min(info.flatMap((x) => x.l.filter((y) => y.lus === lus && y.slagen != null).map((y) => y.slagen)));
    voeg(`${lus}${g}`, "Scores", `Onder de ${g} slagen op ${baan.lussen[lus]}`, (x) => x.l.some((y) => y.lus === lus && y.slagen != null && y.slagen < g), b == null ? "nog niet gespeeld" : `beste tot nu toe ${b}`);
  }
  const vol18 = (x) => x.r.lussen.length === 2 && x.s.gespeeld === 18, b18 = min(info.filter((x) => vol18(x) && x.s.slagen != null).map((x) => x.s.slagen));
  for (const g of [110, 100]) voeg(`vol${g}`, "Scores", `Onder de ${g} slagen over 18 holes`, (x) => vol18(x) && x.s.slagen != null && x.s.slagen < g, b18 == null ? "nog geen volledige 18 holes" : `beste tot nu toe ${b18}`);
  const p9 = max(info.flatMap((x) => x.l.map((y) => y.punten))), p18 = max(info.filter(vol18).map((x) => x.s.punten));
  for (const g of [18, 20, 22]) voeg(`p${g}`, "Punten", `${g} punten op 9 holes`, (x) => x.l.some((y) => y.punten >= g), p9 == null ? "" : `beste tot nu toe ${p9}`);
  voeg("p36", "Punten", "36 punten op 18 holes", (x) => vol18(x) && x.s.punten >= 36, p18 == null ? "nog geen volledige 18 holes" : `beste tot nu toe ${p18}`);
  voeg("overal", "Punten", "Punten op alle negen holes", (x) => x.l.some((y) => y.h.every((z) => z.punten > 0)));
  voeg("vier", "Punten", "4 punten op één hole", (x) => x.k.some((y) => y.punten >= 4));
  const pars = (x) => x.k.filter((y) => y.score != null && y.score <= y.hole.par).length;
  voeg("par", "Holes", "Je eerste par", (x) => pars(x) >= 1); voeg("par3", "Holes", "Drie pars in één ronde", (x) => pars(x) >= 3, `meeste tot nu toe ${max(info.map(pars)) ?? 0}`);
  voeg("birdie", "Holes", "Je eerste birdie", (x) => x.k.some((y) => y.score != null && y.score < y.hole.par));
  const gehad = new Set(); let alle27 = null;
  for (const x of info) { x.k.forEach((y) => gehad.add(y.hole.ref)); if (gehad.size === 27) { alle27 = x; break; } }
  voeg("alle", "Holes", "Alle 27 holes gespeeld", (x) => x === alle27, `${gehad.size} van de 27`);
  const met = info.flatMap((x) => x.l.filter((y) => y.putts != null).map((y) => y.putts));
  voeg("putt18", "Putten", "Hooguit 18 putts op 9 holes", (x) => x.l.some((y) => y.putts != null && y.putts <= 18), met.length ? `beste tot nu toe ${min(met)}` : "vul je putts in om dit te halen");
  voeg("geen3", "Putten", "Negen holes zonder driepunter", (x) => x.l.some((y) => y.putts != null && y.h.every((z) => z.hs.putts < 3)), met.length ? "" : "vul je putts in om dit te halen");
  for (const g of [10, 25, 50]) voeg(`r${g}`, "Trouw", `${g} rondes vastgelegd`, (x) => x === info[g - 1], `nu ${info.length}`);
  return uit;
}

// ---------- seizoen ----------
export function seizoen(baan, rs, jaar) {
  const l = rs.filter((r) => new Date(r.datum).getFullYear() === jaar).sort((a, b) => a.id - b.id), st = l.map((r) => ({ r, s: rondeStand(baan, r) })), k = st.flatMap((x) => x.s.rijen.filter((y) => y.klaar));
  const vol = st.filter((x) => x.s.gespeeld >= 9), p18 = (x) => (x.s.punten / x.s.gespeeld) * 18, half = Math.floor(vol.length / 2), v = verloop(baan, l), h = v.map((x) => x.hcp).filter((x) => x != null);
  const holes = moeilijk(baan, l, 3), tel = (f) => k.filter((x) => x.score != null && f(x.score - x.hole.par)).length;
  return { jaar, rondes: l, holes: k.length, maanden: Array.from({ length: 12 }, (_, m) => l.filter((r) => new Date(r.datum).getMonth() === m).length), gem: gem(vol.map(p18)),
    beste: [...vol].sort((a, b) => p18(b) - p18(a))[0] || null, besteSd: [...v].sort((a, b) => a.sd - b.sd)[0] || null,
    eerst: vol.length >= 6 ? gem(vol.slice(0, half).map(p18)) : null, laatst: vol.length >= 6 ? gem(vol.slice(-half).map(p18)) : null,
    birdies: tel((x) => x < 0), pars: tel((x) => x === 0), bogeys: tel((x) => x === 1), dubbel: tel((x) => x === 2), meer: k.length - tel((x) => x <= 2),
    perPar: [3, 4, 5].map((par) => { const q = k.filter((x) => x.hole.par === par); return { par, n: q.length, punten: gem(q.map((x) => x.punten)) }; }).filter((x) => x.n >= 5).sort((a, b) => a.punten - b.punten),
    lastig: holes.slice(0, 3), goed: [...holes].reverse().slice(0, 3), hcpVan: h[0] ?? null, hcpTot: h.at(-1) ?? null };
}
