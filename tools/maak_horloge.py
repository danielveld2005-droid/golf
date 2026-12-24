"""Maakt de baangegevens en clubs voor de horloge-app uit data/baan.json en js/opslag.js."""
import json, math, os, re, secrets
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
open(R + "data/data.xml", "w").write("<resources>\n" + "".join(f'  <jsonData id="lus{l}" filename="lus{l}.json"></jsonData>\n' for l in "PAK") + "</resources>\n")
clubs = [(i, k, None if d == "null" else int(d)) for i, k, s, d in re.findall(r'\["(\w+)", "[^"]+", "(\w+)", "(\w+)", (\w+)\]', open("js/opslag.js").read()) if s != "putter"]
assert len(clubs) == 12, clubs
open("horloge/source/Clubs.mc", "w").write("// Gemaakt door tools/maak_horloge.py\nconst CLUB_ID = [" + ", ".join(f'"{c[0]}"' for c in clubs) + "];\nconst CLUB_NAAM = [" + ", ".join(f'"{c[1]}"' for c in clubs) + "];\nconst CLUB_METERS = [" + ", ".join(str(c[2] or 0) for c in clubs) + "];\n// gele tees per lus: x, y, x, y, ... in decimeters\nconst TEES = {" + ", ".join(f'"{l}" => {json.dumps(t)}' for l, t in TEES.items()) + "};\n")
if not os.path.exists("horloge/source/Sleutel.mc"):
    open("horloge/source/Sleutel.mc", "w").write('// Blijft op deze computer: staat in .gitignore. Alleen een sleutel met het recht "gist".\nconst SLEUTEL = "";\n')
print({l: os.path.getsize(f"{R}data/lus{l}.json") for l in "PAK"}, clubs)
