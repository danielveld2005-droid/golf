import { vormAnalyse } from "./vorm.js";
import { bewaar, raakInstellingen, rondes, staat } from "./opslag.js";
import { DOELEN, doelStand, alleSlagen, clubProfielen, greenStatistiek, holeStatistiek, rondeStand, trainingsplan, verlies } from "./reken.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const m = (x) => (x == null ? "–" : Math.round(x)), k1 = (x) => (x == null ? "–" : x.toFixed(1).replace(".", ","));
const kort = (d) => new Date(d).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
let periode = "alle", gekozen = null;

function week() {   // maandag van deze week, als sleutel voor afgevinkte oefeningen
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function staven(rijen, max) {   // horizontale staven met de waarde erachter
  return `<div class="staven">${rijen.map((r) => `<div class="staaf" title="${esc(r.tip)}"><span>${esc(r.naam)}</span><div><i class="${r.n ? "" : "nul"}" style="width:${(r.n / max) * 100}%"></i></div><b>${r.label}</b></div>`).join("")}</div>`;
}

function trend(rs, baan) {
  const l = rs.map((r) => ({ r, s: rondeStand(baan, r) })).filter((x) => x.s.gespeeld >= 9).reverse().slice(-20);
  if (l.length < 2) return "";
  const w = innerWidth < 600 ? 350 : 640, h = 180, x = (i) => 30 + (i * (w - 60)) / (l.length - 1), v = l.map((q) => (q.s.punten / q.s.gespeeld) * 18), top = Math.max(40, ...v), y = (p) => h - 24 - (p / top) * (h - 48);
  return `<section class="blok breed"><h2>Punten per ronde</h2><p class="uitleg">Omgerekend naar 18 holes. De stippellijn is 36 punten: precies je handicap.</p>
    <svg class="grafiek trend" viewBox="0 0 ${w} ${h}" role="img" aria-label="Stablefordpunten per ronde"><path class="as" d="M30,${y(0)}H${w - 30}"/><path class="norm" d="M30,${y(36)}H${w - 30}"/><path class="reeks" d="M${v.map((p, i) => `${x(i)},${y(p)}`).join("L")}"/>
    ${l.map((q, i) => `<g><title>${kort(q.r.datum)}: ${m(v[i])} punten per 18 holes</title><circle class="raak" cx="${x(i)}" cy="${y(v[i])}" r="16"/><circle class="punt" cx="${x(i)}" cy="${y(v[i])}" r="5"/></g>`).join("")}
    <text x="${x(0)}" y="${h - 4}">${kort(l[0].r.datum)}</text><text x="${x(l.length - 1)}" y="${h - 4}" text-anchor="end">${kort(l.at(-1).r.datum)}</text><text x="${x(l.length - 1)}" y="${y(v.at(-1)) - 12}" text-anchor="end" class="w">${m(v.at(-1))}</text></svg></section>`;
}

function oefentest(o) {   // score van een oefening bijhouden, zodat je vooruitgang ziet
  const l = (staat.tests || []).filter((t) => t.id === o.id);
  return `<div class="test"><label>Gelukt <input inputmode="numeric" data-test="${esc(o.id)}" data-max="${o.max}" aria-label="Aantal gelukt van ${o.max}"> van ${o.max}</label>${l.length ? `<small>Eerder: ${l.slice(-5).map((t) => t.n).join(", ")}. Beste: ${Math.max(...l.map((t) => t.n))}</small>` : ""}</div>`;
}

function spreiding(p) {
  if (!p?.punten.length) return `<p class="uitleg">Van deze club zijn nog geen volle slagen vastgelegd.</p>`;
  const w = 320, h = 300, top = Math.max(p.normaal || 0, ...p.punten.map((q) => q.langs)) * 1.12, breed = Math.max(40, ...p.punten.map((q) => Math.abs(q.dwars) * 1.15));
  const X = (d) => w / 2 + (d / breed) * (w / 2 - 14), Y = (d) => h - 20 - (d / top) * (h - 40), ringen = [50, 100, 150, 200, 250].filter((r) => r < top);
  return `<svg class="grafiek spreid" viewBox="0 0 ${w} ${h}" role="img" aria-label="Waar je ballen landen met ${esc(p.club.naam)}"><path class="norm" d="M${w / 2},${Y(0)}V10"/>
    ${ringen.map((r) => `<path class="as" d="M14,${Y(r)}H${w - 14}"/><text x="14" y="${Y(r) - 4}">${r} m</text>`).join("")}
    ${p.punten.map((q) => `<g><title>${esc(q.ref)}, ${kort(q.datum)}: ${m(q.langs)} m, ${m(Math.abs(q.dwars))} m ${q.dwars < 0 ? "links" : "rechts"}</title><circle class="raak" cx="${X(q.dwars)}" cy="${Y(q.langs)}" r="12"/><circle class="punt" cx="${X(q.dwars)}" cy="${Y(q.langs)}" r="4.5"/></g>`).join("")}</svg>
    <p>${p.links} links, ${p.recht} recht, ${p.rechts} rechts <span class="uitleg">(recht is binnen 10 m van je richtlijn)</span></p>`;
}

export function toonAnalyse(app, baan) {
  const alle = rondes(), rs = periode === "alle" ? alle : alle.slice(0, Number(periode));
  if (!alle.some((r) => Object.values(r.holes).some((h) => h.klaar))) {
    app.innerHTML = `<header class="kop"><h1>Analyse</h1></header><section class="blok"><h2>Nog niets te analyseren</h2><p>Speel een ronde en leg je slagen vast. Na de eerste hole zie je hier al je clubs en holes, en na een paar rondes worden de cijfers betrouwbaar.</p></section>`;
    return;
  }
  const prof = clubProfielen(staat.clubs, alleSlagen(baan, rs)), v = verlies(baan, rs, prof), hs = holeStatistiek(baan, rs).filter((h) => h.n), g = greenStatistiek(baan, rs), plan = trainingsplan(v), wk = week();
  gekozen = prof.find((p) => p.club.id === gekozen)?.club.id || [...prof].sort((a, b) => b.vol - a.vol)[0]?.club.id;
  const max = Math.max(1, ...v.lijst.map((x) => x.per18)), weinig = v.metSlagen < 54, doelen = staat.instellingen.doelen || {};
  app.innerHTML = `<header class="kop"><h1>Analyse</h1><p><label>Periode <select id="periode">${[["alle", "alle rondes"], ["5", "laatste 5 rondes"], ["10", "laatste 10 rondes"]].map(([a, b]) => `<option value="${a}" ${a === periode ? "selected" : ""}>${b}</option>`).join("")}</select></label></p></header>
    <div class="knoppen"><a class="knop" href="#verloop">Handicapverloop</a><a class="knop" href="#watals">Wat als…</a><a class="knop" href="#prestaties">Prestaties</a><a class="knop" href="#seizoen">Seizoen</a><a class="knop" href="#controle">Klopt het advies?</a></div>
    ${weinig ? `<p class="let-op">Je slagen zijn gemeten op ${v.metSlagen} holes. Zie de cijfers over clubs en verloren slagen als een eerste indruk; vanaf ongeveer drie rondes van 18 holes wordt het betrouwbaarder.</p>` : ""}
    <div class="analyse">${trend(rs, baan)}
    <section class="blok"><h2>Waar verlies je slagen?</h2><p class="uitleg">Gemiddeld per 18 holes.</p>${staven(v.lijst.map((x) => ({ naam: x.naam, n: x.per18, label: k1(x.per18), tip: x.uitleg })), max)}
      <details><summary>Zo is dit geteld</summary><ul>${v.lijst.map((x) => `<li><b>${x.naam}:</b> ${x.uitleg}.</li>`).join("")}</ul></details></section>
    <section class="blok"><h2>Trainen deze week</h2>${plan.length ? `<ul class="plan">${plan.map((o) => `<li><label><input type="checkbox" data-oef="${esc(o.id)}" ${staat.gedaan[wk + "|" + o.id] ? "checked" : ""}><span><b>${o.titel}</b><small>${o.deel}</small>${o.tekst}</span></label>${o.max ? oefentest(o) : ""}</li>`).join("")}</ul>` : "<p>Er springt nog geen zwak punt uit.</p>"}</section>
    <section class="blok breed"><h2>Je doelen</h2><p class="uitleg">Je huidige stand is het gemiddelde van je laatste vijf rondes.</p><ul class="doelen">${Object.entries(DOELEN).map(([id, d]) => { const nu = d.nu(baan, alle, staat.instellingen), w = doelen[id], st = w != null ? doelStand(id, w, nu) : null; return `<li><span><b>${d.naam}</b><small>Nu ${k1(nu)}</small></span><label>Doel <input inputmode="decimal" data-doel="${id}" value="${w == null ? "" : String(w).replace(".", ",")}"></label><em class="${st?.gehaald ? "ok" : ""}">${st ? st.tekst : ""}</em></li>`; }).join("")}</ul></section>
    <section class="blok breed"><h2>Je clubs</h2><div class="tabelrol"><table><thead><tr><th>Club<th>Slagen<th>Rekent met<th>Meestal<th>Goede slag<th>Missers<th>Richting</tr></thead><tbody>${prof.map((p) => `<tr class="kies" data-club="${esc(p.club.id)}" aria-selected="${p.club.id === gekozen}"><th><button>${esc(p.club.naam)}</button><td>${p.vol}<td><b>${m(p.normaal)}</b>${p.vol ? "" : p.normaal ? " <small>schatting</small>" : ""}<td>${p.vol >= 3 ? `${m(p.laag)}–${m(p.hoog)}` : "–"}<td>${p.vol >= 3 ? m(p.goed) : "–"}<td>${p.vol >= 3 ? m(p.mis * 100) + "%" : "–"}<td>${p.nDwars >= 3 ? (Math.abs(p.dwars) < 3 ? "recht" : `${m(Math.abs(p.dwars))} m ${p.dwars < 0 ? "links" : "rechts"}`) : "–"}</tr>`).join("")}</tbody></table></div>
      <p class="uitleg">Meters, inclusief uitrollen. Korte slagen naar de green en halve swings tellen niet mee.</p></section>
    <section class="blok"><h2>Spreiding ${esc(prof.find((p) => p.club.id === gekozen)?.club.naam)}</h2>${spreiding(prof.find((p) => p.club.id === gekozen))}<p class="uitleg">Tik in de tabel op een andere club. De richting is gemeten ten opzichte van je richtpunt.</p></section>
    ${vormAnalyse(baan, prof.find((p) => p.club.id === gekozen)?.club)}
    <section class="blok"><h2>Op de green</h2>${g.n ? `<div class="cijfers"><div><strong>${k1(g.putts / g.n)}</strong>putts per hole</div><div><strong>${m((g.een / g.n) * 100)}%</strong>één putt</div><div><strong>${m((g.drie / g.n) * 100)}%</strong>drie of meer</div></div>
      ${g.metPlek ? `<p>Eerste bal op de green, ten opzichte van de vlag: <b>${g.kort}</b> te kort, <b>${g.lang}</b> te lang, <b>${g.links}</b> links, <b>${g.rechts}</b> rechts (van ${g.metPlek}).</p>` : `<p class="uitleg">Tik tijdens je ronde aan waar je bal op de green ligt, dan zie je hier of je te kort of te lang bent.</p>`}` : ""}</section>
    <section class="blok breed"><h2>Je holes</h2><div class="tabelrol"><table><thead><tr><th>Hole<th>Par<th>Gespeeld<th>Score<th>Punten<th>Putts<th class="tekst">Valkuil</tr></thead><tbody>${hs.sort((a, b) => a.punten - b.punten).map((h) => `<tr><th><i class="lus ${h.hole.lus}">${h.hole.nr}</i> ${baan.lussen[h.hole.lus]}<td>${h.hole.par}<td>${h.n}<td>${k1(h.score)}<td>${k1(h.punten)}<td>${k1(h.putts)}<td class="tekst">${h.valkuil}</tr>`).join("")}</tbody></table></div><p class="uitleg">Lastigste hole bovenaan.</p></section></div>`;
  app.querySelector("#periode").onchange = (e) => { periode = e.target.value; toonAnalyse(app, baan); };
  app.querySelectorAll(".kies").forEach((el) => { el.onclick = () => { gekozen = el.dataset.club; const y = scrollY; toonAnalyse(app, baan); scrollTo(0, y); }; });
  app.querySelectorAll("[data-doel]").forEach((el) => { el.onchange = () => {
    const n = Number(el.value.replace(",", ".")), d = { ...doelen };
    if (!el.value.trim()) delete d[el.dataset.doel]; else if (Number.isFinite(n) && n >= 0 && n < 100) d[el.dataset.doel] = n;
    staat.instellingen.doelen = d; raakInstellingen(); const y = scrollY; toonAnalyse(app, baan); scrollTo(0, y);
  }; });
  app.querySelectorAll("[data-test]").forEach((el) => { el.onchange = () => {
    const n = Number(el.value);
    if (!el.value.trim() || !Number.isInteger(n) || n < 0 || n > Number(el.dataset.max)) { el.value = ""; return; }
    (staat.tests ||= []).push({ id: el.dataset.test, n, t: Date.now() }); staat.gedaan[wk + "|" + el.dataset.test] = true; bewaar();
    const y = scrollY; toonAnalyse(app, baan); scrollTo(0, y);
  }; });
  app.querySelectorAll("[data-oef]").forEach((el) => { el.onchange = () => { staat.gedaan[wk + "|" + el.dataset.oef] = el.checked; bewaar(); }; });
}
