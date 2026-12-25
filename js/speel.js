// Schermen voor in de baan: richtscore, snelle invoer, regelhulp en lesnotities.
import { ijk } from "./slim.js";
import { matchplay, matchTekst, richtscore, speelplan } from "./cijfers.js";
import { koppelMede, medeBlok } from "./ronde-extra.js";
import { bewaar, raak, raakLes, ronde, rondes, staat } from "./opslag.js";
import { alleSlagen, clubProfielen, handicapSlagen, holesVan, rondeStand, slagenOpHole, stableford, strokeIndex } from "./reken.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const k1 = (x) => x.toFixed(1).replace(".", ",");
export const planTekst = (p) => p.stappen.map((s) => (s.half ? `kort slagje ${esc(s.club.naam)}` : esc(s.club.naam))).join(", ");

/** Bovenaan elke hole: waar je op mikt, wat je normaal slaat en hoe je ervoor staat. */
export function richtBlok(baan, r, hole) {
  const alle = rondes(), q = richtscore(baan, r, hole, alle), m = matchplay(baan, r, alle), t = m.rijen.find((x) => x.hole === hole);
  const plan = speelplan(baan, hole, { ...staat.instellingen, tee: r.tee }, ijk(baan, alle, clubProfielen(staat.clubs, alleSlagen(baan, alle))));
  return `<div class="richt"><p><strong>${q.twee}</strong> slagen is 2 punten. ${q.n ? `Jij slaat hier gemiddeld <b>${k1(q.gem)}</b> (${q.n} ${q.n === 1 ? "ronde" : "rondes"}).` : "Je speelt deze hole voor het eerst."}</p>
    <details><summary>Plan en matchplay</summary>${plan ? `<p><b>Plan van tevoren:</b> ${planTekst(plan)}, dan twee putts.</p>` : ""}<p><b>Tegen je gemiddelde:</b> ${m.gespeeld ? `je staat ${matchTekst(m)} na ${m.gespeeld} ${m.gespeeld === 1 ? "hole" : "holes"}.` : "je begint gelijk."} Deze hole win je met ${t.tegen - 1} of minder.</p></details></div>`;
}

