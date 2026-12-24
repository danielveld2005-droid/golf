# Golf

Persoonlijke golfapp voor De Batouwe: slagen vastleggen met GPS, clubafstanden, Stableford en analyse. Werkt offline op telefoon en computer.

- `python3 tools/maak_baan.py` maakt `data/baan.json` uit OpenStreetMap en de scorekaart.
- `tests/test.html` rekent de golfregels na.
- Verhoog `VERSIE` in `sw.js` bij elke uitgave.

Rondes staan alleen op het eigen apparaat, tenzij je synchroniseren aanzet. Kaartgegevens: © OpenStreetMap-bijdragers, ODbL.

## Horloge (Garmin Approach S60)
- `python3 tools/maak_horloge.py` maakt de baangegevens en je persoonlijke plan (dat laatste blijft buiten git).
- `horloge/demo.jungle` bouwt met tests en nagebootste GPS, alleen voor de simulator.
- `python3 tools/golfhorloge.py` zet de app op een aangesloten horloge en haalt rondes eraf.
- `tests/fuzz.html?zaad=1&n=60` speelt willekeurige rondes na en opent elk scherm.
