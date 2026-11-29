"""Builds ROUTE_BENCHMARK_REPORT.md from trips.json, app_before.json, app_after.json and the
Google Maps results recorded by hand in google_raw.md (summarised in GOOGLE below)."""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(H)
trips = json.load(open(os.path.join(H, "trips.json")))["trips"]
before = {x["id"]: x for x in json.load(open(os.path.join(H, "app_before.json")))}
after = {x["id"]: x for x in json.load(open(os.path.join(H, "app_after.json")))}

# Google Maps, transit, depart Mon 30 Nov 2026 10:00. (lines of the recommended option, minutes, walk, transfers, boarding stop)
# MBRT1 = Metro Bus, MTRT1 = Orange Line in Google's data. None = "Sorry, we could not calculate transit directions".
GOOGLE = {
 "T01": ("FRT08", 58, "250 m + 900 m", 0, "Thokar Niaz Baig -> Qazafi Stadium"),
 "T02": ("FRT08 + FRT15", 75, "900 m + 5 min + 290 m", 1, "Wafaqi Colony -> Kalma Chowk -> Kinnaird College"),
 "T03": None, "T04": None,
 "T05": ("FRT08", 90, "2.1 km + 1.8 km", 0, "Canal View Gate 2 -> Kalma Chowk"),
 "T06": ("FRT10 + Orange Line", 99, "2.0 km + 2 min + 1.0 km", 1, "Sikandar Block -> Wahdat Road -> Railway Station"),
 "T07": None,
 "T08": ("FRT16 + Metro Bus", 106, "180 m + 2 min + 500 m", 1, "Ayub Chowk -> Qaddafi Stadium -> Bhatti Chowk"),
 "T09": ("FRT16", 96, "1.6 km + 1.2 km", 0, "Wapda Town -> Model Town Morr"),
 "T10": ("FRT16 + Metro Bus + Orange Line", 102, "600 m + 2 + 9 min + 900 m", 2, "Club Chowk -> Qaddafi Stadium -> MAO College/Anarkali -> UET"),
 "T11": ("FRT16 + Orange Line", 120, "10 min + 1.0 km", 1, "Akbar Chowk -> Thokar Niaz Baig -> Railway Station"),
 "T12": ("FRT15 + Metro Bus", 67, "850 m + 2 min + 500 m", 1, "Services Hospital -> Janazgah -> Shahdara"),
 "T13": ("FRT09 + Metro Bus", 65, "120 m + 4 min + 98 m", 1, "Charing Cross -> Qartaba Chowk -> Gajjumata"),
 "T14": ("Orange Line + FRT15", 86, "1.2 km + 2 min + 500 m", 1, "Baghbanpura -> Anarkali -> Liberty Chowk"),
 "T15": ("Orange Line + FRT16", 109, "550 m + 7 min + 1.3 km", 1, "Shalimar Garden -> Thokar Niaz Baig -> Ayub Chowk"),
 "T16": ("Metro Bus + FRT16", 89, "500 m + 4 min + 600 m", 1, "Shahdara -> Kalma Chowk -> Club Chowk"),
 "T17": ("Metro Bus + FRT16", 74, "220 m + 4 min", 1, "Bhatti Chowk -> Kalma Chowk -> Akbar Chowk"),
 "T18": ("FRT11", 65, "240 m + 160 m", 0, "Babu Sabu -> Main Market Gulberg"),
 "T19": ("Orange Line", 34, "350 m + 180 m", 0, "Samanabad -> Ali Town"),
 "T20": ("Orange Line + Metro Bus", 60, "950 m + 6 min + 600 m", 1, "Salahuddin Road -> Anarkali/MAO College -> Ichhra"),
 "T21": ("Metro Bus + Orange Line (2nd option; 1st was invalid)", 94, "n/a", 1, "Google's 1st option (FRT14 1-min non-stop + 14-min walk to Gulshan-e-Ravi) is physically impossible"),
 "T22": ("Orange Line", 64, "180 m + 350 m", 0, "Ali Town -> Islam Park"),
 "T23": ("FRT14 + FRT15", 117, "2.5 km + 1 min + 290 m", 1, "Defence Chowk -> R.A Bazar -> Kinnaird College"),
 "T24": ("FRT12", 69, "900 m + 350 m", 0, "R.A Bazar -> Anarkali"),
 "T25": None,
 "T26": ("Orange Line + FRT08 (FRT08 alone: 47 min)", 43, "8 min + 250 m", 1, "Canal View -> Thokar -> IBA Stop"),
 "T27": ("FRT15 + FRT08", 95, "220 m + 10 min + 1.7 km", 1, "Kinnaird College -> Kalma Chowk -> Hanjarwal"),
 "T28": ("FRT08", 57, "2.3 km + 280 m", 0, "Wafaqi Colony -> Barkat Market"),
 "T29": ("FRT05 + FRT15", 114, "800 m + 4 min + 500 m", 1, "Rajput Park -> Bhatti Chowk -> Liberty Chowk"),
 "T30": None,
}
NAMES = {"OL": "Orange Line", "MB": "Metro Bus", "ELC": "Electro", "R27": "Route 27"}
def app_txt(r):
    b = r.get("best")
    if not b: return "No route"
    return f'{" + ".join(NAMES.get(x, x) for x in b["lines"])}, {b["timeMin"]} min, walk {b["walkM"]} m, {b["transfers"]} chg'

