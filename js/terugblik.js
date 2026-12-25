// Schermen om vooruit en terug te kijken: speelplannen, handicapverloop, "wat als", prestaties en seizoen.
import { ijk } from "./slim.js";
import { geschat, moeilijk, nodig, prestaties, seizoen, speelplan, verloop, watAls } from "./cijfers.js";
import { holeSvg } from "./kaart.js";
import { rondes, staat } from "./opslag.js";
import { alleSlagen, clubProfielen, verlies } from "./reken.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const k1 = (x) => (x == null ? "–" : x.toFixed(1).replace(".", ",")), m = Math.round, kort = (d) => new Date(d).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
const lus = (h) => `<i class="lus ${h.lus}">${h.nr}</i>`, leeg = (titel) => `<header class="kop"><h1>${titel}</h1></header><section class="blok"><p>Hier is nog geen gespeelde ronde voor. Speel een ronde of voer een oude kaart in.</p><a class="knop" href="#oud">Oude kaart invoeren</a></section>`;
const prof = (baan) => ijk(baan, rondes(), clubProfielen(staat.clubs, alleSlagen(baan, rondes())));

// ---------- plan voor moeilijke holes ----------
export function toonPlannen(app, baan) {
  const l = moeilijk(baan, rondes()).slice(0, 3), i = staat.instellingen, pr = prof(baan);
  if (!l.length) { app.innerHTML = leeg("Je moeilijkste holes"); return; }
  app.innerHTML = `<header class="kop"><h1>Je moeilijkste holes</h1><p>Per hole een plan om 2 punten te halen, vanaf tee ${esc(i.tee)}.</p></header><div class="plannen">${l.map(({ hole, n, score, punten }) => {
    const p = speelplan(baan, hole, i, pr);
    if (!p) return "";
    const kaart = holeSvg(baan, hole, { slagen: p.stappen.map((s) => ({ p: s.van })), green: hole.midden }).html, risico = (s) => [s.water >= 0.05 ? `${m(s.water * 100)}% kans op water` : "", s.bunker >= 0.1 ? `${m(s.bunker * 100)}% kans op een bunker` : "", s.misWater ? "een misser belandt in het water" : ""].filter(Boolean).join(", ");
    return `<section class="blok"><h2>${lus(hole)} ${baan.lussen[hole.lus]} ${hole.nr}</h2><p class="uitleg">Par ${hole.par}, ${hole.lengte[i.tee]} m. Jij slaat hier gemiddeld ${k1(score)} en haalt ${k1(punten)} punten (${n} ${n === 1 ? "ronde" : "rondes"}).</p>
      <p class="doelregel"><strong>${p.doel}</strong> slagen is genoeg voor 2 punten</p>${kaart}
      <ol class="stappen">${p.stappen.map((s) => `<li><b>${s.half ? "Kort slagje met " : ""}${esc(s.club.naam)}</b><span>${m(s.meters)} m${s.rest ? `, dan nog ${m(s.rest)} m` : ", naar de green"}</span>${risico(s) ? `<small class="let">${risico(s)}</small>` : ""}</li>`).join("")}<li><b>Twee putts</b></li></ol>
      <p>${p.over > 0 ? `Dan houd je nog <b>${p.over} ${p.over === 1 ? "slag" : "slagen"}</b> over. Je hoeft dus niets te forceren na een misser.` : p.over === 0 ? "Dit past precies: een misser kost je een punt." : "Twee punten is hier krap. Met één punt ben je ook goed bezig."}</p><a class="knop" href="#boek/${hole.ref}">Open in baanboekje</a></section>`; }).join("")}</div>
    <p class="uitleg">Dit plan rekent met je clubafstanden en houdt rekening met missers, water en bunkers, niet met bomen. Zolang je weinig slagen hebt gemeten, zijn de kansen een ruwe schatting.</p>`;
}

