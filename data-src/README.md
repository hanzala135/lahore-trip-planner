# Lahore public transport data (PMA)

This folder holds the raw data and scripts that build the route data in `js/data.js`.

## Sources (all fetched by hand from pma.punjab.gov.pk)
- Feeder route pages FRT03, 04, 05, 07–18 (`/index.php/node/466`, 469, 470, 482–487, 520, 523, 524, 551–553): route name, stops in order, interchange text.
- Metro Bus and Orange Line station pages: official map position of every station.
- Operating hours page: Metro Bus and Orange Line 06:00–22:00, feeders 06:00–23:00.
- PMA does not list FRT01, FRT02 or FRT06. They are not in the app.

Not used as live routes: the "Public Transport Routes" PDF (122 planned routes in 8 phases, numbering differs from the website) and the "Long-Term Mass Transit Network" PDF (planned lines only).

## Files
- `pma_feeder_routes_raw.json`: the official data, copied as published (typos kept).
- `stop_names.py`: which feeder stop names are the same place as a Metro Bus / Orange Line station, which same names are different places, and spelling variants.
- `geocode_results.json`: OpenStreetMap (Nominatim) matches for feeder stop names. `_alternates` holds a second pass with other spellings.
- `build_feeders.py`: picks stop positions (official, then a consistent chain of map matches, then estimated between known neighbours) and writes `pma_feeders.generated.json` and `pma_inventory.json`.
- `apply_to_datajs.py`: writes `js/data.js`.

## Rebuild
```
python3 data-src/build_feeders.py
python3 data-src/apply_to_datajs.py
npm test
```

## Known gaps
- Left out, no position found: Depot Chowk and Pully Bus Stop (FRT07), Depot Chowk (FRT13), Rangers Wing Headquarter (FRT17).
- FRT12: PMA list starts with Government College University and repeats it near the end; the title says R.A Bazar - Nasir Bagh, so the app starts at R.A Bazar.
- Dera Gujran (Orange Line): PMA map pin is blank, position estimated.
- Feeder fare (Rs 20), speeds and waiting times are placeholders. Direction: PMA gives one stop order; the app assumes buses run both ways.
