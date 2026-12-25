// Voorbereiden, oefenronde, medespelers, overnemen in golf.nl en halve swings.
import { ijk } from "./slim.js";
import { afstand, binnen, puntOp } from "./geo.js";
import * as gps from "./gps.js";
import { haalWeer, besteUren } from "./winter.js";
import { speelplan } from "./cijfers.js";
import { planTekst, lessen } from "./speel.js";
import { bewaar, raak, raakInstellingen, ronde, rondes, staat } from "./opslag.js";
import { alleSlagen, baanHcp, clubProfielen, handicapSlagen, holesVan, holeStatistiek, mediaan, rondeStand, stableford } from "./reken.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const k1 = (x) => x.toFixed(1).replace(".", ","), m = Math.round;

// ---------- halve swings ----------
export const SWINGS = { vol: ["Volle swing", 1], driekwart: ["Driekwart swing", 0.8], half: ["Halve swing", 0.6] };
export const soortSwing = (s) => (s.half === true ? "half" : s.half || "vol");
/** Per wedge de meters bij een driekwart en halve swing: gemeten in de baan of op de range, anders ingevuld, anders geschat uit je volle slag. */
export function wedges(clubs, slagen, range = []) {
  return clubs.filter((c) => !c.weg && c.soort === "wedge").flatMap((c) => ["driekwart", "half"].map((sw) => {
    const l = [...slagen.filter((s) => s.club === c.id && soortSwing(s) === sw && s.afstand >= 5 && s.afstand < 150).map((s) => s.afstand), ...range.filter((x) => x.club === c.id && x.s === sw && x.m && x.r !== "mis").map((x) => x.m)].slice(-20);
    const eigen = c.swings?.[sw], bron = l.length >= 3 ? "gemeten" : eigen ? "ingevuld" : "geschat";
    return { club: c, swing: sw, n: l.length, bron, meters: bron === "gemeten" ? mediaan(l) : eigen || (c.schatting ? c.schatting * SWINGS[sw][1] : null) };
  })).filter((x) => x.meters);
}
/** Beste wedge en swing voor een korte slag, of null als een gewone chip of een volle slag beter past. */
export function wedgeKeuze(tabel, prof, d) {
  const kan = [...tabel, ...prof.filter((x) => x.club.soort === "wedge" && x.normaal).map((x) => ({ club: x.club, swing: "vol", meters: x.normaal }))], beste = kan.sort((a, b) => Math.abs(a.meters - d) - Math.abs(b.meters - d))[0];
  return beste && Math.abs(beste.meters - d) <= 12 ? beste : null;
}
export function toonWedges(app, baan) {
  const l = wedges(staat.clubs, alleSlagen(baan, rondes()), staat.range || []), clubs = staat.clubs.filter((c) => !c.weg && c.soort === "wedge");
  app.innerHTML = `<header class="kop"><h1>Halve swings</h1><p>Hoe ver komt je bal als je niet voluit slaat?</p></header><section class="blok">
    <table class="invoer"><thead><tr><th>Club<th>Vol<th>Driekwart<th>Half</tr></thead><tbody>${clubs.map((c) => `<tr><th>${esc(c.naam)}<td>${c.schatting || "–"}${["driekwart", "half"].map((sw) => { const x = l.find((y) => y.club === c && y.swing === sw) || { meters: null, bron: "onbekend" }; return `<td><input inputmode="numeric" data-c="${esc(c.id)}" data-sw="${sw}" aria-label="${esc(c.naam)}, ${SWINGS[sw][0].toLowerCase()}" value="${x.meters ? m(x.meters) : ""}" ${x.bron === "gemeten" ? "disabled" : ""}><small>${x.bron}${x.bron === "gemeten" ? ` (${x.n})` : ""}</small>`; }).join("")}</tr>`).join("")}</tbody></table>
    <p class="uitleg">Meters. Driekwart is tot je schouder, half is tot je heup. Vul in wat je weet. Na drie gemeten slagen rekent de app met je echte afstand.</p></section>
    <p class="uitleg">In de baan kies je de swing bij een vastgelegde slag. Op de drivingrange kies je hem vooraf.</p><a class="knop" href="#range">Meten op de drivingrange</a>`;
  app.querySelectorAll("[data-c]").forEach((el) => { el.onchange = () => { const c = staat.clubs.find((x) => x.id === el.dataset.c), v = Number(el.value); (c.swings ||= {})[el.dataset.sw] = v >= 3 && v < 200 ? m(v) : null; raakInstellingen(); toonWedges(app, baan); }; });
}

