// Rondes van het Garmin-horloge omzetten naar het formaat van deze app.
import { baanHcp, holesVan, liggingVan, richtpunt } from "./reken.js";

const CLUBS = ["d", "h3", "h5", "i5", "i6", "i7", "i8", "i9", "pw", "gw", "w56", "w60"];
/** Het logboek dat via de usb-kabel van het horloge komt. RONDE2 en H zijn de korte vorm; RONDE, HOLE en SLAG de oude. `heel` = de laatste regel is ook aangekomen. */
export function leesLogboek(tekst) {
  const uit = [];
  for (const regel of tekst.split(/\r?\n/)) {
    const [soort, ...v] = regel.trim().split(";"), r = uit.at(-1);
    if (soort === "RONDE") uit.push({ horloge: 1, id: Number(v[0]), lussen: v[1], holes: [] });
    else if (soort === "RONDE2") uit.push({ horloge: 1, id: Number(v[0]), lussen: v[1], holes: [], heel: false });
    else if (soort === "EINDE" && r && Number(v[0]) === r.id) r.heel = true;
    else if (soort === "H" && r) r.holes[Number(v[0])] = [Number(v[1]), Number(v[2]), Number(v[3]), (v[5] || "").split("|").filter(Boolean).map((s) => { const [c, la, lo, q, t] = s.split(",").map(Number); return [c === -1 ? "?" : CLUBS[c], 51930000 + la, 5420000 + lo, q, r.id + t]; }).filter((s) => s[0] && s.every((x) => x === s[0] || Number.isFinite(x))), Number(v[4]) || 0, ...[v[6], v[7]].map((s) => { const q = (s || "").split(",").map(Number); return s && q.length === 2 && q.every(Number.isFinite) ? q : null; })];
    else if (soort === "HOLE" && r) r.holes[Number(v[0])] = [Number(v[1]), Number(v[2]), Number(v[3]), [], Number(v[4]) || 0];
    else if (soort === "SLAG" && r?.holes[Number(v[0])]) r.holes[Number(v[0])][3].push([v[1], ...v.slice(2).map(Number)]);
  }
  return uit;
}

/** Voegt rondes uit het logboek toe. Een ronde die eerder half binnenkwam, wordt vervangen als hij nu volledig is. */
export function neemLogboek(tekst, staat, baan) {
  const beste = new Map(); let nieuw = 0, half = 0;
  for (const d of leesLogboek(tekst)) if (!beste.has(d.id) || d.heel || !beste.get(d.id).heel) beste.set(d.id, d);
  for (const d of beste.values()) {
    const oud = staat.rondes.find((x) => x.id === d.id * 1000), deel = d.heel === false;
    if (oud && !(oud.onvolledig && !deel)) continue;
    const r = naarRonde(d, staat, baan);
    if (deel) { r.onvolledig = true; half++; }
    if (oud) staat.rondes.splice(staat.rondes.indexOf(oud), 1, r); else staat.rondes.push(r);
    nieuw++;
  }
  return { nieuw, half };
}

const opBaan = (q) => (Array.isArray(q) && q.length === 2 && q.every(Number.isFinite) ? [51.93 + q[1] / 1113200, 5.42 + q[0] / (1113200 * 0.616624)] : null);   // decimeters van het horloge
export function naarRonde(d, staat, baan) {
  if (d?.horloge !== 1 || !/^[PAK]{1,2}$/.test(d.lussen) || !Number.isFinite(d.id) || !Array.isArray(d.holes)) throw new Error("Dit is geen ronde van het horloge.");
  const lussen = [...d.lussen], i = staat.instellingen, tabel = i.tabel || "heren", id = d.id * 1000, holes = {};
  holesVan(baan, lussen).forEach((h, n) => {
    const w = d.holes[n];
    if (!w || (!w[2] && !w[3].length)) return;
    const slagen = w[3].map(([club, lat, lon, , t], k) => {
      const p = [lat / 1e6, lon / 1e6], c = staat.clubs.find((x) => x.id === club);
      return { club, p, n: null, t: t * 1000, lie: liggingVan(baan, h, p, k === 0), doel: richtpunt(h, p, c?.schatting || 180), straf: 0, half: false };
    });
    holes[h.ref] = { slagen, putts: w[0], straf: w[4] || 0, green: opBaan(w[6]), vlag: opBaan(w[5]), score: w[1] >= 0 ? w[1] : null, streep: false, klaar: !!w[2] };
  });
  return { id, datum: new Date(id).toISOString(), lussen, tee: i.tee, tabel, hcp: i.hcp, baanhcp: baanHcp(baan, i.hcp, lussen, i.tee, tabel), holes, af: true, horloge: true, gewijzigd: Date.now() };
}
