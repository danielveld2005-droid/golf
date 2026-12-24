// Korte handleiding. Vaste tekst, dus ook zonder internet.
const DELEN = [
  ["Voor je ronde", ["Kies op Spelen je lus of lussen, in de volgorde waarin je speelt.", "Vink Snelle invoer aan als je alleen je score en putts wilt bijhouden.", "Bij Moeilijkste holes staat een rustig plan. In het baanboekje bereid je elke hole voor en schrijf je notities."]],
  ["Tijdens een hole", ["Sta bij je bal en tik op de gele knop voordat je slaat. De app legt de plek vast.", "Klopt de club niet, kies dan eerst een andere.", "Slag vergeten? Kies onder de kaart ‘Tik = vergeten slag’ en tik op de plek.", "Op de green tik je aan waar je bal ligt, en hoeveel putts je had.", "Zie je weinig door de zon, tik dan onderaan op Zonstand."]],
  ["Strafslagen", ["Open onderaan de hole Regelhulp en kies wat er gebeurd is.", "Tik op ‘strafslag noteren’. Hij telt dan mee bij je laatste slag."]],
  ["Na je ronde", ["Tik op Ronde afronden. Je krijgt een verslag en ziet nieuwe prestaties.", "Bij Ronde nalopen vul je aan wat je vergeten was.", "Neem je scores over in golf.nl. De app doet dat niet voor je."]],
  ["Je cijfers", ["Handicapverloop laat zien hoeveel punten je nodig hebt om te zakken.", "Clubafstanden beginnen bij je eigen schatting en schuiven op naar je echte slagen. Vanaf ongeveer drie rondes met vastgelegde slagen worden ze betrouwbaar."]],
  ["Horloge", ["De knop rechtsboven legt een slag vast. Je kunt ook op het gele vlak tikken.", "Tik op de meters voor je plan, de wind en hindernissen.", "Veeg naar links voor je score. Zonder vastgelegde slagen begint de score bij 2 punten.", "Veeg omhoog of omlaag voor een andere hole, en naar rechts voor het menu.", "Na je ronde sluit je het horloge aan op je pc. Kies bij Instellingen, Back-up inlezen het bestand GOLF.TXT uit de map GARMIN/APPS/LOGS.", "Je horloge bewaart je laatste drie rondes. Met ‘Oude rondes’ op het beginscherm zet je ze opnieuw klaar."]],
  ["Je gegevens", ["Alles staat op je telefoon. Zet Synchroniseren aan om het ook op je pc te hebben, met elke dag een kopie.", "Werkt synchroniseren niet door slecht bereik, dan probeert de app het later vanzelf opnieuw."]],
];
export function toonHulp(app) {
  app.innerHTML = `<header class="kop"><h1>Handleiding</h1></header>${DELEN.map(([t, l], i) => `<details class="blok hulp" ${i < 2 ? "open" : ""}><summary><h2>${t}</h2></summary><ul>${l.map((x) => `<li>${x}</li>`).join("")}</ul></details>`).join("")}`;
}
