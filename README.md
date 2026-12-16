# Lahore Trip Planner: student HCI prototype

A simple multimodal public transport trip planner for Lahore. It is plain HTML, CSS and JavaScript, with no paid APIs, no login and no server database. Trip planning and understanding the spoken trip are our own rule-based code.

**Speech services (honest list).** Voice input uses the browser's speech recognition (Google's service in Chrome). If the server has a free Groq key (`GROQ_API_KEY`), voice input is written down by Groq's Whisper AI model instead, with the browser as the backup. Spoken Urdu replies on devices without an Urdu voice come from Google Translate's free voice through our server.

**Set up the speech AI (optional, free).** Create a key at https://console.groq.com (API Keys), then in Netlify: Site configuration → Environment variables → add `GROQ_API_KEY`. Locally: `GROQ_API_KEY=gsk_... npm start`. Never put the key in the code or in GitHub. Free plan: about 100 recordings and 2 hours of audio a day.

## How to run

**Full version with the backend (recommended for the demo)**
1. Install Node.js 18 or newer (free, https://nodejs.org).
2. In this folder run:
   ```
   npm install
   npm start
   ```
3. Open http://localhost:3000. The top strip says "✓ Connected to server".
4. Run the API tests with `npm test` (19 tests).

**Automated tests** (all pass on 1 Dec 2026)
- API and data tests: `npm test` (19 API tests and 35 data/routing/voice tests)
- Browser tests: first time `npx playwright install chromium`, then `npx playwright test tests/e2e.spec.js` (62 tests: every user flow, Travel by, Urdu voice, service hours)
- Button audit: `npm run test:buttons` (clicks all 335 buttons, links and toggles on 13 screens; writes `BUTTON_AUDIT.md`; about 9 minutes)
- Everything: `npm run test:all`. Report: `npx playwright show-report`.
- Against the live site: `BASE_URL=https://YOUR-SITE.netlify.app npx playwright test`

**Deploy to Netlify (website + backend together, free)**
1. Log in at https://app.netlify.com (free, sign in with GitHub).
2. "Add new site" → "Import an existing project" → GitHub → pick `lahore-trip-planner`.
3. Leave the settings as they are (they come from `netlify.toml`) and click Deploy.
4. The site and the API (`/api/...`) are live at the `*.netlify.app` link. The strip says "✓ Connected to server".
Note: on Netlify the alert on/off state is kept in temporary storage, so it can reset to the default.

**Without the backend.** Open `index.html` directly, or host the folder on GitHub Pages. The app notices there is no server and calculates routes in the browser with the same routing code (the strip says "Running in browser").

## Backend API (Node.js + Express)

| Method | Endpoint | What it does |
|---|---|---|
| GET | `/api/health` | Server status |
| GET | `/api/network` | All lines, stations, landmarks |
| GET | `/api/search?q=badshahi` | Search stations and landmarks (English or Urdu) |
| GET | `/api/geocode?q=johar town` | Street address search via OpenStreetMap Nominatim (free; cached; max 1 request/second) |
| GET | `/api/resolve-link?url=https://maps.app.goo.gl/...` | Opens a Google Maps short link and returns the full link (only map hosts allowed) |
| GET | `/api/nearest?lat=..&lng=..` | Nearest station or landmark to a point |
| GET | `/api/route?fromLat=..&fromLng=..&toLat=..&toLng=..&pref=fastest\|cheapest\|fewest` | Multimodal route options (graph + Dijkstra) |
| GET | `/api/tts?lang=ur&q=...` | Spoken Urdu audio (MP3) for browsers with no Urdu voice, e.g. Chrome on Mac/Windows. Fetched from Google Translate's free voice (no AI, no key); max 200 letters; cached |
| POST | `/api/stt?lang=en\|ur` (audio body) | Speech to text with Groq Whisper (`whisper-large-v3`), Lahore place names sent as spelling hints. 503 without `GROQ_API_KEY` |
| GET | `/api/alerts` | Service alerts and whether they are active |
| PATCH | `/api/alerts/:id` with `{"active": true}` | Switch a sample alert on or off (stored in `server/db.json`) |

Errors return a clear message with status 400 (bad input, same place, outside Lahore) or 404.

## What is inside

| File | Role |
|---|---|
| `index.html` | All screens (STN states W1–W16) plus help pages: How to use, FAQ, About the data, Accessibility, Privacy, in-app 404 |
| `404.html` | Server / Netlify "page not found" page |
| `css/style.css` | Design, WCAG contrast, text sizes, high-contrast mode |
| `js/data.js` | Network data: Orange Line, Metro Bus, 15 PMA Speedo feeder routes, Route 27, Electro; 363 stops, fares, hours, landmarks, sample alerts (sources at the top of the file) |
| `js/speech.js` | Understands spoken or typed trips in English and Urdu (no AI, no network) |
| `data-src/` | Raw source data and the scripts that build `js/data.js` |
| `benchmark/`, `ROUTE_BENCHMARK_REPORT.md` | 30 trips compared with Google Maps transit |
| `tests/buttons.spec.js`, `BUTTON_AUDIT.md` | Button audit and its result |
| `js/router.js` | Routing "backend": graph + Dijkstra, multimodal with walking and transfers |
| `js/app.js` | Screens, input (type / map / voice / saved), results, cards, alerts |
| `sw.js` | Service worker: app and route cards open offline |
| `server/server.js` | Backend API (Express). Uses the same `js/data.js` and `js/router.js` as the browser |
| `server/test.js` | Automated API tests (`npm test`) |
| `server/db.json` | Created on first change: stores which alerts are active |
| `netlify.toml`, `netlify/functions/api.js` | Netlify hosting: website + backend as a serverless function |
| `tests/e2e.spec.js`, `playwright.config.js` | Playwright browser tests |
| `vendor/leaflet/` | Leaflet map library (free, open source, stored locally) |

## External services and browser features used (all free, no API keys)
- OpenStreetMap map tiles: the map pictures (needs internet)
- OpenStreetMap Nominatim: street address search (needs internet; usage policy: light use, max 1 request per second)
- Browser Geolocation: the "My location" button (browser asks permission; not stored)
- Browser speech recognition: the Speak button (Chrome/Edge, needs internet; the browser may send audio to its speech service)
- No Google Maps API: it needs a billing account, and the brief asks us to build the routing ourselves

## Data honesty
- **Official (Punjab Masstransit Authority):** Orange Line and Metro Bus stations, 15 Speedo feeder routes with every stop in order, fares, and operating hours (Orange Line and Metro Bus 6:00 AM to 10:00 PM, feeders 6:00 AM to 11:00 PM, from pma.punjab.gov.pk/operating-hours).
- **From news reports (medium confidence):** Route 27 and Electro stop lists. Their hours are not published, so the app shows them as assumed.
- **Estimates:** about half of the feeder stop positions, ride speeds and waiting times. Door-to-door times are about 30% shorter than Google Maps, because waiting is assumed to be half the headway (see `ROUTE_BENCHMARK_REPORT.md`).
- **Samples:** the two disruption alerts (Anarkali closed, FRT12 suspended). The operator has no public live feed.

## Voice assistant (accessibility)

Press **Alt+V**, the **Voice** button, or the second skip link to open it. One **English / اردو** switch sets everything: the language the microphone listens for, the language of replies, and the words in the voice windows. The rest of the app stays in English.
- Say or type a trip: "from Liberty to Badshahi Mosque" or "مجھے جوہر ٹاؤن سے لبرٹی مارکیٹ جانا ہے". You can name a way to travel ("اورنج لائن سے") or ask for the nearest stop.
- What was heard is shown and can be edited before searching; say "yes" / "ہاں" to search.
- The route is read as one story (first… then… finally…). Commands: repeat, next, save, new trip, stop.
- Speech uses the browser's built-in Web Speech API (no AI service, no key). Urdu replies are spoken only by a real Urdu voice (Microsoft Edge has one); without one they are shown in Urdu text.
- Recognition needs Chrome or Edge and internet. Real Urdu speech was not tested automatically (the test machine cannot reach the speech service); the tests feed recognised text instead.

## Service hours and alerts

The Alerts screen shows each service's real hours and whether it is **OPEN NOW** or **CLOSED NOW**, using the time in Lahore. At night the home screen says which services are closed, and a route that uses a closed service shows a warning. The two disruption alerts are samples that can be switched on or off to see the planner reroute.

## Design files

`node tools/export-svg.js design-export` (with the server running) exports every screen as an editable SVG plus a PNG, in light/dark and desktop/mobile. Import the SVGs into Figma or Penpot. `design-system.html` shows the colour tokens, type scale and components.
