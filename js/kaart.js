// Tekent een hole als SVG, gedraaid zodat je altijd naar boven speelt.
import { binnen, xy, vanXy } from "./geo.js";

const veilig = (n) => n.toFixed(1);
/** Omrekening tussen posities en tekening. van = onderkant, naar = bovenkant. */
export function beeld(van, naar) {
  const [dx, dy] = xy(naar, van), L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  return {
    naar: (p) => { const [x, y] = xy(p, van); return [x * uy - y * ux, -(x * ux + y * uy)]; },
    terug: ([a, b]) => vanXy([a * uy - b * ux, -a * ux - b * uy], van),
  };
}
const pad = (b, ring, dicht = true) => "M" + ring.map((p) => b.naar(p).map(veilig).join(",")).join("L") + (dicht ? "Z" : "");

export function kader(b, punten, marge) {
  const q = punten.map(b.naar), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const x = Math.min(...xs) - marge, y = Math.min(...ys) - marge;
  return [x, y, Math.max(...xs) + marge - x, Math.max(...ys) + marge - y];
}

export function vlakkenSvg(baan, b, [x, y, w, h], hole, zonderGreen) {
  const ziet = (ring) => ring.some((p) => { const [a, c] = b.naar(p); return a > x - 60 && a < x + w + 60 && c > y - 60 && c < y + h + 60; });
  const laag = (k, ringen) => `<path class="v-${k}" d="${ringen.map((r) => pad(b, r)).join("")}"/>`;
  const uit = ["rough", "fairway", "water", "tee"].map((k) => laag(k, baan.vlakken[k].filter((r) => k === "water" || ziet(r))));
  const eiland = (baan.vlakken.eiland || []).filter(ziet), erop = (r) => eiland.some((x) => binnen(r[0], x));
  if (eiland.length) uit.splice(3, 0, laag("eiland", eiland), laag("rough", baan.vlakken.rough.filter(erop)), laag("fairway", baan.vlakken.fairway.filter(erop)));   // boven het water
  if (!zonderGreen) uit.push(laag("green", baan.vlakken.green.filter(ziet)));
  uit.push(laag("bunker", baan.vlakken.bunker.filter(ziet)), laag("eigengreen", [hole.green]));
  return uit.join("");
}

export function holeSvg(baan, hole, { slagen = [], green, vlag, ik, doel, sporen = [] } = {}) {
  const b = beeld(hole.lijn[0], hole.midden), k = kader(b, [...hole.lijn, ...hole.green, ...slagen.map((s) => s.p)], 28);
  const min = k[3] * 0.5; if (k[2] < min) { k[0] -= (min - k[2]) / 2; k[2] = min; }
  const s = k[3] / 100;   // maat voor tekens, onafhankelijk van de lengte van de hole
  const bol = (p, r, c, t = "") => { const [x, y] = b.naar(p); return `<circle class="${c}" cx="${veilig(x)}" cy="${veilig(y)}" r="${r * s}"/>${t && `<text x="${veilig(x)}" y="${veilig(y + s)}" font-size="${2.8 * s}" class="k-nr">${t}</text>`}`; };
  const baanlijn = [...slagen.map((x) => x.p), ...(green && slagen.length ? [green] : [])];
  return { b, html: `<svg class="kaart" viewBox="${k.map(veilig).join(" ")}" role="img" aria-label="Kaart van hole ${hole.ref}" style="--s:${s}">
    <rect class="v-grond" x="${k[0]}" y="${k[1]}" width="${k[2]}" height="${k[3]}"/>${vlakkenSvg(baan, b, k, hole)}
    <path class="k-lijn" d="${pad(b, hole.lijn, false)}"/>
    ${sporen.map((p) => bol(p, 1, "k-spoor")).join("")}
    ${doel && (ik || slagen.length) ? `<path class="k-doel" d="${pad(b, [ik || slagen.at(-1).p, doel], false)}"/>${bol(doel, 1.6, "k-doelpunt")}` : ""}
    ${baanlijn.length > 1 ? `<path class="k-slag" d="${pad(b, baanlijn, false)}"/>` : ""}
    ${slagen.map((x, i) => bol(x.p, 2.1, "k-bal", i + 1)).join("")}${bol(vlag || hole.midden, 0.9, "k-vlag")}${green ? bol(green, 1.2, "k-opgreen") : ""}
    ${ik ? bol(ik, 1.7, "k-ik") : ""}</svg>` };
}

export function greenSvg(baan, hole, { green, vlag, van } = {}) {
  const v = van || hole.lijn.at(-2), b = beeld(v, hole.midden), k = kader(b, hole.green, 9);
  const t = (p, r, c) => { const [x, y] = b.naar(p); return `<circle class="${c}" cx="${veilig(x)}" cy="${veilig(y)}" r="${r}"/>`; };
  const vl = vlag || hole.midden, [fx, fy] = b.naar(vl);
  return { b, html: `<svg class="kaart green" viewBox="${k.map(veilig).join(" ")}" role="img" aria-label="Green van hole ${hole.ref}">
    <rect class="v-grond" x="${k[0]}" y="${k[1]}" width="${k[2]}" height="${k[3]}"/>${vlakkenSvg(baan, b, k, hole, true)}
    <path class="g-stok" d="M${veilig(fx)},${veilig(fy)}v-6l4,1.7l-4,1.7"/>${t(vl, 0.55, "k-vlag")}${green ? t(green, 0.9, "k-opgreen") : ""}</svg>` };
}

/** Positie van een tik op een SVG-kaart. */
export function tikPunt(svg, e, b) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  return b.terug([p.x, p.y]).map((v) => Math.round(v * 1e7) / 1e7);
}