// ---------- snelle invoer ----------
export function toonSnel(app, baan, id, ref, klaarmee) {
  const r = ronde(id), holes = holesVan(baan, r.lussen), nr = holes.findIndex((h) => h.ref === ref), hole = holes[nr];
  const hs = (r.holes[ref] ||= { slagen: [], putts: null, green: null, vlag: null, score: null, streep: false, klaar: false });
  const krijgt = handicapSlagen(baan, r.lussen, r.baanhcp)[ref], pijl = (h, t, naam) => `<a class="pijl" ${h ? `href="#ronde/${id}/${h.ref}"` : 'aria-disabled="true"'} aria-label="${naam}">${t}</a>`;
  const teken = () => {
    const ingevuld = hs.klaar || hs.score != null || hs.streep || hs.slagen.length > 0, score = ingevuld && !hs.streep ? slagenOpHole(hs) : null, van = Math.max(1, hole.par - 1), s = rondeStand(baan, r);
    const fout = score != null && hs.putts != null && hs.putts >= score;
    app.innerHTML = `<header class="holekop ${hole.lus}">${pijl(holes[nr - 1], "‹", "Vorige hole")}<div><h1>${baan.lussen[hole.lus]} ${hole.nr}</h1><p>Par ${hole.par}, ${hole.lengte[r.tee]} m, SI ${strokeIndex(hole, r.lussen)}, ${krijgt === 1 ? "1 slag" : krijgt + " slagen"} mee</p></div>${pijl(holes[nr + 1], "›", "Volgende hole")}</header>
      <div class="smal">${staat.notities?.[ref]?.tekst ? `<p class="notitie">${esc(staat.notities[ref].tekst)}</p>` : ""}${richtBlok(baan, r, hole)}
      <section class="blok"><h2>Je score</h2><div class="cijferkeus">${Array.from({ length: 8 }, (_, i) => van + i).map((x) => `<button data-score="${x}" aria-pressed="${score === x}"><b>${x}</b><small>${stableford(x, hole.par, krijgt)} pt</small></button>`).join("")}</div>
        <div class="knoppen"><button data-streep aria-pressed="${hs.streep}">Streep</button>${score != null ? `<button data-meer aria-label="Eén slag meer dan ${score}">+1 slag</button>` : ""}</div>${score != null && score >= van + 8 ? `<p>Score: <b>${score}</b></p>` : ""}</section>
      <section class="blok"><h2>Putts</h2><div class="cijferkeus vijf">${[0, 1, 2, 3, 4].map((x) => `<button data-putts="${x}" aria-pressed="${hs.putts === x}"><b>${x}</b></button>`).join("")}</div><p class="uitleg">Mag je leeg laten.</p></section>
      <div id="mede">${medeBlok(baan, r, hole)}</div>
      ${fout ? `<p class="fout" role="alert">Je kunt niet ${hs.putts} putts hebben bij ${score} ${score === 1 ? "slag" : "slagen"}.</p>` : ""}
      <button class="hoofd" id="klaar" ${ingevuld && !fout ? "" : "disabled"}>${ingevuld ? (hs.streep ? "Streep" : `${stableford(score, hole.par, krijgt)} punten`) + (nr < holes.length - 1 ? ", volgende hole" : ", naar de scorekaart") : "Kies je score"}</button>
      <p class="uitleg midden">${s.punten} punten na ${s.gespeeld} ${s.gespeeld === 1 ? "hole" : "holes"}</p>
      <div class="knoppen"><button id="uitgebreid">Slagen vastleggen</button><a class="knop" href="#regels/${id}/${ref}">Regelhulp</a><a class="knop" href="#kaart/${id}">Scorekaart</a></div></div>`;
    const op = (q, f) => app.querySelectorAll(q).forEach((el) => { el.onclick = () => { f(el); raak(r); const y = scrollY; teken(); scrollTo(0, y); }; });
    op("[data-score]", (el) => { hs.score = Number(el.dataset.score); hs.streep = false; });
    op("[data-meer]", () => { hs.score = Math.min(25, score + 1); });
    op("[data-streep]", () => { hs.streep = !hs.streep; });
    op("[data-putts]", (el) => { const n = Number(el.dataset.putts); hs.putts = hs.putts === n ? null : n; });
    koppelMede(app.querySelector("#mede"), baan, r, hole);
    app.querySelector("#klaar").onclick = () => { hs.klaar = true; raak(r); klaarmee(); location.hash = nr < holes.length - 1 ? `#ronde/${id}/${holes[nr + 1].ref}` : `#kaart/${id}`; };
    app.querySelector("#uitgebreid").onclick = () => { r.snel = false; raak(r); location.hash === `#ronde/${id}/${ref}` ? dispatchEvent(new HashChangeEvent("hashchange")) : (location.hash = `#ronde/${id}/${ref}`); };
  };
  teken();
}

