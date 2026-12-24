#!/usr/bin/env python3
"""Zet de golf-app op een aangesloten Garmin S60 en haalt gespeelde rondes eraf. Gebruik: golfhorloge.py [map van het horloge]"""
import datetime, filecmp, glob, os, pathlib, shutil, subprocess, sys
HIER = pathlib.Path(__file__).resolve().parent.parent
PRG, DOEL = HIER / "horloge/bin/golf.prg", pathlib.Path(os.environ.get("GOLF_DOEL", pathlib.Path.home() / "Opslag/Golf-horloge"))


def zoek():
    for m in sys.argv[1:] + glob.glob(f"/media/{os.environ.get('USER', '*')}/*") + glob.glob("/run/media/*/*"):
        for g in ("GARMIN", "Garmin"):
            apps = next((p for p in (pathlib.Path(m) / g / "APPS", pathlib.Path(m) / g / "Apps") if p.is_dir()), None)
            if apps: return apps
    return None


def main():
    apps = zoek()
    if not apps: return "Ik zie geen horloge. Sluit de S60 aan met de usb-kabel, wacht tot hij als schijf verschijnt en probeer het opnieuw."
    uit, logs = [], next((p for p in (apps / "LOGS", apps / "Logs") if p.is_dir()), apps / "LOGS")
    logs.mkdir(exist_ok=True)
    # eerst rondes veiligstellen, pas daarna de app vernieuwen
    gevonden = [p for p in logs.iterdir() if p.name.upper() in ("GOLF.BAK", "GOLF.TXT") and p.stat().st_size]
    if gevonden:
        DOEL.mkdir(parents=True, exist_ok=True)
        tekst = "\n".join(p.read_text(errors="replace") for p in sorted(gevonden, key=lambda p: p.name.upper()))   # BAK (oud) voor TXT
        n = sum(r.startswith(("RONDE2;", "RONDE;")) for r in tekst.splitlines())
        doel = DOEL / f"rondes-{datetime.datetime.now():%Y-%m-%d-%H%M%S}.txt"; doel.write_text(tekst)
        uit.append(f"{n} {'ronde' if n == 1 else 'rondes'} bewaard in {doel}. Lees dit bestand in bij Instellingen, Back-up inlezen.")
    app = apps / "GOLF.PRG"
    app = next((p for p in apps.iterdir() if p.name.upper() == "GOLF.PRG"), app)
    if not app.exists() or not filecmp.cmp(PRG, app, shallow=False):
        shutil.copyfile(PRG, app); assert filecmp.cmp(PRG, app, shallow=False)
        uit.append("De golf-app staat op je horloge.")
    else: uit.append("De golf-app op je horloge was al de nieuwste.")
    log = next((p for p in logs.iterdir() if p.name.upper() == "GOLF.TXT"), logs / "GOLF.TXT")
    log.touch()                                        # zonder dit bestand schrijft het horloge niets op
    os.sync()
    return "\n\n".join(uit + ["Klik nu in de bestandsbeheerder op uitwerpen en haal de kabel los."])


if __name__ == "__main__":
    t = main(); print(t)
    if os.environ.get("DISPLAY") and not os.environ.get("GOLF_DOEL") and shutil.which("zenity"):
        subprocess.run(["zenity", "--info", "--title=Golfhorloge", "--width=420", "--no-markup", f"--text={t}"], stderr=subprocess.DEVNULL)
