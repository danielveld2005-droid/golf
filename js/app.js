import { afstand, greenAfstanden } from "./geo.js";
import * as gps from "./gps.js";
import { greenSvg, holeSvg, tikPunt } from "./kaart.js";
import { bewaar, neemOver, oefening, raak, raakInstellingen, ronde, rondes, staat, voegSamen, zetOefening } from "./opslag.js";
import { alleSlagen, baanHcp, clubAdvies, clubProfielen, handicapSlagen, holesVan, liggingVan, LIGGING, richtpunt, rondeStand, slagDetails, slagenOpHole, stableford, strokeIndex } from "./reken.js";
import { toonAnalyse } from "./analyse.js";
import { toonBoek } from "./boek.js";
import { neemLogboek } from "./horloge.js";
import { toonHulp } from "./hulp.js";
import { koppelMede, maakSpelers, medeBlok, medeStand, nepSlag, oefenBlok, soortSwing, SWINGS, toonOvernemen, toonVooraf, toonWedges, wedgeKeuze, wedges } from "./ronde-extra.js";
import { teDoen, toonNalopen, toonOud, toonRange, toonVerslag } from "./extra.js";
import { heeftFilm, toonFilm, toonPutt, toonWeer, toonWinter } from "./winter.js";
import { kiesClub, matchplay, matchTekst, resultaat } from "./cijfers.js";
import { lesBlok, richtBlok, toonLessen, toonRegels, toonSnel } from "./speel.js";
import { toonAls, toonPlannen, toonPrestaties, toonSeizoen, toonVerloop } from "./terugblik.js";
import { kandidaten, magAdvies, raadBlok, toonControle, vraagRaad } from "./raad.js";
import { ijk } from "./slim.js";
import { haalWind, speeltAls, windRuw, windTekst } from "./wind.js";
import { rondeWakker, schermAan, tril, volgPlek, volgVersie, zetRondeWakker } from "./gemak.js";
import { matBezig, toonMat, vandaagDoen } from "./puttmat.js";
import { koppelVorm, PADEN, schatPad, STARTS, VORMEN, vormKnoppen, vormLijsten } from "./vorm.js";
import * as sync from "./sync.js";

const app = document.getElementById("app");
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const datum = (d) => new Date(d).toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "long" });
const m = (x) => Math.round(x);
let baan, meldTimer, ruimOp = () => {};

function meld(tekst, knop) {
  const el = document.getElementById("melding");
  el.innerHTML = `<span>${esc(tekst)}</span>${knop ? `<button>${esc(knop[0])}</button>` : ""}`;
  el.className = "zichtbaar";
  if (knop) el.querySelector("button").onclick = () => { el.className = ""; knop[1](); };
  clearTimeout(meldTimer);
  meldTimer = setTimeout(() => { el.className = ""; }, knop ? 5000 : 3500);
}
const klik = (sel, f) => app.querySelectorAll(sel).forEach((el) => el.addEventListener("click", (e) => f(el, e)));
const lusNaam = (l) => l.map((x) => baan.lussen[x]).join(" + ");
const lusTeken = (l) => l.map((x) => `<i class="lus ${x}">${baan.lussen[x][0]}</i>`).join("");
const zon = (aan) => { document.body.classList.toggle("zon", aan); aan ? localStorage.setItem("golf-zon", "1") : localStorage.removeItem("golf-zon"); };
if (localStorage.getItem("golf-zon")) zon(true);
document.addEventListener("click", (e) => { if (e.target.closest?.("[data-zon]")) zon(!document.body.classList.contains("zon")); });
const autoSync = () => { if (sync.heeftToken() && navigator.onLine) sync.synchroniseer(baan).catch(() => {}); };

