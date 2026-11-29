"""Name matching for PMA feeder stops.
STATION_OF maps a feeder stop name (as published) to an existing Metrobus / Orange Line
station id in js/data.js. SPLIT gives a separate identity to stops that share a name
but are in different places (decided from the stop order on each route)."""
import re

STATION_OF = {
    "railway station": "RLY", "wahdat road station": "WAH", "ichara": "ICH", "shama": "SHM",
    "qartaba chowk": "QRT", "chuburji": "CHB", "bhatti chowk": "BHC", "katchery": "KCH",
    "civil secretariat": "CSC", "m a o college": "MAO", "anarkali metro station": "ANK",
    "janazgah": "JNZ", "timber market": "TMB", "azadi chowk": "AZC", "niazi chowk": "NZC",
    "shahdara metro station": "SHD", "gajjumata": "GJM", "gajjumatta": "GJM", "dulla khurd": "DLK",
    "yohanabad": "YHB", "nishtar colony": "NSC", "attari saroba": "ATS", "kamahan": "KMH",
    "chungi metro station": "CAS", "kot chungi amar sidhu": "CAS", "chungi amer sidhu": "CAS",
    "qainchi": "QNC", "qainchi stop": "QNC", "ghazi chowk": "GZC", "kalma chowk": "KAL",
    "model town": "MTN", "naseerabad": "NSB", "ittefaq hospital": "ITH", "qaddafi stadium": "GDS",
    "thokar niaz baig": "THK", "gpo": "GPO", "canal": "CNL", "ichhra": "ICH",
}
# (route, published name) -> distinct stop name, where one name means two places
SPLIT = {
    ("FRT03", "Imamia Colony"): "Imamia Colony (Shahdara)",
    ("FRT09", "Imamia Colony"): "Imamia Colony (Egerton Road)",
    ("FRT10", "Canal"): "Canal (Wahdat Road)",
    ("FRT05", "Sabzi Mandi"): "Sabzi Mandi (Badami Bagh)",
    ("FRT13", "Sabzi Mandi"): "Sabzi Mandi (Ferozepur Road)",
    ("FRT10", "Bank Stop"): "Bank Stop (Wahdat Road)",
    ("FRT13", "Bank Stop"): "Bank Stop (Township)",
    ("FRT15", "McDonald"): "McDonald's (Gulberg)",
    ("FRT16", "McDonald's"): "McDonald's (Model Town)",
    ("FRT12", "Anarkali"): "Anarkali (Mall Road)",
    ("FRT18", "Shahdara"): "Shahdara Town",
    ("FRT13", "Ghazi Chowk"): "Ghazi Chowk (Township)",
    ("ELC", "Club Chowk"): "Club Chowk (Mall Road)",  # FRT16's Club Chowk is in Model Town  # between Muslim Chowk and Gondal Chowk, not the Metrobus Ghazi Chowk
}
# spelling variants of the same stop -> one display name
SAME = {
    "lari adda goal chaker": "Lari Adda Gol Chakar", "lari adda gol chaker": "Lari Adda Gol Chakar",
    "naizi interchange": "Niazi Interchange", "niazi interchange": "Niazi Interchange",
    "ra bazar": "R.A Bazar", "r a bazar": "R.A Bazar",
    "phatki stop": "Phatki Stop", "phatki": "Phatki Stop",
    "phattak mandi stop": "Phatak Mandi", "phatak mandi": "Phatak Mandi",
    "peco mor": "Peco Morr", "peco morr": "Peco Morr",
    "kotlakhpat railway station": "Kot Lakhpat Railway Station", "kot lakhpat railway stationi": "Kot Lakhpat Railway Station",
    "akber chowk": "Akbar Chowk", "akbar chowk": "Akbar Chowk",
    "main market": "Main Market Gulberg", "main market gulberg": "Main Market Gulberg",
    "mini market": "Mini Market", "wandala road": "Wandala Road", "wafaqi colony": "Wafaqi Colony",
    # Electro / Route 27 spellings of stops already on PMA routes
    "police lines": "Police Line", "zoo": "Lahore Zoo", "mozang": "Mazang", "campus bridge": "Campus Pull",
    "punjab university gate no 4": "Gate No.4", "mochi pura": "Mochipura Morr", "model road link road": "Model Town Link Road",
    "nursery bus stop": "Nursary Bus Stop",
    "javaid nagar": "Javaid Nagar", "haily collage": "Hailey College", "science collage": "Science College",
}

def norm(s):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", s.lower())).strip()

def identity(route, name):
    """Returns ('station', id) or ('stop', display name)."""
    if (route, name) in SPLIT:
        return ("stop", SPLIT[(route, name)])
    n = norm(name)
    if n in STATION_OF:
        return ("station", STATION_OF[n])
    return ("stop", SAME.get(n, name.strip()))
