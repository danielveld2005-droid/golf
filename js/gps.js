import { afstand } from "./geo.js";
// Positie van de telefoon. Bewaart de laatste metingen, zodat een slag de nauwkeurigste recente meting krijgt.
let id = null, metingen = [], luisteraars = new Set();
export let fout = null;
let nep = null;
/** Oefenronde: een bedachte plek in plaats van je echte. null = weer gewoon GPS. */
export function doeAlsof(p) { nep = p; luisteraars.forEach((f) => f()); }
const nepMeting = () => ({ p: nep, n: 4, t: Date.now() });
export function start(cb) {
  luisteraars.add(cb);
  if (id != null || nep) return;
  if (!navigator.geolocation) { fout = "Dit apparaat heeft geen locatie."; return; }
  id = navigator.geolocation.watchPosition((g) => {
    fout = null;
    metingen.push({ p: [g.coords.latitude, g.coords.longitude], n: g.coords.accuracy, t: Date.now() });
    metingen = metingen.slice(-20);
    luisteraars.forEach((f) => f());
  }, (e) => {
    fout = e.code === 1 ? "Geef de app toestemming voor je locatie." : "Nog geen GPS-signaal.";
    luisteraars.forEach((f) => f());
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
export function stop(cb) {
  luisteraars.delete(cb);
  if (!luisteraars.size && id != null) { navigator.geolocation.clearWatch(id); id = null; metingen = []; }
}
export const nu = (maxMs = 15000) => { if (nep) return nepMeting(); const m = metingen.at(-1); return m && Date.now() - m.t < maxMs ? m : null; };
/** Beste meting van de laatste paar seconden; wacht zo nodig op een verse (de telefoon kwam net uit je zak). */
export async function nauwkeurig(wacht = 8000) {
  if (nep) return nepMeting();
  const begin = Date.now();
  for (;;) {
    // alleen metingen vlak bij de laatste: tijdens het lopen is een oudere meting een andere plek
    const laatst = metingen.at(-1);
    const vers = metingen.filter((m) => Date.now() - m.t < 4000 && afstand(m.p, laatst.p) < 4).sort((a, b) => a.n - b.n)[0];
    if (vers && (vers.n <= 10 || Date.now() - begin > 3000)) return vers;
    if (Date.now() - begin > wacht) return vers || null;
    await new Promise((r) => setTimeout(r, 200));
  }
}
