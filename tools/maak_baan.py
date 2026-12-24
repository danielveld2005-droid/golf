"""Maakt data/baan.json uit OpenStreetMap (bron/osm.json) en de officiële scorekaart van De Batouwe.

Scorekaart: 1238-Batouwe_scorekaart_binnenzijde.pdf (maart 2026).
Course rating en slope: handicaptabellen van 17-10-2024.
"""
import json, math, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
K = math.cos(math.radians(51.93))
XY = lambda p: (p[1] * 111320 * K, p[0] * 111320)
def afst(a, b):
    (x, y), (u, v) = XY(a), XY(b)
    return math.hypot(x - u, y - v)
def binnen(p, ring):
    r = False
    for (a, b), (c, d) in zip(ring, ring[1:] + ring[:1]):
        if (a > p[0]) != (c > p[0]) and p[1] < (d - b) * (p[0] - a) / (c - a) + b: r = not r
    return r

TEES = ["wit", "geel", "blauw", "rood", "oranje"]
KAART = {  # per hole: wit geel blauw rood oranje, par, stroke index
 "P": [[337,328,298,281,241,4,11],[377,367,354,316,264,4,3],[182,162,150,150,113,3,15],[305,291,256,251,217,4,13],
       [457,448,376,376,307,5,7],[478,465,397,397,323,5,9],[165,150,136,136,136,3,17],[309,309,261,261,261,4,1],[368,357,311,311,311,4,5]],
 "A": [[285,277,273,261,208,4,(14,13)],[286,276,247,233,194,4,(6,5)],[175,167,150,150,134,3,(18,17)],[456,447,382,375,340,5,(10,9)],
       [385,378,325,313,269,4,(2,1)],[314,309,260,256,235,4,(12,11)],[389,368,331,309,280,4,(8,7)],[138,124,122,117,117,3,(16,15)],[374,364,347,306,275,4,(4,3)]],
 "K": [[437,429,384,378,338,5,12],[338,334,294,288,269,4,8],[164,156,133,124,111,3,18],[378,366,308,304,272,4,10],
       [283,279,229,223,199,4,4],[304,290,245,243,217,4,16],[443,436,377,373,336,5,2],[142,135,126,117,105,3,14],[321,315,280,268,239,4,6]],
}
TOTAAL = {"P": [2978,2877,2539,2479,2173,36], "A": [2802,2710,2437,2320,2052,35], "K": [2810,2740,2376,2318,2086,36]}
for l, t in TOTAAL.items():
    assert [sum(h[i] for h in KAART[l]) for i in range(6)] == t, (l, [sum(h[i] for h in KAART[l]) for i in range(6)])
for combi in ("PA", "AK", "KP"):   # samen precies stroke index 1 t/m 18
    si = [h[6] if not isinstance(h[6], tuple) else h[6][0 if combi == "PA" else 1] for l in combi for h in KAART[l]]
    assert sorted(si) == list(range(1, 19)), (combi, si)

RATING = {  # combinatie -> heren (wit..oranje) en dames (geel..oranje): [CR, SR]
 "PA": ([[70.9,128],[70.1,124],[67.1,113],[66.4,109],[64.3,104]], [[76.2,138],[72.6,131],[71.6,127],[68.2,113]]),
 "AK": ([[70.1,123],[69.8,119],[66.7,110],[66.0,107],[64.2,101]], [[75.1,136],[71.4,125],[70.5,124],[67.0,113]]),
 "KP": ([[71.3,132],[70.9,127],[67.0,116],[66.4,114],[64.3,108]], [[76.4,139],[72.7,128],[71.9,128],[68.2,118]]),
 "P": ([[36.1,137],[35.6,131],[33.7,119],[33.4,116],[32.2,111]], [[38.7,142],[37.0,134],[36.5,130],[34.7,119]]),
 "A": ([[34.8,119],[34.5,116],[33.4,107],[33.0,102],[32.1,97]], [[37.5,134],[35.7,128],[35.1,124],[33.5,109]]),
 "K": ([[35.3,126],[35.3,123],[33.3,113],[33.0,112],[32.1,104]], [[37.7,137],[35.8,121],[35.4,125],[33.5,117]]),
}
rating = {k: {"heren": dict(zip(TEES, h)), "dames": dict(zip(TEES[1:], d))} for k, (h, d) in RATING.items()}

