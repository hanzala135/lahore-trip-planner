"""Writes js/data.js: keeps landmarks and settings, updates Metrobus / Orange Line stations to
official PMA coordinates and hours, replaces the two made-up sample feeders with the 15
official PMA feeder routes built by build_feeders.py."""
import json, os, re
HERE = os.path.dirname(__file__); ROOT = os.path.dirname(HERE)
P = os.path.join(ROOT, "js", "data.js")
src = open(P, encoding="utf-8").read()
gen = json.load(open(os.path.join(HERE, "pma_feeders.generated.json"), encoding="utf-8"))
SC = gen["station_coords"]

def block(start, end):
    i = src.index(start); j = src.index(end, i); return src[i:j]

# existing station lines "ID: { name: ..., ur: ..., lat: .., lng: .. },"
st = {}
for m in re.finditer(r'(\w{3}): \{ name: "([^"]+)", ur: "([^"]+)", lat: [\d.]+, lng: [\d.]+', src):
    st[m.group(1)] = {"name": m.group(2), "ur": m.group(3)}
OL = ["ALI","THK","CNV","HNJ","WAH","AWN","SBZ","KEN","SLD","BND","SAM","GSR","CHB","ANK","GPO","LKS","RLY","SLT","UET","BGP","SHG","PKM","MBT","SLP","ISP","DGJ"]
MB = ["SHD","NZC","TMB","AZC","BHC","KCH","CSC","MAO","JNZ","QRT","SHM","ICH","CNL","GDS","KAL","MTN","NSB","ITH","QNC","GZC","CAS","KMH","ATS","NSC","YHB","DLK","GJM"]
RENAME = {"KEN": ("Shahnoor", ["Khatam-e-Nabuwat"]), "AWN": ("Awan Town", ["Awan Road"])}
ALIASES = {"BHC": ["Bhati Chowk"], "KCH": ["Katchehry", "Kachehri"], "JNZ": ["Janazgah"], "ICH": ["Ichra", "Ichara"], "GDS": ["Qaddafi Stadium"],
           "CAS": ["Chungi Amer Sidhu", "Kot Chungi Amar Sidhu"], "YHB": ["Yohanabad"], "DLK": ["Dullu Khurd", "Dulla Khurd"], "GJM": ["Gajjumatta"],
           "LKS": ["Lakshmi"], "UET": ["U.E.T"], "SHG": ["Shalamar Garden"], "GPO": ["G.P.O"], "ATS": ["Atari Saroba"], "CHB": ["Chuburji"]}
def js(v): return json.dumps(v, ensure_ascii=False)
def station_line(sid):
    s = dict(st[sid]); al = ALIASES.get(sid, [])
    if sid in RENAME: s["name"], extra = RENAME[sid]; al = al + extra
    if sid == "DGJ":
        lat, lng, coord = 31.5893, 74.431146, "estimated"  # PMA page latitude is the map widget default (51.52); longitude kept
    else:
        lat, lng = SC[sid]; coord = "official"
    out = f'    {sid}: {{ name: {js(s["name"])}, ur: {js(s["ur"])}, lat: {lat:.6f}, lng: {lng:.6f}, coord: "{coord}"'
    if al: out += f", aliases: {js(al)}"
    return out + " },"

feeder_stops = []
for sid, s in sorted(gen["stops"].items(), key=lambda kv: kv[1]["name"].lower()):
    feeder_stops.append(f'    {sid}: {{ name: {js(s["name"])}, type: "stop", lat: {s["lat"]:.6f}, lng: {s["lng"]:.6f}, coord: "{s["coord"]}" }},')
feeder_lines = []
for l in gen["lines"]:
    feeder_lines.append(
        f'    {{ id: "{l["id"]}", name: {js(l["name"])}, short: {js(l["short"])}, mode: {js(l["mode"])}, color: "{l["color"]}", speedKmh: {l["speedKmh"]}, headwayMin: {l["headwayMin"]}, fare: {l["fare"]}, hours: "{l["hours"]}",\n'
        f'      official: {"true" if l["official"] else "false"}, source: "{l["source"]}",' + (f' confidence: {js(l["confidence"])},' if l.get("confidence") else "") + f'\n      stops: {js(l["stops"])} }}')