# Assessment (written after reading each result; see "Detailed comparison").
# status: PASS / PARTIAL / FAIL / NOSVC (no transit service; Google agrees)
ASSESS = {
 "T01": ("PARTIAL", "Rode Orange Line north to Anarkali then Metro Bus back south (detour, extra change); Google and common sense: FRT08 along Canal Rd", "PASS"),
 "T02": ("PARTIAL", "Extra Metro Bus leg between two feeders (2 changes vs Google's 1)", "PASS"),
 "T03": ("NOSVC", "No bus runs on Canal Rd north-east of Jail Rd; Google also finds nothing", "NOSVC"),
 "T04": ("NOSVC", "Same: no service on Canal Rd at Dharampura/Harbanspura", "NOSVC"),
 "T05": ("PASS", "Same corridor (FRT08); app adds FRT15 for the last 1.5 km instead of a 1.8 km walk", "PASS"),
 "T06": ("PASS", "Same lines as Google (FRT10 + Orange Line); long walks in both", "PASS"),
 "T07": ("NOSVC", "No service at Harbanspura; Google agrees", "NOSVC"),
 "T08": ("PASS", "Valid but 2 changes (FRT16 to Thokar, Orange Line, Metro Bus) vs Google's FRT16 + Metro Bus", "PASS"),
 "T09": ("PASS", "Same line as Google (FRT16)", "PASS"),
 "T10": ("PASS", "Same three lines as Google", "PASS"),
 "T11": ("PARTIAL", "2 changes (Electro, Metro Bus, Orange Line); Google 1 change", "PASS"),
 "T12": ("PASS", "Same lines as Google (FRT15 + Metro Bus)", "PASS"),
 "T13": ("PASS", "Electro + Metro Bus vs Google FRT09 + Metro Bus; same transfer point (Qartaba)", "PASS"),
 "T14": ("PARTIAL", "Extra Metro Bus leg and 1.8 km walking; Google: Orange Line + FRT15", "PASS"),
 "T15": ("PASS", "Orange Line + FRT08 = Google's 2nd option", "PASS"),
 "T16": ("PASS", "Same lines as Google (Metro Bus + FRT16)", "PASS"),
 "T17": ("PASS", "Metro Bus + Electro vs Google Metro Bus + FRT16 (Google has no Electro data)", "PASS"),
 "T18": ("PASS", "Same line as Google (FRT11)", "PASS"),
 "T19": ("PASS", "Same as Google (Orange Line)", "PASS"),
 "T20": ("PASS", "Same lines and transfer as Google", "PASS"),
 "T21": ("PASS", "Same as Google's valid option (Metro Bus + Orange Line)", "PASS"),
 "T22": ("PASS", "Same as Google (Orange Line)", "PASS"),
 "T23": ("PARTIAL", "2 changes via Metro Bus; Google 1 change (FRT14 + FRT15 at R.A Bazar). Long first walk in both (~2.5 km)", "PARTIAL"),
 "T24": ("PASS", "Same line as Google (FRT12)", "PASS"),
 "T25": ("NOSVC", "Origin is 2.6 km from the app's Route 27 'Bahria Town' stop; Google has no Route 27", "NOSVC"),
 "T26": ("PASS", "Same line as Google (FRT08)", "PASS"),
 "T27": ("PARTIAL", "Went north to Anarkali on Orange Line, then back south (2 changes); Google: FRT15 + FRT08", "PASS"),
 "T28": ("PASS", "Electro (not in Google) vs Google FRT08 with 2.3 km walk", "PASS"),
 "T29": ("PARTIAL", "2.4 km first walk caused by a wrong FRT05 stop position; Google walks 800 m to Rajput Park", "PASS"),
 "T30": ("PASS", "Route 27 (news-sourced) + trunk lines; Google has no Route 27 so finds nothing", "PASS"),
}
for k in GOOGLE: assert k in ASSESS
cnt = lambda i: {s: sum(1 for v in ASSESS.values() if v[i] == s) for s in ("PASS", "PARTIAL", "FAIL", "NOSVC")}
cb, ca = cnt(0), cnt(2)
fixed = [k for k, v in ASSESS.items() if v[0] in ("PARTIAL", "FAIL") and v[2] == "PASS"]