// ---------- regelhulp ----------
// Kort samengevat uit de R&A Rules of Golf (regels 6, 14, 16 t/m 19), nagelezen op 24 december 2026.
const TERUG = "Terug naar de plek van je vorige slag.", LIJN = (p) => `Naar achteren op de lijn: houd ${p} tussen jou en de hole en ga zo ver terug als je wilt. Drop binnen één stoklengte van het punt dat je kiest, niet dichter bij de hole dan ${p}.`;
export const REGELS = [
  { id: "rood", naam: "Water met rode paaltjes", kop: "Rode hindernis", straf: 1, tekst: "Je mag de bal ook gewoon spelen zoals hij ligt, zonder straf. Anders kies je één van deze drie, met 1 strafslag:", opties: ["Opzij: drop binnen twee stoklengtes van het punt waar je bal het laatst de rand van de hindernis kruiste, niet dichter bij de hole.", LIJN("dat kruispunt"), TERUG], let: "Dit mag alleen als je zeker weet, of bijna zeker, dat je bal in de hindernis ligt. Anders is het een verloren bal." },
  { id: "geel", naam: "Water met gele paaltjes", kop: "Gele hindernis", straf: 1, tekst: "Spelen zoals hij ligt mag zonder straf. Anders kies je één van deze twee, met 1 strafslag:", opties: [LIJN("het punt waar je bal het laatst de rand kruiste"), TERUG], let: "Opzij droppen mag hier niet. Dat kan alleen bij rood." },
  { id: "ob", naam: "Buiten de baan", kop: "Buiten de baan (witte paaltjes)", straf: 1, tekst: "1 strafslag, en je speelt opnieuw vanaf de plek van je vorige slag.", opties: ["Een bal is pas buiten de baan als hij helemaal over de grens ligt. Raakt hij de grens nog, dan mag je hem spelen."], let: "Sommige banen hebben een plaatselijke regel: droppen bij de fairway met 2 strafslagen. Dat mag alleen als het op de scorekaart of het clubbord staat. Vraag het na bij De Batouwe.", extra: 2 },
  { id: "kwijt", naam: "Bal kwijt", kop: "Verloren bal", straf: 1, tekst: "Je mag 3 minuten zoeken. Niet gevonden? Dan 1 strafslag, en opnieuw vanaf de plek van je vorige slag.", opties: ["Twijfel je meteen al? Sla dan eerst een provisionele bal. Zeg hardop dat hij provisioneel is, vóór je slaat.", "Vind je je eerste bal binnen 3 minuten in de baan, dan speel je die verder zonder straf."], let: "In Stableford mag je ook oprapen en een streep noteren. Dat is vaak het snelst.", extra: 2 },
  { id: "vast", naam: "Onspeelbaar", kop: "Onspeelbare bal", straf: 1, tekst: "Jij bepaalt zelf of je bal onspeelbaar is, overal behalve in een hindernis. Kies één van deze drie, met 1 strafslag:", opties: ["Opzij: drop binnen twee stoklengtes van je bal, niet dichter bij de hole.", LIJN("je bal"), TERUG], let: "Kijk eerst of je na het droppen echt vrij ligt. Lig je weer slecht, dan kost het nog een strafslag." },
  { id: "bunker", naam: "Vast in de bunker", kop: "Onspeelbaar in een bunker", straf: 1, tekst: "Met 1 strafslag kies je één van deze:", opties: ["Opzij binnen twee stoklengtes, maar wel in de bunker.", "Naar achteren op de lijn, ook in de bunker.", TERUG, "Met 2 strafslagen: naar achteren op de lijn, buiten de bunker."], let: "Raak het zand niet aan met je club vlak voor of achter de bal, of bij je oefenswing. Dat kost 2 strafslagen.", extra: 2 },
  { id: "gratis", naam: "Pad, sproeier, plas of GUR", kop: "Gratis ontwijken", straf: 0, tekst: "Geen straf. Dit geldt als je bal, je stand of je swing last heeft van een verhard pad, een sproeikop, een plas, een dierenhol of grond in bewerking.", opties: ["Zoek het dichtstbijzijnde punt waar je er helemaal geen last meer van hebt, niet dichter bij de hole.", "Drop binnen één stoklengte van dat punt, niet dichter bij de hole.", "Op de green plaats je de bal op dat punt."], let: "Dit geldt niet als je bal in een hindernis ligt. Paaltjes die buiten de baan aangeven, moet je laten staan en geven geen gratis ontwijking." },
  { id: "pluk", naam: "Bal in eigen gat", kop: "Ingebedde bal", straf: 0, tekst: "Zit je bal vast in het gat dat hij zelf bij het landen maakte, dan mag je hem gratis oprapen en schoonmaken.", opties: ["Drop binnen één stoklengte van de plek vlak achter de bal, niet dichter bij de hole."], let: "Dit geldt op de fairway en in de rough, niet in een bunker of hindernis." },
  { id: "fout", naam: "Verkeerde bal", kop: "Verkeerde bal gespeeld", straf: 2, tekst: "2 strafslagen. De slagen met de verkeerde bal tellen niet mee.", opties: ["Zoek je eigen bal en speel daarmee verder.", "Is je eigen bal kwijt, dan volg je de regel voor een verloren bal."], let: "Zet een eigen teken op je bal, dan voorkom je dit." },
];
export function toonRegels(app, baan, id, ref) {
  const r = ronde(id), hs = r?.holes[ref], open = !!hs && !r.snel && hs.slagen.length > 0;
  const boek = (n) => `<button data-straf="${n}">${n === 1 ? "1 strafslag" : `${n} strafslagen`} noteren</button>`;
  app.innerHTML = `<header class="kop"><h1>Regelhulp</h1><p>Wat is er met je bal? Werkt ook zonder internet.</p></header>${r && ref ? `<p><a class="knop" href="#ronde/${id}/${ref}">Terug naar je hole</a></p>` : ""}
    <div class="regelkeus">${REGELS.map((x) => `<a class="knop" href="#regels" data-naar="${x.id}">${x.naam}</a>`).join("")}</div>
    ${REGELS.map((x) => `<section class="blok regel" id="r-${x.id}" tabindex="-1"><h2>${x.kop}<em class="${x.straf ? "" : "gratis"}">${x.straf ? `${x.straf} straf` : "gratis"}</em></h2><p>${x.tekst}</p>${x.opties.length > 1 ? `<ol>${x.opties.map((o) => `<li>${o}</li>`).join("")}</ol>` : `<p>${x.opties[0]}</p>`}<p class="let-op">${x.let}</p>${open && x.straf ? `<div class="knoppen">${boek(x.straf)}${x.extra ? boek(x.extra) : ""}</div>` : ""}</section>`).join("")}
    <section class="blok"><h2>Zo drop je</h2><p>Laat de bal recht naar beneden vallen vanaf kniehoogte. Hij moet in het vak landen en er blijven liggen. Rolt hij eruit, dan drop je nog een keer. Lukt het dan weer niet, plaats de bal waar hij de tweede keer de grond raakte.</p><p>Een stoklengte meet je met je langste club, behalve je putter. Bij jou is dat je driver.</p></section>
    ${r?.snel ? `<p class="uitleg">Je speelt met snelle invoer: tel strafslagen zelf op bij je score.</p>` : ""}<p class="uitleg">Samenvatting van de regels van de <a href="https://www.randa.org/en/rog/the-rules-of-golf">R&amp;A</a>. Bij een wedstrijd beslist de commissie.</p>`;
  app.querySelectorAll("[data-naar]").forEach((el) => { el.onclick = (e) => { e.preventDefault(); const d = app.querySelector(`#r-${el.dataset.naar}`); d.scrollIntoView(); d.focus({ preventScroll: true }); }; });
  app.querySelectorAll("[data-straf]").forEach((el) => { el.onclick = () => { straf(hs, Number(el.dataset.straf)); raak(r); location.hash = `#ronde/${id}/${ref}`; }; });
}
export function straf(hs, n) {   // hoort bij de laatste slag; een zelf ingevulde score gaat mee omhoog
  const s = hs.slagen.at(-1); s.straf = (s.straf || 0) + n;
  if (hs.score != null) hs.score += n;
}

