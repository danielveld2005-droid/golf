// Alle golfregels en analyses. Geen scherm en geen opslag, zodat tests/test.html alles kan narekenen.
import { afstand, binnen, greenAfstanden, inWater, langsDwars, langsHole, puntOp } from "./geo.js";

// ---------- handicap en Stableford ----------
export function combinatie(lussen) {
  const s = [...lussen].sort().join("");
  return { AP: "PA", AK: "AK", KP: "KP" }[s] || lussen[0];
}

export function baanHcp(baan, hcp, lussen, tee, tabel) {
  const r = baan.rating[combinatie(lussen)][tabel]?.[tee];
  if (!r) return null;
  const par = holesVan(baan, lussen).reduce((s, h) => s + h.par, 0);
  // golf.nl rekent bij 9 holes met de halve handicap
  return Math.round(((lussen.length === 1 ? hcp / 2 : hcp) * r[1]) / 113 + (r[0] - par) + 1e-9);
}

export const holesVan = (baan, lussen) => lussen.flatMap((l) => Array.from({ length: 9 }, (_, i) => baan.holes[l + (i + 1)]));
export const strokeIndex = (hole, lussen) => (typeof hole.si === "number" ? hole.si : hole.si[combinatie(lussen)] ?? hole.si.PA);

/** Hoeveel handicapslagen je op elke hole krijgt: { P1: 2, ... } */
export function handicapSlagen(baan, lussen, bh) {
  const holes = holesVan(baan, lussen), n = holes.length, basis = Math.floor(bh / n), extra = bh - basis * n;
  const volgorde = [...holes].sort((a, b) => strokeIndex(a, lussen) - strokeIndex(b, lussen));
  return Object.fromEntries(volgorde.map((h, i) => [h.ref, basis + (i < extra ? 1 : 0)]));
}

export const slagenOpHole = (hs) => (hs.streep ? null : hs.score ?? hs.slagen.length + (hs.putts || 0) + strafVan(hs));
export const strafVan = (hs) => hs.slagen.reduce((s, x) => s + (x.straf || 0), hs.straf || 0);
export const stableford = (score, par, krijgt) => (score == null ? 0 : Math.max(0, 2 + par + krijgt - score));

export function rondeStand(baan, ronde) {
  const krijgt = handicapSlagen(baan, ronde.lussen, ronde.baanhcp);
  const rijen = holesVan(baan, ronde.lussen).map((h) => {
    const hs = ronde.holes[h.ref], klaar = !!hs?.klaar, score = klaar ? slagenOpHole(hs) : null;
    return { hole: h, hs, klaar, krijgt: krijgt[h.ref], score, punten: klaar ? stableford(score, h.par, krijgt[h.ref]) : null };
  });
  const k = rijen.filter((r) => r.klaar);
  return { rijen, gespeeld: k.length, punten: k.reduce((s, r) => s + r.punten, 0), putts: k.reduce((s, r) => s + (r.hs.putts || 0), 0),
    slagen: k.some((r) => r.score == null) ? null : k.reduce((s, r) => s + r.score, 0) };
}

/** Dagresultaat volgens WHS (indicatie): elke hole telt tot maximaal netto dubbel-bogey. Alleen voor 18 volledige holes. */
export function dagresultaat(baan, ronde) {
  if (ronde.sd != null) return ronde.sd;      // officieel dagresultaat, overgenomen uit golf.nl
  const s = rondeStand(baan, ronde);
  if (ronde.lussen.length !== 2 || s.gespeeld !== 18) return null;
  const [cr, sr] = baan.rating[combinatie(ronde.lussen)][ronde.tabel][ronde.tee];
  const bruto = s.rijen.reduce((t, r) => { const max = r.hole.par + 2 + r.krijgt; return t + (r.score == null ? max : Math.min(r.score, max)); }, 0);
  return Math.round(((bruto - cr) * 1130) / sr) / 10;
}

// ---------- slagen ----------
export const LIGGING = { tee: "Tee", fairway: "Fairway", rough: "Rough", bunker: "Bunker", water: "Water", green: "Green" };

export function liggingVan(baan, hole, p, eerste) {
  if (eerste) return "tee";
  if (binnen(p, hole.green)) return "green";
  for (const k of ["bunker", "fairway"]) if (baan.vlakken[k].some((r) => binnen(p, r))) return k;
  return "rough";
}

export const mediaan = (l) => kwantiel(l, 0.5);
export function kwantiel(l, q) {
  if (!l.length) return null;
  const s = [...l].sort((a, b) => a - b), i = (s.length - 1) * q, f = Math.floor(i);
  return s[f] + (s[Math.min(f + 1, s.length - 1)] - s[f]) * (i - f);
}

