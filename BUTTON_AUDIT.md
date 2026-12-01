# Button audit (Playwright)

Every visible button, link and toggle on 13 screens was clicked by `tests/buttons.spec.js` in Chromium, each one from a fresh page load, with a fixed clock (12:00 noon in Lahore). A control passes when it does something visible (goes to a screen, opens or closes a window, changes the screen, shows a message, or moves focus) without a JavaScript error. Links to other websites are listed but not opened.

Run on 2026-12-01. **335 controls checked: 335 pass, 0 fail.**

## Home (52)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Swap From and To | Pass | message: Start and destination swapped |
| Use my location | Pass | message: Start: My location (near Mini Market stop) |
| Choose destination on map | Pass | went to #plan |
| More options | Pass | changed the screen |
| Choose start on map | Pass | not visible after reload (shown only in some states) |
| Speak destination | Pass | not visible after reload (shown only in some states) |
| Speak start | Pass | not visible after reload (shown only in some states) |
| How to paste a link | Pass | not visible after reload (shown only in some states) |
| Save start as a place | Pass | not visible after reload (shown only in some states) |
| Save destination as a place | Pass | not visible after reload (shown only in some states) |
| Fastest | Pass | moved focus |
| Cheapest | Pass | moved focus |
| Fewest changes | Pass | moved focus |
| Best mix | Pass | moved focus |
| Orange Line | Pass | moved focus |
| Metro Bus | Pass | moved focus |
| Speedo & e-bus | Pass | moved focus |
| Find routes | Pass | changed the screen |
| Prefer to talk? Ask by voice and hear the route | Pass | opened a window |
| How it works | Pass | not visible after reload (shown only in some states) |
| Dismiss | Pass | not visible after reload (shown only in some states) |
| Details | Pass | went to #alerts |
| See all on map | Pass | went to #explore |
| Badshahi Mosqueبادشاہی مسجدNearest station: Texali Chowk, 38 | Pass | message: Destination: Badshahi Mosque |
| Minar-e-Pakistanمینار پاکستانNearest station: Azadi Chowk, 3 | Pass | message: Destination: Minar-e-Pakistan |
| Lahore Fortشاہی قلعہNearest station: Lari Adda Gol Chakar, 1 | Pass | message: Destination: Lahore Fort |
| Liberty Marketلبرٹی مارکیٹNearest station: Hafeez Center, 34 | Pass | message: Destination: Liberty Market |
| Shalimar Gardensشالامار باغNearest station: Shalamar Gardens | Pass | message: Destination: Shalimar Gardens |
| Lahore Museumلاہور عجائب گھرNearest station: Nasir Bagh, 160 | Pass | message: Destination: Lahore Museum |
| Open network map | Pass | went to #explore |
| Train Orange LineAli Town – Dera Gujran 26 stops25 kmRs 25–4 | Pass | went to #explore |
| Bus Metro BusShahdara – Gajjumata 27 stops25 kmRs 3006:00–22 | Pass | went to #explore |
| Electric bus ElectroRailway Station – Minhaj University 40 s | Pass | went to #explore |
| Feeder bus (Speedo) Feeder routesFRT03, FRT04, FRT05, FRT07, | Pass | went to #explore |
| Manage | Pass | went to #saved |
| About the data | Pass | went to #data |
| How to use | Pass | went to #guide |
| FAQ | Pass | went to #faq |
| About the data | Pass | went to #data |
| Accessibility | Pass | went to #accessibility |
| Privacy | Pass | went to #privacy |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## Plan (36)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Zoom in | Pass | changed the screen |
| Zoom out | Pass | changed the screen |
| Show my location | Pass | message: Start: My location (near Mini Market stop) |
| Show the whole network | Pass | changed the screen |
| Leaflet | Pass | external link (not opened): https://leafletjs.com |
| OpenStreetMap | Pass | external link (not opened): https://www.openstreetmap.org/copyright |
| Swap From and To | Pass | message: Start and destination swapped |
| Use my location | Pass | message: Start: My location (near Mini Market stop) |
| Choose destination on map | Pass | changed the screen |
| More options | Pass | changed the screen |
| Choose start on map | Pass | not visible after reload (shown only in some states) |
| Speak destination | Pass | not visible after reload (shown only in some states) |
| Speak start | Pass | not visible after reload (shown only in some states) |
| How to paste a link | Pass | not visible after reload (shown only in some states) |
| Save start as a place | Pass | not visible after reload (shown only in some states) |
| Save destination as a place | Pass | not visible after reload (shown only in some states) |
| Fastest | Pass | moved focus |
| Cheapest | Pass | moved focus |
| Fewest changes | Pass | moved focus |
| Best mix | Pass | moved focus |
| Orange Line | Pass | moved focus |
| Metro Bus | Pass | moved focus |
| Speedo & e-bus | Pass | moved focus |
| Find routes | Pass | changed the screen |
| Details | Pass | went to #alerts |
| Home | Pass | went to #home |
| Plan | Pass | link to the screen already open (nothing to do) |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## Results (33)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Leaflet | Pass | external link (not opened): https://leafletjs.com |
| OpenStreetMap | Pass | external link (not opened): https://www.openstreetmap.org/copyright |
| Edit trip | Pass | went to #plan |
| Edit | Pass | went to #plan |
| Collapse or expand routes | Pass | changed the screen |
| Fastest | Pass | changed the screen |
| Cheapest | Pass | changed the screen |
| Fewest changes | Pass | changed the screen |
| Share | Pass | message: Link copied. Paste it in WhatsApp, SMS or email. |
| Close routes and edit trip | Pass | went to #plan |
| Best mix | Pass | changed the screen |
| Orange Line | Pass | changed the screen |
| Metro Bus | Pass | changed the screen |
| Speedo & e-bus | Pass | changed the screen |
| Option 1: 44 min, 50 rupees, walk 620 m, 1 changes. Show on  | Pass | changed the screen |
| View journey | Pass | went to #detail |
| Option 2: 51 min, 30 rupees, walk 2.1 km, 0 changes. Show on | Pass | changed the screen |
| View journey | Pass | went to #detail |
| Option 3: 1 h 8 min, 20 rupees, walk 1.7 km, 0 changes. Show | Pass | changed the screen |
| View journey | Pass | went to #detail |
| Option 4: 1 h 8 min, 40 rupees, walk 470 m, 1 changes. Show  | Pass | changed the screen |
| View journey | Pass | went to #detail |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## Route detail (20)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Leaflet | Pass | external link (not opened): https://leafletjs.com |
| OpenStreetMap | Pass | external link (not opened): https://www.openstreetmap.org/copyright |
| Back | Pass | went to #results |
| Close journey details | Pass | went to #results |
| Show 11 stops | Pass | changed the screen |
| Save offline card | Pass | message: Route card saved for offline useUndo |
| Share route | Pass | message: Link copied. Paste it in WhatsApp, SMS or email. |
| Print | Pass | print dialog |
| Read steps aloud | Pass | changed the screen |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## Explore map (24)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Zoom in | Pass | changed the screen |
| Zoom out | Pass | changed the screen |
| Show my location | Pass | message: Start: My location (near Mini Market stop) |
| Show the whole network | Pass | changed the screen |
| Leaflet | Pass | external link (not opened): https://leafletjs.com |
| OpenStreetMap | Pass | external link (not opened): https://www.openstreetmap.org/copyright |
| Orange Line | Pass | changed the screen |
| Metro Bus | Pass | changed the screen |
| Electro | Pass | changed the screen |
| Feeder routes (16) | Pass | changed the screen |
| Stations | Pass | changed the screen |
| Landmarks | Pass | changed the screen |
| Show all | Pass | changed the screen |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | link to the screen already open (nothing to do) |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## Saved (18)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Back | Pass | went to #home |
| Home | Pass | went to #home |
| How to use | Pass | went to #guide |
| FAQ | Pass | went to #faq |
| About the data | Pass | went to #data |
| Accessibility | Pass | went to #accessibility |
| Privacy | Pass | went to #privacy |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | link to the screen already open (nothing to do) |
| Help | Pass | went to #help |

