// Advies vragen, en achteraf kijken of het advies klopte.
import { afstand, binnen } from "./geo.js";
import { kiesClub } from "./cijfers.js";
import { ijk, PUTTS, vergelijkClubs, verwachting } from "./slim.js";
import { rondes, staat } from "./opslag.js";
import { alleSlagen, clubProfielen, holesVan, liggingVan, rondeStand } from "./reken.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const m = Math.round, k1 = (x) => x.toFixed(1).replace(".", ",");
/** Mag de app in deze ronde een club aanraden? In een ronde die telt niet (golfregel 4.3). Bij twijfel: niet. */
export const magAdvies = (r) => !!r && (r.telt === false || !!r.oefen);
export const kandidaten = (prof, eerste, lie) => prof.filter((x) => x.normaal && (eerste || x.club.soort !== "driver") && (lie !== "bunker" || ["wedge", "ijzer"].includes(x.club.soort)));

const RUIM = 0.3;                                      // zoveel slagen mag een keuze duurder zijn dan de beste
const gevaar = (x) => x.water + (x.misWater ? 0.3 * x.mis : 0) + x.bunker * 0.4;
/** De beste keuze, met een veilige en een aanvallende ernaast als die er zijn. `prof` mag voor de wind zijn aangepast. */
export function vraagRaad(baan, hole, p, prof, eerste, lie) {
  const kan = kandidaten(prof, eerste, lie); if (!kan.length) return null;
  const l = vergelijkClubs(baan, hole, p, kan, verwachting(prof)); if (!l.length) return null;
  const beste = l[0], goed = l.filter((x) => x.kosten <= beste.kosten + RUIM);
  const veilig = [...goed].sort((a, b) => gevaar(a) - gevaar(b) || a.kosten - b.kosten)[0], aanval = [...goed].sort((a, b) => b.meters - a.meters)[0];
  const uit = [{ soort: "beste", ...beste }];
  if (veilig.club !== beste.club && gevaar(veilig) < gevaar(beste) - 0.03) uit.push({ soort: "veilig", ...veilig });
  if (aanval.club !== beste.club && aanval.meters > beste.meters + 8) uit.push({ soort: "aanval", ...aanval });
  return uit;
}
const KOP = { beste: "Beste keuze", veilig: "Veiliger", aanval: "Aanvallender" };
export function raadTekst(x) {
  const t = [x.rest < 15 ? "kan de green halen" : `laat ongeveer ${m(x.rest)} m over`];
  t.push(x.water >= 0.03 ? `${m(x.water * 100)}% kans op water` : "geen water in de buurt van je landing");
  if (x.bunker >= 0.1) t.push(`${m(x.bunker * 100)}% kans op een bunker`);
  if (x.misWater) t.push("een misser belandt in het water");
  return t.join(", ");
}
export function raadBlok(l) {
  if (!l) return `<section class="blok raad"><p>Hier kan ik geen club kiezen. Vul bij Instellingen je afstanden in.</p></section>`;
  return `<section class="blok raad"><h2>Advies vanaf deze plek</h2>${l.map((x) => `<div class="keus ${x.soort}"><div><small>${KOP[x.soort]}</small><b>${esc(x.club.naam)}</b><p>${raadTekst(x)}.</p></div><div><strong>${k1(x.kosten)}</strong><small>slagen nog</small><button data-raad="${esc(x.club.id)}">Kies</button></div></div>`).join("")}
    <p class="uitleg">${l.length === 1 ? "Geen andere club komt in de buurt. " : ""}${l.some((x) => !x.eigen) ? "Deels nog geschat: van deze clubs zijn te weinig slagen gemeten." : "Berekend met je eigen slagen."} Bomen en hoogteverschil tellen niet mee.</p><button class="link" id="raadweg">Sluiten</button></section>`;
}

