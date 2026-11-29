# Lahore Trip Planner: student HCI prototype

A simple multimodal public transport trip planner for Lahore. It is plain HTML, CSS and JavaScript, with no AI, no MCPs, no paid APIs, no login and no server database.

## How to run

**Full version with the backend (recommended for the demo)**
1. Install Node.js 18 or newer (free, https://nodejs.org).
2. In this folder run:
   ```
   npm install
   npm start
   ```
3. Open http://localhost:3000. The top strip says "✓ Connected to server".
4. Run the API tests with `npm test` (17 tests).

**Automated tests**
- API tests: `npm test` (17 tests)
- Browser (Playwright) tests: first time `npx playwright install chromium`, then `npm run test:e2e` (26 tests, one per user flow / STN path). Report: `npx playwright show-report`.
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
| GET | `/api/alerts` | Service alerts and whether they are active |
| PATCH | `/api/alerts/:id` with `{"active": true}` | Switch a sample alert on or off (stored in `server/db.json`) |

Errors return a clear message with status 400 (bad input, same place, outside Lahore) or 404.

## What is inside

| File | Role |
|---|---|
| `index.html` | All screens (STN states W1–W16) plus help pages: How to use, FAQ, About the data, Accessibility, Privacy, in-app 404 |
| `404.html` | Server / Netlify "page not found" page |
| `css/style.css` | Design, WCAG contrast, text sizes, high-contrast mode |
| `js/data.js` | **SAMPLE** network data: lines, stops, landmarks, fares, alerts |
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
Station names and order (Orange Line 26, Metro Bus 27) and fares come from public sources (see the top of `js/data.js`). Station positions, speeds and waiting times are **estimates**. Feeder F1 and F2 are **made up**. Alerts are samples. To use real data, edit `js/data.js` only.

## Voice assistant (accessibility)

Press **Alt+V**, the **Voice** button, or the second skip link to open it. Say a trip such as "from Liberty to Badshahi Mosque" (English or Urdu), or type it. The best route is read aloud step by step with the browser's built-in speech (Web Speech API; no AI service and no extra API). Commands: repeat, next, save, new trip, stop. "Spoken replies" can be switched off in the Accessibility menu.

## Design files

`node tools/export-svg.js design-export` (with the server running) exports every screen as an editable SVG plus a PNG, in light/dark and desktop/mobile. Import the SVGs into Figma or Penpot. `design-system.html` shows the colour tokens, type scale and components.
