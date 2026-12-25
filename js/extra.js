// Schermen rond een ronde: nalopen, verslag, oude kaart invoeren en drivingrange.
import { koppelVorm, vormOverzicht, vormStat, vormVragen } from "./vorm.js";
import { greenSvg, holeSvg, tikPunt } from "./kaart.js";
import { tril } from "./gemak.js";
import { bewaar, bewaarOefening, raak, raakInstellingen, ronde, rondes, staat } from "./opslag.js";
import { resultaat } from "./cijfers.js";
import { nieuwGehaald } from "./terugblik.js";
import { alleSlagen, baanHcp, clubProfielen, DELEN, holesVan, LIGGING, mediaan, OEFENINGEN, rondeStand, slagenOpHole, verlies } from "./reken.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const k1 = (x) => (x == null ? "–" : x.toFixed(1).replace(".", ",")), m = Math.round;

// ---------- nalopen ----------
export const teDoen = (baan, r) => holesVan(baan, r.lussen).filter((h) => { const hs = r.holes[h.ref]; return hs?.klaar && hs.slagen.length && (!hs.green || hs.slagen.some((s) => s.club === "?")) && !hs.nagelopen && !hs.streep; });
export function toonNalopen(app, baan, id) {
  const r = ronde(id);
  if (!r) return (location.hash = "#start");
  const lijst = teDoen(baan, r), h = lijst[0];
  if (!h) {
    app.innerHTML = `<header class="kop"><h1>Alles is compleet</h1></header><a class="knop hoofd" href="#verslag/${id}">Bekijk je verslag</a>`;
    return;
  }
  const hs = r.holes[h.ref], teken = () => {
    const g = greenSvg(baan, h, { green: hs.green, vlag: hs.vlag, van: hs.slagen.at(-1).p }), clubs = staat.clubs.filter((c) => c.soort !== "putter");
    app.innerHTML = `<header class="holekop ${h.lus}"><div><h1>${baan.lussen[h.lus]} ${h.nr}</h1><p>Nog ${lijst.length} ${lijst.length === 1 ? "hole" : "holes"} na te lopen, score ${slagenOpHole(hs)}, ${hs.putts} putts</p></div></header>
      <div class="speel"><div class="links">${holeSvg(baan, h, { slagen: hs.slagen, green: hs.green, vlag: hs.vlag }).html}</div><div class="rechts">
      <section class="blok"><h2>Waar lag je bal op de green?</h2><div id="g">${g.html}</div><p class="uitleg">Tik op de tekening. De onderkant is de kant waar je vandaan kwam.</p></section>
      <section class="blok"><h2>Kloppen deze slagen?</h2><ol class="na">${hs.slagen.map((s, i) => `<li><b>${i + 1}</b><select data-i="${i}" data-v="club" aria-label="Club slag ${i + 1}">${s.club === "?" ? `<option value="?" selected>Kies je club</option>` : ""}${clubs.map((c) => `<option value="${esc(c.id)}" ${c.id === s.club ? "selected" : ""}>${esc(c.naam)}</option>`).join("")}</select><select data-i="${i}" data-v="lie" aria-label="Ligging slag ${i + 1}">${Object.entries(LIGGING).filter(([k]) => k !== "green").map(([k, v]) => `<option value="${k}" ${k === s.lie ? "selected" : ""}>${v}</option>`).join("")}</select></li>`).join("")}</ol></section>
      <div class="knoppen"><button class="hoofd" id="verder">${hs.green ? "Klopt, volgende" : "Weet ik niet meer, volgende"}</button><a class="knop" href="#kaart/${id}">Stoppen</a></div></div></div>`;
    app.querySelector("#g svg").onclick = (e) => { hs.green = tikPunt(e.currentTarget, e, g.b); raak(r); const y = scrollY; teken(); scrollTo(0, y); };
    app.querySelectorAll("[data-v]").forEach((el) => { el.onchange = () => { hs.slagen[el.dataset.i][el.dataset.v] = el.value; raak(r); }; });
    app.querySelector("#verder").onclick = () => { hs.nagelopen = true; raak(r); toonNalopen(app, baan, id); scrollTo(0, 0); };
  };
  teken();
}

