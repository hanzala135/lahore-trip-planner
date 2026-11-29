"""Builds js/data.js entries for the official PMA routes.
Inputs : pma_feeder_routes_raw.json (official stop lists + official station coordinates)
         geocode_results.json      (OpenStreetMap Nominatim candidates per stop name)
Output : pma_feeders.generated.js  (lines + stops, pasted into js/data.js by apply step)
         pma_inventory.json        (inventory / verification report data)

Coordinate rules (in this order):
  1. official  - PMA station page coordinate (Metrobus, Orange Line, Rana Town terminal)
  2. osm       - an OpenStreetMap match that agrees with the route: it must lie close to the
                 straight line between the neighbouring known stops of the same route
  3. estimated - placed between the neighbouring known stops by stop order (no match found)
A stop whose position cannot be placed between two known stops is reported, not invented."""
import json, math, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
import stop_names as S

HERE = os.path.dirname(__file__)
raw = json.load(open(os.path.join(HERE, "pma_feeder_routes_raw.json")))
geo = json.load(open(os.path.join(HERE, "geocode_results.json")))

def dist(a, b):
    R = 6371000; p1, p2 = math.radians(a[0]), math.radians(b[0]); dp = p2 - p1; dl = math.radians(b[1] - a[1])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))

# query used for each display name (same rules as the browser geocoding run)
QUERY = {
    "Bab Bab e Pakistan": "Bab e Pakistan", "Bank Square C-Block": "Bank Square", "Canal View Gate 1": "Canal View",
    "Cantt. Bus Stop": "Cantt Bus Stop", "Chota Ishara Stop": "Chota Ishara", "Darbar Barket Shah": "Darbar Barkat Shah",
    "F-Block": "F-Block Model Town", "Gate No.4": "Gate No 4", "Kali Khthi Stop": "Kali Kothi", "Kot Naqsha Stop": "Kot Naqsha",
    "Lidher 1": "Lidher", "Lidher 2": "Lidher", "Main Market-2": "Main Market Gulberg", "McDonald's 1": "McDonald's",
    "McDonalds 2": "McDonald's", "Nursary Bus Stop": "Nursery Bus Stop", "PCSIR-1": "PCSIR", "PKLI-2": "PKLI", "Package": "Packages",
    "Quid-e-Azam Law College": "Quaid-e-Azam Law College", "Ramzan Nursery 1": "Ramzan Nursery", "School Stop Lidher 1": "Lidher",
    "School Stop Lidher 2": "Lidher", "Sector C (Y-Block)": "Sector C DHA", "Shahdra Lari Adda": "Shahdara Lari Adda",
    "Shahdra Railway Station": "Shahdara Railway Station", "Shaikh Zaid Hospital": "Shaikh Zayed Hospital",
    "Shehbaz Sharif Hospital 1": "Shehbaz Sharif Hospital", "Shehbaz Sharif Hospital 2": "Shehbaz Sharif Hospital",
    "Shimla Pahari-2": "Shimla Pahari", "Somi Centre Bus Stop": "Somi Centre", "Thethar Stop": "Thethar", "UMT Stop": "UMT",
    "Wapda Town Gate 1 Stop 1": "Wapda Town", "Wapda Town Gate 1 Stop 2": "Wapda Town", "Workshop Stop 1": "Workshop",
    "Workshop Stop 2": "Workshop", "Railway Station-2": None,
}
def query_of(name):
    if name in QUERY: return QUERY[name]
    return re.sub(r"\s*\(.*\)$", "", name)

# ---- official station coordinates, keyed by data.js station id
MB_IDS = ["SHD","NZC","TMB","AZC","BHC","KCH","CSC","MAO","JNZ","QRT","SHM","ICH","CNL","GDS","KAL","MTN","NSB","ITH","QNC","GZC","CAS","KMH","ATS","NSC","YHB","DLK","GJM"]
OL_IDS = ["ALI","THK","CNV","HNJ","WAH","AWN","SBZ","KEN","SLD","BND","SAM","GSR","CHB","ANK","GPO","LKS","RLY","SLT","UET","BGP","SHG","PKM","MBT","SLP","ISP","DGJ"]
mb = [v for k, v in raw["official_station_coordinates"]["metrobus"].items() if not k.startswith("_")]
olmap = raw["official_station_coordinates"]["orange_line"]
OL_ORDER = ["Ali Town","Thokar Niaz Baig","Canal View","Hanjarwal","Wahdat Road","Awan Town","Sabzazar","Shahnoor","Salahudin Road","Band Road","Samanabad","Gulshan-e-Ravi","Chauburji","Anarkali","G.P.O","Lakshmi","Railway Station","Sultanpura","U.E.T","Baghbanpura","Shalamar Garden","Pakistan Mint","Mahmood Booti","Salamatpura","Islam Park","Dera Gujran"]
STATION = {}
for i, sid in enumerate(MB_IDS): STATION[sid] = tuple(mb[i])
for i, sid in enumerate(OL_IDS):
    v = olmap[OL_ORDER[i]]
    if isinstance(v, list): STATION[sid] = tuple(v)

