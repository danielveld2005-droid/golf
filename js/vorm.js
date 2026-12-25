// Vorm van je slag (slice, fade, recht, draw, hook), startrichting en clubpad.
import { rondes, staat } from "./opslag.js";
import { alleSlagen } from "./reken.js";

// kromming voor een rechtshandige: + is naar rechts. Linkshandig is alles gespiegeld.
export const VORMEN = { hook: ["Hook", -2], draw: ["Draw", -1], recht: ["Recht", 0], fade: ["Fade", 1], slice: ["Slice", 2] };
export const STARTS = { links: ["Links", -1], recht: ["Recht", 0], rechts: ["Rechts", 1] };
export const PADEN = { buiten: "Van buiten naar binnen", recht: "Recht", binnen: "Van binnen naar buiten" };
const m = Math.round, hand = () => (staat.instellingen.hand === "links" ? -1 : 1);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Schat het clubpad. De bal start ongeveer waar het blad heen wijst en buigt weg van het pad.
 *  Start en kromming dezelfde kant op: dan is het pad niet te bepalen, dus null. */
export function schatPad(vorm, start, h = 1) {
  if (!VORMEN[vorm] || !STARTS[start]) return null;
  const c = VORMEN[vorm][1], s = STARTS[start][1] * h;
  if (c === 0) return s < 0 ? "buiten" : s > 0 ? "binnen" : "recht";
  if (c > 0) return s <= 0 ? "buiten" : null;
  return s >= 0 ? "binnen" : null;
}