/** Waar je logischerwijs op mikt: de green als die haalbaar is, anders een punt langs de hole. */
export function richtpunt(hole, van, clubAfstand) {
  const d = afstand(van, hole.midden);
  return !clubAfstand || d <= clubAfstand + 15 ? hole.midden : langsHole(van, hole.lijn, clubAfstand);
}

/** Per slag: hoe ver, en hoe ver naast de richtlijn (+ = rechts). */
export function slagDetails(hole, hs) {
  return hs.slagen.map((s, i) => {
    const eind = hs.slagen[i + 1]?.p || hs.green || null;
    const uit = { ...s, i, eind, naarGreen: afstand(s.p, hole.midden), afstand: null, dwars: null };
    if (!eind || s.straf) return uit;          // na een strafslag ligt de bal niet waar hij neerkwam
    uit.afstand = afstand(s.p, eind);
    if (s.doel) uit.dwars = langsDwars(s.p, s.doel, eind).dwars;
    return uit;
  });
}

export function alleSlagen(baan, rondes) {
  return rondes.flatMap((r) => Object.entries(r.holes).flatMap(([ref, hs]) =>
    slagDetails(baan.holes[ref], hs).map((s) => ({ ...s, ref, ronde: r.id, datum: r.datum }))));
}

const MIN_VOOR_EIGEN = 3;
/** Clubprofiel. `normaal` = waar de app mee rekent; start bij je eigen schatting en schuift op naar je echte slagen. */
export function clubProfielen(clubs, slagen) {
  return clubs.filter((c) => !c.weg && c.soort !== "putter").map((c) => {
    const mijn = slagen.filter((s) => s.club === c.id);
    // een korte slag naar de green is geen volle slag en telt niet mee voor de clubafstand
    const ref0 = c.schatting || null;
    // veel verder dan mogelijk betekent bijna altijd dat er een slag vergeten is
    const max = ref0 ? ref0 * 1.45 : 300;
    const vol = mijn.filter((s) => s.afstand != null && s.afstand >= 2 && s.afstand <= max && !s.half && !(ref0 && s.naarGreen < ref0 * 0.8));
    const m = vol.map((s) => s.afstand), goed = kwantiel(m, 0.75);
    const raak = m.filter((x) => x >= goed * 0.6), n = raak.length, med = mediaan(raak);
    const dwars = vol.filter((s) => s.dwars != null && s.afstand >= goed * 0.6).map((s) => s.dwars);
    let normaal = c.schatting || null;
    if (n && c.schatting) normaal = n >= 12 ? med : (c.schatting * 4 + med * n) / (4 + n);
    else if (n >= MIN_VOOR_EIGEN) normaal = med;
    return { club: c, aantal: mijn.length, vol: m.length, normaal, mediaan: med, goed: m.length ? goed : null,
      laag: kwantiel(raak, 0.1), hoog: kwantiel(raak, 0.9), mis: m.length ? (m.length - n) / m.length : null,
      dwars: mediaan(dwars), dwarsLinks: kwantiel(dwars, 0.1), dwarsRechts: kwantiel(dwars, 0.9), nDwars: dwars.length,
      links: dwars.filter((d) => d < -10).length, recht: dwars.filter((d) => Math.abs(d) <= 10).length, rechts: dwars.filter((d) => d > 10).length,
      punten: vol.filter((s) => s.dwars != null).map((s) => ({ langs: Math.sqrt(Math.max(0, s.afstand ** 2 - s.dwars ** 2)), dwars: s.dwars, datum: s.datum, ref: s.ref })) };
  });
}

/** Clubadvies vanaf p: de club die het best past, met waarschuwingen voor water en bunkers rond de landing. */
export function clubAdvies(baan, hole, p, profielen, eerste) {
  const d = afstand(p, hole.midden);
  const ligging = liggingVan(baan, hole, p, eerste);
  let k = profielen.filter((x) => x.normaal && (ligging === "tee" || x.club.soort !== "driver"));
  if (ligging === "bunker") k = k.filter((x) => ["wedge", "ijzer"].includes(x.club.soort));
  if (!k.length) return null;
  const beste = [...k].sort((a, b) => Math.abs(a.normaal - d) - Math.abs(b.normaal - d))[0];
  const kort = Math.min(...k.map((x) => x.normaal)), half = d < kort * 0.85;
  const doel = richtpunt(hole, p, beste.normaal);
  const g = [];
  if (!half) for (const [soort, naam] of [["water", "water"], ["bunker", "bunker"]]) {
    let kant = null;
    for (const dw of [0, -15, 15]) for (const dl of [0, -12, 12]) {
      const q = puntOp(p, doel, beste.normaal + dl, dw);
      if (kant == null && (soort === "water" ? inWater(baan.vlakken, q) : baan.vlakken[soort].some((r) => binnen(q, r)))) kant = dw;
    }
    if (kant != null) g.push(`${naam} ${kant < 0 ? "links" : kant > 0 ? "rechts" : "op je lijn"}`);
  }
  return { club: beste.club, normaal: beste.normaal, d, doel, half, gevaar: g, eigen: beste.vol >= MIN_VOOR_EIGEN };
}

