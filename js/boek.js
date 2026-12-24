// Baanboekje: een hole thuis voorbereiden, met hindernissen, je eigen slagen en een notitie.
import { afstand, lijnLengte, langsDwars, teePunt } from "./geo.js";
import { holeSvg, tikPunt } from "./kaart.js";
import { raakNotitie, rondes, staat } from "./opslag.js";
import { vergelijkClubs } from "./slim.js";
import { alleSlagen, clubProfielen, holeStatistiek } from "./reken.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const m = Math.round;

/** Plek langs de speellijn: hoe ver vanaf het begin, en hoeveel meter ernaast (+ = rechts). */
export function opLijn(p, lijn) {
  let beste = null, cum = 0;
  lijn.slice(1).forEach((b, i) => {
    const a = lijn[i], L = afstand(a, b), { langs, dwars } = langsDwars(a, b, p), t = Math.max(0, Math.min(L, langs));
    const d = Math.hypot(langs - t, dwars);
    if (!beste || d < beste.d) beste = { d, langs: cum + t, dwars: langs >= 0 && langs <= L ? dwars : Math.sign(dwars) * d };
    cum += L;
  });
  return beste;
}
export function hindernissen(baan, hole, tee) {
  const begin = opLijn(tee, hole.lijn).langs, eind = lijnLengte(hole.lijn), uit = [];
  for (const [soort, naam] of [["bunker", "Bunker"], ["water", "Water"]]) for (const ring of baan.vlakken[soort]) {
    // randen fijner maken: lange waterkanten hebben weinig hoekpunten
    const fijn = ring.slice(1).flatMap((b, i) => { const a = ring[i], n = Math.max(1, Math.ceil(afstand(a, b) / 5)); return n > 200 ? [] : Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
    const q = fijn.map((p) => ({ ...opLijn(p, hole.lijn), p })).filter((x) => x.d < 28 && x.langs - begin > 30 && x.langs < eind + 5);
    if (!q.length) continue;
    const dw = q.map((x) => x.dwars), l = q.map((x) => x.langs - begin);
    const opVolgorde = [...q].sort((x, y) => x.langs - y.langs);
    uit.push({ begin: opVolgorde[0].p, eind: opVolgorde.at(-1).p, naam, van: m(Math.min(...l)), tot: m(Math.max(...l)), kant: Math.min(...dw) < -4 && Math.max(...dw) > 4 ? "over de lijn" : dw.reduce((s, x) => s + x, 0) < 0 ? "links" : "rechts" });
  }
  return uit.sort((a, b) => a.van - b.van);
}

export function toonBoek(app, baan, ref) {
  const refs = ["P", "A", "K"].flatMap((l) => Array.from({ length: 9 }, (_, i) => l + (i + 1)));
  const n = Math.max(0, refs.indexOf(ref)), hole = baan.holes[refs[n]], tee = teePunt(hole, staat.instellingen.tee), rs = rondes();
  const st = holeStatistiek(baan, rs).find((x) => x.hole === hole), eigen = alleSlagen(baan, rs).filter((s) => s.ref === hole.ref);
  let plan = [];
  const prof = clubProfielen(staat.clubs, alleSlagen(baan, rs)), langste = Math.max(120, ...prof.map((x) => x.normaal || 0)), pct = (x) => (x < 0.02 ? "–" : m(x * 100) + "%");
  const keus = vergelijkClubs(baan, hole, tee, prof, langste).slice(0, 4), zonder = prof.filter((x) => !x.normaal).map((x) => x.club.naam);
  app.innerHTML = `<header class="holekop ${hole.lus}"><a class="pijl" href="#boek/${refs[(n + 26) % 27]}" aria-label="Vorige hole">‹</a><div><h1>${baan.lussen[hole.lus]} ${hole.nr}</h1><p>Par ${hole.par}, ${hole.lengte[staat.instellingen.tee]} m van ${staat.instellingen.tee}</p></div><a class="pijl" href="#boek/${refs[(n + 1) % 27]}" aria-label="Volgende hole">›</a></header>
    <div class="speel"><div class="links"><div id="kaart"></div></div><div class="rechts">
      <section class="blok"><h2>Je plan</h2><div id="plan"></div></section>
      ${keus.length ? `<section class="blok"><h2>Slimste eerste slag: ${esc(keus[0].club.naam)}</h2><div class="tabelrol"><table><thead><tr><th>Club<th>Goed<th>Water<th>Bunker<th>Nog</tr></thead><tbody>${keus.map((x) => `<tr><th>${esc(x.club.naam)}<td>${pct(x.goed)}<td>${pct(x.water)}<td>${pct(x.bunker)}<td>${m(x.rest)} m</tr>`).join("")}</tbody></table></div><p class="uitleg">Goed is fairway of green. ${keus.some((x) => !x.eigen) ? "De kansen zijn nog een ruwe schatting; vanaf acht slagen per club rekent de app met jouw spreiding." : "Berekend met jouw eigen spreiding."} Bomen tellen niet mee.${zonder.length ? ` ${esc(zonder.join(", "))} ontbreekt, omdat je afstand nog onbekend is.` : ""}</p></section>` : ""}
      <section class="blok"><h2>Hindernissen</h2>${(() => { const h = hindernissen(baan, hole, tee); return h.length ? `<ul class="hinder">${h.map((x) => `<li><span>${x.naam} ${x.kant}</span><b>${x.van === x.tot ? x.van : `${x.van} tot ${x.tot}`} m</b></li>`).join("")}</ul><p class="uitleg">Gemeten vanaf je tee, langs de speellijn.</p>` : `<p class="uitleg">Geen bunkers of water dicht bij de speellijn.</p>`; })()}</section>
      <section class="blok"><h2>Jouw notitie</h2><textarea id="notitie" rows="3" aria-label="Notitie bij deze hole" placeholder="Bijvoorbeeld: links aanhouden, green loopt naar achteren af">${esc(staat.notities?.[hole.ref]?.tekst)}</textarea><p class="uitleg">Deze zie je tijdens het spelen terug.</p></section>
      ${st.n ? `<section class="blok"><h2>Jij op deze hole</h2><div class="cijfers"><div><strong>${st.score == null ? "–" : st.score.toFixed(1).replace(".", ",")}</strong>slagen</div><div><strong>${st.punten.toFixed(1).replace(".", ",")}</strong>punten</div><div><strong>${st.n}</strong>keer gespeeld</div></div><p>${st.valkuil ? `Let op: ${st.valkuil}.` : ""}</p></section>` : ""}
      <a class="knop" href="#start">Naar begin</a></div></div>`;
  const teken = () => {
    const k = holeSvg(baan, hole, { slagen: [tee, ...plan].map((p) => ({ p })), sporen: eigen.map((s) => s.eind).filter(Boolean) });
    app.querySelector("#kaart").innerHTML = k.html;
    app.querySelector("#kaart svg").onclick = (e) => { plan.push(tikPunt(e.currentTarget, e, k.b)); teken(); };
    const punten = [tee, ...plan];
    app.querySelector("#plan").innerHTML = plan.length ? `<ul class="hinder">${plan.map((p, i) => `<li><span>Slag ${i + 1}</span><b>${m(afstand(punten[i], p))} m</b></li>`).join("")}<li><span>Dan nog naar de green</span><b>${m(afstand(punten.at(-1), hole.midden))} m</b></li></ul><button id="wis">Opnieuw</button>` : `<p class="uitleg">Tik op de kaart waar je eerste slag moet landen. Tik daarna door voor de volgende slagen.${eigen.length ? " De paarse punten zijn plekken waar je eerder lag." : ""}</p>`;
    app.querySelector("#wis")?.addEventListener("click", () => { plan = []; teken(); });
  };
  app.querySelector("#notitie").onchange = (e) => raakNotitie(hole.ref, e.target.value.trim());
  teken();
}
