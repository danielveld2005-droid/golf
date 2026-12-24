#!/usr/bin/env python3
"""Stuurt een melding als het de komende dagen mooi golfweer is op De Batouwe (pc, en telefoon via KDE Connect).
Instellingen in ~/.config/golfapp/weer.json: {"aan": true, "telefoon": "<KDE Connect-id>", "grens": 70, "dagen": 3}
  golfweer.py --test   laat de komende dagen zien, zonder melding"""
import datetime, json, pathlib, subprocess, sys, urllib.request
MAP = pathlib.Path.home() / ".config/golfapp"
URL = ("https://api.open-meteo.com/v1/forecast?latitude=51.93&longitude=5.42&hourly=temperature_2m,precipitation,"
       "precipitation_probability,wind_speed_10m&daily=sunrise,sunset&timezone=Europe%2FAmsterdam&forecast_days=7")
DAGEN = "maandag dinsdag woensdag donderdag vrijdag zaterdag zondag".split()


def beste_uren(d):
    """Zelfde telling als besteUren in js/winter.js: de beste drie uur bij daglicht, 100 is ideaal."""
    h, uit = d["hourly"], []
    for i, dag in enumerate(d["daily"]["time"]):
        op, neer, beste = d["daily"]["sunrise"][i], d["daily"]["sunset"][i], None
        for k, t in enumerate(h["time"]):
            if not t.startswith(dag) or t < op or k + 3 >= len(h["time"]) or h["time"][k + 3] > neer: continue
            deel = lambda n: [x or 0 for x in h[n][k:k + 3]]
            regen, kans, wind, temp = sum(deel("precipitation")), max(deel("precipitation_probability")), sum(deel("wind_speed_10m")) / 3, sum(deel("temperature_2m")) / 3
            vorst = min(deel("temperature_2m")) <= 1
            p = 100 - regen * 20 - kans * .25 - max(0, wind - 14) * 1.6 - max(0, 12 - temp) * 2.2 - max(0, temp - 27) * 3 - (20 if vorst else 0)
            p = max(0, int(p + .5))
            if beste is None or p > beste["punten"]: beste = dict(dag=dag, van=int(t[11:13]), punten=p, regen=regen, kans=kans, wind=wind, temp=temp)
        if beste: uit.append(beste)
    return uit


def kies(lijst, vandaag, gemeld, grens, dagen):
    """Mooie dagen vanaf morgen die nog niet gemeld zijn."""
    tot = (vandaag + datetime.timedelta(days=dagen)).isoformat()
    return [x for x in lijst if vandaag.isoformat() < x["dag"] <= tot and x["punten"] >= grens and x["dag"] not in gemeld]


def tekst(l):
    return "Mooi golfweer: " + "; ".join(f"{DAGEN[datetime.date.fromisoformat(x['dag']).weekday()]} {x['van']} tot {x['van'] + 3} uur, {x['temp']:.0f} °C, wind {x['wind']:.0f} km/u" for x in l) + "."


def main():
    lees = lambda f, a: json.loads(f.read_text()) if f.exists() else a
    inst = {"aan": True, "telefoon": None, "grens": 70, "dagen": 3, **lees(MAP / "weer.json", {})}
    test = "--test" in sys.argv
    if not inst["aan"] and not test: return
    try:
        with urllib.request.urlopen(URL, timeout=20) as r: lijst = beste_uren(json.load(r))
    except OSError as e: sys.exit(print("Weer ophalen lukt nu niet:", e))
    if test:
        for x in lijst: print(x["dag"], f"{x['van']}-{x['van'] + 3} uur", x["punten"], "punten")
        return
    nu, st = datetime.date.today(), MAP / "weer-gemeld.json"
    gemeld = [d for d in lees(st, []) if d >= nu.isoformat()]
    l = kies(lijst, nu, gemeld, inst["grens"], inst["dagen"])
    if not l: return print("Niets nieuws te melden.")
    ok = True
    if inst["telefoon"]:
        r = subprocess.run(["kdeconnect-cli", "-l", "-a", "--id-only"], capture_output=True, text=True, timeout=30)
        ok = inst["telefoon"] in r.stdout and subprocess.run(["kdeconnect-cli", "-d", inst["telefoon"], "--ping-msg", tekst(l)], timeout=30).returncode == 0
    if not ok: return print("Telefoon niet bereikbaar, volgend uur opnieuw.")
    subprocess.run(["notify-send", "-a", "Golfapp", "Golfapp", tekst(l)], check=False, timeout=30)
    MAP.mkdir(parents=True, exist_ok=True); st.write_text(json.dumps(gemeld + [x["dag"] for x in l])); print("Gemeld:", tekst(l))


if __name__ == "__main__": main()
