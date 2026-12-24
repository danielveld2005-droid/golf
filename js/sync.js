// Synchroniseren tussen telefoon en computer via een niet-vermelde gist in je eigen GitHub-account.
import { naarRonde } from "./horloge.js";
import { neemOver, staat, voegSamen } from "./opslag.js";
const OMSCHRIJVING = "Golfapp sync (niet verwijderen)", BESTAND = "golf.json", TOKEN = "golf-token", SCHAAK = "schaaktrainer-token";
export const heeftToken = () => !!localStorage.getItem(TOKEN);
export const schaakToken = () => !!localStorage.getItem(SCHAAK);
export const neemSchaakToken = () => localStorage.setItem(TOKEN, localStorage.getItem(SCHAAK));
export const zetToken = (t) => (t ? localStorage.setItem(TOKEN, t.trim()) : localStorage.removeItem(TOKEN));

async function api(method, pad, data) {
  const r = await fetch("https://api.github.com" + pad, { method, cache: "no-store", signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN)}`, Accept: "application/vnd.github+json" }, body: data && JSON.stringify(data) });
  if (r.status === 401) throw new Error("De GitHub-sleutel klopt niet (meer).");
  if (!r.ok) throw new Error(`GitHub gaf fout ${r.status}.`);
  return r.json();
}
async function zoek() {
  const horloge = [];
  let id = null;
  for (let p = 1; ; p++) {
    const l = await api("GET", `/gists?per_page=100&page=${p}`), g = l.find((x) => x.description === OMSCHRIJVING && x.files[BESTAND]);
    horloge.push(...l.filter((x) => x.description === "Golfapp horloge"));
    if (g) id = g.id;
    if (l.length < 100) return { id, horloge };
  }
}
let bezig = null;
/** Haalt rondes op die het horloge heeft klaargezet en die hier nog niet staan. */
async function haalHorloge(lijst, baan) {
  let n = 0;
  for (const g of lijst) for (const naam of Object.keys(g.files)) {
    const id = Number(naam.match(/^ronde-(\d+)\.json$/)?.[1]) * 1000;
    if (!id || staat.rondes.some((r) => r.id === id)) continue;
    try {
      const r = naarRonde(JSON.parse((await api("GET", `/gists/${g.id}`)).files[naam].content), staat, baan);
      if (!staat.rondes.some((x) => x.id === r.id)) { staat.rondes.push(r); n++; }
    } catch (e) { console.warn("Horlogeronde overgeslagen", e); }
  }
  return n;
}
export function synchroniseer(baan) {
  return (bezig ||= (async () => {
    if (!heeftToken()) throw new Error("Vul eerst een GitHub-sleutel in.");
    const { id, horloge } = await zoek();
    let daar = null;
    if (id) {
      const f = (await api("GET", `/gists/${id}`)).files[BESTAND];
      daar = JSON.parse(f.truncated ? await (await fetch(f.raw_url, { signal: AbortSignal.timeout(20000) })).text() : f.content);
    }
    if (daar) neemOver(voegSamen(staat, daar));    // eerst samenvoegen, zodat een verwijderde ronde niet terugkomt
    const nieuw = await haalHorloge(horloge, baan);
    const samen = voegSamen(staat, daar), files = { [BESTAND]: { content: JSON.stringify(samen) } };
    if (id) await api("PATCH", `/gists/${id}`, { files });
    else await api("POST", "/gists", { description: OMSCHRIJVING, public: false, files });
    neemOver(voegSamen(staat, samen));    // wat je tijdens het synchroniseren nog deed, blijft behouden
    localStorage.setItem("golf-sync-laatst", Date.now());
    return nieuw;
  })().finally(() => { bezig = null; }));
}