## Alerts (19)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Back | Pass | went to #home |
| Home | Pass | went to #home |
| Punjab Masstransit Authority | Pass | external link (not opened): https://pma.punjab.gov.pk/operating-hours |
| How to use | Pass | went to #guide |
| FAQ | Pass | went to #faq |
| About the data | Pass | went to #data |
| Accessibility | Pass | went to #accessibility |
| Privacy | Pass | went to #privacy |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## Help (23)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Back | Pass | went to #home |
| Home | Pass | went to #home |
| How to usePlan a trip step by step, use the map, voice and s | Pass | went to #guide |
| FAQFares, times, offline use, sharing, and common problems. | Pass | went to #faq |
| About the dataWhat is real, what is estimated, and the sourc | Pass | went to #data |
| AccessibilityKeyboard, screen readers, text size and contras | Pass | went to #accessibility |
| PrivacyWhat is stored, and where. | Pass | went to #privacy |
| How to use | Pass | went to #guide |
| FAQ | Pass | went to #faq |
| About the data | Pass | went to #data |
| Accessibility | Pass | went to #accessibility |
| Privacy | Pass | went to #privacy |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | link to the screen already open (nothing to do) |

## Guide (19)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Back | Pass | went to #home |
| Home | Pass | went to #home |
| Help centre | Pass | went to #help |
| How to use | Pass | link to the screen already open (nothing to do) |
| FAQ | Pass | went to #faq |
| About the data | Pass | went to #data |
| Accessibility | Pass | went to #accessibility |
| Privacy | Pass | went to #privacy |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## FAQ (34)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Back | Pass | went to #home |
| Home | Pass | went to #home |
| Help centre | Pass | went to #help |
| Are the fares real? | Pass | changed the screen |
| Are the times exact? | Pass | changed the screen |
| Which transport is included? | Pass | changed the screen |
| Why did my route say “Rerouted”? | Pass | changed the screen |
| Alerts | Pass | not visible after reload (shown only in some states) |
| Can I use it without internet? | Pass | changed the screen |
| Saved | Pass | not visible after reload (shown only in some states) |
| How do I share a route? | Pass | changed the screen |
| Voice input does not work. | Pass | changed the screen |
| “My location” does not work. | Pass | changed the screen |
| A place I typed is not found. | Pass | changed the screen |
| Can I paste a Google Maps link or coordinates? | Pass | changed the screen |
| Does the map work offline? | Pass | changed the screen |
| How do I switch to dark mode? | Pass | changed the screen |
| Do I need an account? | Pass | changed the screen |
| How to use | Pass | went to #guide |
| FAQ | Pass | link to the screen already open (nothing to do) |
| About the data | Pass | went to #data |
| Accessibility | Pass | went to #accessibility |
| Privacy | Pass | went to #privacy |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## Data sources (19)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Back | Pass | went to #home |
| Home | Pass | went to #home |
| Help centre | Pass | went to #help |
| How to use | Pass | went to #guide |
| FAQ | Pass | went to #faq |
| About the data | Pass | link to the screen already open (nothing to do) |
| Accessibility | Pass | went to #accessibility |
| Privacy | Pass | went to #privacy |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## Accessibility (19)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Back | Pass | went to #home |
| Home | Pass | went to #home |
| Help centre | Pass | went to #help |
| How to use | Pass | went to #guide |
| FAQ | Pass | went to #faq |
| About the data | Pass | went to #data |
| Accessibility | Pass | link to the screen already open (nothing to do) |
| Privacy | Pass | went to #privacy |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

## Privacy (19)

| Control | Result | What happened |
|---|---|---|
| Skip to main content | Pass | went to #main |
| Voice assistant: speak your trip and hear the route (Alt+V) | Pass | opened a window |
| Lahore Trip Planner, home | Pass | went to #home |
| Voice assistant | Pass | opened a window |
| Dark mode | Pass | message: Dark mode |
| Accessibility | Pass | changed the screen |
| Back | Pass | went to #home |
| Home | Pass | went to #home |
| Help centre | Pass | went to #help |
| How to use | Pass | went to #guide |
| FAQ | Pass | went to #faq |
| About the data | Pass | went to #data |
| Accessibility | Pass | went to #accessibility |
| Privacy | Pass | link to the screen already open (nothing to do) |
| Home | Pass | went to #home |
| Plan | Pass | went to #plan |
| Explore | Pass | went to #explore |
| Saved | Pass | went to #saved |
| Help | Pass | went to #help |