landmarks = block("  // Approximate landmark locations", "  // Sample service alerts.")
settings = block("  // Routing settings", "\n};")
header = '''/* =====================================================================
   DATA SOURCES AND HONESTY NOTE (updated 30 Nov 2026)
   OFFICIAL (Punjab Masstransit Authority, pma.punjab.gov.pk):
     - Metrobus: 27 stations, order and coordinates from each PMA station page
       (pma.punjab.gov.pk/lahore_metrobus_system). Hours 06:00–22:00, headway 2.25–3 min
       (pma.punjab.gov.pk/operating-hours).
     - Orange Line: 26 stations and coordinates from PMA station pages
       (pma.punjab.gov.pk/lahore_orange_line_metro_train_system). Hours 06:00–22:00.
       Dera Gujran: the PMA page latitude is invalid (map default), so its latitude is estimated.
     - Feeder routes FRT03–FRT18 (15 routes, Phase I): route numbers, names, every stop and the
       stop order copied from each PMA route page (pma.punjab.gov.pk/lahore-feeder-route-phaseI).
       Hours 06:00–23:00, headway 7–20 min (PMA operating hours page).
   NOT ON THE PMA WEBSITE (route confirmed elsewhere, stop list from news reports; medium confidence):
     - Route 27 Speedo, Jinnah Bus Terminal - Bahria Town (launched 14 Feb 2026; ProPakistani, DrivePK).
     - Electro electric bus, Railway Station - Minhaj University / Green Town (Punjab SMU page
       smu.punjab.gov.pk/electric-buses; stop list from Aaj News and ProPakistani).
     These lines have official: false and a confidence note. See data-src/other_routes_raw.json.
   NOT OFFICIAL / ESTIMATED:
     - Feeder stop coordinates: PMA publishes none (except Rana Town). Each stop has
       coord: "osm" (OpenStreetMap match that agrees with the route) or "estimated"
       (placed between its neighbouring known stops by stop order). See data-src/.
     - Feeder fare Rs 20 is NOT published by PMA (unverified placeholder). Orange Line fares
       (Rs 25–45 by distance) and Metrobus Rs 30 are from Wikipedia, not PMA.
     - Speeds and waiting times are estimates. Feeders are assumed to run in both directions.
     - Landmark locations are approximate. Service alerts are samples.
   To rebuild the feeder data: see data-src/README.md.
   ===================================================================== */
window.TP_DATA = {
  dataNote: "Stations, feeder routes and stop order from the Punjab Masstransit Authority (PMA). Feeder stop positions are estimates; feeder fare unverified; times are estimates.",

  // speedKmh = average speed incl. stops (estimate); headwayMin = minutes between vehicles;
  // fare = flat fare per boarding (Rs), or fareByKm = [[up to km, Rs], ...] for distance-based fares
  lines: [
    { id: "OL", name: "Orange Line Metro Train", short: "Orange Line", mode: "Train", color: "#C2410C", speedKmh: 34, headwayMin: 8, fare: 35,
      fareByKm: [[4, 25], [8, 30], [12, 35], [16, 40], [999, 45]], hours: "06:00–22:00", official: true, source: "https://pma.punjab.gov.pk/lahore_orange_line_metro_train_system",
      stops: ''' + js(OL) + ''' },
    { id: "MB", name: "Metro Bus (Shahdara – Gajjumata)", short: "Metro Bus", mode: "Bus", color: "#B91C1C", speedKmh: 26, headwayMin: 3, fare: 30, hours: "06:00–22:00", official: true, source: "https://pma.punjab.gov.pk/lahore_metrobus_system",
      stops: ''' + js(MB) + ''' },
''' + ",\n".join(feeder_lines) + '''
  ],

  stops: {
    // Orange Line (26 stations; official PMA names and coordinates)
''' + "\n".join(station_line(s) for s in OL) + '''
    // Metrobus (27 stations; official PMA coordinates)
''' + "\n".join(station_line(s) for s in MB) + '''
    // Feeder bus stops (PMA stop names; coord = "osm" or "estimated", see header)
''' + "\n".join(feeder_stops).rstrip(",") + '''
  },

''' + landmarks + '''  // Sample service alerts. type "stop" closes a stop for all lines; type "line" suspends a whole line.
  // activeByDefault can be switched in the Alerts screen (demo only).
  alerts: [
    { id: "A1", type: "stop", target: "ANK", activeByDefault: true, severity: "warning",
      title: "Anarkali station closed (Orange Line)",
      text: "SAMPLE ALERT for demonstration: Orange Line trains do not stop at Anarkali. Routes avoid this station." },
    { id: "A2", type: "line", target: "FRT12", activeByDefault: false, severity: "warning",
      title: "Feeder FRT12 suspended",
      text: "SAMPLE ALERT for demonstration: feeder route FRT12 (R.A Bazar – Nasir Bagh) is not running. Routes avoid this line." }
  ],

''' + settings + "\n};\n"
open(P, "w", encoding="utf-8").write(header)
print("written", len(header))