// ---------- waar gaan slagen verloren ----------
export const DELEN = {
  straf: { naam: "Strafslagen", uitleg: "elke strafslag" },
  afslag: { naam: "Afslag", uitleg: "misser op een par 4 of 5: minder dan 60% van je goede afstand met die club" },
  lang: { naam: "Lange slagen", uitleg: "zo'n misser verder dan 50 m van de green, na de afslag of op een par 3" },
  kort: { naam: "Korte spel", uitleg: "elke extra slag binnen 50 m van de green; één is genoeg" },
  putten: { naam: "Putten", uitleg: "elke putt boven de twee" },
};
export function verlies(baan, rondes, profielen) {
  const per = Object.fromEntries(Object.keys(DELEN).map((k) => [k, 0]));
  const goed = Object.fromEntries(profielen.filter((x) => x.vol >= MIN_VOOR_EIGEN || x.normaal).map((x) => [x.club.id, x.vol >= MIN_VOOR_EIGEN ? x.goed : x.normaal]));
  // oude kaarten hebben geen slagen en soms geen putts: die tellen alleen mee waar ze iets over zeggen
  let holes = 0, metPutts = 0, metSlagen = 0;
  for (const r of rondes) for (const [ref, hs] of Object.entries(r.holes)) {
    if (!hs.klaar) continue;
    holes++;
    const h = baan.holes[ref];
    if (hs.putts != null) metPutts++;
    if (hs.slagen.length) metSlagen++;
    per.putten += Math.max(0, (hs.putts || 0) - 2);
    per.straf += strafVan(hs);
    let kort = 0;
    for (const s of slagDetails(h, hs)) {
      if (s.naarGreen <= 50) { kort++; continue; }
      if (s.afstand == null || s.half || !goed[s.club]) continue;
      if (s.afstand < Math.min(goed[s.club], s.naarGreen) * 0.6) per[s.i === 0 && h.par > 3 ? "afslag" : "lang"]++;
    }
    per.kort += Math.max(0, kort - 1);
  }
  const lijst = Object.entries(per).map(([id, n]) => ({ id, ...DELEN[id], n, basis: id === "putten" ? metPutts : metSlagen })).map((x) => ({ ...x, per18: x.basis ? (x.n / x.basis) * 18 : 0 })).sort((a, b) => b.per18 - a.per18);
  return { holes, metSlagen, lijst };
}

// ---------- per hole ----------
export function holeStatistiek(baan, rondes) {
  return Object.values(baan.holes).map((h) => {
    const l = rondes.filter((r) => r.holes[h.ref]?.klaar).map((r) => {
      const hs = r.holes[h.ref], score = slagenOpHole(hs), k = handicapSlagen(baan, r.lussen, r.baanhcp)[h.ref];
      return { hs, score, punten: stableford(score, h.par, k), dwars: slagDetails(h, hs)[0]?.dwars };
    });
    const sc = l.filter((x) => x.score != null), gem = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
    const w = [], straf = l.filter((x) => strafVan(x.hs)).length, bunker = l.filter((x) => x.hs.slagen.some((s) => s.lie === "bunker")).length;
    const drie = l.filter((x) => (x.hs.putts || 0) >= 3).length;
    const li = l.filter((x) => x.dwars < -15).length, re = l.filter((x) => x.dwars > 15).length;
    if (straf) w.push([straf, `strafslag in ${straf} van ${l.length}`]);
    if (bunker) w.push([bunker, `bunker in ${bunker} van ${l.length}`]);
    if (drie) w.push([drie, `drie of meer putts in ${drie} van ${l.length}`]);
    if (li) w.push([li, `eerste slag links in ${li} van ${l.length}`]);
    if (re) w.push([re, `eerste slag rechts in ${re} van ${l.length}`]);
    return { hole: h, n: l.length, score: gem(sc.map((x) => x.score)), punten: gem(l.map((x) => x.punten)), putts: gem(l.filter((x) => x.hs.putts != null).map((x) => x.hs.putts)),
      valkuil: w.sort((a, b) => b[0] - a[0])[0]?.[1] || "" };
  });
}

