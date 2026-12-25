// Kleine hulpjes: scherm aan houden, trillen, terug op dezelfde plek en op een rustig moment bijwerken.
const WAKKER = "golf-wakker";
export const rondeWakker = () => !!localStorage.getItem(WAKKER);
export const zetRondeWakker = (aan) => (aan ? localStorage.setItem(WAKKER, "1") : localStorage.removeItem(WAKKER));
let slot = null, wil = false, vraagt = false;
async function regelSlot() {
  if (!navigator.wakeLock || vraagt) return;
  if (!wil) { const s = slot; slot = null; s?.release().catch(() => {}); return; }
  if (slot || document.visibilityState !== "visible") return;
  vraagt = true;
  try { const s = await navigator.wakeLock.request("screen"); slot = s; s.addEventListener("release", () => { if (slot === s) slot = null; }); } catch { /* spaarstand of niet toegestaan */ }
  vraagt = false; if (!wil) regelSlot();
}
/** Op het puttmatje en de range altijd, tijdens een ronde alleen als je dat instelt. */
export function schermAan(pagina) { wil = ["puttmat", "range"].includes(pagina) || (pagina === "ronde" && rondeWakker()); regelSlot(); }
document.addEventListener("visibilitychange", regelSlot);

export const tril = (patroon = 40) => { try { navigator.vibrate?.(patroon); } catch { /* niet elk toestel kan dit */ } };

/** Terug op dezelfde plek. Elke stap in de geschiedenis krijgt een nummer; een nieuw adres begint bovenaan. */
export function volgPlek(teken) {
  history.scrollRestoration = "manual";
  const plek = {}; let nu = history.state?.i ?? 0, hoogste = nu;
  if (history.state?.i == null) history.replaceState({ i: nu }, "");
  addEventListener("scroll", () => { plek[nu] = scrollY; }, { passive: true });
  addEventListener("hashchange", () => {
    const oud = history.state?.i;
    if (oud == null) { nu = ++hoogste; history.replaceState({ i: nu }, ""); teken(0); } else { nu = oud; hoogste = Math.max(hoogste, nu); teken(plek[nu] || 0); }
  });
}

/** Nieuwe versie: meteen verversen als je nergens mee bezig bent, anders zodra dat zo is. */
export function volgVersie(rustig, vertel) {
  const sw = navigator.serviceWorker; let klaar = false;
  if (!sw) return () => {};
  const probeer = () => { if (klaar && rustig()) { klaar = false; location.reload(); } };
  if (sw.controller) sw.addEventListener("controllerchange", () => { klaar = true; probeer(); if (klaar) vertel(); });
  let laatst = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - laatst < 6e5) return;
    laatst = Date.now(); sw.getRegistration().then((r) => r?.update()).catch(() => {});
  });
  return probeer;
}