// ---------- verslag ----------
export function verslag(baan, r, alle) {
  const s = rondeStand(baan, r), klaar = s.rijen.filter((x) => x.klaar), prof = clubProfielen(staat.clubs, alleSlagen(baan, alle));
  const nu = verlies(baan, [r], prof), anderen = alle.filter((x) => x !== r), toen = verlies(baan, anderen, prof);
  const top = nu.lijst.filter((x) => x.n > 0)[0] || null, gem = top && toen.lijst.find((x) => x.id === top.id);
  const eerder = anderen.map((x) => rondeStand(baan, x)).filter((x) => x.gespeeld >= 9), gemPunten = eerder.length ? eerder.reduce((t, x) => t + (x.punten / x.gespeeld) * 18, 0) / eerder.length : null;
  const volg = [...klaar].sort((a, b) => b.punten - a.punten);
  return { s, klaar, beste: volg.filter((x) => x.punten >= 3).slice(0, 3), lastig: volg.reverse().filter((x) => x.punten <= 1).slice(0, 3), top, topEerder: gem && gem.basis >= 9 ? gem.per18 : null, per18: s.gespeeld ? (s.punten / s.gespeeld) * 18 : 0, gemPunten, verlies: nu.lijst.filter((x) => x.n > 0) };
}
export function toonVerslag(app, baan, id) {
  const r = ronde(id);
  if (!r) return (location.hash = "#start");
  const v = verslag(baan, r, rondes()), naam = (x) => `<li><i class="lus ${x.hole.lus}">${x.hole.nr}</i> <span>${x.score == null ? "streep" : `${x.score} slagen op een par ${x.hole.par}`}</span><b>${x.punten} pt</b></li>`;
  const verschil = v.gemPunten == null ? null : v.per18 - v.gemPunten, oef = v.top && OEFENINGEN[v.top.id][0], dag = resultaat(baan, r), nieuw = nieuwGehaald(baan, r), open = teDoen(baan, r).length;
  app.innerHTML = `<header class="kop"><h1>Verslag van je ronde</h1><p>${new Date(r.datum).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" })}, ${r.lussen.map((l) => baan.lussen[l]).join(" + ")}</p></header>
    <div class="cijfers"><div><strong>${v.s.punten}</strong>punten</div><div><strong>${v.s.slagen ?? "–"}</strong>slagen</div>${dag != null ? `<div><strong>${k1(dag)}</strong>dagresultaat${r.sd != null ? "" : " (indicatie)"}</div>` : ""}</div>
    ${nieuw.length ? `<p class="mijlpaal"><b>Nieuw gehaald:</b> ${nieuw.join(", ")}. <a href="#prestaties">Alle prestaties</a></p>` : ""}
    ${open ? `<a class="verder" href="#nalopen/${id}"><b>Loop je ronde na</b><span>Bij ${open} ${open === 1 ? "hole" : "holes"} mist je plek op de green of een club</span></a>` : ""}
    ${verschil == null ? "" : `<p class="let-op">${Math.abs(verschil) < 1.5 ? "Dit was ongeveer jouw gemiddelde ronde." : verschil > 0 ? `Beter dan gemiddeld: ${k1(verschil)} punten meer per 18 holes.` : `Minder dan gemiddeld: ${k1(-verschil)} punten minder per 18 holes.`}</p>`}
    <section class="blok"><h2>Je beste holes</h2>${v.beste.length ? `<ul class="uitslag">${v.beste.map(naam).join("")}</ul>` : `<p class="uitleg">Geen hole met drie punten of meer.</p>`}</section>
    <section class="blok"><h2>Hier liet je punten liggen</h2>${v.lastig.length ? `<ul class="uitslag">${v.lastig.map(naam).join("")}</ul>` : `<p>Nergens minder dan twee punten. Sterk.</p>`}${v.verlies.length ? `<p>${v.verlies.map((x) => `${x.naam}: ${x.n}`).join(", ")} <span class="uitleg">(verloren slagen)</span></p>` : ""}</section>
    ${v.top ? `<section class="blok"><h2>Voor de volgende keer: ${v.top.naam.toLowerCase()}</h2><p>Hier verloor je de meeste slagen: ${v.top.n}.${v.topEerder != null ? ` In je andere rondes gemiddeld ${k1(v.topEerder)} per 18 holes.` : ""}</p><p><b>${oef[0]}.</b> ${oef[1]}</p></section>` : ""}
    <div class="knoppen"><a class="knop" href="#kaart/${id}">Scorekaart</a><a class="knop" href="#analyse">Analyse</a>${Object.values(r.holes).some((h) => h.slagen.length) ? `<a class="knop" href="#controle">Klopt het advies?</a>` : ""}</div>`;
}