export const vormVolgorde = (h = hand()) => (h < 0 ? Object.keys(VORMEN).reverse() : Object.keys(VORMEN));
const pijl = (k, h) => { const b = VORMEN[k][1] * h; return `<svg class="boog" viewBox="0 0 28 26" aria-hidden="true"><path d="M14,24Q${14 - b * 2.5},12 ${14 + b * 5},3"/></svg>`; };
const rij = (naam, veld, opties, nu) => `<div class="vormrij n${opties.length}" role="group" aria-label="${naam}">${opties.map(([k, t]) => `<button data-vf="${veld}" data-w="${k}" aria-pressed="${nu === k}">${t}</button>`).join("")}</div>`;
export const vormKnoppen = (x) => rij("Vorm", "vorm", vormVolgorde().map((k) => [k, pijl(k, hand()) + VORMEN[k][0]]), x.vorm);
/** Alle drie de vragen, voor de drivingrange. */
export function vormVragen(x) {
  const g = schatPad(x.vorm, x.start, hand());
  return `${vormKnoppen(x)}<h3>Waar startte hij?</h3>${rij("Start", "start", Object.entries(STARTS).map(([k, [t]]) => [k, t]), x.start)}
    <h3>Clubpad</h3>${rij("Clubpad", "pad", Object.entries(PADEN), x.pad)}<p class="uitleg">${x.pad ? "Zelf gezien." : g ? `Geschat: <b>${PADEN[g].toLowerCase()}</b>. ` : ""}${x.pad ? "" : "Vul het pad alleen in als je het echt zag, bijvoorbeeld op video."}</p>`;
}
/** Tikken verwerken. Nog een keer tikken wist het antwoord. */
export function koppelVorm(vak, x, klaar) {
  vak.querySelectorAll("[data-vf]").forEach((el) => { el.onclick = () => { const { vf, w } = el.dataset; if (x[vf] === w) delete x[vf]; else x[vf] = w; klaar(); }; });
}
/** Keuzelijsten bij een opengeklapte slag. */
export const vormLijsten = (s) => [["Vorm", "vorm", vormVolgorde().map((k) => [k, VORMEN[k][0]])], ["Start", "start", Object.entries(STARTS).map(([k, [t]]) => [k, t])], ["Clubpad", "pad", Object.entries(PADEN)]]
  .map(([naam, v, l]) => `<label>${naam} <select data-v="${v}"><option value="">Niet ingevuld</option>${l.map(([k, t]) => `<option value="${k}" ${s[v] === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>`).join("");

/** Laatste 50 slagen van een club waarvan je de vorm vastlegde, uit de baan en van de range. */
export function vormStat(clubId, slagen, range, h = 1) {
  const l = [...slagen.filter((s) => s.club === clubId && VORMEN[s.vorm]), ...(range || []).filter((x) => x.club === clubId && VORMEN[x.vorm]).map((x) => ({ ...x, range: true }))].sort((a, b) => (a.t || 0) - (b.t || 0)).slice(-50);
  const tel = Object.fromEntries(Object.keys(VORMEN).map((k) => [k, 0])), pad = { buiten: 0, recht: 0, binnen: 0 }; let gezien = 0;
  for (const s of l) { tel[s.vorm]++; const p = PADEN[s.pad] ? s.pad : schatPad(s.vorm, s.start, h); if (p) pad[p]++; if (PADEN[s.pad]) gezien++; }
  const nPad = pad.buiten + pad.recht + pad.binnen, meest = (o, n) => { const [k, v] = Object.entries(o).sort((a, b) => b[1] - a[1])[0]; return n && v / n >= 0.5 ? k : null; };
  const gemeten = Object.keys(VORMEN).map((k) => { const q = l.filter((s) => s.vorm === k && !s.range && !s.half && s.dwars != null); return { vorm: k, n: q.length, dwars: q.length ? q.reduce((t, s) => t + s.dwars, 0) / q.length : null }; }).filter((x) => x.n >= 3);
  return { n: l.length, tel, pad, nPad, gezien, vorm: meest(tel, l.length), meestPad: nPad >= 5 ? meest(pad, nPad) : null, gemeten };
}
export const GENOEG = 10;
/** Eén oefening of tip die bij het patroon past. */
export function vormTip(st) {
  if (st.n < GENOEG) return `Nog ${GENOEG - st.n} ${GENOEG - st.n === 1 ? "slag" : "slagen"} met een ingevulde vorm, dan zie je hier wat je eraan kunt doen.`;
  if (st.vorm === "slice") return st.meestPad === "buiten" ? "<b>Oefening:</b> leg iets zachts, zoals een clubhoes, een handbreedte aan de buitenkant van je bal en iets erachter. Sla 10 ballen zonder het te raken. Zo leer je minder van buitenaf te komen." : "<b>Oefening:</b> bij een slice staat het blad open ten opzichte van je pad. Laat je grip nakijken door je leraar en sla 10 ballen op halve snelheid, waarbij je het blad bewust sluit.";
  if (st.vorm === "hook") return st.meestPad === "binnen" ? "<b>Oefening:</b> leg iets zachts, zoals een clubhoes, een handbreedte aan jouw kant van de bal en iets erachter. Sla 10 ballen zonder het te raken. Zo leer je minder van binnenuit te komen." : "<b>Oefening:</b> bij een hook staat het blad dicht ten opzichte van je pad. Laat je grip nakijken door je leraar en sla 10 ballen op halve snelheid, waarbij je lang doordraait.";
  if (st.vorm === "fade" || st.vorm === "draw") return `Een ${st.vorm} is geen fout, zolang hij steeds hetzelfde is. Kies je richtpunt zo dat de bal terugkomt naar je doel.`;
  if (st.vorm === "recht") return "Je slaat deze club meestal recht. Niets aan veranderen.";
  return "Je vorm wisselt nog. Werk eerst aan steeds hetzelfde contact, bijvoorbeeld met 20 ballen op halve snelheid.";
}
export function vormOverzicht(club, st, h = hand()) {
  if (!st.n) return `<p class="uitleg">Nog geen vorm ingevuld bij deze club. Dat kan na een slag in de baan of op de <a href="#range">drivingrange</a>.</p>`;
  const max = Math.max(...Object.values(st.tel));
  return `<p>${st.vorm && st.n >= GENOEG ? `<b>${esc(club.naam)}: ${st.tel[st.vorm]} van de ${st.n} ${st.vorm === "recht" ? "recht" : `een ${st.vorm}`}</b>${st.meestPad ? `, ${st.meestPad === "recht" ? "meestal met een recht pad" : `meestal ${PADEN[st.meestPad].toLowerCase()}`}` : ""}.` : `${st.n} ${st.n === 1 ? "slag" : "slagen"} ingevuld.`}</p>
    <div class="vormstaven">${vormVolgorde(h).map((k) => `<div><i style="height:${m((st.tel[k] / max) * 60) + 2}px"></i><b>${st.tel[k]}</b><small>${VORMEN[k][0]}</small></div>`).join("")}</div>
    ${st.nPad ? `<p class="uitleg">Clubpad bij ${st.nPad} ${st.nPad === 1 ? "slag" : "slagen"}: ${st.pad.buiten} van buiten naar binnen, ${st.pad.recht} recht, ${st.pad.binnen} van binnen naar buiten. ${st.gezien === st.nPad ? "Allemaal zelf gezien." : st.gezien ? `${st.gezien} zelf gezien, de rest geschat.` : "Geschat uit start en kromming; minder zeker als je de bal niet midden op het blad raakte."}</p>` : ""}
    ${st.gemeten.length ? `<ul>${st.gemeten.map((x) => `<li>${VORMEN[x.vorm][0]}: eindigt gemiddeld ${Math.abs(x.dwars) < 3 ? "op je lijn" : `${m(Math.abs(x.dwars))} m ${x.dwars < 0 ? "links" : "rechts"}`} (${x.n} gemeten)</li>`).join("")}</ul>` : ""}
    <p>${vormTip(st)}</p>`;
}
export function vormAnalyse(baan, club) {
  if (!club) return "";
  return `<section class="blok"><h2>Vorm ${esc(club.naam)}</h2>${vormOverzicht(club, vormStat(club.id, alleSlagen(baan, rondes()), staat.range, hand()))}<p class="uitleg">Je laatste 50 slagen met een ingevulde vorm, van de baan en de drivingrange samen.</p></section>`;
}