def tdiff(k, r):
    g = GOOGLE[k]
    if not g or not r.get("best"): return ""
    d = r["best"]["timeMin"] - g[1]
    return f'{d:+d} min ({d / g[1] * 100:+.0f}%)'

L = []
L.append("# Route benchmark: Lahore Trip Planner vs Google Maps (transit)\n")
L.append("Run on 30 Nov 2026. Google Maps departure time: Monday 30 Nov 2026, 10:00 AM (PKT). 30 trips, 12 of them on Canal Road / West Canal Bank Road / Speedo.\n")
L.append("## Executive summary\n")
L.append(f"- **Trips tested:** 30 (12 Canal Road / Speedo focused).")
L.append(f"- **Before fixes:** {cb['PASS']} pass, {cb['PARTIAL']} partial (valid but poor: detours, extra changes or long walks), {cb['FAIL']} fail, {cb['NOSVC']} with no transit service (Google finds none either).")
L.append(f"- **After fixes:** {ca['PASS']} pass, {ca['PARTIAL']} partial, {ca['FAIL']} fail, {ca['NOSVC']} no service.")
L.append(f"- **Fixed:** {len(fixed)} trips ({', '.join(fixed)}). Still partial: {', '.join(k for k, v in ASSESS.items() if v[2] == 'PARTIAL')}.")
L.append("- **No trip where Google found a route and the app did not.** Two trips (T25 partly, T30) only the app can serve, using Speedo Route 27 which Google does not have.")
L.append("- **Speedo:** Google's data has the same PMA feeder routes (FRT03–FRT18) and agrees with the app's stop order and direction wherever both used the same route. Google also lists an **FRT19** that is not on the PMA website (not added). Google has no Electro or Route 27.")
L.append("- **Canal Road:** FRT08 is the Canal Road Speedo (Canal/Jail Rd → Kalma Chowk → Campus Pul → Johar Town → Canal View → Thokar). Before the fixes the app often avoided it in favour of Orange Line + Metro Bus detours. After the fixes it is used the way Google uses it.")
L.append("- **Canal Road north-east of Jail Road (Dharampura, Mughalpura, Harbanspura):** no service in the app **or in Google Maps**. This is a real gap in Lahore's network, not an app bug.")
L.append("- **West Canal Bank Road:** Thokar → Jail Road is served by FRT08 (both apps). South of Thokar, Route 27 (app only, medium confidence).")
L.append("- **Travel times:** the app's ride times now match Google's closely, but its door-to-door times are about 30% shorter than Google's, mainly because it assumes short waits. Treat them as best-case. Google itself warns: \"We don't have the most recent timetables for this area.\"\n")