// ---------- oude kaart ----------
const oud = { datum: "", lussen: "PA", tee: null, hcp: null };
export function toonOud(app, baan) {
  const i = staat.instellingen; oud.tee ??= i.tee; oud.hcp ??= i.hcp;
  const lussen = [...oud.lussen], holes = holesVan(baan, lussen), combi = ["PA", "AP", "AK", "KA", "KP", "PK", "P", "A", "K"];
  const bh = i.tabel ? baanHcp(baan, oud.hcp, lussen, oud.tee, i.tabel) : null;
  app.innerHTML = `<header class="kop"><h1>Oude kaart invoeren</h1><p>Neem je scores over uit golf.nl. Putts mogen leeg blijven.</p></header>
    ${i.tabel ? "" : `<p class="let-op">Kies eerst je handicaptabel op de <a href="#start">startpagina</a>.</p>`}
    <section class="blok"><div class="veld"><label for="od">Datum</label><input id="od" type="date" max="${new Date().toLocaleDateString("sv")}" value="${oud.datum}"></div>
      <div class="veld"><label for="ol">Lussen</label><select id="ol">${combi.map((c) => `<option value="${c}" ${c === oud.lussen ? "selected" : ""}>${[...c].map((l) => baan.lussen[l]).join(" + ")}</option>`).join("")}</select></div>
      <div class="veld"><label for="ot">Tee</label><select id="ot">${baan.tees.map((t) => `<option ${t === oud.tee ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="veld"><label for="oh">Handicap van toen</label><input id="oh" inputmode="decimal" value="${String(oud.hcp).replace(".", ",")}"></div><p class="uitleg">${bh == null ? "Voor deze tee is er geen tabel." : `${bh} slagen mee`}</p></section>
    <section class="blok"><table class="invoer"><thead><tr><th>Hole<th>Par<th>Score<th>Putts</tr></thead><tbody>${holes.map((h) => `<tr><th><i class="lus ${h.lus}">${h.nr}</i><td>${h.par}<td><input inputmode="numeric" data-s="${h.ref}" aria-label="Score ${h.ref}"><td><input inputmode="numeric" data-u="${h.ref}" aria-label="Putts ${h.ref}"></tr>`).join("")}</tbody></table>
      <p class="uitleg">Streep gehad? Vul een 0 in als score. Niet gespeeld? Laat leeg.</p><p class="fout" id="fout" role="alert"></p><button class="hoofd" id="bewaar" ${bh == null ? "disabled" : ""}>Kaart bewaren</button></section>`;
  const $ = (s) => app.querySelector(s), waarden = {};
  const opnieuw = () => { app.querySelectorAll("[data-s],[data-u]").forEach((el) => { waarden[(el.dataset.s ? "s" : "u") + (el.dataset.s || el.dataset.u)] = el.value; }); toonOud(app, baan); app.querySelectorAll("[data-s],[data-u]").forEach((el) => { el.value = waarden[(el.dataset.s ? "s" : "u") + (el.dataset.s || el.dataset.u)] || ""; }); };
  $("#od").onchange = (e) => { oud.datum = e.target.value; };
  $("#ol").onchange = (e) => { oud.lussen = e.target.value; opnieuw(); };
  $("#ot").onchange = (e) => { oud.tee = e.target.value; opnieuw(); };
  $("#oh").onchange = (e) => { const v = Number(e.target.value.replace(",", ".")); if (e.target.value.trim() && v >= -10 && v <= 54) oud.hcp = v; opnieuw(); };
  $("#bewaar").onclick = () => {
    const uit = {}; let fout = "";
    for (const h of holes) {
      const s = $(`[data-s="${h.ref}"]`).value.trim(), u = $(`[data-u="${h.ref}"]`).value.trim();
      if (!s) continue;
      const sc = Number(s), pu = u === "" ? null : Number(u);
      if (!Number.isInteger(sc) || sc < 0 || sc > 25 || (pu != null && (!Number.isInteger(pu) || pu < 0 || (sc && pu >= sc)))) { fout ||= `Controleer ${baan.lussen[h.lus]} ${h.nr}.`; continue; }
      uit[h.ref] = { slagen: [], putts: pu, green: null, vlag: null, score: sc || null, streep: !sc, klaar: true };
    }
    if (!oud.datum) fout = "Vul de datum in."; else if (!fout && !Object.keys(uit).length) fout = "Vul minstens één score in.";
    if (fout) { $("#fout").textContent = fout; return; }
    let id = new Date(oud.datum + "T12:00:00").getTime(); while (staat.rondes.some((x) => x.id === id)) id += 1000;
    const r = { id, datum: new Date(id).toISOString(), lussen, tee: oud.tee, tabel: i.tabel, hcp: oud.hcp, baanhcp: bh, holes: uit, af: true, oud: true };
    staat.rondes.push(r); raak(r); oud.datum = ""; location.hash = `#kaart/${id}`;
  };
}

