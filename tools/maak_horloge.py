"""Maakt de baangegevens en clubs voor de horloge-app uit data/baan.json en js/opslag.js."""
import glob, http.server, json, math, os, re, shutil, subprocess, tempfile, threading
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
b = json.load(open("data/baan.json")); LA, LO = 51.93, 5.42; K = math.cos(math.radians(LA))
p = lambda q: [round((q[1] - LO) * 1113200 * K), round((q[0] - LA) * 1113200)]   # decimeters vanaf een vast punt
def dun(r, tol=6):   # Douglas-Peucker, 60 cm
    if len(r) < 3: return r
    (ax, ay), (bx, by) = r[0], r[-1]; L = math.hypot(bx - ax, by - ay)
    d = [abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / L if L else math.hypot(x - ax, y - ay) for x, y in r[1:-1]]
    i = max(range(len(d)), key=d.__getitem__)
    return [r[0], r[-1]] if d[i] <= tol else dun(r[:i + 2], tol)[:-1] + dun(r[i + 1:], tol)
def tee(h):   # gele tee: scorekaartlengte teruggemeten vanaf de green
    l = [p(q) for q in h["lijn"]][::-1]; over = h["lengte"]["geel"] * 10
    for a, c in zip(l, l[1:]):
        d = math.dist(a, c)
        if over <= d: return [round(a[i] + (c[i] - a[i]) * over / d) for i in (0, 1)]
        over -= d
    return l[-1]
R = "horloge/resources/"; TEES = {}
for l in "PAK":
    uit = []
    for n in range(1, 10):
        h = b["holes"][f"{l}{n}"]; g = [p(q) for q in h["green"]]; g = dun(g + [g[0]])[:-1]
        si = h["si"] if isinstance(h["si"], int) else h["si"]["PA"]
        TEES.setdefault(l, []).extend(tee(h))
        uit.append([h["par"], p(h["midden"]), (si + 1) // 2, [v for q in g for v in q]])
    json.dump(uit, open(f"{R}data/lus{l}.json", "w"), separators=(",", ":"))

# Persoonlijk deel: gemiddelden, plan en hindernissen, berekend met de code van de telefoon-app. Staat in .gitignore.
def eigen():
    oud = sorted(glob.glob(os.path.expanduser("~/Opslag/Golf-backup/golf-????-??-??.json")))
    if oud: shutil.copy(oud[-1], "tools/eigen-invoer.json")
    class Stil(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Stil); threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
            r = subprocess.run(["google-chrome", "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={t}", "--virtual-time-budget=15000", "--dump-dom", f"http://127.0.0.1:{srv.server_port}/tools/eigen.html"], capture_output=True, text=True, timeout=60).stdout
    finally:
        srv.shutdown()
        if oud: os.remove("tools/eigen-invoer.json")
    import html
    m = re.search(r"KLAAR(\{.*\})EINDE", html.unescape(r), re.S)
    assert m, r[-500:]
    return json.loads(m[1])
e = eigen(); clubs = e["clubs"]; ids = [c[0] for c in clubs]
KANT = {"over de lijn": 0, "links": 1, "rechts": 2}
for l in "PAK":
    # per hole: [aantal rondes, som van de scores, [clubs van het plan], [[water 0 of bunker 1, kant, x, y begin, x, y eind], ...]]
    uit = [e["stempel"]] + [[h["n"], h["som"], [ids.index(c) for c in h["plan"]], [[0 if x["soort"] == "Water" else 1, KANT[x["kant"]]] + p(x["begin"]) + p(x["eind"]) for x in h["hinder"][:7]]] for h in e["lussen"][l]]
    json.dump(uit, open(f"{R}data/eigen{l}.json", "w"), separators=(",", ":"))
open(R + "data/data.xml", "w").write("<resources>\n" + "".join(f'  <jsonData id="{s}{l}" filename="{s}{l}.json"></jsonData>\n' for s in ("lus", "eigen") for l in "PAK") + "</resources>\n")
assert len(clubs) == 12, clubs
open("horloge/source/Clubs.mc", "w").write("// Gemaakt door tools/maak_horloge.py\nconst CLUB_ID = [" + ", ".join(f'"{c[0]}"' for c in clubs) + "];\nconst CLUB_NAAM = [" + ", ".join(f'"{c[1]}"' for c in clubs) + "];\nconst CLUB_METERS = [" + ", ".join(str(c[2] or 0) for c in clubs) + "];\n// beste club vanaf het gras bij 110, 120, 130 ... meter, uit dezelfde berekening als de telefoon\nconst BESTE = " + json.dumps([ids.index(a) for a in e["beste"]]) + ";\n// korte wedges: club, 1 = driekwart of 2 = half, meters\nconst SWINGS = " + json.dumps([[ids.index(a), b_, c] for a, b_, c in e["swings"]]) + ";\n// gele tees per lus: x, y, x, y, ... in decimeters\nconst TEES = {" + ", ".join(f'"{l}" => {json.dumps(t)}' for l, t in TEES.items()) + "};\n")
if not os.path.exists("horloge/source/Sleutel.mc"):
    open("horloge/source/Sleutel.mc", "w").write('// Blijft op deze computer: staat in .gitignore. Alleen een sleutel met het recht "gist".\nconst SLEUTEL = "";\n')
print({l: os.path.getsize(f"{R}data/lus{l}.json") for l in "PAK"}, clubs)