// ---------- start ----------
const keuze = { lussen: null, mede: null, telt: true };
const rondeLijst = (l) => `<ul class="rondes">${l.map((r) => { const s = rondeStand(baan, r); return `<li><a href="#kaart/${r.id}">${lusTeken(r.lussen)}<span><b>${datum(r.datum)}</b><small>${lusNaam(r.lussen)}, ${s.gespeeld} holes</small></span><strong>${s.punten}<small> pt</small></strong></a></li>`; }).join("")}</ul>`;
function toonRondes() {
  const l = rondes(), jaren = [...new Set(l.map((r) => r.datum.slice(0, 4)))];
  app.innerHTML = `<header class="kop"><h1>Alle rondes</h1><p>${l.length} ${l.length === 1 ? "ronde" : "rondes"}</p></header>${jaren.map((j) => `<section class="blok"><h2>${j}</h2>${rondeLijst(l.filter((r) => r.datum.startsWith(j)))}</section>`).join("")}<a class="knop" href="#oud">Oude kaart invoeren</a>`;
}
function toonOefenen() {
  const dag = new Date().toDateString(), gedaan = (x) => (staat.tests || []).some((t) => t.id === "mat:" + x.id && new Date(t.t).toDateString() === dag), doen = vandaagDoen(), w = staat.instellingen.winter;
  const kaart = (href, naam, tekst) => `<li><a href="#${href}"><b>${naam}</b><small>${tekst}</small></a></li>`, ballen = (staat.range || []).filter((x) => new Date(x.t).toDateString() === dag).length;
  app.innerHTML = `<header class="kop"><h1>Oefenen</h1></header>
    <section class="blok"><h2>Thuis</h2><ul class="oefenlijst">${kaart("puttmat", "Puttmatje", `Vandaag: ${doen.map((x) => x.naam + (gedaan(x) ? " ✓" : "")).join(", ")}`)}${kaart("puttspel", "Puttspel", "Spelletjes voor langere putts")}${kaart("winter", "Winterplan", w ? `Loopt tot ${new Date(w.eind).toLocaleDateString("nl-NL", { day: "numeric", month: "long" })}` : "Elke week drie korte trainingen")}</ul></section>
    <section class="blok"><h2>Op de club</h2><ul class="oefenlijst">${kaart("range", "Drivingrange", ballen ? `Vandaag ${ballen} ${ballen === 1 ? "bal" : "ballen"}` : "Afstand, vorm en clubpad per club")}${kaart("wedges", "Halve swings", "Hoe ver je wedges komen")}${kaart("lessen", "Lesnotities", "Wat je leraar zei")}</ul></section>`;
}
function toonStart() {
  // zelfde lussen als je vorige ronde
  keuze.lussen ||= [...(rondes()[0]?.lussen || ["P", "A"])];
  const i = staat.instellingen, bezig = rondes().find((r) => !r.af), bh = i.tabel && keuze.lussen.length ? baanHcp(baan, i.hcp, keuze.lussen, i.tee, i.tabel) : null;
  app.innerHTML = `<header class="kop"><h1>De Batouwe</h1><p>Handicap ${String(i.hcp).replace(".", ",")}</p></header>
    ${bezig ? `<a class="verder" href="#ronde/${bezig.id}"><b>Verder met je ronde</b><span>${lusNaam(bezig.lussen)}, ${rondeStand(baan, bezig).gespeeld} holes gespeeld</span></a>` : ""}
    ${lesBlok()}<section class="blok"><h2>Nieuwe ronde</h2>
      <p class="uitleg">Kies één of twee lussen, in de volgorde waarin je speelt.</p>
      <div class="lussen">${["P", "A", "K"].map((l) => { const n = keuze.lussen.indexOf(l); return `<button class="luskeuze ${l}" data-lus="${l}" aria-pressed="${n >= 0}"><b>${baan.lussen[l]}</b><span>${n >= 0 ? (n ? "holes 10 t/m 18" : "holes 1 t/m 9") : "&nbsp;"}</span></button>`; }).join("")}</div>
      <div class="veld"><label for="tee">Tee</label><select id="tee">${baan.tees.map((t) => `<option ${t === i.tee ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="veld"><label for="tabel">Handicaptabel</label><select id="tabel"><option value="" ${i.tabel ? "" : "selected"} disabled>Kies je tabel</option>${["heren", "dames"].map((t) => `<option ${t === i.tabel ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      ${i.tabel && keuze.lussen.length && bh == null ? `<p class="fout">Voor tee ${i.tee} heeft de club geen tabel voor ${i.tabel}. Kies een andere tee.</p>` : ""}
      <label class="vink"><input type="checkbox" id="snel" ${i.snel ? "checked" : ""}> Snelle invoer: alleen score en putts</label>
      <label class="vink"><input type="checkbox" id="telt" ${keuze.telt ? "checked" : ""}> Deze ronde telt voor je handicap</label><p class="uitleg">Dan krijg je wel afstanden, maar geen clubadvies: dat mag niet van de golfregels.</p>
      <details class="medekeuze" ${keuze.mede ? "open" : ""}><summary>Medespelers bijhouden</summary>${[0, 1, 2].map((n) => { const x = keuze.mede?.[n] || i.mede?.[n] || {}; return `<div class="speler"><input data-mn="${n}" aria-label="Naam speler ${n + 1}" placeholder="Naam" maxlength="20" value="${esc(keuze.mede ? x.naam : "")}"><input data-mh="${n}" inputmode="decimal" aria-label="Handicap speler ${n + 1}" placeholder="Hcp" value="${keuze.mede && x.hcp != null ? String(x.hcp).replace(".", ",") : ""}"><select data-mt="${n}" aria-label="Tabel speler ${n + 1}">${["heren", "dames"].map((t) => `<option ${t === (x.tabel || "heren") ? "selected" : ""}>${t}</option>`).join("")}</select></div>`; }).join("")}${i.mede?.length ? `<button id="vorigemede">Zelfde als vorige keer: ${esc(i.mede.map((x) => x.naam).join(", "))}</button>` : ""}<p class="uitleg">Hun namen en scores staan bij je ronde, ook als je synchroniseert.</p></details>
      <button class="hoofd" id="begin" ${bh == null ? "disabled" : ""}>${bh == null ? "Kies lus en handicaptabel" : `Start ronde met ${bh} slagen mee`}</button>
    </section>
    <section class="blok"><h2>Gespeelde rondes</h2>${rondes().length ? `${rondeLijst(rondes().slice(0, 3))}` : `<p class="uitleg">Nog geen rondes. Je eerste ronde vult hier vanzelf de lijst.</p>`}<div class="knoppen">${rondes().length > 3 ? `<a class="knop" href="#rondes">Alle ${rondes().length} rondes</a>` : ""}<a class="knop" href="#oud">Oude kaart invoeren</a></div></section>
    <section class="blok"><h2>Voorbereiden</h2><div class="knoppen"><a class="knop" href="#vooraf/${keuze.lussen.join("")}">Voor je ronde</a><button id="oefen">Oefenronde</button><a class="knop" href="#plannen">Moeilijkste holes</a><a class="knop" href="#regels">Regelhulp</a><a class="knop" href="#weer">Speelweer</a></div></section>
    <section class="blok"><h2>Baanboekje</h2><p class="uitleg">Bereid een hole voor: hindernissen, je plan en je eigen notities.</p>${["P", "A", "K"].map((l) => `<div class="boekrij"><span>${baan.lussen[l]}</span>${Array.from({ length: 9 }, (_, n) => `<a href="#boek/${l}${n + 1}"><i class="lus ${l}">${n + 1}</i></a>`).join("")}</div>`).join("")}</section>`;
  klik("[data-lus]", (el) => {
    const l = el.dataset.lus, k = keuze.lussen;
    if (k.includes(l)) k.splice(k.indexOf(l), 1); else { if (k.length === 2) k.pop(); k.push(l); }
    toonStart();
  });
  app.querySelector("#tee").onchange = (e) => { i.tee = e.target.value; raakInstellingen(); toonStart(); };
  app.querySelector("#tabel").onchange = (e) => { i.tabel = e.target.value; raakInstellingen(); toonStart(); };
  app.querySelector("#snel").onchange = (e) => { i.snel = e.target.checked; raakInstellingen(); };
  app.querySelector("#telt").onchange = (e) => { keuze.telt = e.target.checked; };
  const leesMede = () => { keuze.mede = [0, 1, 2].map((n) => { const h = Number(app.querySelector(`[data-mh="${n}"]`).value.replace(",", ".")); return { naam: app.querySelector(`[data-mn="${n}"]`).value, hcp: app.querySelector(`[data-mh="${n}"]`).value.trim() && h >= -10 && h <= 54 ? h : 54, tabel: app.querySelector(`[data-mt="${n}"]`).value }; }); if (!keuze.mede.some((x) => x.naam.trim())) keuze.mede = null; };
  app.querySelectorAll("[data-mn],[data-mh],[data-mt]").forEach((el) => { el.addEventListener("change", leesMede); });
  app.querySelector("#vorigemede")?.addEventListener("click", () => { keuze.mede = i.mede.map((x) => ({ ...x })); toonStart(); });
  app.querySelector("#oefen").onclick = () => {
    const l = [keuze.lussen[0] || "P"], r = { id: Date.now(), datum: new Date().toISOString(), lussen: l, tee: "geel", tabel: "heren", hcp: i.hcp, baanhcp: baanHcp(baan, i.hcp, l, "geel", "heren"), holes: {}, af: false, oefen: true };
    zetOefening(r); location.hash = `#ronde/${r.id}/${l[0]}1`;
  };
  app.querySelector("#begin").onclick = () => {
    leesMede(); const mede = keuze.mede ? maakSpelers(baan, keuze.mede, keuze.lussen, i.tee) : [];
    if (mede.length) { i.mede = mede.map(({ naam, hcp, tabel }) => ({ naam, hcp, tabel })); raakInstellingen(); } keuze.mede = null;
    const r = { id: Date.now(), datum: new Date().toISOString(), lussen: [...keuze.lussen], tee: i.tee, tabel: i.tabel, hcp: i.hcp, baanhcp: bh, holes: {}, af: false, telt: keuze.telt, ...(i.snel ? { snel: true } : {}), ...(mede.length ? { mede } : {}) };
    staat.rondes.push(r); raak(r); keuze.lussen = null; keuze.telt = true;
    navigator.storage?.persist?.();
    location.hash = `#ronde/${r.id}/${r.lussen[0]}1`;
  };
}

// ---------- hole spelen ----------
function toonHole(id, ref) {
  const r = ronde(id);
  if (!r) return (location.hash = "#start");
  const holes = holesVan(baan, r.lussen);
  ref ||= (holes.find((h) => !r.holes[h.ref]?.klaar) || holes.at(-1)).ref;
  const nr = holes.findIndex((h) => h.ref === ref), hole = holes[nr];
  if (!hole) return (location.hash = `#ronde/${id}`);
  if (r.snel) return toonSnel(app, baan, r.id, ref, autoSync);
  const hs = (r.holes[ref] ||= { slagen: [], putts: null, green: null, vlag: null, score: null, streep: false, klaar: false });
  const krijgt = handicapSlagen(baan, r.lussen, r.baanhcp)[ref];
  const clubs = staat.clubs.filter((c) => !c.weg && c.soort !== "putter");
  const profielen = ijk(baan, rondes(), clubProfielen(staat.clubs, alleSlagen(baan, rondes()))), mag = magAdvies(r);
  let gekozen = null, doel = null, modus = "doel", bezig = false, open = null, greenModus = "bal";

  app.innerHTML = `<header class="holekop ${hole.lus}">
      <a class="pijl" ${nr ? `href="#ronde/${id}/${holes[nr - 1].ref}"` : 'aria-disabled="true"'} aria-label="Vorige hole">‹</a>
      <div><h1>${baan.lussen[hole.lus]} ${hole.nr}</h1><p>Par ${hole.par}, ${hole.lengte[r.tee]} m, SI ${strokeIndex(hole, r.lussen)}, ${krijgt === 1 ? "1 slag" : krijgt + " slagen"} mee</p></div>
      <a class="pijl" ${nr < holes.length - 1 ? `href="#ronde/${id}/${holes[nr + 1].ref}"` : 'aria-disabled="true"'} aria-label="Volgende hole">›</a></header>
    <div class="speel"><div class="links"><div id="oefenvak"></div><div id="richt"></div><div id="meters"></div><div id="raad"></div>${staat.notities?.[ref]?.tekst ? `<p class="notitie">${esc(staat.notities[ref].tekst)}</p>` : ""}<div id="kaart"></div>
      <div class="wissel" role="group" aria-label="Tikken op de kaart"><button data-modus="doel" aria-pressed="true">Tik = richtpunt</button><button data-modus="slag" aria-pressed="false">Tik = vergeten slag</button></div></div>
    <div class="rechts"><div id="clubs" class="clubs" role="group" aria-label="Club"></div>
      <button class="hoofd groot" id="slag"></button><div id="vorm"></div><div id="slagen"></div>
      <section class="blok" id="greenblok"></section><div id="mede"></div>
      <div class="knoppen"><a class="knop" href="#regels/${r.id}/${ref}">Regelhulp</a><button id="naarsnel">Snelle invoer</button><button data-zon>Zonstand</button>${r.oefen ? "" : `<button id="wedstrijd">Wedstrijdstand ${mag ? "aanzetten" : "uitzetten"}</button>`}<a class="knop" href="#kaart/${id}">Scorekaart</a><a class="knop" href="#start">Naar begin</a></div></div></div>`;
  const $ = (s) => app.querySelector(s);
  if ($("#wedstrijd")) $("#wedstrijd").onclick = () => { r.telt = mag; raak(r); toon(); meld(mag ? "Wedstrijdstand aan: alleen afstanden" : "Advies aan. Laat deze ronde niet meetellen voor je handicap."); };
  $("#richt").innerHTML = richtBlok(baan, r, hole);
  $("#mede").innerHTML = medeBlok(baan, r, hole); koppelMede($("#mede"), baan, r, hole);
  if (r.oefen) { if (!hs.slagen.length) r.oefenBal = null; gps.doeAlsof(hs.slagen.at(-1)?.p || hole.lijn[0]); } else gps.doeAlsof(null);
  $("#naarsnel").onclick = () => { r.snel = true; raak(r); toon(); };

  const op = () => { const g = gps.nu(); return g && afstand(g.p, hole.midden) < 1500 ? g : null; };
  // rekenen kost even: bij dezelfde plek en wind het vorige antwoord hergebruiken
  let raadKey = null, raadUit = null, raadOpen = null;
  const windProf = (p) => { const wind = speeltAls(p, hole.midden); return wind === 1 ? profielen : profielen.map((x) => (x.normaal ? { ...x, normaal: x.normaal / wind } : x)); };
  const advies = () => {
    if (!mag) return null;                               // in een ronde die telt alleen afstanden
    const q = op()?.p || hole.lijn[0], sleutel = `${q[0].toFixed(5)},${q[1].toFixed(5)},${hs.slagen.length},${speeltAls(q, hole.midden).toFixed(2)},${!!op()}`;
    if (sleutel !== raadKey) { raadKey = sleutel; raadUit = rekenAdvies(); }
    return raadUit;
  };
  const rekenAdvies = () => {
    const p = op()?.p || (hs.slagen.length ? null : hole.lijn[0]);
    if (!p) return null;
    // wind verwerken: tegen de wind in komen al je clubs minder ver
    const wind = speeltAls(p, hole.midden), nuProf = windProf(p);
    const eerste = !hs.slagen.length, lie = liggingVan(baan, hole, p, eerste), a = clubAdvies(baan, hole, p, nuProf, eerste);
    if (!a) return null;
    a.als = a.d * wind;
    if (!eerste && a.als < 115) { const w = wedgeKeuze(wedges(staat.clubs, alleSlagen(baan, rondes()), staat.range || []), profielen, a.als); if (w) return { ...a, club: w.club, normaal: w.meters, swing: w.swing, half: w.swing !== "vol" }; }
    if (a.half) return a;
    const k = kiesClub(baan, hole, p, kandidaten(nuProf, eerste, lie), eerste, nuProf);
    return k ? { ...a, club: k.club, normaal: k.meters, doel: k.doel, gevaar: [...(k.water >= 0.1 ? [`${m(k.water * 100)}% kans op water`] : []), ...(k.misWater ? ["een misser belandt in het water"] : [])] } : a;
  };
  const club = () => gekozen || (mag ? advies()?.club.id || clubs[0]?.id : null);
  const huidigDoel = (p, c) => doel || richtpunt(hole, p, profielen.find((x) => x.club.id === c)?.normaal || 180);

  function tekenLive() {
    const g = op(), los = gps.nu(), a = advies(), p = g?.p || (hs.slagen.length ? hs.slagen.at(-1).p : hole.lijn[0]), d = greenAfstanden(p, hole);
    $("#oefenvak").innerHTML = oefenBlok(baan, r, hole, hs);
    if ($("#loop")) $("#loop").onclick = () => { const b = r.oefenBal; r.oefenBal = null; gps.doeAlsof(b); };
    $("#meters").innerHTML = `<div class="meters"><div><small>voor</small>${m(d.voor)}</div><div class="midden"><small>midden</small>${m(d.midden)}</div><div><small>achter</small>${m(d.achter)}</div></div>
      <p class="gps">${g ? `GPS op ${m(g.n)} m nauwkeurig` : gps.fout ? esc(gps.fout) : los ? "Je bent niet op de baan. Afstanden vanaf je laatste punt." : "GPS zoeken…"}${(mag ? windTekst(p, huidigDoel(p, club())) : windRuw()) ? `<br>${mag ? windTekst(p, huidigDoel(p, club())) : windRuw()}` : ""}</p>
      ${a?.als && Math.abs(a.als - a.d) >= 3 && a.d < 260 ? `<p class="speelt">Speelt door de wind als <b>${m(a.als)} m</b></p>` : ""}
      ${a ? `<p class="advies"><b>${esc(a.club.naam)}</b> ${a.swing ? `${SWINGS[a.swing][0].toLowerCase()}, bij jou ongeveer ${m(a.normaal)} m` : a.half ? "met een kort slagje" : `gaat bij jou ongeveer ${m(a.normaal)} m`}${a.gevaar.length ? `. <span class="let">Let op: ${a.gevaar.join(", ")}</span>` : ""}</p>${raadOpen || hs.klaar ? "" : `<button id="vraag">Vraag advies</button>`}` : ""}`;
    if ($("#vraag")) $("#vraag").onclick = () => { raadOpen = { l: vraagRaad(baan, hole, p, windProf(p), !hs.slagen.length, liggingVan(baan, hole, p, !hs.slagen.length)) }; tekenRaad(); tekenLive(); };
    const k = holeSvg(baan, hole, { slagen: hs.slagen, green: hs.green, vlag: hs.vlag, ik: g?.p, doel: hs.klaar ? null : mag ? huidigDoel(p, club()) : doel });
    $("#kaart").innerHTML = k.html;
    $("#kaart svg").onclick = (e) => {
      const q = tikPunt(e.currentTarget, e, k.b);
      if (modus === "slag") { if (club()) voegToe(q, null); else meld("Kies eerst je club"); } else { doel = q; tekenLive(); }
    };
    const c = club();
    $("#clubs").innerHTML = clubs.map((x) => `<button data-club="${esc(x.id)}" aria-pressed="${x.id === c}">${esc(x.kort)}</button>`).join("");
    klik("[data-club]", (el) => { gekozen = el.dataset.club; tekenLive(); });
    if (!bezig) $("#slag").innerHTML = `Slag ${hs.slagen.length + 1} hier <small>${esc(clubs.find((x) => x.id === c)?.naam || "Kies eerst je club")}</small>`;
  }

  function tekenRaad() {
    $("#raad").innerHTML = raadOpen ? raadBlok(raadOpen.l) : "";
    klik("[data-raad]", (el) => { gekozen = el.dataset.raad; raadOpen = null; tekenRaad(); tekenLive(); });
    if ($("#raadweg")) $("#raadweg").onclick = () => { raadOpen = null; tekenRaad(); tekenLive(); };
  }
  function voegToe(p, n) {
    const c = club(), eerste = !hs.slagen.length, s = { club: c, p, n, t: Date.now(), lie: liggingVan(baan, hole, p, eerste), doel: huidigDoel(p, c), straf: 0, half: false }, raad = n != null ? advies() : null;
    if (raad?.swing && raad.swing !== "vol" && raad.club.id === c) s.half = raad.swing;
    if (n == null) s.kaart = true;
    hs.slagen.push(s); raak(r); tril();
    if (r.oefen) r.oefenBal = nepSlag(baan, hole, p, s.doel, (s.half && raad ? raad.normaal : profielen.find((x) => x.club.id === c)?.normaal) || 180);
    gekozen = null; doel = null; if (raadOpen) { raadOpen = null; tekenRaad(); }
    tekenAlles();
    const vorige = hs.slagen.at(-2), zelfde = vorige && afstand(vorige.p, p) < 3;
    meld(zelfde ? `Slag ${hs.slagen.length} ligt op dezelfde plek als de vorige` : `Slag ${hs.slagen.length} vastgelegd`, ["Ongedaan maken", () => { hs.slagen.splice(hs.slagen.indexOf(s), 1); raak(r); if (document.body.contains($("#slagen"))) tekenAlles(); }]);
  }

  // na de slag kijk je hem na: een tik legt de vorm vast. Niet bij korte slagen, daar zegt het weinig.
  function tekenVorm() {
    const s = hs.slagen.at(-1), vak = $("#vorm"); if (!s || s.half || s.vorm || afstand(s.p, hole.midden) < 60) { vak.innerHTML = ""; return; }
    vak.innerHTML = `<h3>Hoe vloog slag ${hs.slagen.length}? <small>Mag je overslaan</small></h3>${vormKnoppen(s)}`;
    koppelVorm(vak, s, () => { raak(r); tekenVorm(); tekenSlagen(); meld(`Slag ${hs.slagen.indexOf(s) + 1}: ${VORMEN[s.vorm][0].toLowerCase()}`, ["Wissen", () => { delete s.vorm; raak(r); if (document.body.contains(vak)) { tekenVorm(); tekenSlagen(); } }]); });
  }
  function tekenSlagen() {
    $("#slagen").innerHTML = hs.slagen.length ? `<ol class="slagen">${slagDetails(hole, hs).map((s) => { const c = staat.clubs.find((x) => x.id === s.club); return `<li><button class="slagregel" data-open="${s.i}" aria-expanded="${open === s.i}"><b>${s.i + 1}</b><span>${esc(c?.naam || "Club onbekend")}<small>${LIGGING[s.lie] || ""}${s.half ? `, ${SWINGS[soortSwing(s)][0].toLowerCase()}` : ""}${s.straf ? `, ${s.straf} straf` : ""}${VORMEN[s.vorm] ? `, ${VORMEN[s.vorm][0].toLowerCase()}` : ""}</small></span><em>${s.afstand != null ? m(s.afstand) + " m" : ""}<small>${s.dwars != null && Math.abs(s.dwars) >= 3 ? `${m(Math.abs(s.dwars))} m ${s.dwars < 0 ? "links" : "rechts"}` : s.dwars != null ? "op de lijn" : ""}</small></em></button>
      ${open === s.i ? `<div class="bewerk"><label>Club <select data-v="club">${clubs.some((x) => x.id === s.club) ? "" : `<option value="?" selected>Kies je club</option>`}${clubs.map((x) => `<option value="${esc(x.id)}" ${x.id === s.club ? "selected" : ""}>${esc(x.naam)}</option>`).join("")}</select></label>
        <label>Ligging <select data-v="lie">${Object.entries(LIGGING).filter(([k]) => k !== "green").map(([k, v]) => `<option value="${k}" ${k === s.lie ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label>Strafslagen na deze slag <select data-v="straf">${[...new Set([0, 1, 2, s.straf || 0])].map((x) => `<option ${x === (s.straf || 0) ? "selected" : ""}>${x}</option>`).join("")}</select></label>
        <label>Swing <select data-v="half">${Object.entries(SWINGS).map(([k, [t]]) => `<option value="${k}" ${k === soortSwing(s) ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        ${vormLijsten(s)}
        <button class="rood" data-wis="${s.i}">Slag verwijderen</button></div>` : ""}</li>`; }).join("")}</ol>` : "";
    klik("[data-open]", (el) => { const i = Number(el.dataset.open); open = open === i ? null : i; tekenSlagen(); });
    app.querySelectorAll("[data-v]").forEach((el) => { el.onchange = () => { const v = el.dataset.v; hs.slagen[open][v] = v === "half" ? (el.value === "vol" ? false : el.value) : v === "straf" ? Number(el.value) : el.value; raak(r); tekenAlles(); }; });
    klik("[data-wis]", (el) => { hs.slagen.splice(Number(el.dataset.wis), 1); open = null; raak(r); tekenAlles(); });
  }

  function tekenGreen() {
    const score = slagenOpHole(hs), berekend = slagenOpHole({ ...hs, score: null, streep: false }), g = greenSvg(baan, hole, { green: hs.green, vlag: hs.vlag, van: hs.slagen.at(-1)?.p });
    $("#greenblok").innerHTML = `<h2>Op de green</h2>
      <div class="wissel" role="group" aria-label="Wat zet je neer"><button data-g="bal" aria-pressed="${greenModus === "bal"}">Waar ligt je bal?</button><button data-g="vlag" aria-pressed="${greenModus === "vlag"}">Waar staat de vlag?</button></div>
      ${g.html}<p class="uitleg">Tik op de tekening. De onderkant is de kant waar je vandaan komt.</p>
      <h3>Putts</h3><div class="cijferkeus zes">${[0, 1, 2, 3, 4, 5].map((x) => `<button data-p="${x}" aria-pressed="${(hs.putts ?? -1) === x}"><b>${x}</b></button>`).join("")}</div>
      <div class="teller"><span>Score<small>${hs.streep ? "streep" : hs.score != null && hs.score !== berekend ? "zelf aangepast" : "slagen, putts en straf"}</small></span><button data-s="-1" aria-label="Score lager">−</button><output>${score ?? "–"}</output><button data-s="1" aria-label="Score hoger">+</button></div>
      <label class="vink"><input type="checkbox" id="streep" ${hs.streep ? "checked" : ""}> Hole niet uitgespeeld (streep)</label>
      <button class="hoofd" id="klaar" ${score === 0 ? "disabled" : ""}>${score === 0 ? "Nog geen score" : (hs.streep ? "Streep" : stableford(score, hole.par, krijgt) + " punten") + ", "}${score === 0 ? "" : nr < holes.length - 1 ? "volgende hole" : "naar de scorekaart"}</button>`;
    $("#greenblok svg").onclick = (e) => { hs[greenModus === "bal" ? "green" : "vlag"] = tikPunt(e.currentTarget, e, g.b); raak(r); tekenAlles(); };
    klik("[data-g]", (el) => { greenModus = el.dataset.g; tekenGreen(); });
    klik("[data-p]", (el) => { hs.putts = Number(el.dataset.p); raak(r); tekenGreen(); });
    klik("[data-s]", (el) => { hs.streep = false; const v = Math.max(1, (score ?? berekend) + Number(el.dataset.s)); hs.score = v === berekend ? null : v; raak(r); tekenGreen(); });
    $("#streep").onchange = (e) => { hs.streep = e.target.checked; raak(r); tekenGreen(); };
    $("#klaar").onclick = () => {
      hs.putts ??= 0; hs.klaar = true; raak(r); autoSync();
      location.hash = nr < holes.length - 1 ? `#ronde/${id}/${holes[nr + 1].ref}` : `#kaart/${id}`;
    };
  }
  const tekenAlles = () => { tekenLive(); tekenVorm(); tekenSlagen(); tekenGreen(); };

  klik("[data-modus]", (el) => { modus = el.dataset.modus; app.querySelectorAll("[data-modus]").forEach((x) => x.setAttribute("aria-pressed", x === el)); });
  $("#slag").onclick = async () => {
    if (bezig) return;
    if (!club()) return meld("Kies eerst je club");
    bezig = true; $("#slag").textContent = "Positie meten…";
    const g = await gps.nauwkeurig();
    bezig = false;
    if (!$("#slag") || !location.hash.startsWith(`#ronde/${id}`)) return;
    if (!g) meld(gps.fout || "Geen GPS-signaal. Zet de slag op de kaart met ‘Tik = vergeten slag’.");
    else if (afstand(g.p, hole.midden) > 1500) meld("Je bent niet op de baan. Zet de slag op de kaart met ‘Tik = vergeten slag’.");
    else { voegToe(g.p, g.n); if (g.n > 15) meld(`Vastgelegd, maar GPS is nu maar op ${m(g.n)} m nauwkeurig.`); return; }
    tekenLive();
  };
  gps.start(tekenLive);
  haalWind(() => { if (location.hash.startsWith(`#ronde/${id}`) && $("#meters")) tekenLive(); });
  ruimOp = () => { gps.stop(tekenLive); gps.doeAlsof(null); };
  tekenAlles();
}

// ---------- scorekaart ----------
function toonKaart(id) {
  const r = ronde(id);
  if (!r) return (location.hash = "#start");
  const s = rondeStand(baan, r), sd = resultaat(baan, r), mp = matchplay(baan, r, rondes()), uit = (x) => { const u = mp.rijen.find((q) => q.hole === x.hole).uit; return u == null ? "" : `<span title="${u > 0 ? "gewonnen" : u < 0 ? "verloren" : "gelijk"}">${u > 0 ? "+" : u < 0 ? "−" : "="}</span>`; };
  app.innerHTML = `<header class="kop"><h1>${datum(r.datum)}</h1><p>${lusNaam(r.lussen)}, tee ${r.tee}, ${r.baanhcp} slagen mee</p></header>
    <div class="cijfers"><div><strong>${s.punten}</strong>punten</div><div><strong>${s.slagen ?? "–"}</strong>slagen</div><div><strong>${s.rijen.some((x) => x.klaar && x.hs.putts != null) ? s.putts : "–"}</strong>putts</div><div><strong>${s.gespeeld}</strong>holes</div></div>
    <div class="tabelrol"><table class="score"><thead><tr><th>Hole<th>Par<th>SI<th>Mee<th>Score<th>Putts<th>Punten<th>Match</tr></thead><tbody>${s.rijen.map((x) => `<tr><th><a href="#ronde/${id}/${x.hole.ref}"><i class="lus ${x.hole.lus}">${x.hole.nr}</i></a><td>${x.hole.par}<td>${strokeIndex(x.hole, r.lussen)}<td>${x.krijgt}<td><b>${x.klaar ? x.score ?? "–" : ""}</b><td>${x.klaar ? x.hs.putts ?? "" : ""}<td>${x.punten ?? ""}<td>${uit(x)}</tr>`).join("")}</tbody></table></div>
    ${s.gespeeld ? `<p>Matchplay tegen je eigen gemiddelde: <b>${matchTekst(mp)}</b>${s.gespeeld < s.rijen.length ? ` na ${s.gespeeld} holes` : ""}. <span class="uitleg">In de kolom Match is + gewonnen en − verloren. Het telt tegen je gemiddelde uit eerdere rondes. Een hole die je nog niet kende, telt tegen de score voor 2 punten.</span></p>` : ""}
    ${sd != null ? `<p>Dagresultaat ${r.sd != null ? "" : "ongeveer "}<b>${sd.toFixed(1).replace(".", ",")}</b>. <span class="uitleg">${r.sd != null ? "Overgenomen uit golf.nl." : `Lager dan je handicap${r.hcp != null ? ` (${String(r.hcp).replace(".", ",")})` : ""} is een goede ronde. golf.nl bepaalt de officiële waarde.`}</span></p>` : ""}
    ${medeStand(baan, r)}<p class="uitleg">Tik op een hole om hem te bekijken of te verbeteren. </p>
    <div class="knoppen">${s.gespeeld ? `<a class="knop" href="#verslag/${id}">Verslag</a>` : ""}${s.gespeeld && !r.oefen ? `<a class="knop" href="#overnemen/${id}">Overnemen in golf.nl</a>` : ""}${teDoen(baan, r).length ? `<a class="knop" href="#nalopen/${id}">Ronde nalopen</a>` : ""}${heeftFilm(r) ? `<a class="knop" href="#film/${id}">Terugkijken</a>` : ""}</div>
    <div class="knoppen">${r.af ? `<button id="af">Ronde heropenen</button>` : `<button class="hoofd" id="af">Ronde afronden</button>`}<button class="rood" id="weg">Ronde verwijderen</button></div>`;
  app.querySelector("#af").onclick = () => { r.af = !r.af; raak(r); autoSync(); r.af ? (location.hash = `#verslag/${id}`) : toonKaart(id); };
  app.querySelector("#weg").onclick = () => {
    r.weg = true; raak(r); location.hash = "#start";
    meld("Ronde verwijderd", ["Terugzetten", () => { r.weg = false; raak(r); toon(); }]);
  };
}

// ---------- instellingen ----------
function toonMeer() {
  const i = staat.instellingen, laatst = localStorage.getItem("golf-sync-laatst");
  app.innerHTML = `<header class="kop"><h1>Instellingen</h1></header><div class="kolommen">
    <section class="blok"><h2>Handicap</h2><div class="veld"><label for="hcp">Exacte handicap uit golf.nl</label><input id="hcp" inputmode="decimal" value="${String(i.hcp).replace(".", ",")}"></div>
      <p class="uitleg">Geldt voor nieuwe rondes. Oude rondes houden de handicap van toen.</p></section>
    <section class="blok"><h2>Je slaat</h2><div class="wissel" role="group" aria-label="Je slaat">${[["rechts", "Rechtshandig"], ["links", "Linkshandig"]].map(([k, t]) => `<button data-hand="${k}" aria-pressed="${(i.hand || "rechts") === k}">${t}</button>`).join("")}</div><p class="uitleg">Nodig om slice, hook en je clubpad goed te rekenen.</p></section>
    <section class="blok"><h2>Je tas</h2><p class="uitleg">Jouw schatting in meters is het startpunt. Hoe meer slagen je vastlegt, hoe meer de app met je echte afstanden rekent.</p>
      <ul class="tas">${staat.clubs.map((c, n) => `<li class="${c.weg ? "uit" : ""}"><span>${esc(c.naam)}</span>${c.soort === "putter" ? "" : `<input inputmode="numeric" aria-label="Afstand ${esc(c.naam)}" data-n="${n}" placeholder="onbekend" value="${c.schatting ?? ""}"><button data-uit="${n}">${c.weg ? "In tas" : "Uit tas"}</button>`}</li>`).join("")}</ul></section>
    <section class="blok"><h2>Telefoon en computer gelijk houden</h2>
      <p class="uitleg">Je rondes gaan dan naar een geheime gist in je eigen GitHub-account. Die staat nergens vermeld, maar wie de link heeft kan hem lezen.</p>
      ${sync.heeftToken() ? `<p>${laatst ? `Laatst gelijkgezet: ${new Date(Number(laatst)).toLocaleString("nl-NL")}` : "Sleutel ingesteld."}</p><div class="knoppen"><button class="hoofd" id="sync">Nu synchroniseren</button><button id="tokenweg">Sleutel verwijderen</button></div>`
      : `${sync.schaakToken() ? `<button class="hoofd" id="schaak">Sleutel van de schaaktrainer gebruiken</button>` : ""}<div class="veld"><label for="token">GitHub-sleutel (alleen recht ‘gist’)</label><input id="token" type="password" autocomplete="off"></div><button id="tokenok">Opslaan en synchroniseren</button>`}</section>
    <section class="blok"><h2>Scherm</h2><button data-zon>Zonstand aan of uit</button><p class="uitleg">Meer contrast en grotere letters, voor buiten in de zon.</p>${navigator.wakeLock ? `<label class="vink"><input type="checkbox" id="wakker" ${rondeWakker() ? "checked" : ""}> Scherm aan houden tijdens een ronde</label><p class="uitleg">Kost extra batterij. Op het puttmatje en de drivingrange blijft je scherm altijd aan.</p>` : ""}</section>
    <section class="blok"><h2>Hulp</h2><a class="knop" href="#hulp">Handleiding</a></section>
    <section class="blok"><h2>Back-up</h2><div class="knoppen"><button id="uit">Back-up opslaan</button><label class="knop">Back-up inlezen<input id="in" type="file" multiple hidden></label><button id="csv">Slagen als spreadsheet</button></div>
      <p class="uitleg">Inlezen voegt rondes toe en wist niets. Het logboek van je horloge kan hier ook in: kies GOLF.TXT en, als die er is, ook GOLF.BAK tegelijk.</p></section>
    <p class="uitleg">Kaart: <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap-bijdragers</a>. Scorekaart en handicaptabellen: Golfcentrum De Batouwe.</p></div>`;
  const $ = (s) => app.querySelector(s);
  $("#hcp").onchange = (e) => { const v = Number(e.target.value.replace(",", ".")); if (e.target.value.trim() && v >= -10 && v <= 54) { i.hcp = Math.round(v * 10) / 10; raakInstellingen(); meld("Handicap opgeslagen"); } else { meld("Vul een handicap tot en met 54 in."); toonMeer(); } };
  app.querySelectorAll("[data-n]").forEach((el) => { el.onchange = () => { const v = Number(el.value); staat.clubs[el.dataset.n].schatting = v > 0 && v < 350 ? v : null; raakInstellingen(); meld("Afstand opgeslagen"); }; });
  if ($("#wakker")) $("#wakker").onchange = (e) => { zetRondeWakker(e.target.checked); meld("Opgeslagen"); };
  klik("[data-hand]", (el) => { i.hand = el.dataset.hand; raakInstellingen(); toonMeer(); meld("Opgeslagen"); });
  klik("[data-uit]", (el) => { const c = staat.clubs[el.dataset.uit]; c.weg = !c.weg; raakInstellingen(); toonMeer(); });
  const doe = async () => { meld("Synchroniseren…"); try { const n = await sync.synchroniseer(baan); meld(n ? `Gelijk, met ${n} nieuw van je horloge` : "Alles is gelijk"); } catch (e) { meld(`Synchroniseren lukt niet: ${e.message}`); } if (location.hash === "#meer") toonMeer(); };
  if ($("#sync")) $("#sync").onclick = doe;
  if ($("#tokenweg")) $("#tokenweg").onclick = () => { sync.zetToken(null); toonMeer(); };
  if ($("#schaak")) $("#schaak").onclick = () => { sync.neemSchaakToken(); doe(); };
  if ($("#tokenok")) $("#tokenok").onclick = () => { const t = $("#token").value.trim(); if (t) { sync.zetToken(t); doe(); } };
  $("#uit").onclick = () => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(staat)], { type: "application/json" }));
    a.download = `golf-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $("#csv").onclick = () => {
    const cel = (x) => { const s = String(x ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }, getal = (x) => (x == null ? "" : String(Math.round(x)));
    const rijen = alleSlagen(baan, rondes()).map((s) => [s.datum.slice(0, 10), s.ref, s.i + 1, staat.clubs.find((c) => c.id === s.club)?.naam, LIGGING[s.lie], getal(s.afstand), getal(s.dwars), getal(s.naarGreen), s.straf || 0, VORMEN[s.vorm]?.[0], STARTS[s.start]?.[0], PADEN[s.pad] || (schatPad(s.vorm, s.start, i.hand === "links" ? -1 : 1) ? PADEN[schatPad(s.vorm, s.start, i.hand === "links" ? -1 : 1)] + " (geschat)" : "")].map(cel).join(";"));
    if (!rijen.length) return meld("Je hebt nog geen slagen vastgelegd.");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + ["Datum;Hole;Slag;Club;Ligging;Afstand (m);Naast de lijn (m, + is rechts);Tot de green (m);Straf;Vorm;Start;Clubpad", ...rijen].join("\r\n")], { type: "text/csv" }));
    a.download = "golfslagen.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $("#in").onchange = async (e) => { try {
    // het oude deel (.BAK) eerst: het horloge splitst een lang logboek
    const lijst = [...e.target.files].sort((x, y) => /\.bak$/i.test(y.name) - /\.bak$/i.test(x.name)), delen = await Promise.all(lijst.map((f) => f.text())), tekst = delen.join("\n");
    if (/^(RONDE2?|H|EINDE);/m.test(tekst)) {
      const { nieuw, half } = neemLogboek(tekst, staat, baan); bewaar();
      meld(`${nieuw} ${nieuw === 1 ? "ronde" : "rondes"} van je horloge toegevoegd${half ? `, waarvan ${half} onvolledig. Kies op je horloge ‘Oude rondes’ en probeer het opnieuw.` : ""}`); return;
    }
    const b = JSON.parse(tekst); if (b?.versie !== 1 || !Array.isArray(b.rondes)) throw 0; neemOver(voegSamen(staat, b)); meld("Back-up ingelezen"); toonMeer(); } catch { meld("Dit is geen back-up van de golfapp."); } };
}

const OEFENPAGINAS = ["oefenen", "puttmat", "puttspel", "range", "wedges", "winter", "lessen"];
function toon(y = 0) {
  ruimOp(); ruimOp = () => {};
  if (location.hash.startsWith("#ronde")) document.getElementById("melding").className = "";
  const [pagina, a, b] = location.hash.slice(1).split("/");
  document.querySelectorAll("#tabs a").forEach((t) => t.toggleAttribute("aria-current", t.dataset.tab === (["analyse", "meer"].includes(pagina) ? pagina : ["verloop", "watals", "prestaties", "seizoen", "controle"].includes(pagina) ? "analyse" : OEFENPAGINAS.includes(pagina) ? "oefenen" : "start")));
  document.body.dataset.pagina = pagina || "start";
  ({ ronde: () => toonHole(a, b), kaart: () => toonKaart(a), analyse: () => toonAnalyse(app, baan), boek: () => toonBoek(app, baan, a), nalopen: () => toonNalopen(app, baan, a), verslag: () => toonVerslag(app, baan, a), oud: () => toonOud(app, baan), range: () => toonRange(app, baan), plannen: () => toonPlannen(app, baan), verloop: () => toonVerloop(app, baan), watals: () => toonAls(app, baan), prestaties: () => toonPrestaties(app, baan), seizoen: () => toonSeizoen(app, baan, a), regels: () => toonRegels(app, baan, a, b), lessen: () => toonLessen(app), hulp: () => toonHulp(app), controle: () => toonControle(app, baan), wedges: () => toonWedges(app, baan), vooraf: () => toonVooraf(app, baan, a), overnemen: () => toonOvernemen(app, baan, a), winter: () => toonWinter(app, baan), puttspel: () => toonPutt(app), puttmat: () => toonMat(app), weer: () => toonWeer(app), film: () => { ruimOp = toonFilm(app, baan, a) || ruimOp; }, oefenen: toonOefenen, rondes: toonRondes, meer: toonMeer }[pagina] || toonStart)();
  scrollTo(0, y); schermAan(location.hash.slice(1).split("/")[0]); probeerVersie();
}

baan = await (await fetch("data/baan.json")).json();
// verversen mag alleen als je nergens mee bezig bent: geen ronde, geen lopende oefening, niets half ingevuld
let geoefend = null, probeerVersie = () => {};
const rustig = () => /^(#(start|oefenen|rondes|analyse|puttmat)?)?$/.test(location.hash) && !matBezig() && !(oefening && !oefening.af && !oefening.weg) && !keuze.mede && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || "");
volgPlek(toon);
toon();
probeerVersie = volgVersie(rustig, () => meld("Er is een nieuwe versie. Die komt zodra je klaar bent."));
// oefenscores gaan mee zodra je even niets invoert of het oefenscherm verlaat
const stuurOefening = () => { if (geoefend == null) return; clearTimeout(geoefend); geoefend = null; autoSync(); };
addEventListener("golf-geoefend", () => { clearTimeout(geoefend); geoefend = setTimeout(stuurOefening, 15000); });
addEventListener("hashchange", stuurOefening);
if (sync.heeftToken() && navigator.onLine) {
  const open = () => ronde(location.hash.split("/")[1]), voor = open();
  // opnieuw tekenen als er van het andere apparaat iets nieuws kwam, maar niet midden in het invoeren
  sync.synchroniseer(baan).then(() => { if (/^(#start|#rondes|#oefenen|#analyse.*|#)?$/.test(location.hash) || open() !== voor) toon(scrollY); }).catch(() => {});
}
addEventListener("online", autoSync);
addEventListener("golf-vol", () => meld("Je toestel is vol: je laatste invoer is niet bewaard. Maak ruimte vrij of maak een back-up."));
if ("serviceWorker" in navigator && !location.search.includes("test")) navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage("vul-aan")).catch(() => {});