el = json.load(open("bron/osm.json"))["elements"]
rond = lambda g: [[round(p["lat"], 6), round(p["lon"], 6)] for p in g]
def ringen(e, binnenkant=False):
    """Buitenranden van een vlak (of de gaten erin); losse stukken van een relatie worden aan elkaar geknoopt."""
    if e["type"] == "way": return [rond(e["geometry"])]
    st = [rond(m["geometry"]) for m in e["members"] if (m.get("role") == "inner") == binnenkant and m.get("geometry")]
    uit = []
    while st:
        r = st.pop(0)
        while r[0] != r[-1]:
            for i, s in enumerate(st):
                if s[0] == r[-1]: r += s[1:]
                elif s[-1] == r[-1]: r += s[::-1][1:]
                else: continue
                st.pop(i); break
            else: break
        uit.append(r)
    return uit
vlakken = {k: [] for k in ("green", "bunker", "fairway", "water", "tee", "rough", "eiland")}
for e in el:
    t = e.get("tags", {}).get("golf") or e.get("tags", {}).get("natural")
    if t in vlakken and e["type"] != "node": vlakken[t] += [r for r in ringen(e) if len(r) > 3]
    if t == "water" and e["type"] == "relation": vlakken["eiland"] += [r for r in ringen(e, True) if len(r) > 3]   # land midden in het water

holes, bijgreen = {}, {}
for e in el:
    t = e.get("tags", {})
    if t.get("golf") != "hole" or t["ref"].startswith("Kort"): continue
    lijn = rond(e["geometry"])
    def green_bij(p): return min(range(len(vlakken["green"])), key=lambda i: 0 if binnen(p, vlakken["green"][i]) else min(afst(p, q) for q in vlakken["green"][i]))
    def rand(p): i = green_bij(p); return 0 if binnen(p, vlakken["green"][i]) else min(afst(p, q) for q in vlakken["green"][i])
    if rand(lijn[0]) < rand(lijn[-1]): lijn.reverse()
    ref, i = t["ref"], green_bij(lijn[-1])
    l, n = ref[0], int(ref[1:])
    k = KAART[l][n - 1]
    holes[ref] = {"ref": ref, "nr": n, "lus": l, "par": k[5], "si": {"PA": k[6][0], "AK": k[6][1]} if l == "A" else k[6],
                  "lengte": dict(zip(TEES, k[:5])), "lijn": lijn, "randafstand": round(rand(lijn[-1]))}
    bijgreen.setdefault(i, []).append(ref)
for i, refs in bijgreen.items():
    for ref in refs:
        ring, eigen = vlakken["green"][i][:-1], holes[ref]["lijn"][-1]
        for ander in refs:      # dubbele green: alleen het deel dat het dichtst bij de eigen vlag ligt
            if ander == ref: continue
            b, nieuw = holes[ander]["lijn"][-1], []
            f = lambda p: afst(p, b) - afst(p, eigen)
            for p, q in zip(ring, ring[1:] + ring[:1]):
                if f(p) >= 0: nieuw.append(p)
                if (f(p) >= 0) != (f(q) >= 0):
                    s = f(p) / (f(p) - f(q)); nieuw.append([round(p[j] + s * (q[j] - p[j]), 6) for j in (0, 1)])
            ring = nieuw
        o = [sum(p[j] for p in ring) / len(ring) for j in (0, 1)]
        a = cx = cy = 0
        for p, q in zip(ring, ring[1:] + ring[:1]):
            (x, y), (u, v) = [((r[1] - o[1]), (r[0] - o[0])) for r in (p, q)]
            w = x * v - u * y; a += w; cx += (x + u) * w; cy += (y + v) * w
        holes[ref]["green"] = ring
        holes[ref]["midden"] = [round(o[0] + cy / (3 * a), 6), round(o[1] + cx / (3 * a), 6)]
assert len(holes) == 27, sorted(holes)
for r, h in sorted(holes.items()):
    lijn = h["lijn"]; L = sum(afst(a, b) for a, b in zip(lijn, lijn[1:]))
    lijn[-1] = h["midden"]
    print(r, "par", h["par"], "kaart geel", h["lengte"]["geel"], "wit", h["lengte"]["wit"], "lijn", round(L), "eind-green", h.pop("randafstand"), "dubbel" if any(r in v and len(v) > 1 for v in bijgreen.values()) else "")
baan = {"naam": "De Batouwe", "bron": "© OpenStreetMap-bijdragers (ODbL)", "tees": TEES,
        "lussen": {"P": "Peren", "A": "Appel", "K": "Kersen"}, "rating": rating,
        "holes": dict(sorted(holes.items())), "vlakken": vlakken}
json.dump(baan, open("data/baan.json", "w"), separators=(",", ":"), ensure_ascii=False)
print({k: len(v) for k, v in vlakken.items()}, os.path.getsize("data/baan.json"))