// ---------- lesnotities ----------
const datum = (t) => new Date(t).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });
export const lessen = () => (staat.lessen || []).filter((l) => !l.weg).sort((a, b) => b.t - a.t);
export const lesBlok = () => { const l = lessen().filter((x) => x.toon); return l.length ? `<section class="blok denkaan"><h2>Denk aan je les</h2><ul>${l.map((x) => `<li>${esc(x.tekst)}</li>`).join("")}</ul><a href="#lessen">Lesnotities aanpassen</a></section>` : ""; };
export function toonLessen(app) {
  const l = lessen();
  app.innerHTML = `<header class="kop"><h1>Lesnotities</h1><p>Wat zei je golfleraar? Vink aan wat je voor je ronde wilt zien.</p></header>
    <section class="blok"><h2>Nieuwe notitie</h2><textarea id="tekst" rows="3" aria-label="Nieuwe lesnotitie" placeholder="Bijvoorbeeld: gewicht op je voorste voet bij het chippen"></textarea><button class="hoofd" id="op">Bewaren</button></section>
    ${l.length ? `<section class="blok"><h2>Eerder opgeschreven</h2><ul class="lessen">${l.map((x) => `<li><small>${datum(x.t)}</small><textarea rows="2" data-tekst="${x.t}" aria-label="Notitie van ${datum(x.t)}">${esc(x.tekst)}</textarea><div><label class="vink"><input type="checkbox" data-toon="${x.t}" ${x.toon ? "checked" : ""}> Toon voor mijn ronde</label><button class="rood" data-weg="${x.t}">Verwijderen</button></div></li>`).join("")}</ul></section>` : ""}`;
  const les = (t) => staat.lessen.find((x) => x.t === Number(t));
  app.querySelector("#op").onclick = () => { const v = app.querySelector("#tekst"), tekst = v.value.trim(); if (!tekst) return v.focus(); const t = Date.now(); (staat.lessen ||= []).push({ t, tekst, toon: true, gewijzigd: t }); bewaar(); toonLessen(app); };
  app.querySelectorAll("[data-tekst]").forEach((el) => { el.onchange = () => { const x = les(el.dataset.tekst), v = el.value.trim(); if (v) { x.tekst = v; raakLes(x); } else el.value = x.tekst; }; });
  app.querySelectorAll("[data-toon]").forEach((el) => { el.onchange = () => { const x = les(el.dataset.toon); x.toon = el.checked; raakLes(x); }; });
  app.querySelectorAll("[data-weg]").forEach((el) => { el.onclick = () => { const x = les(el.dataset.weg); x.weg = true; raakLes(x); toonLessen(app); }; });
}