// ---------- alles voor je ronde ----------
export function toonVooraf(app, baan, l) {
  const lussen = /^[PAK]{1,2}$/.test(l || "") && new Set(l).size === l.length ? [...l] : ["P"], i = staat.instellingen, rs = rondes(), prof = ijk(baan, rs, clubProfielen(staat.clubs, alleSlagen(baan, rs))), st = holeStatistiek(baan, rs), les = lessen().filter((x) => x.toon);
  const bh = baanHcp(baan, i.hcp, lussen, i.tee, i.tabel || "heren"), mee = handicapSlagen(baan, lussen, bh ?? m((i.hcp * lussen.length) / 2));
  app.innerHTML = `<header class="kop"><h1>Voor je ronde</h1><p>${lussen.map((x) => baan.lussen[x]).join(" + ")}, tee ${esc(i.tee)}${bh != null ? `, ${bh} slagen mee` : ""}</p></header>
    <section class="blok" id="weer"><h2>Weer vandaag</h2><p class="uitleg">Weer ophalen…</p></section>
    ${les.length ? `<section class="blok denkaan"><h2>Denk aan je les</h2><ul>${les.map((x) => `<li>${esc(x.tekst)}</li>`).join("")}</ul></section>` : ""}
    <section class="blok"><h2>Meenemen</h2><p>Telefoon en horloge opgeladen, ballen, tees, handschoen, water en iets te eten.</p></section>
    <section class="blok"><h2>Je holes</h2><ul class="vooraf">${holesVan(baan, lussen).map((h) => { const p = speelplan(baan, h, i, prof), s = st.find((x) => x.hole === h), n = staat.notities?.[h.ref]?.tekst; return `<li><a href="#boek/${h.ref}"><i class="lus ${h.lus}">${h.nr}</i></a><div><b>${h.par + mee[h.ref]} slagen voor 2 punten</b><span>${p ? planTekst(p) : ""}</span>${s.n ? `<small>Jij gemiddeld ${k1(s.score ?? 0)}</small>` : ""}${n ? `<small class="let">${esc(n)}</small>` : ""}</div></li>`; }).join("")}</ul></section><a class="knop hoofd" href="#start">Ronde starten</a>`;
  haalWeer().then(({ d }) => {
    const vak = app.querySelector("#weer"), nu = Date.now(); if (!vak) return;
    const uren = d.hourly.time.map((t, k) => ({ t, k })).filter(({ t }) => new Date(t).toDateString() === new Date().toDateString() && new Date(t).getTime() > nu - 36e5 && new Date(t).getHours() >= 8).slice(0, 5), best = besteUren(d)[0], h = d.hourly;
    vak.innerHTML = `<h2>Weer vandaag</h2>${uren.length ? `<table><thead><tr><th>Uur<th>°C<th>Regen<th>Wind</tr></thead><tbody>${uren.map(({ t, k }) => `<tr><th>${t.slice(11, 16)}<td>${m(h.temperature_2m[k])}<td>${h.precipitation_probability[k] ?? 0}%<td>${m(h.wind_speed_10m[k])} km/u</tr>`).join("")}</tbody></table>` : ""}${best ? `<p class="uitleg">Beste moment: ${new Date(best.dag + "T12:00").toLocaleDateString("nl-NL", { weekday: "long" })} van ${best.van} tot ${best.van + 3} uur.</p>` : ""}`;
  }).catch(() => { const v = app.querySelector("#weer p"); if (v) v.textContent = "Het weer ophalen lukt nu niet."; });
}

// ---------- oefenronde ----------
/** Waar een nagespeelde slag landt: ongeveer je eigen afstand, met spreiding en af en toe een misser. */
export function nepSlag(baan, hole, van, doel, meters, toeval = Math.random) {
  const naar = afstand(van, hole.midden), wil = Math.min(meters, naar), mis = toeval() < 0.2, ver = wil * (mis ? 0.3 + toeval() * 0.3 : 0.9 + toeval() * 0.18), zij = (toeval() - 0.5) * wil * 0.22;
  return puntOp(van, naar <= meters + 15 ? hole.midden : doel, Math.max(3, ver), zij);
}
export function oefenBlok(baan, r, hole, hs) {
  if (!r.oefen) return "";
  const op = gps.nu(), opGreen = op && binnen(op.p, hole.green);
  return `<div class="oefen"><b>Oefenronde, telt niet mee</b><p>${opGreen ? "Je ligt op de green. Tik hieronder aan waar je bal ligt, kies je putts en ga naar de volgende hole." : hs.slagen.length ? "Je slag staat vast. Loop naar je bal en leg de volgende slag vast." : "Je staat op de tee. Kies een club en tik op de gele knop."}</p>${r.oefenBal ? `<button id="loop">Loop naar je bal</button>` : ""}</div>`;
}

