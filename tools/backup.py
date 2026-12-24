#!/usr/bin/env python3
"""Bewaart elke dag een kopie van de gesynchroniseerde golfrondes in ~/Opslag/Golf-backup (via de gh-login van deze pc)."""
import datetime, json, pathlib, subprocess, sys
MAP = pathlib.Path.home() / "Opslag/Golf-backup"
def gh(pad): return json.loads(subprocess.run(["gh", "api", pad], capture_output=True, text=True, check=True, timeout=60).stdout)
gid = None
for p in range(1, 30):
    l = gh(f"/gists?per_page=100&page={p}")
    gid = next((g["id"] for g in l if g["description"] == "Golfapp sync (niet verwijderen)"), None)
    if gid or len(l) < 100: break
if not gid: sys.exit(print("Nog geen gesynchroniseerde rondes: zet synchroniseren aan in de golfapp."))
f = gh(f"/gists/{gid}")["files"]["golf.json"]
tekst = f["content"] if not f["truncated"] else subprocess.run(["curl", "-sfL", "-m", "60", f["raw_url"]], capture_output=True, text=True, check=True).stdout
assert json.loads(tekst)["versie"] == 1
MAP.mkdir(parents=True, exist_ok=True)
oud = sorted(MAP.glob("golf-????-??-??.json"))
if oud and oud[-1].read_text() == tekst: sys.exit(print("Geen wijzigingen."))
doel = MAP / f"golf-{datetime.date.today()}.json"; doel.write_text(tekst)
for x in sorted(MAP.glob("golf-????-??-??.json"))[:-60]: x.unlink()
print("Bewaard:", doel)
