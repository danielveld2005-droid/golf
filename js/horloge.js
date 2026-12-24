// Rondes van het Garmin-horloge omzetten naar het formaat van deze app.
import { baanHcp, holesVan, liggingVan, richtpunt } from "./reken.js";

/** Het logboek dat via de usb-kabel van het horloge komt (regels RONDE, HOLE en SLAG). */
export function leesLogboek(tekst) {
  const uit = [];
  for (const regel of tekst.split(/\r?\n/)) {
    const [soort, ...v] = regel.trim().split(";"), r = uit.at(-1);
    if (soort === "RONDE") uit.push({ horloge: 1, id: Number(v[0]), lussen: v[1], holes: [] });
    else if (soort === "HOLE" && r) r.holes[Number(v[0])] = [Number(v[1]), Number(v[2]), Number(v[3]), [], Number(v[4]) || 0];
    else if (soort === "SLAG" && r?.holes[Number(v[0])]) r.holes[Number(v[0])][3].push([v[1], ...v.slice(2).map(Number)]);
  }
  return uit;
}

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
    holes[h.ref] = { slagen, putts: w[0], straf: w[4] || 0, green: null, vlag: null, score: w[1] >= 0 ? w[1] : null, streep: false, klaar: !!w[2] };
  });
  return { id, datum: new Date(id).toISOString(), lussen, tee: i.tee, tabel, hcp: i.hcp, baanhcp: baanHcp(baan, i.hcp, lussen, i.tee, tabel), holes, af: true, horloge: true, gewijzigd: Date.now() };
}