// ---------- handicapverloop ----------
function grafiek(v) {
  const w = innerWidth < 600 ? 350 : 640, h = 230, alles = v.flatMap((x) => [x.sd, x.hcp]).filter((x) => x != null), lo = Math.floor(Math.min(...alles) - 1), hi = Math.ceil(Math.max(...alles) + 1);
  const x = (i) => 34 + (i * (w - 74)) / Math.max(1, v.length - 1), y = (q) => 14 + ((hi - q) / (hi - lo)) * (h - 44), H = v.map((q, i) => [i, q.hcp]).filter((q) => q[1] != null), stap = hi - lo > 12 ? 5 : 2, lijnen = [];
  for (let q = Math.ceil(lo / stap) * stap; q <= hi; q += stap) lijnen.push(q);
  return `<svg class="grafiek trend" viewBox="0 0 ${w} ${h}" role="img" aria-label="Dagresultaten en handicap per ronde">${lijnen.map((q) => `<path class="as" d="M34,${y(q)}H${w - 40}"/><text x="28" y="${y(q) + 4}" text-anchor="end">${q}</text>`).join("")}
    ${H.length > 1 ? `<path class="hcplijn" d="M${H.map(([i, q]) => `${x(i)},${y(q)}`).join("L")}"/>` : ""}
    ${v.map((q, i) => `<g><title>${kort(q.r.datum)}: dagresultaat ${k1(q.sd)}${q.hcp != null ? `, handicap ${k1(q.hcp)}` : ""}</title><circle class="raak" cx="${x(i)}" cy="${y(q.sd)}" r="14"/><circle class="punt" cx="${x(i)}" cy="${y(q.sd)}" r="5"/></g>`).join("")}
    ${H.length ? `<text class="w" x="${x(H.at(-1)[0]) + 8}" y="${y(H.at(-1)[1]) + 5}">${k1(H.at(-1)[1])}</text>` : ""}<text x="34" y="${h - 4}">${kort(v[0].r.datum)}</text><text x="${w - 40}" y="${h - 4}" text-anchor="end">${kort(v.at(-1).r.datum)}</text></svg>
    <p class="legenda"><span><i class="stip"></i>Dagresultaat</span><span><i class="streepje"></i>Handicap op die dag</span></p>`;
}
export function toonVerloop(app, baan) {
  const v = verloop(baan, rondes()), i = staat.instellingen, doel = i.doelen?.hcp, tabel = i.tabel || "heren", s = geschat(v);
  if (!v.length) { app.innerHTML = leeg("Handicapverloop"); return; }
  const rij = (l) => { const a = nodig(baan, i.hcp, l, i.tee, tabel, i.hcp - 0.1), b = doel != null && doel < i.hcp ? nodig(baan, i.hcp, l, i.tee, tabel, doel) : null; return a && `<tr><th>${l.map((x) => baan.lussen[x]).join(" + ")}<td><b>${a.punten}</b><td>${a.slagen}${doel != null && doel < i.hcp ? `<td>${b.punten}` : ""}</tr>`; };
  const beste = [...v].sort((a, b) => a.sd - b.sd).slice(0, 3);
  app.innerHTML = `<header class="kop"><h1>Handicapverloop</h1><p>Je handicap is nu ${k1(i.hcp)}. Lager is beter.</p></header>
    <section class="blok">${v.length > 1 ? grafiek(v) : ""}<p>Je beste dagresultaten: ${beste.map((x) => `<b>${k1(x.sd)}</b> (${kort(x.r.datum)})`).join(", ")}.</p></section>
    <section class="blok"><h2>Zo ga je omlaag</h2><p>Dit heb je nodig voor een dagresultaat onder je handicap, vanaf tee ${esc(i.tee)}. Het aantal slagen is het maximum.${doel != null && doel < i.hcp ? " In de laatste kolom staan de punten voor een dagresultaat zo laag als je doel." : ""}</p>
      <div class="tabelrol"><table><thead><tr><th>Lus<th>Punten<th>Slagen${doel != null && doel < i.hcp ? `<th>Doel ${k1(doel)}` : ""}</tr></thead><tbody>${[["P"], ["A"], ["K"], ["P", "A"], ["A", "K"], ["K", "P"]].map(rij).join("")}</tbody></table></div>
      <p>Je handicap is het gemiddelde van je beste 8 van de laatste 20 dagresultaten. Eén goede ronde trekt hem dus maar een klein stukje omlaag, een paar goede rondes wel echt.</p>
      ${s != null ? `<p>Met de kaarten in deze app kom je uit op <b>${k1(s)}</b>.</p>` : `<p class="uitleg">In de app staan ${v.length} dagresultaten. Vanaf 20 kan ik je handicap ook zelf narekenen.</p>`}
      ${doel == null ? `<p class="uitleg">Vul bij <a href="#analyse">Analyse</a> een handicapdoel in, dan zie je hier ook wat je daarvoor nodig hebt.</p>` : ""}</section>
    <p class="uitleg">Overgenomen kaarten hebben het dagresultaat van golf.nl. De handicap van toen is daaruit teruggerekend, op ongeveer 0,1 nauwkeurig. Bij rondes uit deze app is het dagresultaat een schatting; golf.nl bepaalt de officiële waarde.</p>`;
}

