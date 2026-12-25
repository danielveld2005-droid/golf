// Winterplan, puttspel, speelweer en je ronde terugkijken.
import { afstand } from "./geo.js";
import { beeld, holeSvg } from "./kaart.js";
import { bewaar, bewaarOefening, raakInstellingen, ronde, rondes, staat } from "./opslag.js";
import { alleSlagen, clubProfielen, DELEN, holesVan, OEFENINGEN, rondeStand, slagDetails, verlies } from "./reken.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const k1 = (x) => x.toFixed(1).replace(".", ","), DAG = 864e5;
const isoDag = (d) => new Date(d).toLocaleDateString("sv");

// ---------- winterplan ----------
/** Waar je het meest wint: gemeten slagen als die er zijn, anders de soort hole waar je de minste punten haalt. */
export function zwakPunt(baan, rs) {
  const v = verlies(baan, rs, clubProfielen(staat.clubs, alleSlagen(baan, rs)));
  if (v.metSlagen >= 18 && v.lijst[0].n) return { id: v.lijst[0].id, waarom: `Daar verlies je de meeste slagen: ${k1(v.lijst[0].per18)} per 18 holes.` };
  const per = { 3: [], 4: [], 5: [] };
  for (const r of rs) for (const x of rondeStand(baan, r).rijen) if (x.klaar) per[x.hole.par].push(x.punten);
  const gem = Object.entries(per).filter(([, l]) => l.length >= 5).map(([p, l]) => [Number(p), l.reduce((s, x) => s + x, 0) / l.length]).sort((a, b) => a[1] - b[1]);
  if (gem.length < 2) return { id: "lang", waarom: "Er zijn nog weinig rondes, dus dit is een algemeen plan." };
  return { id: gem[0][0] === 4 ? "afslag" : "lang", waarom: `Op par ${gem[0][0]} haal je de minste punten: gemiddeld ${k1(gem[0][1])}. Zonder gemeten slagen is dit een aanwijzing, geen zekerheid.` };
}
const THUIS = [["Putten door een poortje", "Open Puttmatje in de app en doe Poortje, twee keer 10 ballen."],
  ["Langzame swings", "Maak 15 heel langzame swings zonder bal voor een spiegel. Let op je balans aan het eind."],
  ["Afstand doseren", "Open Puttmatje in de app. Doe Net voorbij en daarna Drie lengtes."],
  ["Chippen op het tapijt", "Chip 20 zachte oefenballen op een handdoek op 3 meter. Zorg dat er niets breekbaars staat."]];