L.append("## Test methodology\n")
L.append("- **Points:** 30 real places picked by hand across Lahore (coordinates in `benchmark/trips.json`, ~100 m precision), covering Canal Road, West Canal Bank Road, Thokar, Johar Town, Township, Wapda Town, Model Town, Gulberg, Jail Road, Mall Road, Mughalpura, Shalimar, Shahdara, Data Darbar/Bhatti Gate, Railway Station, Babu Sabu, Samanabad, Multan Road, Ferozepur Road, Gajjumata, Ali Town, Dera Gujran, DHA, Cantt, Bahria Town. Short, medium and cross-city trips; trips along and across the canal; trips needing transfers.")
L.append("- **App:** `node benchmark/run_app.js before|after` runs each trip through the app's own `js/router.js` and `js/data.js` (the same code the website and server use), preference Fastest, Best mix, sample service alerts switched off.")
L.append("- **Google Maps:** the public google.com/maps website, transit mode, \"Depart at Mon 30 Nov, 10:00 AM\", same coordinates, opened in Chrome. The option list and the first option's step details were copied into `benchmark/google_raw.md`. **No Google Maps API was used** and none was needed; no key, billing or account was involved.")
L.append("- **Limitations:** Google says its Lahore timetables are out of date. Google snaps each coordinate to a nearby address, shown in google_raw.md. One Google result (T21 option 1) is physically impossible and was not used as the baseline. The app's times are estimates (average speeds, half-headway waits). Each trip was run once in each app.\n")

L.append("## Results table\n")
L.append("| ID | Origin | Destination | My app before | Google Maps | Issue | My app after | Status before → after |")
L.append("|---|---|---|---|---|---|---|---|")
for t in trips:
    k = t["id"]; g = GOOGLE[k]; a = ASSESS[k]
    gt = "No transit route" if not g else f"{g[0]}, {g[1]} min"
    L.append(f'| {k}{" (canal)" if t["canal"] else ""} | {t["from"][0]} | {t["to"][0]} | {app_txt(before[k])} | {gt} | {a[1]} | {app_txt(after[k])} | {a[0]} → {a[2]} |')

L.append("\n## Canal Road / Speedo focused results\n")
L.append("| ID | Trip | Google | App before | App after | Finds Speedo stop | Right Speedo | Valid transfers | Status after |")
L.append("|---|---|---|---|---|---|---|---|---|")
for t in trips:
    if not t["canal"]: continue
    k = t["id"]; g = GOOGLE[k]; b, a = before[k].get("best"), after[k].get("best")
    sp = a and any(x.startswith("FRT") or x == "R27" for x in a["lines"])
    L.append(f'| {k} | {t["from"][0]} → {t["to"][0]} | {"none" if not g else g[0] + ", " + str(g[1]) + " min"} | {app_txt(before[k])} | {app_txt(after[k])} | {"yes" if sp else ("no service" if not a else "not needed")} | {"yes" if (a and g and any(x in g[0] for x in a["lines"] if x.startswith("FRT"))) else ("n/a" if not g else "different but valid")} | {"yes" if a else "n/a"} | {ASSESS[k][2]} |')