// ---------- wat als ----------
export function toonAls(app, baan) {
  const a = watAls(baan, rondes());
  if (!a) { app.innerHTML = leeg("Wat als…"); return; }
  const top = a.rijen[0], max = Math.max(1, ...a.rijen.map((x) => x.winst));
  app.innerHTML = `<header class="kop"><h1>Wat als…</h1><p>Je haalt nu gemiddeld ${k1(a.nu)} punten per 18 holes.</p></header>
    <section class="blok">${a.rijen.map((x) => `<div class="als"><b>${x.naam}</b><div class="staaf"><span>${k1(a.nu + x.winst)} punten</span><div><i class="${x.winst ? "" : "nul"}" style="width:${(x.winst / max) * 100}%"></i></div><b>+${k1(x.winst)}</b></div><small>${x.par ? `gemiddeld ${k1(x.n)} van zulke holes per 18` : `nu ${k1(x.n)} holes zonder punten per 18`}</small></div>`).join("")}</section>
    <p class="let-op">Eén slag minder op elke par 5 brengt je van <b>${k1(a.nu)}</b> naar <b>${k1(a.nu + top.winst)}</b> punten per 18 holes. Dat zijn maar ${k1(top.n)} slagen per ronde.</p>
    <p class="uitleg">Par 4 levert samen het meest op, omdat je er veel meer van speelt. Uitgerekend over ${a.holes} gespeelde holes. Op holes met nul punten levert één slag minder soms nog niets op; dat is hierin meegeteld.</p><a class="knop" href="#plannen">Plan voor je moeilijkste holes</a>`;
}

