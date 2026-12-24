// Synchroniseren tussen telefoon en computer via een niet-vermelde gist in je eigen GitHub-account.
import { neemOver, staat, voegSamen } from "./opslag.js";
const OMSCHRIJVING = "Golfapp sync (niet verwijderen)", BESTAND = "golf.json", TOKEN = "golf-token", SCHAAK = "schaaktrainer-token";
export const heeftToken = () => !!localStorage.getItem(TOKEN);
export const schaakToken = () => !!localStorage.getItem(SCHAAK);
export const neemSchaakToken = () => localStorage.setItem(TOKEN, localStorage.getItem(SCHAAK));
export const zetToken = (t) => (t ? localStorage.setItem(TOKEN, t.trim()) : localStorage.removeItem(TOKEN));

async function api(method, pad, data) {
  const r = await fetch("https://api.github.com" + pad, { method, cache: "no-store",
    headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN)}`, Accept: "application/vnd.github+json" }, body: data && JSON.stringify(data) });
  if (r.status === 401) throw new Error("De GitHub-sleutel klopt niet (meer).");
  if (!r.ok) throw new Error(`GitHub gaf fout ${r.status}.`);
  return r.json();
}
async function zoek() {
  for (let p = 1; ; p++) {
    const l = await api("GET", `/gists?per_page=100&page=${p}`), g = l.find((x) => x.description === OMSCHRIJVING && x.files[BESTAND]);
    if (g) return g.id;
    if (l.length < 100) return null;
  }
}
let bezig = null;
export function synchroniseer() {
  return (bezig ||= (async () => {
    if (!heeftToken()) throw new Error("Vul eerst een GitHub-sleutel in.");
    const id = await zoek();
    let daar = null;
    if (id) {
      const f = (await api("GET", `/gists/${id}`)).files[BESTAND];
      daar = JSON.parse(f.truncated ? await (await fetch(f.raw_url)).text() : f.content);
    }
    const samen = voegSamen(staat, daar), files = { [BESTAND]: { content: JSON.stringify(samen) } };
    if (id) await api("PATCH", `/gists/${id}`, { files });
    else await api("POST", "/gists", { description: OMSCHRIJVING, public: false, files });
    neemOver(voegSamen(staat, samen));    // wat je tijdens het synchroniseren nog deed, blijft behouden
    localStorage.setItem("golf-sync-laatst", Date.now());
  })().finally(() => { bezig = null; }));
}