# ---- build sequences
routes = []
other = json.load(open(os.path.join(HERE, "other_routes_raw.json")))
for r in raw["routes"]: r.setdefault("system", "Lahore Feeder Routes (Phase I), PMA website")
for r in raw["routes"] + other["routes"]:
    seq = []
    for n in r["stops"]:
        kind, val = S.identity(r["id"], n)
        if seq and seq[-1] == (kind, val): continue  # same stop listed twice in a row
        seq.append((kind, val))
    # FRT12 is titled "R.A Bazar - Nasir Bagh" but its PMA list also starts with
    # Government College University, which appears again near the end. The title wins:
    # the app starts the route at R.A Bazar. Recorded in the inventory.
    if r["id"] == "FRT12" and seq[0] == ("stop", "Government College University"): seq = seq[1:]
    routes.append({"id": r["id"], "name": r["name"], "source": r["source"], "interchange": r["interchange"], "published": r["stops"], "seq": seq,
                   "system": r["system"], "short": r.get("short", r["id"]), "mode": r.get("mode", "Feeder bus"),
                   "confidence": r.get("confidence"), "source2": r.get("source2")})

pos, how = {}, {}
for sid, p in STATION.items(): pos[("station", sid)] = p; how[("station", sid)] = "official"
rt = raw["official_station_coordinates"]["feeder_terminal"]["Rana Town"]
pos[("stop", "Rana Town")] = tuple(rt); how[("stop", "Rana Town")] = "official"

# Map matches chosen by hand where the automatic choice was shown to be wrong.
# FRT05: the chain picked the nearest "Shad Bagh" match (31.5841, 74.3301), 1.7 km south of Shad Bagh.
# The route benchmark (benchmark/google_raw.md, T29) shows the Rajput Park stop about 800 m on foot
# from Shad Bagh main road, which only fits the Shad Bagh match at 31.5995, 74.3380.
PREFER = {("stop", "Shadbagh Underpass"): (31.5995, 74.3380)}
for k, v in PREFER.items(): pos[k] = v; how[k] = "osm"

def cands(key):
    q = query_of(key[1])
    if not q and key[1].lower() not in {k.lower() for k in geo.get("_alternates", {})}: return []
    g = geo.get(q); out = [tuple(x[:2]) for x in g] if isinstance(g, list) else []
    alt = {k.lower(): v for k, v in geo.get("_alternates", {}).items()}.get(key[1].lower())
    return out + ([tuple(x) for x in alt["results"]] if alt else [])

def anchors(seq, i):
    a = next((j for j in range(i - 1, -1, -1) if seq[j] in pos), None)
    b = next((j for j in range(i + 1, len(seq)) if seq[j] in pos), None)
    return a, b

STEP, CAP = 1300, 6000  # metres between neighbouring stops; cap for long gaps
# Outer suburban routes have stops much further apart (Sheikhupura Road, Bedian Road),
# so the city spacing rule would throw away correct matches there.
ROUTE_STEP = {"FRT17": 2600, "FRT18": 2600, "R27": 2600}
# Map matches checked by hand and found wrong (a different place with the same name).
REJECT = {("FRT03", "Nazim Road"): "OpenStreetMap match is in the Walled City, about 10 km from Rana Town"}

def choose(seq, step=STEP, rid=None):
    """Picks, for one route, the largest set of OpenStreetMap candidates that forms a
    believable path: consecutive chosen points (gap g stops apart) must be within
    min(STEP*g, CAP) metres; official points are always kept. Ties: shorter path."""
    opts = []
    for k in seq:
        if k in pos: opts.append([(pos[k], True)])
        else: opts.append([] if (rid, k[1]) in REJECT else [(c, False) for c in cands(k)])
    best = {}  # (i, ci) -> (score, total, prev)
    for i in range(len(seq)):
        for ci, (pt, forced) in enumerate(opts[i]):
            cand = [((1, 0.0), None)]
            for j in range(i - 1, -1, -1):
                for cj, (pq, f2) in enumerate(opts[j]):
                    if (j, cj) not in best: continue
                    d = dist(pq, pt)
                    if d > min(step * (i - j), CAP) + 250 or (i - j == 1 and d < 30 and seq[i] != seq[j]): continue
                    sc, tot, _ = best[(j, cj)]
                    cand.append(((sc[0] + 1, tot + d), (j, cj)))
                # a forced (official) point between j and i cannot be skipped
                if any(o and o[0][1] for o in opts[j:j + 1]): break
            (sc, tot), prev = max(cand, key=lambda c: (c[0][0], -c[0][1]))
            best[(i, ci)] = ((sc, 0), tot, prev) if False else ((sc,), tot, prev)
    # best end: must be after the last forced point
    last_forced = max([i for i, o in enumerate(opts) if o and o[0][1]] or [-1])
    ends = [(v[0][0], -v[1], key) for key, v in best.items() if key[0] >= last_forced]
    if not ends: return {}
    _, _, key = max(ends)
    chosen = {}
    while key:
        i, ci = key; pt, forced = opts[i][ci]
        if not forced: chosen[i] = pt
        key = best[key][2]
    return chosen