// ---------- drivingrange ----------
let rangeClub = "d", rangeSwing = "vol";
export function toonRange(app, baan) {
  const clubs = staat.clubs.filter((c) => !c.weg && c.soort !== "putter"), c = clubs.find((x) => x.id === rangeClub) || clubs[0], wedge = c.soort === "wedge", sw = wedge ? rangeSwing : "vol", l = (staat.range || []).filter((x) => x.club === c.id && (x.s || "vol") === sw), vandaag = l.filter((x) => new Date(x.t).toDateString() === new Date().toDateString());
  const raak1 = l.slice(-30).filter((x) => x.r !== "mis" && x.m), med = mediaan(raak1.map((x) => x.m)), tel = (r) => l.slice(-30).filter((x) => x.r === r).length;
  const laatste = vandaag.at(-1)?.r !== "mis" ? vandaag.at(-1) : null, vs = vormStat(c.id, alleSlagen(baan, rondes()), staat.range, staat.instellingen.hand === "links" ? -1 : 1);
  app.innerHTML = `<header class="kop"><h1>Drivingrange</h1><p>Kies je club, schat de afstand en tik waar de bal heen ging.</p></header>
    <div class="clubs">${clubs.map((x) => `<button data-c="${esc(x.id)}" aria-pressed="${x === c}">${esc(x.kort)}</button>`).join("")}</div>
    <section class="blok"><h2>${esc(c.naam)}</h2>${wedge ? `<div class="wissel" role="group" aria-label="Swing">${[["vol", "Vol"], ["driekwart", "Driekwart"], ["half", "Half"]].map(([k, t]) => `<button data-sw="${k}" aria-pressed="${k === sw}">${t}</button>`).join("")}</div>` : ""}<div class="veld"><label for="rm">Afstand in meters</label><input id="rm" inputmode="numeric" value="${l.filter((x) => x.m).at(-1)?.m || (sw === "vol" ? c.schatting : c.swings?.[sw]) || ""}"></div>
      <div class="richting"><button data-r="links">Links</button><button data-r="recht">Recht</button><button data-r="rechts">Rechts</button></div><button data-r="mis" class="breedknop">Misser</button>
      <p class="uitleg">Vandaag ${vandaag.length} ${vandaag.length === 1 ? "bal" : "ballen"} met deze club. ${l.length ? `<button id="terugbal" class="link">Laatste wissen</button>` : ""}</p></section>
    ${laatste ? `<section class="blok" id="vormvak"><h2>Hoe vloog je laatste bal? <small>Mag je overslaan</small></h2>${vormVragen(laatste)}</section>` : ""}
    ${l.length ? `<section class="blok"><h2>Je laatste ${Math.min(30, l.length)}</h2><div class="cijfers"><div><strong>${med ? m(med) : "–"}</strong>meter</div><div><strong>${tel("recht")}</strong>recht</div><div><strong>${tel("links")}</strong>links</div><div><strong>${tel("rechts")}</strong>rechts</div><div><strong>${tel("mis")}</strong>missers</div></div>
      ${sw !== "vol" ? `<p class="uitleg">Vanaf drie geraakte ballen rekent de app hiermee bij <a href="#wedges">halve swings</a>.</p>` : raak1.length >= 5 ? `<button id="neem">Gebruik ${m(med)} m als schatting (nu ${c.schatting ?? "onbekend"})</button>` : `<p class="uitleg">Vanaf vijf geraakte ballen kun je de afstand overnemen als schatting.</p>`}<p class="uitleg">Rangeballen vliegen vaak korter dan gewone ballen. Daarom telt een volle slag van de range niet vanzelf mee in je analyse.</p></section>` : ""}
    ${vs.n ? `<section class="blok"><h2>Vorm ${esc(c.naam)}</h2>${vormOverzicht(c, vs)}</section>` : ""}`;
  const $ = (s) => app.querySelector(s);
  app.querySelectorAll("[data-c]").forEach((el) => { el.onclick = () => { rangeClub = el.dataset.c; toonRange(app, baan); }; });
  app.querySelectorAll("[data-r]").forEach((el) => { el.onclick = () => {
    const v = Number($("#rm").value), ok = v > 0 && v < 350;
    if (!ok && el.dataset.r !== "mis") { $("#rm").focus(); return; }
    (staat.range ||= []).push({ t: Date.now(), club: c.id, ...(sw === "vol" ? {} : { s: sw }), r: el.dataset.r, m: el.dataset.r === "mis" ? null : m(v) }); tril(); bewaarOefening(); toonRange(app, baan);
  }; });
  app.querySelectorAll("[data-sw]").forEach((el) => { el.onclick = () => { rangeSwing = el.dataset.sw; toonRange(app, baan); }; });
  if (laatste) koppelVorm($("#vormvak"), laatste, () => { laatste.g = Date.now(); bewaarOefening(); const y = scrollY; toonRange(app, baan); scrollTo(0, y); });
  $("#terugbal")?.addEventListener("click", () => { const x = l.at(-1); x.weg = true; (staat.rangeWeg ||= []).push(x.t); staat.range = staat.range.filter((y) => y !== x); bewaarOefening(); toonRange(app, baan); });
  $("#neem")?.addEventListener("click", () => { c.schatting = m(med); raakInstellingen(); toonRange(app, baan); });
}
export { DELEN };
