# Lahore Trip Planner: student HCI prototype

A simple multimodal public transport trip planner for Lahore. It is plain HTML, CSS and JavaScript, with no AI, no MCPs, no paid APIs, no login and no server database.

## How to run (pick one)

**Option 1: double-click.** Open `index.html` in Chrome or Edge. Everything works except offline caching (the service worker needs Option 2).

**Option 2: local server (recommended for the demo).** In this folder run one of:
- `python -m http.server 8000`, then open http://localhost:8000
- or in VS Code, install the free "Live Server" extension and click "Go Live"

## What is inside

| File | Role |
|---|---|
| `index.html` | All screens (they match the STN states W1–W16) |
| `css/style.css` | Design, WCAG contrast, text sizes, high-contrast mode |
| `js/data.js` | **SAMPLE** network data: lines, stops, landmarks, fares, alerts |
| `js/router.js` | Routing "backend": graph + Dijkstra, multimodal with walking and transfers |
| `js/app.js` | Screens, input (type / map / voice / saved), results, cards, alerts |
| `sw.js` | Service worker: app and route cards open offline |
| `vendor/leaflet/` | Leaflet map library (free, open source, stored locally) |

## External things used (free)
- OpenStreetMap map tiles (only for the map picture; needs internet)
- Browser speech recognition (only for the Speak button; Chrome/Edge, needs internet; the browser may send audio to its speech service)

## Data honesty
Station names and order (Orange Line 26, Metro Bus 27) and fares come from public sources (see the top of `js/data.js`). Station positions, speeds and waiting times are **estimates**. Feeder F1 and F2 are **made up**. Alerts are samples. To use real data, edit `js/data.js` only.
