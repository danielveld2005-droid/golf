// Wind op de baan via Open-Meteo. Er gaat alleen de vaste plek van de golfbaan mee, niets over jou.
import { xy } from "./geo.js";
let w = null, bezig = false;
export async function haalWind(klaar) {
  if (bezig || (w && Date.now() - w.t < 20 * 60e3) || !navigator.onLine) return;
  bezig = true;
  try {
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=51.93&longitude=5.42&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m", { signal: AbortSignal.timeout(8000) });
    const c = (await r.json()).current;
    if (Number.isFinite(c?.wind_speed_10m)) { w = { t: Date.now(), snel: c.wind_speed_10m, uit: c.wind_direction_10m, stoot: c.wind_gusts_10m }; klaar?.(); }
  } catch { /* geen bereik: dan zonder wind */ } finally { bezig = false; }
}
/** Wind ten opzichte van je slagrichting. mee > 0 = wind mee, rechts > 0 = duwt je bal naar rechts. */
export function ontleed(uit, snel, van, naar) {
  const [dx, dy] = xy(naar, van), L = Math.hypot(dx, dy) || 1, a = ((uit + 180) * Math.PI) / 180, wx = Math.sin(a) * snel, wy = Math.cos(a) * snel;
  return { mee: (wx * dx + wy * dy) / L, rechts: (wx * dy - wy * dx) / L };
}
/** Hoe ver de slag speelt: ongeveer 0,6% langer per km/u tegenwind, en half zoveel korter bij wind mee. */
export const windFactor = (mee) => (mee < 0 ? 1 - mee * 0.006 : Math.max(0.8, 1 - mee * 0.003));
export function speeltAls(van, naar) {
  if (!w || Date.now() - w.t > 90 * 60e3 || w.snel < 6) return 1;
  return windFactor(ontleed(w.uit, w.snel, van, naar).mee);
}
/** Alleen het weerbericht, zonder te vertalen naar je slag: dat mag ook in een ronde die telt. */
export function windRuw() {
  if (!w || Date.now() - w.t > 90 * 60e3) return "";
  return w.snel < 6 ? "Bijna geen wind" : `Wind ${Math.round(w.snel)} km/u uit het ${["noorden", "noordoosten", "oosten", "zuidoosten", "zuiden", "zuidwesten", "westen", "noordwesten"][Math.round((((w.uit % 360) + 360) % 360) / 45) % 8]}`;
}
export function windTekst(van, naar) {
  if (!w || Date.now() - w.t > 90 * 60e3) return "";
  if (w.snel < 6) return "Bijna geen wind";
  const { mee, rechts } = ontleed(w.uit, w.snel, van, naar), d = [];
  if (Math.abs(mee) > w.snel * 0.38) d.push(mee > 0 ? "mee" : "tegen");
  if (Math.abs(rechts) > w.snel * 0.38) d.push(rechts > 0 ? "van links" : "van rechts");
  return `Wind ${Math.round(w.snel)} km/u ${d.join(" en ")}`;
}