// ---------- green ----------
export function greenStatistiek(baan, rondes) {
  const t = { n: 0, putts: 0, een: 0, drie: 0, kort: 0, lang: 0, links: 0, rechts: 0, metPlek: 0 };
  for (const r of rondes) for (const [ref, hs] of Object.entries(r.holes)) {
    if (!hs.klaar || hs.putts == null) continue;
    t.n++; t.putts += hs.putts; if (hs.putts === 1) t.een++; if (hs.putts >= 3) t.drie++;
    const van = hs.slagen.at(-1)?.p;
    if (!hs.green || !van) continue;
    const doel = hs.vlag || baan.holes[ref].midden, { langs, dwars } = langsDwars(van, doel, hs.green);
    t.metPlek++;
    if (langs - afstand(van, doel) < -3) t.kort++; else if (langs - afstand(van, doel) > 3) t.lang++;
    if (dwars < -3) t.links++; else if (dwars > 3) t.rechts++;
  }
  return t;
}

// ---------- doelen ----------
export const DOELEN = {
  hcp: { naam: "Handicap", lager: true, nu: (baan, rs, i) => i.hcp },
  punten: { naam: "Punten per 18 holes", nu: (baan, rs) => { const s = rs.map((r) => rondeStand(baan, r)).filter((x) => x.gespeeld >= 9).slice(0, 5); return s.length ? s.reduce((t, x) => t + (x.punten / x.gespeeld) * 18, 0) / s.length : null; } },
  putts: { naam: "Putts per 18 holes", lager: true, nu: (baan, rs) => { const g = greenStatistiek(baan, rs.slice(0, 5)); return g.n >= 9 ? (g.putts / g.n) * 18 : null; } },
};
export function doelStand(id, doel, nu) {
  if (nu == null) return { tekst: "Nog te weinig gegevens", gehaald: false };
  const d = DOELEN[id], over = d.lager ? nu - doel : doel - nu;
  return over <= 0.05 ? { tekst: "Gehaald", gehaald: true } : { tekst: `Nog ${over.toFixed(1).replace(".", ",")} te gaan`, gehaald: false };
}

// ---------- trainen ----------
export const OEFENINGEN = {
  putten: [["Lange putts doseren", "Leg 10 ballen op ongeveer 10 meter. Doel: binnen een meter van de hole. Tel hoeveel er lukken.", 10],
    ["Rondje van een meter", "Leg 8 ballen in een cirkel van één meter om de hole. Tel hoeveel je er maakt; 6 van de 8 is een mooi doel.", 8]],
  kort: [["Eén landingsplek", "Kies een plek op de green en chip er 20 ballen naartoe. Tel hoeveel er binnen een meter van die plek landen.", 20],
    ["Op en in", "Speel 9 ballen vanaf verschillende plekken rond de green uit. Tel hoe vaak je in 3 slagen of minder klaar bent.", 9]],
  lang: [["Bal eerst raken", "Sla 20 ballen met ijzer 8 op halve snelheid. Doel: eerst de bal, dan de mat of het gras. Tel de goede.", 20],
    ["Wisselen van club", "Sla nooit twee keer achter elkaar dezelfde club. Kies elke keer een doel, net als in de baan."]],
  afslag: [["Fairway van 30 meter", "Kies op de drivingrange twee punten met 30 meter ertussen. Sla 14 afslagen en tel hoeveel er tussen vallen.", 14],
    ["Afslaan op 80%", "Sla 10 afslagen op 80% kracht en 10 op volle kracht. Noteer welke groep beter blijft liggen."]],
  straf: [["Veilige keuze", "Kies in je volgende ronde op elke hole met water de club die er zeker voor blijft of er ruim overheen gaat."],
    ["Vaste afslagclub", "Zoek op de drivingrange de club waarmee 8 van de 10 ballen in het spel blijven. Gebruik die op lastige holes."]],
};
export function trainingsplan(v) {
  const top = v.lijst.filter((x) => x.n > 0).slice(0, 2);
  return top.flatMap((x, i) => OEFENINGEN[x.id].slice(0, i ? 1 : 2).map(([titel, tekst, max]) => ({ max, id: `${x.id}:${titel}`, deel: x.naam, titel, tekst })));
}
export { greenAfstanden };
