// Alles wat je invoert staat op dit apparaat (localStorage) en gaat alleen weg als jij synchroniseert of een back-up maakt.
const SLEUTEL = "golf-gegevens";
const TAS = [
  ["d", "Driver", "D", "driver", 205], ["h3", "Houten 3", "H3", "hout", 200], ["h5", "Houten 5", "H5", "hout", 185],
  ["i5", "IJzer 5", "5", "ijzer", 170], ["i6", "IJzer 6", "6", "ijzer", 160], ["i7", "IJzer 7", "7", "ijzer", 150],
  ["i8", "IJzer 8", "8", "ijzer", 140], ["i9", "IJzer 9", "9", "ijzer", 130], ["pw", "Pitching wedge", "PW", "wedge", 120],
  ["gw", "Gap wedge", "GW", "wedge", 100], ["w56", "56 graden", "56", "wedge", 80], ["w60", "60 graden", "60", "wedge", 70],
  ["p", "Putter", "P", "putter", null],
].map(([id, naam, kort, soort, schatting]) => ({ id, naam, kort, soort, schatting }));

export const leeg = () => ({ versie: 1, instellingen: { hcp: 34, tee: "geel", tabel: null, gewijzigd: 0 }, clubs: TAS.map((c) => ({ ...c })), rondes: [], gedaan: {}, notities: {}, tests: [], range: [], rangeWeg: [], testsWeg: [], lessen: [] });
export let staat = leeg();
try { const s = JSON.parse(localStorage.getItem(SLEUTEL)); if (s?.versie === 1) staat = s; }
catch (e) { localStorage.setItem(SLEUTEL + "-kapot", localStorage.getItem(SLEUTEL)); }

export function bewaar() {
  try { localStorage.setItem(SLEUTEL, JSON.stringify(staat)); return true; }
  catch { dispatchEvent(new Event("golf-vol")); return false; }
}
export const rondes = () => staat.rondes.filter((r) => !r.weg).sort((a, b) => b.id - a.id);
/** De oefenronde staat bewust nergens in je gegevens: weg na herladen, en nooit in je statistieken. */
export let oefening = null;
export const zetOefening = (r) => { oefening = r; };
export const ronde = (id) => (oefening && oefening.id === Number(id) && !oefening.weg ? oefening : null) || staat.rondes.find((r) => r.id === Number(id) && !r.weg);
export function raak(r) { r.gewijzigd = Date.now(); bewaar(); }
export function raakInstellingen() { staat.instellingen.gewijzigd = Date.now(); bewaar(); }

/** Na oefenen: bewaren, en de app laten weten dat er iets te synchroniseren is. */
export function bewaarOefening() { bewaar(); dispatchEvent(new Event("golf-geoefend")); }
export function raakNotitie(ref, tekst) { (staat.notities ||= {})[ref] = { tekst, t: Date.now() }; bewaar(); }

export function raakLes(l) { l.gewijzigd = Date.now(); bewaar(); }

/** Twee versies samenvoegen: per ronde wint de laatst gewijzigde. Zo raakt er bij synchroniseren niets kwijt. */
export function voegSamen(a, b) {
  if (!b) return a;
  if (b.versie !== 1) throw new Error("Dit bestand is niet van de golfapp.");
  const per = new Map(b.rondes.map((r) => [r.id, r]));
  for (const r of a.rondes) if (!per.has(r.id) || (r.gewijzigd || 0) >= (per.get(r.id).gewijzigd || 0)) per.set(r.id, r);
  const nieuwst = (a.instellingen.gewijzigd || 0) >= (b.instellingen.gewijzigd || 0) ? a : b;
  const notities = { ...b.notities };
  for (const [k, n] of Object.entries(a.notities || {})) if (!notities[k] || n.t >= notities[k].t) notities[k] = n;
  const testsWeg = [...new Set([...(b.testsWeg || []), ...(a.testsWeg || [])])];
  const tests = [...new Map([...(b.tests || []), ...(a.tests || [])].map((t) => [t.t, t])).values()].filter((x) => !testsWeg.includes(x.t)).sort((x, y) => x.t - y.t);
  const rangeWeg = [...new Set([...(b.rangeWeg || []), ...(a.rangeWeg || [])])];
  // een bal waarvan je later de vorm invulde (g) wint van dezelfde bal zonder
  const range = [...[...(b.range || []), ...(a.range || [])].reduce((q, x) => (!q.has(x.t) || (x.g || 0) >= (q.get(x.t).g || 0) ? q.set(x.t, x) : q), new Map()).values()].filter((x) => !rangeWeg.includes(x.t)).sort((x, y) => x.t - y.t);
  const lessen = [...[...(b.lessen || []), ...(a.lessen || [])].reduce((q, l) => (!q.has(l.t) || l.gewijzigd >= q.get(l.t).gewijzigd ? q.set(l.t, l) : q), new Map()).values()].sort((x, y) => x.t - y.t);
  return { versie: 1, lessen, notities, tests, testsWeg, range, rangeWeg, instellingen: nieuwst.instellingen, clubs: nieuwst.clubs, rondes: [...per.values()].sort((x, y) => x.id - y.id), gedaan: { ...b.gedaan, ...a.gedaan } };
}
export function neemOver(nieuw) { staat = nieuw; bewaar(); }