L.append("\n### The 15 Canal Road / Speedo checks\n")
checks = [
 ("Finds nearby Speedo stops", "Yes for FRT08 along Canal Rd (T01, T02, T26, T28). Stop positions on FRT08 between Barkat Market and Jinnah Hospital are estimated (see Remaining issues)."),
 ("Suggests the correct Speedo route", "After fixes yes: FRT08 for Canal Rd trips, same as Google (T01, T02, T26, T27). Before: avoided FRT08 in T01, T27."),
 ("Uses the correct stop sequence", "Yes. Every ride follows the PMA stop order (automated check). Google's stop counts for the same rides are close (e.g. T01: 14 vs 17 stops, Google merges some stops)."),
 ("Realistic boarding / exit stops", "Yes, except FRT05's Shadbagh end, which was 1.7 km off (fixed)."),
 ("Valid transfers", "Yes. All transfers are at a shared stop or a walk of 600 m or less. The Metro Bus ↔ Orange Line walk MAO College ↔ Anarkali is the same one Google uses (T10, T20)."),
 ("Speedo → Metro Bus", "Yes (T12, T16, T29)."),
 ("Speedo → Orange Line", "Yes (T06, T15; Route 27 → Orange Line at Thokar)."),
 ("No unreasonable walking", "Mostly. The longest first/last walks (about 2–2.4 km after the detour factor) happen where Google also walks 2–2.5 km (T05, T06, T23). The 2.4 km walk in T29 was a data error (fixed)."),
 ("No wrong-direction boarding", "Yes. Google shows both directions for every feeder used (e.g. FRT08 towards Canal and towards Daewoo Terminal), which matches the app's two-way assumption."),
 ("No routes that cannot be followed", "Yes for PMA routes. Electro and Route 27 are medium-confidence (news sources)."),
 ("Routes between points along Canal Road", "Thokar ↔ Jail Rd: yes (FRT08). North-east of Jail Rd: no service (T03, T04, T07), same in Google."),
 ("Canal Road → other areas", "Yes (T06, T27)."),
 ("Other areas → Canal Road", "Yes (T02, T23, T28)."),
 ("Routes near West Canal Bank Road", "Yes: FRT08 (Canal View, Doctor Hospital, Wafaqi Colony) and Route 27 south of Thokar."),
 ("Real stops only", "Yes. All stop names come from PMA pages (or the cited news sources for Electro / Route 27); none were invented."),
]
for i, (q, ans) in enumerate(checks, 1): L.append(f"{i}. **{q}:** {ans}")

L.append("\n## Bugs found (technical causes)\n")
L.append("1. **Ride times were counted twice for stops.** `speedKmh` is documented as an average speed *including* stops, but the router also added `dwellMinPerStop` (0.5 min) for every stop. With the speeds set slightly high for trains and low for buses, feeder rides came out 20–45% slower than Google's timetables and Orange Line/Metro Bus 10–25% slower. Long feeder rides looked worse than they are, so the planner preferred train detours (T01, T27).")
L.append("2. **Changing vehicle was almost free when ranking.** The Fastest ranking added only 1 minute per boarding. A route with two extra changes won if it was 2 minutes faster on paper (T02, T11, T14).")
L.append("3. **Walking minutes were ranked the same as riding minutes,** so a 1.6 km walk could beat a short extra bus ride.")
L.append("4. **Wrong stop position on FRT05.** The map match for \"Shadbagh Underpass\" picked the nearest \"Shad Bagh\" result, 1.7 km south of Shad Bagh, which also dragged Rajput Park and Madina Chowk south. Trips from Shad Bagh walked 2.4 km (T29). Google's walk to Rajput Park (800 m) showed the error.\n")
L.append("## Fixes implemented\n")
L.append("- `js/data.js` (via `data-src/build_feeders.py` and `apply_to_datajs.py`): `dwellMinPerStop` 0.5 → 0; speeds recalibrated against 33 Google Maps in-vehicle times from this benchmark: Orange Line 34 → 31 km/h, Metro Bus 26 → 25 km/h, Speedo/feeder/Electro 16 → 17.5 km/h (all including stops).")
L.append("- `js/router.js`: Fastest ranking now counts each boarding as +5 min and walking time ×1.5. These only affect which option is shown first; the times shown to the user are unchanged.")
L.append("- `data-src/build_feeders.py`: hand-checked override for Shadbagh Underpass (OpenStreetMap match at 31.5995, 74.3380), with the reason in the code.")
L.append("- `server/data-test.js`: 4 new regression checks (T01, T27, T29 and ride-time calibration).")
L.append("- Not changed: the UI, stop lists, route lists, transfer radius (600 m) and access walk limit (2 km).\n")

L.append("## Travel time comparison (after fixes)\n")
L.append("| ID | Google | App after | Difference |")
L.append("|---|---|---|---|")
for t in trips:
    k = t["id"]; g = GOOGLE[k]
    if g and after[k].get("best"): L.append(f'| {k} | {g[1]} min | {after[k]["best"]["timeMin"]} min | {tdiff(k, after[k])} |')