// ---------- medespelers ----------
export function maakSpelers(baan, lijst, lussen, tee) {
  return lijst.filter((x) => x.naam.trim()).slice(0, 3).map((x) => ({ naam: x.naam.trim().slice(0, 20), hcp: x.hcp, tabel: x.tabel, mee: baanHcp(baan, x.hcp, lussen, tee, x.tabel) ?? m((x.hcp * lussen.length) / 2), scores: {} }));
}
export function spelerStand(baan, r, s) {
  const mee = handicapSlagen(baan, r.lussen, s.mee), l = holesVan(baan, r.lussen).filter((h) => s.scores[h.ref] != null);
  return { gespeeld: l.length, punten: l.reduce((t, h) => t + stableford(s.scores[h.ref] || null, h.par, mee[h.ref]), 0), slagen: l.some((h) => !s.scores[h.ref]) ? null : l.reduce((t, h) => t + s.scores[h.ref], 0), mee };
}
/** Scores van medespelers op deze hole. 0 = streep. */
export function medeBlok(baan, r, hole) {
  if (!r.mede?.length) return "";
  return `<section class="blok mede"><h2>Medespelers</h2>${r.mede.map((s, i) => { const v = s.scores[hole.ref], st = spelerStand(baan, r, s); return `<div class="teller"><span>${esc(s.naam)}<small>${st.punten} ${st.punten === 1 ? "punt" : "punten"}${v != null ? `, hier ${stableford(v || null, hole.par, st.mee[hole.ref])}` : ""}</small></span><button data-mede="${i}" data-stap="-1" aria-label="${esc(s.naam)} minder">−</button><output>${v == null ? "·" : v || "–"}</output><button data-mede="${i}" data-stap="1" aria-label="${esc(s.naam)} meer">+</button></div>`; }).join("")}<p class="uitleg">De eerste tik zet de score voor 2 punten. Lager dan 1 is een streep.</p></section>`;
}
export function koppelMede(vak, baan, r, hole) {
  vak.querySelectorAll("[data-mede]").forEach((el) => { el.onclick = () => {
    const s = r.mede[el.dataset.mede], v = s.scores[hole.ref], mee = handicapSlagen(baan, r.lussen, s.mee)[hole.ref];
    s.scores[hole.ref] = v == null ? Math.max(1, hole.par + mee) : Math.min(25, Math.max(0, v + Number(el.dataset.stap)));
    raak(r); vak.innerHTML = medeBlok(baan, r, hole); koppelMede(vak, baan, r, hole);
  }; });
}
export function medeStand(baan, r) {
  if (!r.mede?.length) return "";
  const ik = rondeStand(baan, r), l = [{ naam: "Jij", ...ik }, ...r.mede.map((s) => ({ naam: s.naam, ...spelerStand(baan, r, s) }))].sort((a, b) => b.punten - a.punten);
  return `<section class="blok"><h2>Stand</h2><div class="tabelrol"><table><thead><tr><th>Speler<th>Holes<th>Slagen<th>Punten</tr></thead><tbody>${l.map((x) => `<tr><th>${esc(x.naam)}<td>${x.gespeeld}<td>${x.slagen ?? "–"}<td><b>${x.punten}</b></tr>`).join("")}</tbody></table></div></section>`;
}

// ---------- overnemen in golf.nl ----------
export function toonOvernemen(app, baan, id) {
  const r = ronde(id); if (!r) return (location.hash = "#start");
  const s = rondeStand(baan, r), d = new Date(r.datum), gedaan = new Set(r.overgenomen || []), klaar = s.rijen.filter((x) => x.klaar), nu = klaar.find((x) => !gedaan.has(x.hole.ref));
  app.innerHTML = `<header class="kop"><h1>Overnemen in golf.nl</h1><p>${d.toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" })} om ${d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}</p></header>
    <section class="blok"><p>${r.lussen.map((x) => baan.lussen[x]).join(" + ")}, tee <b>${esc(r.tee)}</b>, ${r.baanhcp} slagen mee.</p><p class="uitleg">Tik op een hole als je hem hebt ingevuld. De eerstvolgende is geel.</p></section>
    <ol class="over">${klaar.map((x) => `<li><button data-ref="${x.hole.ref}" aria-pressed="${gedaan.has(x.hole.ref)}" class="${x === nu ? "nu" : ""}"><i class="lus ${x.hole.lus}">${x.hole.nr}</i><span>par ${x.hole.par}</span><b>${x.score ?? "streep"}</b></button></li>`).join("")}</ol>
    <p class="cijfers"><span><strong>${s.slagen ?? "–"}</strong>slagen</span><span><strong>${s.punten}</strong>punten</span></p><p class="uitleg">Controleer of golf.nl op hetzelfde aantal punten uitkomt.</p><a class="knop" href="#kaart/${r.id}">Scorekaart</a>`;
  app.querySelectorAll("[data-ref]").forEach((el) => { el.onclick = () => { const q = el.dataset.ref; gedaan.has(q) ? gedaan.delete(q) : gedaan.add(q); r.overgenomen = [...gedaan]; raak(r); const y = scrollY; toonOvernemen(app, baan, id); scrollTo(0, y); }; });
}
