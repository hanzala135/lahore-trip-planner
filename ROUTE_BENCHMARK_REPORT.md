# Route benchmark: Lahore Trip Planner vs Google Maps (transit)

Run on 30 Nov 2026. Google Maps departure time: Monday 30 Nov 2026, 10:00 AM (PKT). 30 trips, 12 of them on Canal Road / West Canal Bank Road / Speedo.

## Executive summary

- **Trips tested:** 30 (12 Canal Road / Speedo focused).
- **Before fixes:** 19 pass, 7 partial (valid but poor: detours, extra changes or long walks), 0 fail, 4 with no transit service (Google finds none either).
- **After fixes:** 25 pass, 1 partial, 0 fail, 4 no service.
- **Fixed:** 6 trips (T01, T02, T11, T14, T27, T29). Still partial: T23.
- **No trip where Google found a route and the app did not.** Two trips (T25 partly, T30) only the app can serve, using Speedo Route 27 which Google does not have.
- **Speedo:** Google's data has the same PMA feeder routes (FRT03–FRT18) and agrees with the app's stop order and direction wherever both used the same route. Google also lists an **FRT19** that is not on the PMA website (not added). Google has no Electro or Route 27.
- **Canal Road:** FRT08 is the Canal Road Speedo (Canal/Jail Rd → Kalma Chowk → Campus Pul → Johar Town → Canal View → Thokar). Before the fixes the app often avoided it in favour of Orange Line + Metro Bus detours. After the fixes it is used the way Google uses it.
- **Canal Road north-east of Jail Road (Dharampura, Mughalpura, Harbanspura):** no service in the app **or in Google Maps**. This is a real gap in Lahore's network, not an app bug.
- **West Canal Bank Road:** Thokar → Jail Road is served by FRT08 (both apps). South of Thokar, Route 27 (app only, medium confidence).
- **Travel times:** the app's ride times now match Google's closely, but its door-to-door times are about 30% shorter than Google's, mainly because it assumes short waits. Treat them as best-case. Google itself warns: "We don't have the most recent timetables for this area."

## Test methodology

- **Points:** 30 real places picked by hand across Lahore (coordinates in `benchmark/trips.json`, ~100 m precision), covering Canal Road, West Canal Bank Road, Thokar, Johar Town, Township, Wapda Town, Model Town, Gulberg, Jail Road, Mall Road, Mughalpura, Shalimar, Shahdara, Data Darbar/Bhatti Gate, Railway Station, Babu Sabu, Samanabad, Multan Road, Ferozepur Road, Gajjumata, Ali Town, Dera Gujran, DHA, Cantt, Bahria Town. Short, medium and cross-city trips; trips along and across the canal; trips needing transfers.
- **App:** `node benchmark/run_app.js before|after` runs each trip through the app's own `js/router.js` and `js/data.js` (the same code the website and server use), preference Fastest, Best mix, sample service alerts switched off.
- **Google Maps:** the public google.com/maps website, transit mode, "Depart at Mon 30 Nov, 10:00 AM", same coordinates, opened in Chrome. The option list and the first option's step details were copied into `benchmark/google_raw.md`. **No Google Maps API was used** and none was needed; no key, billing or account was involved.
- **Limitations:** Google says its Lahore timetables are out of date. Google snaps each coordinate to a nearby address, shown in google_raw.md. One Google result (T21 option 1) is physically impossible and was not used as the baseline. The app's times are estimates (average speeds, half-headway waits). Each trip was run once in each app.

## Results table