L.append("\n**The app's total times are optimistic: on average about 30% shorter than Google's (range 5–54%).** In-vehicle times now match Google closely (they were calibrated on these rides). The gap comes from (1) waiting: the app assumes half the headway (6 min for a feeder), while Google schedules real departures and often waits 15–25 min, including at transfers (T08, T09, T16); and (2) stop positions: the app sometimes boards an estimated stop closer than Google's real one (T09: 681 m vs 1.6 km). Google's Lahore timetables are flagged as outdated, so neither is ground truth, but users should read the app's times as best-case.\n")

L.append("## Detailed comparison\n")
for t in trips:
    k = t["id"]; g = GOOGLE[k]
    L.append(f'### {k}: {t["from"][0]} ({t["from"][1]}, {t["from"][2]}) → {t["to"][0]} ({t["to"][1]}, {t["to"][2]})\n')
    for lab, r in (("App before", before[k]), ("App after", after[k])):
        b = r.get("best")
        if not b: L.append(f"- **{lab}:** no route."); continue
        rides = "; ".join(f'{NAMES.get(x["line"], x["line"])} {x["from"]} → {x["to"]} ({x["stops"]} stops)' for x in b["rides"])
        L.append(f'- **{lab}:** {rides}. {b["timeMin"]} min, walking {b["walkM"]} m (legs {", ".join(str(w) + " m" for w in b["walks"]) or "none"}), {b["transfers"]} change(s), fare Rs {b["fare"]}.')
    L.append(f'- **Google Maps:** {"no transit route" if not g else g[0] + ", " + str(g[1]) + " min, walking " + g[2] + ", " + str(g[3]) + " change(s). " + g[4]}.')
    L.append(f'- **Assessment:** {ASSESS[k][1]}. **{ASSESS[k][0]} → {ASSESS[k][2]}.**\n')

L.append("## Remaining issues\n")
L.append("- **No service on Canal Road north-east of Jail Road** (Dharampura, Mughalpura, Harbanspura; T03, T04, T07). Neither PMA nor Google has a route. The planned Canal Road Yellow Line / tram has no published stops.")
L.append("- **FRT19** appears in Google Maps (T24) but not on the PMA website. Not added: no official stop list. Copying Google's data is not allowed by its terms.")
L.append("- **About 180 of 363 stop positions are estimated** (placed between known neighbours). On FRT08 this includes Campus Pul, Gate No. 4, Hailey College, IBA Stop, Shah Di Khoi, Doctor Hospital and PCSIR. Google's walks suggest some are a few hundred metres off (T02: Google walks 900 m to Wafaqi Colony).")
L.append("- **R.A Bazar stop position** may be ~900 m off (Google walks 900 m to its R.A Bazar stop from the app's R.A Bazar point, T24).")
L.append("- **Bahria Town:** the Route 27 terminus is a single estimated point; most of Bahria Town is over 2 km from it (T25).")
L.append("- **T23 (DHA Phase 5 → Jail Rd)** still uses 2 changes where Google uses 1. The app's route is valid.")
L.append("- **Electro and Route 27** are medium confidence (news sources); Google has neither, so they could not be cross-checked.\n")
L.append("## Recommendations\n")
L.append("1. Get the official PMA GTFS feed (Google's data clearly comes from one: same route IDs, fares and stop names). It would replace all estimated stop positions and add FRT19. Ask PMA (+92 42 111 222 627) or check the Punjab open data portal.")
L.append("2. Until then, survey the FRT08 stops on Canal Road on foot or from the bus (10–15 stops) and record their coordinates. This is the highest-value data fix.")
L.append("3. The biggest accuracy gap is waiting time. Use PMA's off-peak headway (up to 20 min) for feeders, or add timetable-style waits (first departure after 06:00, headway by time of day) if more accurate times matter for the demo.")
L.append("4. Re-run this benchmark (`node benchmark/run_app.js after`) after any data change; the four regression checks in `npm test` guard the main fixes.")
open(os.path.join(ROOT, "ROUTE_BENCHMARK_REPORT.md"), "w").write("\n".join(L) + "\n")
print("written", cb, ca, fixed)