export function maakPlan(start, eind, focus) {
  const weken = Math.max(1, Math.min(26, Math.ceil((eind - start) / (7 * DAG)))), andere = ["lang", "kort", "putten", "afslag"].filter((x) => x !== focus);
  return Array.from({ length: weken }, (_, w) => {
    const deel = w / weken, fase = deel < 1 / 3 ? "Basis" : deel < 2 / 3 ? "Opbouw" : "Klaar voor de baan";
    const eerste = OEFENINGEN[focus][w % 2], tweede = OEFENINGEN[andere[w % 3]][Math.floor(w / 3) % 2], thuis = THUIS[w % 4];
    const taken = [["Thuis, 10 minuten", ...thuis], ["Drivingrange of oefengreen", eerste[0], eerste[1]]];
    taken.push(fase === "Klaar voor de baan" ? ["In de baan", "Speel 9 holes", "Leg al je slagen vast en kies per hole vooraf je plan in het baanboekje."] : ["Als je tijd hebt", tweede[0], tweede[1]]);
    return { begin: start + w * 7 * DAG, fase, taken };
  });
}
export function toonWinter(app, baan) {
  const i = staat.instellingen, w = i.winter;
  if (!w) {
    const nu = new Date(), eind = new Date(nu.getMonth() >= 2 ? nu.getFullYear() + 1 : nu.getFullYear(), 2, 15), z = zwakPunt(baan, rondes());
    app.innerHTML = `<header class="kop"><h1>Winterplan</h1><p>Drie korte trainingen per week, tot het seizoen begint.</p></header><section class="blok"><h2>Nadruk op: ${DELEN[z.id].naam.toLowerCase()}</h2><p>${z.waarom}</p>
      <div class="veld"><label for="wf">Andere nadruk kiezen</label><select id="wf">${Object.entries(DELEN).filter(([k]) => k !== "straf" || z.id === "straf").map(([k, d]) => `<option value="${k}" ${k === z.id ? "selected" : ""}>${d.naam}</option>`).join("")}</select></div>
      <div class="veld"><label for="we">Klaar op</label><input type="date" id="we" value="${isoDag(eind)}" min="${isoDag(Date.now() + 7 * DAG)}"></div><button class="hoofd" id="maak">Maak mijn plan</button></section>`;
    app.querySelector("#maak").onclick = () => {
      const e = new Date(app.querySelector("#we").value + "T12:00").getTime(); if (!(e > Date.now())) return;
      const m = new Date(); m.setHours(12, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
      i.winter = { start: m.getTime(), eind: e, focus: app.querySelector("#wf").value }; raakInstellingen(); toonWinter(app, baan);
    };
    return;
  }
  const plan = maakPlan(w.start, w.eind, w.focus), nu = Math.max(0, Math.min(plan.length - 1, Math.floor((Date.now() - w.start + DAG / 2) / (7 * DAG)))), sl = (a, b) => `winter:${w.start}|${a}:${b}`;
  const klaar = plan.flatMap((p, a) => p.taken.map((_, b) => staat.gedaan[sl(a, b)])).filter(Boolean).length;
  const week = (p, a) => `<ul class="plan">${p.taken.map(([waar, titel, tekst], b) => `<li><label><input type="checkbox" data-w="${a}:${b}" ${staat.gedaan[sl(a, b)] ? "checked" : ""}><span><b>${titel}</b><small>${waar}</small>${tekst}</span></label></li>`).join("")}</ul>`;
  app.innerHTML = `<header class="kop"><h1>Winterplan</h1><p>Week ${nu + 1} van ${plan.length}, nadruk op ${DELEN[w.focus].naam.toLowerCase()}. ${klaar} trainingen gedaan.</p></header>
    <section class="blok"><h2>Deze week: ${plan[nu].fase}</h2>${week(plan[nu], nu)}</section>
    <section class="blok"><h2>Alle weken</h2>${plan.map((p, a) => a === nu ? "" : `<details><summary>Week ${a + 1}, vanaf ${new Date(p.begin).toLocaleDateString("nl-NL", { day: "numeric", month: "long" })}: ${p.fase}</summary>${week(p, a)}</details>`).join("")}</section>
    <div class="knoppen"><a class="knop" href="#puttmat">Puttmatje</a><a class="knop" href="#puttspel">Puttspel</a><button id="nieuw">Nieuw plan maken</button></div>`;
  app.querySelectorAll("[data-w]").forEach((el) => { el.onchange = () => { const [a, b] = el.dataset.w.split(":"); staat.gedaan[sl(a, b)] = el.checked; bewaar(); }; });
  app.querySelector("#nieuw").onclick = () => { delete i.winter; raakInstellingen(); toonWinter(app, baan); };
}

// ---------- puttspel ----------
export const SPELLEN = [
  ["poort", "Poortje", "Zet twee bekers iets breder dan je putter neer, op een halve meter van je bal. Speel 10 putts van 2 meter erdoorheen.", 10],
  ["papier", "Op het papier", "Leg een vel A4 op 3 meter. Hoeveel van je 10 ballen blijven erop liggen?", 10],
  ["ladder", "Ladder", "Putt naar 1, 2, 3 en 4 meter, drie ballen per afstand. Tel de ballen die binnen een schoenlengte van je doel stoppen.", 12],
  ["reeks", "Op rij", "Putt van anderhalve meter tegen een muntje. Hoeveel raak je er achter elkaar?", 100],
];
export function toonPutt(app) {
  app.innerHTML = `<header class="kop"><h1>Puttspel</h1><p>Vier korte spelletjes voor op het tapijt. Voor sommige heb je 3 tot 4 meter nodig; op je matje van 2 meter gebruik je <a href="#puttmat">Puttmatje</a>.</p></header>${SPELLEN.map(([id, naam, tekst, max]) => {
    const l = (staat.tests || []).filter((t) => t.id === "putt:" + id), best = Math.max(...l.map((t) => t.n));
    return `<section class="blok"><h2>${naam}</h2><p>${tekst}</p><div class="veld"><label for="s-${id}">Jouw score${max < 100 ? ` (van ${max})` : ""}</label><input id="s-${id}" inputmode="numeric" data-spel="${id}" data-max="${max}"></div>
      <button data-op="${id}">Score bewaren</button>${l.length ? `<p class="record">Record: <b>${best}</b>. Laatste: ${l.slice(-6).map((t) => t.n).join(", ")}</p>` : `<p class="uitleg">Nog geen score. Zet het eerste record.</p>`}</section>`;
  }).join("")}`;
  app.querySelectorAll("[data-op]").forEach((el) => { el.onclick = () => {
    const inp = app.querySelector(`[data-spel="${el.dataset.op}"]`), n = Number(inp.value);
    if (!inp.value.trim() || !Number.isInteger(n) || n < 0 || n > Number(inp.dataset.max)) { inp.value = ""; inp.focus(); return; }
    (staat.tests ||= []).push({ id: "putt:" + el.dataset.op, n, t: Date.now() }); bewaarOefening(); const y = scrollY; toonPutt(app); scrollTo(0, y);
  }; });
}

// ---------- speelweer ----------
const CACHE = "golf-weer";
/** Beste aaneengesloten drie uur per dag, bij daglicht. Punten: 100 is ideaal. */
export function besteUren(d, nu = Date.now()) {
  const h = d.hourly;
  return d.daily.time.map((dag, i) => {
    const op = d.daily.sunrise[i], neer = d.daily.sunset[i]; let beste = null;
    h.time.forEach((t, k) => {
      if (!t.startsWith(dag) || t < op || k + 3 >= h.time.length || h.time[k + 3] > neer || new Date(t).getTime() < nu - 36e5) return;
      const s = [k, k + 1, k + 2], som = (a) => s.reduce((x, j) => x + (a[j] || 0), 0), regen = som(h.precipitation), kans = Math.max(...s.map((j) => h.precipitation_probability[j] || 0)), wind = som(h.wind_speed_10m) / 3, temp = som(h.temperature_2m) / 3, min = Math.min(...s.map((j) => h.temperature_2m[j]));
      const punten = Math.max(0, Math.round(100 - regen * 20 - kans * 0.25 - Math.max(0, wind - 14) * 1.6 - Math.max(0, 12 - temp) * 2.2 - Math.max(0, temp - 27) * 3 - (min <= 1 ? 20 : 0)));
      if (!beste || punten > beste.punten) beste = { dag, van: Number(t.slice(11, 13)), punten, regen, kans, wind, temp, vorst: min <= 1 };
    });
    return beste;
  }).filter(Boolean);
}
export async function haalWeer() {
  try { const c = JSON.parse(localStorage.getItem(CACHE)); if (c && Date.now() - c.t < 3 * 36e5) return c; } catch { /* opnieuw ophalen */ }
  const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=51.93&longitude=5.42&hourly=temperature_2m,precipitation,precipitation_probability,wind_speed_10m&daily=sunrise,sunset&timezone=Europe%2FAmsterdam&forecast_days=7", { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error("weer");
  const c = { t: Date.now(), d: await r.json() }; localStorage.setItem(CACHE, JSON.stringify(c)); return c;
}
export async function toonWeer(app) {
  app.innerHTML = `<header class="kop"><h1>Speelweer</h1><p>De beste drie uur per dag op De Batouwe, bij daglicht.</p></header><div id="weer"><p class="uitleg">Weer ophalen…</p></div>`;
  const doel = app.querySelector("#weer");
  try {
    const { d, t } = await haalWeer(), l = besteUren(d), top = [...l].sort((a, b) => b.punten - a.punten)[0];
    if (!doel.isConnected) return;
    doel.innerHTML = `<ul class="weer">${l.map((x) => `<li class="${x === top ? "top" : ""}"><span><b>${new Date(x.dag + "T12:00").toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" })}</b><small>${x.van}.00 tot ${x.van + 3}.00 uur${x === top ? ", beste moment" : ""}</small></span><span>${Math.round(x.temp)} °C, wind ${Math.round(x.wind)} km/u<small>${x.regen < 0.1 ? `droog, ${x.kans}% kans op regen` : `${k1(x.regen)} mm regen, ${x.kans}% kans`}${x.vorst ? ", kans op vorst" : ""}</small></span><strong>${x.punten >= 70 ? "Goed" : x.punten >= 45 ? "Redelijk" : "Matig"}</strong></li>`).join("")}</ul><p class="uitleg">Opgehaald om ${new Date(t).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })} bij <a href="https://open-meteo.com/">Open-Meteo</a>. Kijk bij vorst of regen op de site van de club of de baan open is.</p>`;
  } catch { if (doel.isConnected) doel.innerHTML = `<p class="let-op">Het weer ophalen lukt nu niet. Controleer je internet en probeer het opnieuw.</p>`; }
}

// ---------- terugkijken ----------
export const heeftFilm = (r) => Object.values(r.holes).some((h) => h.slagen.length);
export function toonFilm(app, baan, id) {
  const r = ronde(id);
  if (!r || !heeftFilm(r)) { location.hash = "#start"; return () => {}; }
  const holes = holesVan(baan, r.lussen).filter((h) => r.holes[h.ref]?.slagen.length), rustig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let n = 0, s = -1, speelt = true, frame = 0, timer = 0, weg = false;
  app.innerHTML = `<header class="holekop"><button class="pijl" id="vorig" aria-label="Vorige hole">‹</button><div><h1 id="fh"></h1><p id="fp"></p></div><button class="pijl" id="volg" aria-label="Volgende hole">›</button></header><div id="kaart" class="film"></div><p class="onder" id="tekst" aria-live="polite"></p><div class="knoppen"><button class="hoofd" id="speel">Pauze</button><a class="knop" href="#kaart/${id}">Scorekaart</a></div>`;
  const $ = (q) => app.querySelector(q), stand = rondeStand(baan, r);
  const stopKlok = () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  function teken() {
    const h = holes[n], hs = r.holes[h.ref], d = slagDetails(h, hs), x = stand.rijen.find((q) => q.hole === h), klaar = s >= d.length;
    app.querySelector(".holekop").className = `holekop ${h.lus}`; $("#fh").textContent = `${baan.lussen[h.lus]} ${h.nr}`; $("#fp").textContent = `Par ${h.par}, hole ${n + 1} van ${holes.length}`;
    // steeds dezelfde uitsnede: alle slagen tellen mee voor het kader, ook als ze nog niet te zien zijn
    const k = holeSvg(baan, h, { slagen: hs.slagen, green: hs.green, vlag: hs.vlag }); $("#kaart").innerHTML = k.html;
    const svg = $("#kaart svg"), b = beeld(h.lijn[0], h.midden); svg.querySelector(".k-slag")?.remove(); if (s < d.length) svg.querySelector(".k-opgreen")?.remove();
    svg.querySelectorAll(".k-bal").forEach((c, i) => { if (i > s) { c.nextElementSibling?.matches(".k-nr") && c.nextElementSibling.remove(); c.remove(); } });
    const lijn = (a, c) => { const l = document.createElementNS("http://www.w3.org/2000/svg", "path"); l.setAttribute("class", "k-slag"); l.setAttribute("d", `M${b.naar(a)}L${b.naar(c)}`); svg.insertBefore(l, svg.querySelector(".k-bal, .k-vlag")); return l; };
    d.slice(0, Math.max(0, s)).forEach((q) => q.eind && lijn(q.p, q.eind));
    if (s < 0) { $("#tekst").textContent = "Op de tee"; return speelt && (timer = setTimeout(verder, 900)); }
    if (klaar) { $("#tekst").textContent = x.klaar ? `${hs.putts || 0} putts, ${x.score == null ? "streep" : x.score + " slagen"}, ${x.punten} punten` : "Hole niet afgemaakt"; return speelt && (timer = setTimeout(verder, 1900)); }
    const q = d[s], c = staat.clubs.find((y) => y.id === q.club); $("#tekst").textContent = `Slag ${s + 1}: ${c?.naam || "onbekende club"}${q.afstand != null ? `, ${Math.round(q.afstand)} m` : ""}${q.straf ? ", strafslag" : ""}`;
    if (!q.eind) return speelt && (timer = setTimeout(verder, 1200));
    const l = lijn(q.p, q.eind), bal = document.createElementNS("http://www.w3.org/2000/svg", "circle"), A = b.naar(q.p), B = b.naar(q.eind), duur = rustig ? 1 : 500 + Math.min(900, afstand(q.p, q.eind) * 4), t0 = performance.now(), r0 = Number(svg.style.getPropertyValue("--s")) * 1.5;
    bal.setAttribute("class", "k-vlieg"); svg.append(bal);
    const stap = (t) => { if (weg) return; const f = Math.min(1, Math.max(0, (t - t0) / duur)), e = 1 - (1 - f) ** 2, P = [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e]; l.setAttribute("d", `M${A}L${P}`); bal.setAttribute("cx", P[0]); bal.setAttribute("cy", P[1]); bal.setAttribute("r", r0 * (1 + Math.sin(Math.PI * f) * 0.8)); if (f < 1) frame = requestAnimationFrame(stap); else if (speelt) timer = setTimeout(verder, 650); };
    frame = requestAnimationFrame(stap);
  }
  function verder() {
    if (weg) return;
    if (s < r.holes[holes[n].ref].slagen.length) s++; else if (n < holes.length - 1) { n++; s = -1; } else { zet(false); $("#speel").textContent = "Opnieuw"; return; }
    teken();
  }
  function zet(aan) { speelt = aan; $("#speel").textContent = aan ? "Pauze" : "Verder"; }
  const naar = (x) => { if (x < 0 || x >= holes.length) return; stopKlok(); n = x; s = -1; teken(); };
  $("#vorig").onclick = () => naar(n - 1); $("#volg").onclick = () => naar(n + 1);
  $("#speel").onclick = () => { stopKlok(); if (speelt) return zet(false); if ($("#speel").textContent === "Opnieuw") { n = 0; s = -1; } zet(true); teken(); };
  teken();
  return () => { weg = true; stopKlok(); };
}