for r in routes:
    for i, pt in choose(r["seq"], ROUTE_STEP.get(r["id"], STEP), r["id"]).items():
        k = r["seq"][i]
        if k not in pos: pos[k] = pt; how[k] = "osm"

# ---- estimate the rest between known neighbours (average over routes that include the stop)
est = {}
for r in routes:
    seq = r["seq"]
    for i, k in enumerate(seq):
        if k in pos: continue
        a, b = anchors(seq, i)
        if a is None or b is None: continue
        A, B = pos[seq[a]], pos[seq[b]]; f = (i - a) / (b - a)
        est.setdefault(k, []).append((A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f))
for k, ps in est.items():
    spread = max(dist(p, q) for p in ps for q in ps)
    if spread > 1000: print("WARNING: routes disagree about", k[1], int(spread), "m")

    pos[k] = (sum(p[0] for p in ps) / len(ps), sum(p[1] for p in ps) / len(ps)); how[k] = "estimated"

# ---- outputs
def sid_of(k):
    if k[0] == "station": return k[1]
    return "P_" + re.sub(r"[^A-Z0-9]+", "_", k[1].upper()).strip("_")

unplaced = sorted({k[1] for r in routes for k in r["seq"] if k not in pos})
PALETTE = ["#1D4ED8", "#047857", "#7C3AED", "#0E7490", "#BE185D", "#4D7C0F", "#9A3412", "#1E40AF", "#6D28D9", "#0F766E", "#A21CAF", "#3F6212", "#155E75", "#B45309", "#334155"]
NOTES = {
    "FRT07": "Depot Chowk and Pully Bus Stop (first two stops) could not be located on any open map, so the app starts this route at Minhaj University.",
    "FRT13": "Depot Chowk (first stop) could not be located on any open map, so the app starts this route at Bagrian.",
    "FRT12": "The PMA list starts with Government College University and lists it again near the end. The route title says R.A Bazar - Nasir Bagh, so the app starts at R.A Bazar.",
    "FRT17": "Rangers Wing Headquarter (last stop) could not be located on any open map, so the app ends this route at Heir Adda.",
    "FRT03": "The OpenStreetMap match for Nazim Road was in the Walled City, far from this route, so it was rejected and the stop position is estimated.",
}
lines, stops, inventory = [], {}, []
for n, r in enumerate(routes):
    seq = [k for k in r["seq"] if k in pos]
    dropped = [k[1] for k in r["seq"] if k not in pos]
    ids = [sid_of(k) for k in seq]
    for k in seq:
        if k[0] == "stop":
            s = stops.setdefault(sid_of(k), {"name": k[1], "lat": round(pos[k][0], 6), "lng": round(pos[k][1], 6), "coord": how[k], "routes": []})
            if r["id"] not in s["routes"]: s["routes"].append(r["id"])
    first, last = r["name"].split(" - ")[0], re.sub(r"\s*\(.*\)$", "", r["name"].split(" - ")[-1])
    pma = r["confidence"] is None
    label = ("Feeder " + r["id"]) if pma else r["short"]
    line = {"id": r["id"], "name": label + ": " + r["name"], "short": r["short"], "mode": r["mode"], "color": PALETTE[n % len(PALETTE)],
            "speedKmh": 17.5, "headwayMin": 12 if r["id"] != "ELC" else 9, "fare": 20, "hours": "06:00–23:00", "official": pma, "source": r["source"], "stops": ids}
    if not pma: line["confidence"] = r["confidence"]; line["color"] = {"R27": "#C2410C", "ELC": "#0891B2"}.get(r["id"], line["color"])
    lines.append(line)
    inventory.append({"system": r["system"], "confidence": r["confidence"] or "high: official PMA route page", "source2": r["source2"], "id": r["id"], "name": r["name"], "start": r["published"][0], "end": r["published"][-1],
                      "publishedStops": len(r["published"]), "stopsInApp": len(ids), "notPlaced": dropped, "interchange": r["interchange"], "source": r["source"],
                      "coords": {c: sum(1 for k in seq if how[k] == c) for c in ("official", "osm", "estimated")},
                      "verification": ("Stop names and order copied from the official PMA route page. Service status: listed as an active Phase I route on PMA (not otherwise verified)." if r["confidence"] is None
                                       else "Not on the PMA website. Stop names and order copied from the news/government sources listed; " + r["confidence"]),
                      "note": NOTES.get(r["id"], "")})

out = {"lines": lines, "stops": stops, "unplaced": unplaced, "station_coords": {k: list(v) for k, v in STATION.items()}}
json.dump(out, open(os.path.join(HERE, "pma_feeders.generated.json"), "w"), indent=1, ensure_ascii=False)
json.dump(inventory, open(os.path.join(HERE, "pma_inventory.json"), "w"), indent=1, ensure_ascii=False)
cnt = {}
for s in stops.values(): cnt[s["coord"]] = cnt.get(s["coord"], 0) + 1
print("routes", len(lines), "new stops", len(stops), cnt, "unplaced", len(unplaced))
print("unplaced:", unplaced)
