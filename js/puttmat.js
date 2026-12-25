// Oefeningen voor een puttmatje van 2 meter. Na elke bal tik je Raak of Mis; de score bewaart zichzelf.
import { tril } from "./gemak.js";
import { bewaarOefening, staat } from "./opslag.js";

const m = Math.round, datum = (t) => new Date(t).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
const vul = (n, x) => Array.from({ length: n }, () => x);
// soort: techniek, lengte of spel. ballen: de opdracht per bal. reeks: stopt bij de eerste misser.
export const MAT = [
  { id: "proef", soort: "spel", naam: "Raakproef", tekst: "Vijf ballen vanaf vier afstanden. Zo zie je vanaf welke afstand je begint te missen.", raak: "In de hole, of over het muntje.", ballen: [50, 100, 150, 180].flatMap((d) => vul(5, d)) },
  { id: "poort", soort: "techniek", naam: "Poortje", tekst: "Zet twee bekers een halve meter voor je bal, met een opening van ongeveer twee ballen breed. Zo leer je recht te starten.", raak: "Door het poortje zonder een beker te raken.", ballen: vul(10, 150) },
  { id: "hand", soort: "techniek", naam: "Eén hand", tekst: "Putt met alleen je onderste hand aan de putter: rechts als je rechtshandig bent. Zo voel je de putterkop beter.", raak: "In de hole, of over het muntje.", ballen: vul(10, 80) },
  { id: "ogen", soort: "techniek", naam: "Ogen dicht", tekst: "Richt gewoon, doe je ogen dicht en putt. Raad waar de bal is voordat je kijkt: links, rechts of recht.", raak: "Je had het goed geraden.", ballen: vul(10, 100) },
  { id: "lengte", soort: "lengte", naam: "Net voorbij", tekst: "Leg een muntje op de aangegeven afstand. De bal moet er voorbij rollen en vlak daarna stoppen.", raak: "Voorbij het muntje, en hooguit 30 cm verder.", ballen: [100, 150, 100, 150, 100, 150, 100, 150, 100, 150] },
  { id: "drie", soort: "lengte", naam: "Drie lengtes", tekst: "Leg muntjes op 60, 110 en 160 cm. Speel elke bal naar een ander muntje dan de vorige.", raak: "De bal stopt binnen een handbreedte van het juiste muntje.", ballen: [60, 160, 110, 60, 110, 160, 60, 160, 110, 160, 60, 110] },
  { id: "rij", soort: "spel", naam: "Op rij", tekst: "Hoeveel putts van een meter raak je achter elkaar? Eén misser en het is voorbij.", raak: "In de hole, of over het muntje.", ballen: vul(100, 100), reeks: true },
];
const vind = (id) => MAT.find((o) => o.id === id);
const lijst = (id) => (staat.tests || []).filter((t) => t.id === "mat:" + id);

/** Drie oefeningen voor vandaag: techniek, lengte en een spel. Wisselt per dag. */
export function vandaagDoen(t = Date.now()) {
  const dag = Math.floor((t - new Date(t).getTimezoneOffset() * 6e4) / 864e5), kies = (s) => { const l = MAT.filter((o) => o.soort === s); return l[dag % l.length]; };
  return ["techniek", "lengte", "spel"].map(kies);
}
/** Verwerk de tikken. uit = [true, false, ...] */
export function stand(o, uit) {
  const n = uit.filter(Boolean).length, klaar = uit.length >= o.ballen.length || (!!o.reeks && uit.includes(false));
  return { n, klaar, volgende: klaar ? null : o.ballen[uit.length] };
}
export function maakScore(o, uit, t = Date.now()) {
  const s = { id: "mat:" + o.id, n: stand(o, uit).n, t };
  if (o.id === "proef") s.per = Object.fromEntries([...new Set(o.ballen)].map((d) => [d, uit.filter((x, i) => x && o.ballen[i] === d).length]));
  return s;
}
/** Percentage raak per afstand uit de laatste vijf raakproeven. */
export function raakPer(tests) {
  const l = (tests || []).filter((t) => t.id === "mat:proef" && t.per).slice(-5);
  return { keer: l.length, per: l.length ? [50, 100, 150, 180].map((d) => ({ d, pct: m((l.reduce((s, t) => s + (t.per[d] || 0), 0) / (l.length * 5)) * 100) })) : [] };
}