// ---------- prestaties ----------
export function toonPrestaties(app, baan) {
  const l = prestaties(baan, rondes()), klaar = l.filter((x) => x.ronde);
  app.innerHTML = `<header class="kop"><h1>Prestaties</h1><p>${klaar.length} van de ${l.length} gehaald.</p></header><div class="kolommen">${[...new Set(l.map((x) => x.groep))].map((g) => `<section class="blok"><h2>${g}</h2><ul class="prestaties">${l.filter((x) => x.groep === g).map((x) => `<li class="${x.ronde ? "ok" : ""}"><span aria-hidden="true">${x.ronde ? "✓" : ""}</span><div><b>${x.naam}</b><small>${x.ronde ? `<a href="#kaart/${x.ronde.id}">gehaald op ${new Date(x.ronde.datum).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" })}</a>` : `nog niet gehaald${x.stand ? `, ${x.stand}` : ""}`}</small></div></li>`).join("")}</ul></section>`).join("")}</div>`;
}
/** Nieuwe mijlpalen van precies deze ronde, voor in het verslag. */
export const nieuwGehaald = (baan, r) => prestaties(baan, rondes()).filter((x) => x.ronde === r).map((x) => x.naam);

// ---------- seizoen ----------
export function toonSeizoen(app, baan, jaar) {
  const alle = rondes(), jaren = [...new Set(alle.map((r) => new Date(r.datum).getFullYear()))].sort((a, b) => b - a);
  if (!jaren.length) { app.innerHTML = leeg("Je seizoen"); return; }
  const j = jaren.includes(Number(jaar)) ? Number(jaar) : jaren[0], s = seizoen(baan, alle, j), v = verlies(baan, s.rondes, prof(baan)), top = Math.max(1, ...s.maanden), naam = (r) => r.lussen.map((x) => baan.lussen[x]).join(" + ");
  const holes = (l) => `<ul class="uitslag">${l.map((x) => `<li>${lus(x.hole)}<span>${baan.lussen[x.hole.lus]} ${x.hole.nr}, par ${x.hole.par}</span><b>${k1(x.score)} slagen</b></li>`).join("")}</ul>`, punten = [];
  if (v.metSlagen >= 18) v.lijst.filter((x) => x.n).slice(0, 2).forEach((x) => punten.push(`${x.naam}: gemiddeld ${k1(x.per18)} verloren slagen per 18 holes.`));
  const laag = s.perPar[0], hoog = s.perPar.at(-1);
  if (s.perPar.length > 1 && hoog.punten - laag.punten >= 0.1) punten.push(`Par ${laag.par}: gemiddeld ${k1(laag.punten)} punten per hole, tegen ${k1(hoog.punten)} op par ${hoog.par}.`);
  if (s.lastig[0]) punten.push(`${baan.lussen[s.lastig[0].hole.lus]} ${s.lastig[0].hole.nr}: hier laat je de meeste slagen liggen.`);
  app.innerHTML = `<header class="kop"><h1>Seizoen ${j}</h1>${jaren.length > 1 ? `<p><label>Jaar <select id="jaar">${jaren.map((x) => `<option ${x === j ? "selected" : ""}>${x}</option>`).join("")}</select></label></p>` : ""}</header>
    <div class="cijfers"><div><strong>${s.rondes.length}</strong>${s.rondes.length === 1 ? "ronde" : "rondes"}</div><div><strong>${s.holes}</strong>holes</div><div><strong>${k1(s.gem)}</strong>punten per 18</div>${s.hcpTot != null && s.hcpVan !== s.hcpTot ? `<div><strong>${k1(s.hcpVan)} → ${k1(j === new Date().getFullYear() ? staat.instellingen.hcp : s.hcpTot)}</strong>handicap</div>` : ""}</div>
    <div class="analyse"><section class="blok"><h2>Beste ronde</h2>${s.beste ? `<p><a href="#kaart/${s.beste.r.id}"><b>${s.beste.s.punten} punten</b> op ${naam(s.beste.r)}</a>, ${kort(s.beste.r.datum)}${s.beste.s.slagen ? `, ${s.beste.s.slagen} slagen` : ""}.</p>` : `<p class="uitleg">Nog geen negen holes achter elkaar.</p>`}${s.besteSd ? `<p>Laagste dagresultaat: <b>${k1(s.besteSd.sd)}</b> op ${kort(s.besteSd.r.datum)}.</p>` : ""}${s.eerst != null ? `<p>Eerste helft van je rondes: ${k1(s.eerst)} punten per 18. Laatste helft: <b>${k1(s.laatst)}</b>.</p>` : ""}</section>
    <section class="blok"><h2>Werk aan</h2>${punten.length ? `<ul>${punten.map((x) => `<li>${x}</li>`).join("")}</ul>` : `<p class="uitleg">Nog te weinig gegevens.</p>`}</section>
    <section class="blok"><h2>Rondes per maand</h2><div class="maanden" role="img" aria-label="${s.maanden.map((n, q) => n ? `${n} in ${new Date(2026, q).toLocaleDateString("nl-NL", { month: "long" })}` : "").filter(Boolean).join(", ")}">${s.maanden.map((n, q) => `<div><b>${n || ""}</b><i style="height:${(n / top) * 70}px"></i><small>${"jfmamjjasond"[q]}</small></div>`).join("")}</div></section>
    <section class="blok"><h2>Je scores</h2>${[["Birdie of beter", s.birdies], ["Par", s.pars], ["Bogey", s.bogeys], ["Dubbel-bogey", s.dubbel], ["Meer of streep", s.meer]].map(([t, n]) => `<div class="staaf"><span>${t}</span><div><i class="${n ? "" : "nul"}" style="width:${s.holes ? (n / s.holes) * 100 : 0}%"></i></div><b>${n}</b></div>`).join("")}</section>
    <section class="blok"><h2>Beste holes</h2>${holes(s.goed)}</section><section class="blok"><h2>Moeilijkste holes</h2>${holes(s.lastig)}</section></div>`;
  app.querySelector("#jaar")?.addEventListener("change", (e) => { location.hash = `#seizoen/${e.target.value}`; });
}