// ---------- klopte het advies? ----------
/** Per slag: hoeveel slagen won of verloor je ten opzichte van wat je gemiddeld nodig hebt, en was het de club die de app zou kiezen? */
export function controleer(baan, rs, prof, max = 300) {
  const V = verwachting(prof), uit = [];
  for (const s of alleSlagen(baan, rs).slice(-max)) {
    const hole = baan.holes[s.ref], d = s.naarGreen, eerste = s.i === 0;
    if (!s.eind || s.half || d < 90 || !prof.some((x) => x.club.id === s.club && x.normaal)) continue;
    const na = binnen(s.eind, hole.green) ? PUTTS : V.gras(afstand(s.eind, hole.midden)), winst = (eerste ? V.tee(d) : V.gras(d)) - na - 1 - (s.straf || 0);
    const k = kiesClub(baan, hole, s.p, kandidaten(prof, eerste, s.lie), eerste, prof);
    if (k) uit.push({ winst, gevolgd: k.club.id === s.club, ref: s.ref, ronde: s.ronde });
  }
  const groep = (g) => { const l = uit.filter((x) => x.gevolgd === g); return { n: l.length, winst: l.length ? l.reduce((t, x) => t + x.winst, 0) / l.length : null }; };
  return { n: uit.length, wel: groep(true), niet: groep(false) };
}
/** Verwachte tegenover echte score per par, om te zien waar de app er nog naast zit. */
export function perPar(baan, rs, prof) {
  const V = verwachting(prof), l = rs.flatMap((r) => rondeStand(baan, r).rijen.filter((x) => x.klaar && x.score != null).map((x) => ({ par: x.hole.par, echt: x.score, dacht: V.tee(x.hole.lengte[r.tee] || x.hole.lengte.geel) + 0.2 })));
  return [3, 4, 5].map((par) => { const q = l.filter((x) => x.par === par), g = (k) => q.reduce((t, x) => t + x[k], 0) / q.length; return { par, n: q.length, echt: q.length ? g("echt") : null, dacht: q.length ? g("dacht") : null }; }).filter((x) => x.n);
}
export function toonControle(app, baan) {
  const rs = rondes(), prof = ijk(baan, rs, clubProfielen(staat.clubs, alleSlagen(baan, rs))), c = controleer(baan, rs, prof), par = perPar(baan, rs, prof), GENOEG = 15;
  const regel = (g) => (g.winst == null ? "–" : `${Math.abs(g.winst) < 0.05 ? "gelijk" : `${k1(Math.abs(g.winst))} slag ${g.winst > 0 ? "beter" : "slechter"}`}`);
  const klaar = c.wel.n >= GENOEG && c.niet.n >= GENOEG, scheelt = klaar ? c.wel.winst - c.niet.winst : 0;
  app.innerHTML = `<header class="kop"><h1>Klopt het advies?</h1><p>Hoe goed de app je kent, en wat het advies je opleverde.</p></header>
    <section class="blok"><h2>Advies gevolgd of niet</h2>${c.n ? `<div class="tabelrol"><table class="smalle"><thead><tr><th>Jouw club<th>Slagen<th>Per slag</tr></thead><tbody><tr><th>Als het advies<td>${c.wel.n}<td>${regel(c.wel)}</tr><tr><th>Een andere club<td>${c.niet.n}<td>${regel(c.niet)}</tr></tbody></table></div>
      <p>${!klaar ? `Voor een eerlijk oordeel zijn van elk minstens ${GENOEG} slagen nodig.` : Math.abs(scheelt) < 0.1 ? "Het maakt tot nu toe weinig verschil of je het advies volgt." : scheelt > 0 ? `Met de club van het advies deed je het ${k1(scheelt)} slag per keer beter.` : `Met je eigen keuze deed je het ${k1(-scheelt)} slag per keer beter. Vertrouw daar dus gerust op.`}</p>` : `<p>Nog geen vastgelegde slagen vanaf 90 meter of verder.</p>`}
      <p class="uitleg">Vergeleken met wat je vanaf die afstand gemiddeld nodig hebt. Achteraf berekend, dus ook voor rondes waarin je geen advies kreeg. Je laatste 300 slagen tellen mee. Het is een aanwijzing, geen bewijs: moeilijke plekken en toeval spelen mee.</p></section>
    <section class="blok"><h2>Hoe goed kent de app je clubs?</h2><div>${prof.filter((x) => x.club.soort !== "putter").map((x) => `<div class="staaf ken"><span>${esc(x.club.naam)}</span><i style="width:${Math.min(100, (x.vol / 8) * 100)}%" ${x.vol ? "" : 'class="nul"'}></i><b>${x.vol >= 8 ? "eigen cijfers" : `${x.vol} van 8`}</b></div>`).join("")}</div><p class="uitleg">Vanaf acht volle slagen per club rekent het advies met jouw eigen missers en spreiding. Je afstand schuift al vanaf de eerste slag mee.</p></section>
    ${par.length ? `<section class="blok"><h2>Verwacht en echt</h2><div class="tabelrol"><table class="smalle"><thead><tr><th>Soort hole<th>Keer<th>App denkt<th>Jij echt</tr></thead><tbody>${par.map((x) => `<tr><th>Par ${x.par}<td>${x.n}<td>${k1(x.dacht)}<td>${k1(x.echt)}</tr>`).join("")}</tbody></table></div><p class="uitleg">De app stemt je missers af op je scores${prof[0]?.ijk && prof[0].ijk !== 1 ? `: hij rekent nu met ${k1(prof[0].ijk)} keer zoveel missers als de standaard` : ""}. Hoe dichter de getallen bij elkaar liggen, hoe beter het advies past.</p></section>` : ""}
    <a class="knop" href="#analyse">Naar Analyse</a>`;
}