export const matBezig = () => !!bezig && !bezig.score && bezig.uit.length > 0;
const vanDaag = (id) => lijst(id).some((t) => new Date(t.t).toDateString() === new Date().toDateString());
let bezig = null;                                     // { id, uit } van de oefening die loopt
export function toonMat(app) {
  const o = bezig && vind(bezig.id);
  if (o) return toonOefening(app, o);
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); const ma = new Date(t0); ma.setDate(ma.getDate() - ((ma.getDay() + 6) % 7));
  const mijn = (staat.tests || []).filter((t) => String(t.id).startsWith("mat:")), week = new Set(mijn.filter((t) => t.t >= ma.getTime()).map((t) => new Date(t.t).toDateString())).size;
  const klaar = (id) => mijn.some((t) => t.id === "mat:" + id && t.t >= t0.getTime()), r = raakPer(staat.tests);
  const kaart = (x) => { const l = lijst(x.id); return `<li><button data-oef="${x.id}"><span><b>${x.naam}${klaar(x.id) ? " ✓" : ""}</b><small>${x.reeks ? "tot je mist" : `${x.ballen.length} ballen`}${l.length ? `, record ${Math.max(...l.map((t) => t.n))}, laatst ${l.at(-1).n}` : ", nog niet gedaan"}</small></span><i>Start</i></button></li>`; };
  const nu = vandaagDoen(), rest = MAT.filter((x) => !nu.includes(x));
  app.innerHTML = `<header class="kop"><h1>Puttmatje</h1><p>Alles past op 2 meter. ${week ? `Deze week op ${week} ${week === 1 ? "dag" : "dagen"} geoefend.` : "Deze week nog niet geoefend."}</p></header>
    <section class="blok"><h2>Vandaag, ongeveer 10 minuten</h2><ul class="mat">${nu.map(kaart).join("")}</ul></section>
    <section class="blok"><h2>Andere oefeningen</h2><ul class="mat">${rest.map(kaart).join("")}</ul></section>
    <section class="blok"><h2>Raak per afstand</h2>${r.keer ? `<div>${r.per.map((x) => `<div class="staaf breed-pct"><span>${x.d} cm</span><i style="width:${x.pct}%"></i><b>${x.pct}%</b></div>`).join("")}</div><p class="uitleg">Uit je laatste ${r.keer === 1 ? "raakproef" : `${r.keer} raakproeven`}. Begin je training bij de kortste afstand waar je onder de 80% zit.</p>` : `<p class="uitleg">Doe de Raakproef, dan zie je hier hoeveel je raakt per afstand.</p>`}</section>
    <p class="uitleg">Heeft je matje geen hole, leg dan een muntje neer. Een matje is vlak en recht. Je leert er dus vooral recht starten en je lengte doseren, niet het lezen van een green.</p>
    <a class="knop" href="#puttspel">Spelletjes voor langere putts</a>`;
  app.querySelectorAll("[data-oef]").forEach((el) => { el.onclick = () => { bezig = { id: el.dataset.oef, uit: [] }; toonMat(app); scrollTo(0, 0); }; });
}
function toonOefening(app, o) {
  const doen = vandaagDoen(), over = doen.filter((x) => !vanDaag(x.id)), volgend = doen.includes(o) ? over[0] : null;
  const { uit } = bezig, s = stand(o, uit), vorig = bezig.score ? lijst(o.id).filter((t) => t.t !== bezig.score.t) : lijst(o.id), best = vorig.length ? Math.max(...vorig.map((t) => t.n)) : null;
  app.innerHTML = `<header class="kop"><h1>${o.naam}</h1><p>${o.tekst}</p></header>
    ${s.klaar ? `<section class="blok matklaar"><p><strong>${s.n}</strong>${o.reeks ? " op rij" : ` van de ${o.ballen.length}`}</p><p>${best == null ? "Je eerste score staat." : s.n > best ? `Nieuw record! Het oude was ${best}.` : s.n === best ? "Gelijk aan je record." : `Je record is ${best}.`}</p>${vorig.length ? `<p class="uitleg">Eerder: ${vorig.slice(-5).map((t) => `${t.n} (${datum(t.t)})`).join(", ")}</p>` : ""}</section>
      ${volgend ? `<button class="hoofd" id="matvolgend">Volgende: ${volgend.naam}</button>` : doen.includes(o) ? `<p class="let-op">Je hebt de oefeningen van vandaag gedaan.</p>` : ""}<button class="${volgend ? "breedknop" : "hoofd"}" id="nogeens">Nog een keer</button>`
    : `<section class="blok matbal"><p>Bal ${uit.length + 1}${o.reeks ? "" : ` van ${o.ballen.length}`}</p><strong>${s.volgende} cm</strong><p class="uitleg">Raak is: ${o.raak[0].toLowerCase() + o.raak.slice(1)}</p></section>
      <div class="matknoppen"><button data-raak="0">Mis</button><button data-raak="1" class="hoofd">Raak</button></div>`}
    <p class="matrij" aria-label="Tot nu toe ${s.n} raak">${uit.slice(-20).map((x) => `<i class="${x ? "ok" : ""}">${x ? "✓" : "×"}</i>`).join("")}</p>
    <div class="knoppen">${uit.length ? `<button id="matterug">Laatste tik terug</button>` : ""}<button id="matstop">${s.klaar ? "Andere oefening" : "Stoppen"}</button></div>`;
  app.querySelectorAll("[data-raak]").forEach((el) => { el.onclick = () => {
    uit.push(el.dataset.raak === "1"); tril(el.dataset.raak === "1" ? 40 : [25, 60, 25]);
    if (stand(o, uit).klaar) { bezig.score = maakScore(o, uit); (staat.tests ||= []).push(bezig.score); bewaarOefening(); }
    toonMat(app);
  }; });
  const $ = (q) => app.querySelector(q);
  // een verkeerde laatste tik: ook de bewaarde score weer weghalen
  if ($("#matterug")) $("#matterug").onclick = () => { if (bezig.score) { const t = bezig.score.t; (staat.testsWeg ||= []).push(t); staat.tests = staat.tests.filter((x) => x.t !== t); bezig.score = null; bewaarOefening(); } uit.pop(); toonMat(app); };
  if ($("#nogeens")) $("#nogeens").onclick = () => { bezig = { id: o.id, uit: [] }; toonMat(app); };
  if ($("#matvolgend")) $("#matvolgend").onclick = () => { bezig = { id: volgend.id, uit: [] }; toonMat(app); scrollTo(0, 0); };
  $("#matstop").onclick = () => { bezig = null; toonMat(app); scrollTo(0, 0); };
}