| ID | Origin | Destination | My app before | Google Maps | Issue | My app after | Status before → after |
|---|---|---|---|---|---|---|---|
| T01 (canal) | Thokar Niaz Baig | Kalma Chowk | Orange Line + Metro Bus, 55 min, walk 258 m, 1 chg | FRT08, 58 min | Rode Orange Line north to Anarkali then Metro Bus back south (detour, extra change); Google and common sense: FRT08 along Canal Rd | FRT08, 47 min, walk 0 m, 0 chg | PARTIAL → PASS |
| T02 (canal) | Doctor Hospital, Canal Bank Rd | Canal Rd at Jail Rd underpass | FRT08 + Metro Bus + FRT15, 68 min, walk 276 m, 2 chg | FRT08 + FRT15, 75 min | Extra Metro Bus leg between two feeders (2 changes vs Google's 1) | FRT08 + FRT15, 57 min, walk 256 m, 1 chg | PARTIAL → PASS |
| T03 (canal) | Muslim Town Mor (Canal Rd) | Mughalpura canal bridge | No route | No transit route | No bus runs on Canal Rd north-east of Jail Rd; Google also finds nothing | No route | NOSVC → NOSVC |
| T04 (canal) | Dharampura (Canal Rd) | Harbanspura (Canal Rd) | No route | No transit route | Same: no service on Canal Rd at Dharampura/Harbanspura | No route | NOSVC → NOSVC |
| T05 | Emporium Mall, Johar Town | Liberty Market, Gulberg | FRT08 + FRT15, 71 min, walk 1471 m, 1 chg | FRT08, 90 min | Same corridor (FRT08); app adds FRT15 for the last 1.5 km instead of a 1.8 km walk | FRT08 + FRT15, 61 min, walk 1361 m, 1 chg | PASS → PASS |
| T06 (canal) | Campus Pul (Canal Rd) | Lahore Railway Station | FRT10 + Orange Line, 72 min, walk 2806 m, 1 chg | FRT10 + Orange Line, 99 min | Same lines as Google (FRT10 + Orange Line); long walks in both | FRT11 + Orange Line, 65 min, walk 2303 m, 1 chg | PASS → PASS |
| T07 (canal) | Harbanspura (Canal Rd) | Thokar Niaz Baig | No route | No transit route | No service at Harbanspura; Google agrees | No route | NOSVC → NOSVC |
| T08 | Valencia Town | Data Darbar | FRT16 + Orange Line + Metro Bus, 70 min, walk 859 m, 2 chg | FRT16 + Metro Bus, 106 min | Valid but 2 changes (FRT16 to Thokar, Orange Line, Metro Bus) vs Google's FRT16 + Metro Bus | FRT16 + Orange Line + Metro Bus, 61 min, walk 859 m, 2 chg | PASS → PASS |
| T09 | Wapda Town roundabout | Kalma Chowk | FRT16, 70 min, walk 681 m, 0 chg | FRT16, 96 min | Same line as Google (FRT16) | FRT16, 55 min, walk 681 m, 0 chg | PASS → PASS |
| T10 | Model Town Park | UET Lahore | FRT16 + Metro Bus + Orange Line, 69 min, walk 1436 m, 2 chg | FRT16 + Metro Bus + Orange Line, 102 min | Same three lines as Google | FRT16 + Metro Bus + Orange Line, 63 min, walk 1332 m, 2 chg | PASS → PASS |
| T11 | Akbar Chowk, Township | Lahore Railway Station | Electro + Metro Bus + Orange Line, 78 min, walk 1075 m, 2 chg | FRT16 + Orange Line, 120 min | 2 changes (Electro, Metro Bus, Orange Line); Google 1 change | Electro, 68 min, walk 817 m, 0 chg | PARTIAL → PASS |
| T12 | Services Hospital, Jail Rd | Shahdara | FRT15 + Metro Bus, 50 min, walk 628 m, 1 chg | FRT15 + Metro Bus, 67 min | Same lines as Google (FRT15 + Metro Bus) | FRT15 + Metro Bus, 43 min, walk 608 m, 1 chg | PASS → PASS |
| T13 | Charing Cross, Mall Rd | Gajjumata | Electro + Metro Bus, 64 min, walk 20 m, 1 chg | FRT09 + Metro Bus, 65 min | Electro + Metro Bus vs Google FRT09 + Metro Bus; same transfer point (Qartaba) | Electro + Metro Bus, 54 min, walk 20 m, 1 chg | PASS → PASS |
| T14 | Mughalpura | Liberty Market, Gulberg | Orange Line + Metro Bus + FRT15, 71 min, walk 1768 m, 2 chg | Orange Line + FRT15, 86 min | Extra Metro Bus leg and 1.8 km walking; Google: Orange Line + FRT15 | Orange Line + FRT15, 69 min, walk 1400 m, 1 chg | PARTIAL → PASS |
| T15 | Shalimar Gardens | Emporium Mall, Johar Town | Orange Line + FRT08, 75 min, walk 1369 m, 1 chg | Orange Line + FRT16, 109 min | Orange Line + FRT08 = Google's 2nd option | Orange Line + FRT08, 68 min, walk 1369 m, 1 chg | PASS → PASS |
| T16 | Shahdara | Model Town Park | Metro Bus + FRT16, 61 min, walk 501 m, 1 chg | Metro Bus + FRT16, 89 min | Same lines as Google (Metro Bus + FRT16) | Metro Bus + FRT16, 53 min, walk 397 m, 1 chg | PASS → PASS |
| T17 | Bhatti Gate | Akbar Chowk, Township | Metro Bus + Electro, 60 min, walk 65 m, 1 chg | Metro Bus + FRT16, 74 min | Metro Bus + Electro vs Google Metro Bus + FRT16 (Google has no Electro data) | Metro Bus + Electro, 48 min, walk 65 m, 1 chg | PASS → PASS |
| T18 | Babu Sabu | Main Market, Gulberg | FRT11, 63 min, walk 0 m, 0 chg | FRT11, 65 min | Same line as Google (FRT11) | FRT11, 48 min, walk 0 m, 0 chg | PASS → PASS |
| T19 | Samanabad | Ali Town | Orange Line, 30 min, walk 280 m, 0 chg | Orange Line, 34 min | Same as Google (Orange Line) | Orange Line, 27 min, walk 280 m, 0 chg | PASS → PASS |
| T20 | Chowk Yateem Khana, Multan Rd | Ichhra, Ferozepur Rd | Orange Line + Metro Bus, 48 min, walk 1574 m, 1 chg | Orange Line + Metro Bus, 60 min | Same lines and transfer as Google | Orange Line + Metro Bus, 45 min, walk 1574 m, 1 chg | PASS → PASS |
| T21 | Gajjumata | Dera Gujran | Metro Bus + Orange Line, 90 min, walk 258 m, 1 chg | Metro Bus + Orange Line (2nd option; 1st was invalid), 94 min | Same as Google's valid option (Metro Bus + Orange Line) | Metro Bus + Orange Line, 78 min, walk 258 m, 1 chg | PASS → PASS |
| T22 | Ali Town | Islam Park | Orange Line, 59 min, walk 0 m, 0 chg | Orange Line, 64 min | Same as Google (Orange Line) | Orange Line, 51 min, walk 0 m, 0 chg | PASS → PASS |
| T23 (canal) | DHA Phase 5 | Canal Rd at Jail Rd underpass | FRT14 + Metro Bus + FRT15, 110 min, walk 2720 m, 2 chg | FRT14 + FRT15, 117 min | 2 changes via Metro Bus; Google 1 change (FRT14 + FRT15 at R.A Bazar). Long first walk in both (~2.5 km) | FRT14 + Metro Bus + FRT15, 100 min, walk 2700 m, 2 chg | PARTIAL → PARTIAL |
| T24 | R.A. Bazar, Cantt | Anarkali Bazaar | FRT12, 62 min, walk 301 m, 0 chg | FRT12, 69 min | Same line as Google (FRT12) | FRT12, 49 min, walk 301 m, 0 chg | PASS → PASS |
| T25 (canal) | Bahria Town | Thokar Niaz Baig | No route | No transit route | Origin is 2.6 km from the app's Route 27 'Bahria Town' stop; Google has no Route 27 | No route | NOSVC → NOSVC |
| T26 (canal) | Canal View (West Canal Bank Rd) | Punjab University New Campus | FRT08, 46 min, walk 1257 m, 0 chg | Orange Line + FRT08 (FRT08 alone: 47 min), 43 min | Same line as Google (FRT08) | FRT08, 41 min, walk 1257 m, 0 chg | PASS → PASS |
| T27 (canal) | Canal Rd at Jail Rd underpass | Emporium Mall, Johar Town | FRT15 + Orange Line + FRT08, 80 min, walk 1162 m, 2 chg | FRT15 + FRT08, 95 min | Went north to Anarkali on Orange Line, then back south (2 changes); Google: FRT15 + FRT08 | FRT15 + FRT08, 76 min, walk 1187 m, 1 chg | PARTIAL → PASS |
| T28 (canal) | Faisal Town | Barkat Market (Canal side) | Electro, 30 min, walk 842 m, 0 chg | FRT08, 57 min | Electro (not in Google) vs Google FRT08 with 2.3 km walk | Electro, 26 min, walk 842 m, 0 chg | PASS → PASS |
| T29 | Shadbagh | Liberty Market, Gulberg | FRT05 + Metro Bus + FRT15, 91 min, walk 2915 m, 2 chg | FRT05 + FRT15, 114 min | 2.4 km first walk caused by a wrong FRT05 stop position; Google walks 800 m to Rajput Park | FRT05 + Metro Bus + FRT15, 66 min, walk 499 m, 2 chg | PARTIAL → PASS |
| T30 (canal) | Jubilee Town (Canal Rd south) | Kalma Chowk | Route 27 + Orange Line + Metro Bus, 100 min, walk 258 m, 2 chg | No transit route | Route 27 (news-sourced) + trunk lines; Google has no Route 27 so finds nothing | Route 27 + FRT08, 82 min, walk 0 m, 1 chg | PASS → PASS |

## Canal Road / Speedo focused results

| ID | Trip | Google | App before | App after | Finds Speedo stop | Right Speedo | Valid transfers | Status after |
|---|---|---|---|---|---|---|---|---|
| T01 | Thokar Niaz Baig → Kalma Chowk | FRT08, 58 min | Orange Line + Metro Bus, 55 min, walk 258 m, 1 chg | FRT08, 47 min, walk 0 m, 0 chg | yes | yes | yes | PASS |
| T02 | Doctor Hospital, Canal Bank Rd → Canal Rd at Jail Rd underpass | FRT08 + FRT15, 75 min | FRT08 + Metro Bus + FRT15, 68 min, walk 276 m, 2 chg | FRT08 + FRT15, 57 min, walk 256 m, 1 chg | yes | yes | yes | PASS |
| T03 | Muslim Town Mor (Canal Rd) → Mughalpura canal bridge | none | No route | No route | no service | n/a | n/a | NOSVC |
| T04 | Dharampura (Canal Rd) → Harbanspura (Canal Rd) | none | No route | No route | no service | n/a | n/a | NOSVC |
| T06 | Campus Pul (Canal Rd) → Lahore Railway Station | FRT10 + Orange Line, 99 min | FRT10 + Orange Line, 72 min, walk 2806 m, 1 chg | FRT11 + Orange Line, 65 min, walk 2303 m, 1 chg | yes | different but valid | yes | PASS |
| T07 | Harbanspura (Canal Rd) → Thokar Niaz Baig | none | No route | No route | no service | n/a | n/a | NOSVC |
| T23 | DHA Phase 5 → Canal Rd at Jail Rd underpass | FRT14 + FRT15, 117 min | FRT14 + Metro Bus + FRT15, 110 min, walk 2720 m, 2 chg | FRT14 + Metro Bus + FRT15, 100 min, walk 2700 m, 2 chg | yes | yes | yes | PARTIAL |
| T25 | Bahria Town → Thokar Niaz Baig | none | No route | No route | no service | n/a | n/a | NOSVC |
| T26 | Canal View (West Canal Bank Rd) → Punjab University New Campus | Orange Line + FRT08 (FRT08 alone: 47 min), 43 min | FRT08, 46 min, walk 1257 m, 0 chg | FRT08, 41 min, walk 1257 m, 0 chg | yes | yes | yes | PASS |
| T27 | Canal Rd at Jail Rd underpass → Emporium Mall, Johar Town | FRT15 + FRT08, 95 min | FRT15 + Orange Line + FRT08, 80 min, walk 1162 m, 2 chg | FRT15 + FRT08, 76 min, walk 1187 m, 1 chg | yes | yes | yes | PASS |
| T28 | Faisal Town → Barkat Market (Canal side) | FRT08, 57 min | Electro, 30 min, walk 842 m, 0 chg | Electro, 26 min, walk 842 m, 0 chg | not needed | different but valid | yes | PASS |
| T30 | Jubilee Town (Canal Rd south) → Kalma Chowk | none | Route 27 + Orange Line + Metro Bus, 100 min, walk 258 m, 2 chg | Route 27 + FRT08, 82 min, walk 0 m, 1 chg | yes | n/a | yes | PASS |

### The 15 Canal Road / Speedo checks

1. **Finds nearby Speedo stops:** Yes for FRT08 along Canal Rd (T01, T02, T26, T28). Stop positions on FRT08 between Barkat Market and Jinnah Hospital are estimated (see Remaining issues).
2. **Suggests the correct Speedo route:** After fixes yes: FRT08 for Canal Rd trips, same as Google (T01, T02, T26, T27). Before: avoided FRT08 in T01, T27.
3. **Uses the correct stop sequence:** Yes. Every ride follows the PMA stop order (automated check). Google's stop counts for the same rides are close (e.g. T01: 14 vs 17 stops, Google merges some stops).
4. **Realistic boarding / exit stops:** Yes, except FRT05's Shadbagh end, which was 1.7 km off (fixed).
5. **Valid transfers:** Yes. All transfers are at a shared stop or a walk of 600 m or less. The Metro Bus ↔ Orange Line walk MAO College ↔ Anarkali is the same one Google uses (T10, T20).
6. **Speedo → Metro Bus:** Yes (T12, T16, T29).
7. **Speedo → Orange Line:** Yes (T06, T15; Route 27 → Orange Line at Thokar).
8. **No unreasonable walking:** Mostly. The longest first/last walks (about 2–2.4 km after the detour factor) happen where Google also walks 2–2.5 km (T05, T06, T23). The 2.4 km walk in T29 was a data error (fixed).
9. **No wrong-direction boarding:** Yes. Google shows both directions for every feeder used (e.g. FRT08 towards Canal and towards Daewoo Terminal), which matches the app's two-way assumption.
10. **No routes that cannot be followed:** Yes for PMA routes. Electro and Route 27 are medium-confidence (news sources).
11. **Routes between points along Canal Road:** Thokar ↔ Jail Rd: yes (FRT08). North-east of Jail Rd: no service (T03, T04, T07), same in Google.
12. **Canal Road → other areas:** Yes (T06, T27).
13. **Other areas → Canal Road:** Yes (T02, T23, T28).
14. **Routes near West Canal Bank Road:** Yes: FRT08 (Canal View, Doctor Hospital, Wafaqi Colony) and Route 27 south of Thokar.
15. **Real stops only:** Yes. All stop names come from PMA pages (or the cited news sources for Electro / Route 27); none were invented.

## Bugs found (technical causes)

1. **Ride times were counted twice for stops.** `speedKmh` is documented as an average speed *including* stops, but the router also added `dwellMinPerStop` (0.5 min) for every stop. With the speeds set slightly high for trains and low for buses, feeder rides came out 20–45% slower than Google's timetables and Orange Line/Metro Bus 10–25% slower. Long feeder rides looked worse than they are, so the planner preferred train detours (T01, T27).
2. **Changing vehicle was almost free when ranking.** The Fastest ranking added only 1 minute per boarding. A route with two extra changes won if it was 2 minutes faster on paper (T02, T11, T14).
3. **Walking minutes were ranked the same as riding minutes,** so a 1.6 km walk could beat a short extra bus ride.
4. **Wrong stop position on FRT05.** The map match for "Shadbagh Underpass" picked the nearest "Shad Bagh" result, 1.7 km south of Shad Bagh, which also dragged Rajput Park and Madina Chowk south. Trips from Shad Bagh walked 2.4 km (T29). Google's walk to Rajput Park (800 m) showed the error.

## Fixes implemented

- `js/data.js` (via `data-src/build_feeders.py` and `apply_to_datajs.py`): `dwellMinPerStop` 0.5 → 0; speeds recalibrated against 33 Google Maps in-vehicle times from this benchmark: Orange Line 34 → 31 km/h, Metro Bus 26 → 25 km/h, Speedo/feeder/Electro 16 → 17.5 km/h (all including stops).
- `js/router.js`: Fastest ranking now counts each boarding as +5 min and walking time ×1.5. These only affect which option is shown first; the times shown to the user are unchanged.
- `data-src/build_feeders.py`: hand-checked override for Shadbagh Underpass (OpenStreetMap match at 31.5995, 74.3380), with the reason in the code.
- `server/data-test.js`: 4 new regression checks (T01, T27, T29 and ride-time calibration).
- Not changed: the UI, stop lists, route lists, transfer radius (600 m) and access walk limit (2 km).

## Travel time comparison (after fixes)

| ID | Google | App after | Difference |
|---|---|---|---|
| T01 | 58 min | 47 min | -11 min (-19%) |
| T02 | 75 min | 57 min | -18 min (-24%) |
| T05 | 90 min | 61 min | -29 min (-32%) |
| T06 | 99 min | 65 min | -34 min (-34%) |
| T08 | 106 min | 61 min | -45 min (-42%) |
| T09 | 96 min | 55 min | -41 min (-43%) |
| T10 | 102 min | 63 min | -39 min (-38%) |
| T11 | 120 min | 68 min | -52 min (-43%) |
| T12 | 67 min | 43 min | -24 min (-36%) |
| T13 | 65 min | 54 min | -11 min (-17%) |
| T14 | 86 min | 69 min | -17 min (-20%) |
| T15 | 109 min | 68 min | -41 min (-38%) |
| T16 | 89 min | 53 min | -36 min (-40%) |
| T17 | 74 min | 48 min | -26 min (-35%) |
| T18 | 65 min | 48 min | -17 min (-26%) |
| T19 | 34 min | 27 min | -7 min (-21%) |
| T20 | 60 min | 45 min | -15 min (-25%) |
| T21 | 94 min | 78 min | -16 min (-17%) |
| T22 | 64 min | 51 min | -13 min (-20%) |
| T23 | 117 min | 100 min | -17 min (-15%) |
| T24 | 69 min | 49 min | -20 min (-29%) |
| T26 | 43 min | 41 min | -2 min (-5%) |
| T27 | 95 min | 76 min | -19 min (-20%) |
| T28 | 57 min | 26 min | -31 min (-54%) |
| T29 | 114 min | 66 min | -48 min (-42%) |

**The app's total times are optimistic: on average about 30% shorter than Google's (range 5–54%).** In-vehicle times now match Google closely (they were calibrated on these rides). The gap comes from (1) waiting: the app assumes half the headway (6 min for a feeder), while Google schedules real departures and often waits 15–25 min, including at transfers (T08, T09, T16); and (2) stop positions: the app sometimes boards an estimated stop closer than Google's real one (T09: 681 m vs 1.6 km). Google's Lahore timetables are flagged as outdated, so neither is ground truth, but users should read the app's times as best-case.

## Detailed comparison

### T01: Thokar Niaz Baig (31.4734, 74.2417) → Kalma Chowk (31.5043, 74.3317)

- **App before:** Orange Line Thokar Niaz Baig → Anarkali (12 stops); Metro Bus MAO College → Kalma Chowk (7 stops). 55 min, walking 258 m (legs 258 m), 1 change(s), fare Rs 65.
- **App after:** FRT08 Thokar Niaz Baig → Kalma Chowk (16 stops). 47 min, walking 0 m (legs none), 0 change(s), fare Rs 20.
- **Google Maps:** FRT08, 58 min, walking 250 m + 900 m, 0 change(s). Thokar Niaz Baig -> Qazafi Stadium.
- **Assessment:** Rode Orange Line north to Anarkali then Metro Bus back south (detour, extra change); Google and common sense: FRT08 along Canal Rd. **PARTIAL → PASS.**

### T02: Doctor Hospital, Canal Bank Rd (31.4796, 74.2842) → Canal Rd at Jail Rd underpass (31.5385, 74.3375)

- **App before:** FRT08 Doctor Hospital → Kalma Chowk (9 stops); Metro Bus Kalma Chowk → Qartaba Chowk (5 stops); FRT15 Mazang → Punjab Institute of Cardiology (4 stops). 68 min, walking 276 m (legs 20 m, 256 m), 2 change(s), fare Rs 70.
- **App after:** FRT08 Doctor Hospital → Kalma Chowk (9 stops); FRT15 Kalma Chowk → Punjab Institute of Cardiology (8 stops). 57 min, walking 256 m (legs 256 m), 1 change(s), fare Rs 40.
- **Google Maps:** FRT08 + FRT15, 75 min, walking 900 m + 5 min + 290 m, 1 change(s). Wafaqi Colony -> Kalma Chowk -> Kinnaird College.
- **Assessment:** Extra Metro Bus leg between two feeders (2 changes vs Google's 1). **PARTIAL → PASS.**

### T03: Muslim Town Mor (Canal Rd) (31.5105, 74.3095) → Mughalpura canal bridge (31.562, 74.379)

- **App before:** no route.
- **App after:** no route.
- **Google Maps:** no transit route.
- **Assessment:** No bus runs on Canal Rd north-east of Jail Rd; Google also finds nothing. **NOSVC → NOSVC.**

### T04: Dharampura (Canal Rd) (31.556, 74.363) → Harbanspura (Canal Rd) (31.5605, 74.422)

- **App before:** no route.
- **App after:** no route.
- **Google Maps:** no transit route.
- **Assessment:** Same: no service on Canal Rd at Dharampura/Harbanspura. **NOSVC → NOSVC.**

### T05: Emporium Mall, Johar Town (31.467, 74.266) → Liberty Market, Gulberg (31.511, 74.345)

- **App before:** FRT08 Kot Hanjarwal → Kalma Chowk (12 stops); FRT15 Kalma Chowk → Liberty Chowk (1 stops). 71 min, walking 1471 m (legs 931 m, 540 m), 1 change(s), fare Rs 40.
- **App after:** FRT08 Kot Hanjarwal → Kalma Chowk (12 stops); FRT15 Kalma Chowk → Hafeez Center (1 stops). 61 min, walking 1361 m (legs 931 m, 430 m), 1 change(s), fare Rs 40.
- **Google Maps:** FRT08, 90 min, walking 2.1 km + 1.8 km, 0 change(s). Canal View Gate 2 -> Kalma Chowk.
- **Assessment:** Same corridor (FRT08); app adds FRT15 for the last 1.5 km instead of a 1.8 km walk. **PASS → PASS.**

### T06: Campus Pul (Canal Rd) (31.4995, 74.3015) → Lahore Railway Station (31.578, 74.337)

- **App before:** FRT10 Science College → Raza Block (2 stops); Orange Line Bund Road → Railway Station (7 stops). 72 min, walking 2806 m (legs 1655 m, 334 m, 817 m), 1 change(s), fare Rs 50.
- **App after:** FRT11 Bhekewal Morr → Chowk Yateem Khana (9 stops); Orange Line Bund Road → Railway Station (7 stops). 65 min, walking 2303 m (legs 1446 m, 40 m, 817 m), 1 change(s), fare Rs 50.
- **Google Maps:** FRT10 + Orange Line, 99 min, walking 2.0 km + 2 min + 1.0 km, 1 change(s). Sikandar Block -> Wahdat Road -> Railway Station.
- **Assessment:** Same lines as Google (FRT10 + Orange Line); long walks in both. **PASS → PASS.**

### T07: Harbanspura (Canal Rd) (31.5605, 74.422) → Thokar Niaz Baig (31.4734, 74.2417)

- **App before:** no route.
- **App after:** no route.
- **Google Maps:** no transit route.
- **Assessment:** No service at Harbanspura; Google agrees. **NOSVC → NOSVC.**

### T08: Valencia Town (31.459, 74.266) → Data Darbar (31.579, 74.305)

- **App before:** FRT16 Ayub Chowk → Thokar Niaz Baig (5 stops); Orange Line Thokar Niaz Baig → Anarkali (12 stops); Metro Bus MAO College → Bhatti Chowk (3 stops). 70 min, walking 859 m (legs 333 m, 258 m, 268 m), 2 change(s), fare Rs 85.
- **App after:** FRT16 Ayub Chowk → Thokar Niaz Baig (5 stops); Orange Line Thokar Niaz Baig → Anarkali (12 stops); Metro Bus MAO College → Bhatti Chowk (3 stops). 61 min, walking 859 m (legs 333 m, 258 m, 268 m), 2 change(s), fare Rs 85.
- **Google Maps:** FRT16 + Metro Bus, 106 min, walking 180 m + 2 min + 500 m, 1 change(s). Ayub Chowk -> Qaddafi Stadium -> Bhatti Chowk.
- **Assessment:** Valid but 2 changes (FRT16 to Thokar, Orange Line, Metro Bus) vs Google's FRT16 + Metro Bus. **PASS → PASS.**

### T09: Wapda Town roundabout (31.432, 74.27) → Kalma Chowk (31.5043, 74.3317)

- **App before:** FRT16 Wapda Town Gate 1 Stop 2 → Kalma Chowk (22 stops). 70 min, walking 681 m (legs 681 m), 0 change(s), fare Rs 20.
- **App after:** FRT16 Wapda Town Gate 1 Stop 2 → Kalma Chowk (22 stops). 55 min, walking 681 m (legs 681 m), 0 change(s), fare Rs 20.
- **Google Maps:** FRT16, 96 min, walking 1.6 km + 1.2 km, 0 change(s). Wapda Town -> Model Town Morr.
- **Assessment:** Same line as Google (FRT16). **PASS → PASS.**

### T10: Model Town Park (31.484, 74.325) → UET Lahore (31.579, 74.355)

- **App before:** FRT16 Ladies Club D-Block → Kalma Chowk (4 stops); Metro Bus Kalma Chowk → MAO College (7 stops); Orange Line Anarkali → Sultanpura (4 stops). 69 min, walking 1436 m (legs 501 m, 258 m, 677 m), 2 change(s), fare Rs 80.
- **App after:** FRT16 Girls College E-Block → Kalma Chowk (5 stops); Metro Bus Kalma Chowk → MAO College (7 stops); Orange Line Anarkali → Sultanpura (4 stops). 63 min, walking 1332 m (legs 397 m, 258 m, 677 m), 2 change(s), fare Rs 80.
- **Google Maps:** FRT16 + Metro Bus + Orange Line, 102 min, walking 600 m + 2 + 9 min + 900 m, 2 change(s). Club Chowk -> Qaddafi Stadium -> MAO College/Anarkali -> UET.
- **Assessment:** Same three lines as Google. **PASS → PASS.**

### T11: Akbar Chowk, Township (31.4676, 74.3069) → Lahore Railway Station (31.578, 74.337)

- **App before:** Electro Akbar Chowk → Ichhra (13 stops); Metro Bus Ichhra → MAO College (4 stops); Orange Line Anarkali → Railway Station (3 stops). 78 min, walking 1075 m (legs 258 m, 817 m), 2 change(s), fare Rs 75.
- **App after:** Electro Akbar Chowk → Railway Station (29 stops). 68 min, walking 817 m (legs 817 m), 0 change(s), fare Rs 20.
- **Google Maps:** FRT16 + Orange Line, 120 min, walking 10 min + 1.0 km, 1 change(s). Akbar Chowk -> Thokar Niaz Baig -> Railway Station.
- **Assessment:** 2 changes (Electro, Metro Bus, Orange Line); Google 1 change. **PARTIAL → PASS.**

### T12: Services Hospital, Jail Rd (31.541, 74.339) → Shahdara (31.616, 74.2908)

- **App before:** FRT15 Punjab Institute of Cardiology → Mazang (4 stops); Metro Bus Qartaba Chowk → Shahdara (9 stops). 50 min, walking 628 m (legs 608 m, 20 m), 1 change(s), fare Rs 50.
- **App after:** FRT15 Punjab Institute of Cardiology → Qartaba Chowk (5 stops); Metro Bus Qartaba Chowk → Shahdara (9 stops). 43 min, walking 608 m (legs 608 m), 1 change(s), fare Rs 50.
- **Google Maps:** FRT15 + Metro Bus, 67 min, walking 850 m + 2 min + 500 m, 1 change(s). Services Hospital -> Janazgah -> Shahdara.
- **Assessment:** Same lines as Google (FRT15 + Metro Bus). **PASS → PASS.**

### T13: Charing Cross, Mall Rd (31.5596, 74.3245) → Gajjumata (31.3988, 74.3615)

- **App before:** Electro Charing Cross → Mazang (4 stops); Metro Bus Qartaba Chowk → Gajjumata (17 stops). 64 min, walking 20 m (legs 20 m), 1 change(s), fare Rs 50.
- **App after:** Electro Charing Cross → Mazang (4 stops); Metro Bus Qartaba Chowk → Gajjumata (17 stops). 54 min, walking 20 m (legs 20 m), 1 change(s), fare Rs 50.
- **Google Maps:** FRT09 + Metro Bus, 65 min, walking 120 m + 4 min + 98 m, 1 change(s). Charing Cross -> Qartaba Chowk -> Gajjumata.
- **Assessment:** Electro + Metro Bus vs Google FRT09 + Metro Bus; same transfer point (Qartaba). **PASS → PASS.**

### T14: Mughalpura (31.573, 74.367) → Liberty Market, Gulberg (31.511, 74.345)

- **App before:** Orange Line UET → Anarkali (5 stops); Metro Bus MAO College → Kalma Chowk (7 stops); FRT15 Kalma Chowk → Liberty Chowk (1 stops). 71 min, walking 1768 m (legs 970 m, 258 m, 540 m), 2 change(s), fare Rs 80.
- **App after:** Orange Line UET → Anarkali (5 stops); FRT15 Anarkali → Hafeez Center (14 stops). 69 min, walking 1400 m (legs 970 m, 430 m), 1 change(s), fare Rs 50.
- **Google Maps:** Orange Line + FRT15, 86 min, walking 1.2 km + 2 min + 500 m, 1 change(s). Baghbanpura -> Anarkali -> Liberty Chowk.
- **Assessment:** Extra Metro Bus leg and 1.8 km walking; Google: Orange Line + FRT15. **PARTIAL → PASS.**

### T15: Shalimar Gardens (31.586, 74.382) → Emporium Mall, Johar Town (31.467, 74.266)

- **App before:** Orange Line Shalamar Gardens → Canal View (18 stops); FRT08 Canal View Gate 1 → Mughal Eye Hospital (1 stops). 75 min, walking 1369 m (legs 463 m, 906 m), 1 change(s), fare Rs 65.
- **App after:** Orange Line Shalamar Gardens → Canal View (18 stops); FRT08 Canal View Gate 1 → Mughal Eye Hospital (1 stops). 68 min, walking 1369 m (legs 463 m, 906 m), 1 change(s), fare Rs 65.
- **Google Maps:** Orange Line + FRT16, 109 min, walking 550 m + 7 min + 1.3 km, 1 change(s). Shalimar Garden -> Thokar Niaz Baig -> Ayub Chowk.
- **Assessment:** Orange Line + FRT08 = Google's 2nd option. **PASS → PASS.**

### T16: Shahdara (31.616, 74.2908) → Model Town Park (31.484, 74.325)

- **App before:** Metro Bus Shahdara → Kalma Chowk (14 stops); FRT16 Kalma Chowk → Ladies Club D-Block (4 stops). 61 min, walking 501 m (legs 501 m), 1 change(s), fare Rs 50.
- **App after:** Metro Bus Shahdara → Kalma Chowk (14 stops); FRT16 Kalma Chowk → Girls College E-Block (5 stops). 53 min, walking 397 m (legs 397 m), 1 change(s), fare Rs 50.
- **Google Maps:** Metro Bus + FRT16, 89 min, walking 500 m + 4 min + 600 m, 1 change(s). Shahdara -> Kalma Chowk -> Club Chowk.
- **Assessment:** Same lines as Google (Metro Bus + FRT16). **PASS → PASS.**

### T17: Bhatti Gate (31.581, 74.306) → Akbar Chowk, Township (31.4676, 74.3069)

- **App before:** Metro Bus Bhatti Chowk → Ichhra (7 stops); Electro Ichhra → Akbar Chowk (13 stops). 60 min, walking 65 m (legs 65 m), 1 change(s), fare Rs 50.
- **App after:** Metro Bus Bhatti Chowk → Ichhra (7 stops); Electro Ichhra → Akbar Chowk (13 stops). 48 min, walking 65 m (legs 65 m), 1 change(s), fare Rs 50.
- **Google Maps:** Metro Bus + FRT16, 74 min, walking 220 m + 4 min, 1 change(s). Bhatti Chowk -> Kalma Chowk -> Akbar Chowk.
- **Assessment:** Metro Bus + Electro vs Google Metro Bus + FRT16 (Google has no Electro data). **PASS → PASS.**

### T18: Babu Sabu (31.5401, 74.2679) → Main Market, Gulberg (31.5242, 74.3471)

- **App before:** FRT11 Babu Sabu → Main Market-2 (23 stops). 63 min, walking 0 m (legs none), 0 change(s), fare Rs 20.
- **App after:** FRT11 Babu Sabu → Main Market-2 (23 stops). 48 min, walking 0 m (legs none), 0 change(s), fare Rs 20.
- **Google Maps:** FRT11, 65 min, walking 240 m + 160 m, 0 change(s). Babu Sabu -> Main Market Gulberg.
- **Assessment:** Same line as Google (FRT11). **PASS → PASS.**

### T19: Samanabad (31.541, 74.291) → Ali Town (31.4641, 74.2438)

- **App before:** Orange Line Samanabad → Ali Town (10 stops). 30 min, walking 280 m (legs 280 m), 0 change(s), fare Rs 35.
- **App after:** Orange Line Samanabad → Ali Town (10 stops). 27 min, walking 280 m (legs 280 m), 0 change(s), fare Rs 35.
- **Google Maps:** Orange Line, 34 min, walking 350 m + 180 m, 0 change(s). Samanabad -> Ali Town.
- **Assessment:** Same as Google (Orange Line). **PASS → PASS.**

### T20: Chowk Yateem Khana, Multan Rd (31.529, 74.276) → Ichhra, Ferozepur Rd (31.532, 74.319)

- **App before:** Orange Line Salahudin Road → Anarkali (5 stops); Metro Bus MAO College → Ichhra (4 stops). 48 min, walking 1574 m (legs 1051 m, 258 m, 265 m), 1 change(s), fare Rs 60.
- **App after:** Orange Line Salahudin Road → Anarkali (5 stops); Metro Bus MAO College → Ichhra (4 stops). 45 min, walking 1574 m (legs 1051 m, 258 m, 265 m), 1 change(s), fare Rs 60.
- **Google Maps:** Orange Line + Metro Bus, 60 min, walking 950 m + 6 min + 600 m, 1 change(s). Salahuddin Road -> Anarkali/MAO College -> Ichhra.
- **Assessment:** Same lines and transfer as Google. **PASS → PASS.**

### T21: Gajjumata (31.3988, 74.3615) → Dera Gujran (31.5893, 74.4311)

- **App before:** Metro Bus Gajjumata → MAO College (19 stops); Orange Line Anarkali → Dera Gujran (12 stops). 90 min, walking 258 m (legs 258 m), 1 change(s), fare Rs 70.
- **App after:** Metro Bus Gajjumata → MAO College (19 stops); Orange Line Anarkali → Dera Gujran (12 stops). 78 min, walking 258 m (legs 258 m), 1 change(s), fare Rs 70.
- **Google Maps:** Metro Bus + Orange Line (2nd option; 1st was invalid), 94 min, walking n/a, 1 change(s). Google's 1st option (FRT14 1-min non-stop + 14-min walk to Gulshan-e-Ravi) is physically impossible.
- **Assessment:** Same as Google's valid option (Metro Bus + Orange Line). **PASS → PASS.**

### T22: Ali Town (31.4641, 74.2438) → Islam Park (31.5888, 74.4226)

- **App before:** Orange Line Ali Town → Islam Park (24 stops). 59 min, walking 0 m (legs none), 0 change(s), fare Rs 45.
- **App after:** Orange Line Ali Town → Islam Park (24 stops). 51 min, walking 0 m (legs none), 0 change(s), fare Rs 45.
- **Google Maps:** Orange Line, 64 min, walking 180 m + 350 m, 0 change(s). Ali Town -> Islam Park.
- **Assessment:** Same as Google (Orange Line). **PASS → PASS.**

### T23: DHA Phase 5 (31.462, 74.408) → Canal Rd at Jail Rd underpass (31.5385, 74.3375)

- **App before:** FRT14 Sector C (Y-Block) → Ghazi Chowk (4 stops); Metro Bus Ghazi Chowk → Qartaba Chowk (10 stops); FRT15 Mazang → Punjab Institute of Cardiology (4 stops). 110 min, walking 2720 m (legs 2444 m, 20 m, 256 m), 2 change(s), fare Rs 70.
- **App after:** FRT14 Sector C (Y-Block) → Ghazi Chowk (4 stops); Metro Bus Ghazi Chowk → Qartaba Chowk (10 stops); FRT15 Qartaba Chowk → Punjab Institute of Cardiology (5 stops). 100 min, walking 2700 m (legs 2444 m, 256 m), 2 change(s), fare Rs 70.
- **Google Maps:** FRT14 + FRT15, 117 min, walking 2.5 km + 1 min + 290 m, 1 change(s). Defence Chowk -> R.A Bazar -> Kinnaird College.
- **Assessment:** 2 changes via Metro Bus; Google 1 change (FRT14 + FRT15 at R.A Bazar). Long first walk in both (~2.5 km). **PARTIAL → PARTIAL.**

### T24: R.A. Bazar, Cantt (31.5001, 74.3834) → Anarkali Bazaar (31.566, 74.312)

- **App before:** FRT12 R.A Bazar → GPO (18 stops). 62 min, walking 301 m (legs 301 m), 0 change(s), fare Rs 20.
- **App after:** FRT12 R.A Bazar → GPO (18 stops). 49 min, walking 301 m (legs 301 m), 0 change(s), fare Rs 20.
- **Google Maps:** FRT12, 69 min, walking 900 m + 350 m, 0 change(s). R.A Bazar -> Anarkali.
- **Assessment:** Same line as Google (FRT12). **PASS → PASS.**

### T25: Bahria Town (31.37, 74.185) → Thokar Niaz Baig (31.4734, 74.2417)

- **App before:** no route.
- **App after:** no route.
- **Google Maps:** no transit route.
- **Assessment:** Origin is 2.6 km from the app's Route 27 'Bahria Town' stop; Google has no Route 27. **NOSVC → NOSVC.**

### T26: Canal View (West Canal Bank Rd) (31.4807, 74.2492) → Punjab University New Campus (31.4935, 74.299)

- **App before:** FRT08 Canal View Gate 1 → Jinnah Hospital (7 stops). 46 min, walking 1257 m (legs 1257 m), 0 change(s), fare Rs 20.
- **App after:** FRT08 Canal View Gate 1 → Jinnah Hospital (7 stops). 41 min, walking 1257 m (legs 1257 m), 0 change(s), fare Rs 20.
- **Google Maps:** Orange Line + FRT08 (FRT08 alone: 47 min), 43 min, walking 8 min + 250 m, 1 change(s). Canal View -> Thokar -> IBA Stop.
- **Assessment:** Same line as Google (FRT08). **PASS → PASS.**

### T27: Canal Rd at Jail Rd underpass (31.5385, 74.3375) → Emporium Mall, Johar Town (31.467, 74.266)

- **App before:** FRT15 Punjab Institute of Cardiology → Anarkali (7 stops); Orange Line Anarkali → Canal View (11 stops); FRT08 Canal View Gate 1 → Mughal Eye Hospital (1 stops). 80 min, walking 1162 m (legs 256 m, 906 m), 2 change(s), fare Rs 75.
- **App after:** FRT15 Punjab Institute of Cardiology → Kalma Chowk (8 stops); FRT08 Kalma Chowk → Kot Hanjarwal (12 stops). 76 min, walking 1187 m (legs 256 m, 931 m), 1 change(s), fare Rs 40.
- **Google Maps:** FRT15 + FRT08, 95 min, walking 220 m + 10 min + 1.7 km, 1 change(s). Kinnaird College -> Kalma Chowk -> Hanjarwal.
- **Assessment:** Went north to Anarkali on Orange Line, then back south (2 changes); Google: FRT15 + FRT08. **PARTIAL → PASS.**

### T28: Faisal Town (31.478, 74.306) → Barkat Market (Canal side) (31.4994, 74.321)

- **App before:** Electro Ravi Chowk → Campus Pull (5 stops). 30 min, walking 842 m (legs 271 m, 571 m), 0 change(s), fare Rs 20.
- **App after:** Electro Ravi Chowk → Campus Pull (5 stops). 26 min, walking 842 m (legs 271 m, 571 m), 0 change(s), fare Rs 20.
- **Google Maps:** FRT08, 57 min, walking 2.3 km + 280 m, 0 change(s). Wafaqi Colony -> Barkat Market.
- **Assessment:** Electro (not in Google) vs Google FRT08 with 2.3 km walk. **PASS → PASS.**

### T29: Shadbagh (31.599, 74.338) → Liberty Market, Gulberg (31.511, 74.345)

- **App before:** FRT05 Badami Bagh → Bhatti Chowk (3 stops); Metro Bus Bhatti Chowk → Kalma Chowk (10 stops); FRT15 Kalma Chowk → Liberty Chowk (1 stops). 91 min, walking 2915 m (legs 2375 m, 540 m), 2 change(s), fare Rs 70.
- **App after:** FRT05 Shadbagh Underpass → Bhatti Chowk (11 stops); Metro Bus Bhatti Chowk → Kalma Chowk (10 stops); FRT15 Kalma Chowk → Hafeez Center (1 stops). 66 min, walking 499 m (legs 69 m, 430 m), 2 change(s), fare Rs 70.
- **Google Maps:** FRT05 + FRT15, 114 min, walking 800 m + 4 min + 500 m, 1 change(s). Rajput Park -> Bhatti Chowk -> Liberty Chowk.
- **Assessment:** 2.4 km first walk caused by a wrong FRT05 stop position; Google walks 800 m to Rajput Park. **PARTIAL → PASS.**

### T30: Jubilee Town (Canal Rd south) (31.4183, 74.1839) → Kalma Chowk (31.5043, 74.3317)

- **App before:** Route 27 Jubilee Town → Thokar Niaz Baig (14 stops); Orange Line Thokar Niaz Baig → Anarkali (12 stops); Metro Bus MAO College → Kalma Chowk (7 stops). 100 min, walking 258 m (legs 258 m), 2 change(s), fare Rs 85.
- **App after:** Route 27 Jubilee Town → Thokar Niaz Baig (14 stops); FRT08 Thokar Niaz Baig → Kalma Chowk (16 stops). 82 min, walking 0 m (legs none), 1 change(s), fare Rs 40.
- **Google Maps:** no transit route.
- **Assessment:** Route 27 (news-sourced) + trunk lines; Google has no Route 27 so finds nothing. **PASS → PASS.**

## Remaining issues

- **No service on Canal Road north-east of Jail Road** (Dharampura, Mughalpura, Harbanspura; T03, T04, T07). Neither PMA nor Google has a route. The planned Canal Road Yellow Line / tram has no published stops.
- **FRT19** appears in Google Maps (T24) but not on the PMA website. Not added: no official stop list. Copying Google's data is not allowed by its terms.
- **About 180 of 363 stop positions are estimated** (placed between known neighbours). On FRT08 this includes Campus Pul, Gate No. 4, Hailey College, IBA Stop, Shah Di Khoi, Doctor Hospital and PCSIR. Google's walks suggest some are a few hundred metres off (T02: Google walks 900 m to Wafaqi Colony).
- **R.A Bazar stop position** may be ~900 m off (Google walks 900 m to its R.A Bazar stop from the app's R.A Bazar point, T24).
- **Bahria Town:** the Route 27 terminus is a single estimated point; most of Bahria Town is over 2 km from it (T25).
- **T23 (DHA Phase 5 → Jail Rd)** still uses 2 changes where Google uses 1. The app's route is valid.
- **Electro and Route 27** are medium confidence (news sources); Google has neither, so they could not be cross-checked.

## Recommendations

1. Get the official PMA GTFS feed (Google's data clearly comes from one: same route IDs, fares and stop names). It would replace all estimated stop positions and add FRT19. Ask PMA (+92 42 111 222 627) or check the Punjab open data portal.
2. Until then, survey the FRT08 stops on Canal Road on foot or from the bus (10–15 stops) and record their coordinates. This is the highest-value data fix.
3. The biggest accuracy gap is waiting time. Use PMA's off-peak headway (up to 20 min) for feeders, or add timetable-style waits (first departure after 06:00, headway by time of day) if more accurate times matter for the demo.
4. Re-run this benchmark (`node benchmark/run_app.js after`) after any data change; the four regression checks in `npm test` guard the main fixes.
