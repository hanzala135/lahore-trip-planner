/* Lahore Trip Planner: backend API (Node.js + Express).
   - Serves the website (static files).
   - REST API for routing, place search, address lookup, nearest stop and service alerts.
   - Data store: js/data.js (network data, shared with the frontend) + server/db.json (alert state).
   No AI, no paid APIs, no login. The only external call is the free OpenStreetMap
   Nominatim geocoder, used for address search (cached and limited to 1 request/second). */
const path = require("path");
const fs = require("fs");
const vm = require("vm");
const https = require("https");
const express = require("express");

const ROOT = path.join(__dirname, "..");
const PORT = process.env.PORT || 3000;
const DB_FILE = process.env.TP_DB || path.join(__dirname, "db.json");
const LAHORE = { minLat: 31.30, maxLat: 31.75, minLng: 74.10, maxLng: 74.60 };

/* ---------- load shared data + router (same files the browser uses) ---------- */
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "js/data.js"), "utf8"), sandbox);
const DATA = sandbox.window.TP_DATA;
const R = require(path.join(ROOT, "js/router.js"));

/* ---------- tiny JSON "database" for alert state ---------- */
function loadDb() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch (e) { return { activeAlerts: DATA.alerts.filter((a) => a.activeByDefault).map((a) => a.id), updatedAt: null }; }
}
let db = loadDb();
function saveDb() {
  db.updatedAt = new Date().toISOString();
  try { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); } catch (e) { console.warn("Could not save alert state:", e.message); }
}

/* ---------- helpers ---------- */
const inLahore = (p) => p.lat >= LAHORE.minLat && p.lat <= LAHORE.maxLat && p.lng >= LAHORE.minLng && p.lng <= LAHORE.maxLng;
function readPoint(q, prefix) {
  const lat = parseFloat(q[prefix + "Lat"]), lng = parseFloat(q[prefix + "Lng"]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { error: `${prefix}Lat and ${prefix}Lng must be numbers` };
  const p = { lat, lng, label: String(q[prefix + "Label"] || (prefix === "from" ? "Start" : "Destination")).slice(0, 120) };
  if (!inLahore(p)) return { error: `${prefix === "from" ? "Start" : "Destination"} is outside Lahore` };
  return { point: p };
}
const norm = (t) => String(t || "").toLowerCase().replace(/[-_.,()]/g, " ").replace(/\s+/g, " ").trim();
const lineNamesAt = (sid) => DATA.lines.filter((l) => l.stops.includes(sid)).map((l) => l.short);
const PLACES = DATA.landmarks.map((l) => ({ id: l.id, label: l.name, ur: l.ur, lat: l.lat, lng: l.lng, kind: "Landmark", keys: [l.name, l.ur].concat(l.aliases || []) }))
  .concat(Object.entries(DATA.stops).map(([id, s]) => {
    const label = s.name + (s.type === "stop" ? " stop" : " station"), lines = DATA.lines.filter((l) => l.stops.includes(id));
    return { id, label, ur: s.ur, lat: s.lat, lng: s.lng, kind: lineNamesAt(id).join(", "), coord: s.coord,
      keys: [s.name, label, s.ur].concat(s.aliases || [], lines.flatMap((l) => [l.short, l.name])) };
  }));
function searchPlaces(q) {
  q = norm(q); if (!q) return [];
  const out = [];
  PLACES.forEach((p) => {
    let best = 0;
    p.keys.forEach((k) => { const n = norm(k); if (n.startsWith(q)) best = Math.max(best, 3); else if (n.split(" ").some((w) => w.startsWith(q))) best = Math.max(best, 2); else if (n.includes(q)) best = Math.max(best, 1); });
    if (best) out.push([best, p]);
  });
  return out.sort((a, b) => b[0] - a[0] || a[1].label.localeCompare(b[1].label)).slice(0, 7).map(([, p]) => { const { keys, ...rest } = p; return rest; });
}

/* ---------- Nominatim (OpenStreetMap) address search: cached + rate limited ---------- */
const geoCache = new Map();
let lastGeo = 0;
function nominatim(q) {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams({ q: q + ", Lahore", format: "jsonv2", limit: "5", countrycodes: "pk", bounded: "1",
      viewbox: `${LAHORE.minLng},${LAHORE.maxLat},${LAHORE.maxLng},${LAHORE.minLat}` });
    const req = https.get("https://nominatim.openstreetmap.org/search?" + params, { headers: { "User-Agent": "LahoreTripPlanner-StudentPrototype/1.0", "Accept-Language": "en" }, timeout: 8000 }, (res) => {
      let body = ""; res.on("data", (c) => (body += c));
      res.on("end", () => { try { resolve(JSON.parse(body)); } catch (e) { reject(new Error("Bad response from address service")); } });
    });
    req.on("timeout", () => req.destroy(new Error("Address service timed out")));
    req.on("error", reject);
  });
}

/* ---------- app ---------- */
const app = express();
// On Netlify the function may receive "/.netlify/functions/api/route"; map it back to "/api/route"
app.use((req, res, next) => {
  const pre = "/.netlify/functions/api";
  if (req.url.startsWith(pre)) req.url = "/api" + (req.url.slice(pre.length) || "/");
  next();
});
app.use(express.json({ limit: "10kb" }));
app.disable("x-powered-by");

app.get("/api/health", (req, res) => res.json({ ok: true, service: "lahore-trip-planner", stops: Object.keys(DATA.stops).length, lines: DATA.lines.length, stt: !!process.env.GROQ_API_KEY, time: new Date().toISOString() }));

app.get("/api/network", (req, res) => res.json({ dataNote: DATA.dataNote, lines: DATA.lines, stops: DATA.stops, landmarks: DATA.landmarks }));

app.get("/api/search", (req, res) => {
  const q = String(req.query.q || "").slice(0, 80);
  if (!q.trim()) return res.status(400).json({ error: "Query q is required" });
  res.json({ results: searchPlaces(q) });
});

app.get("/api/geocode", async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 80);
  if (q.length < 3) return res.status(400).json({ error: "Type at least 3 characters" });
  const key = norm(q);
  if (geoCache.has(key)) return res.json({ results: geoCache.get(key), cached: true });
  const wait = Math.max(0, lastGeo + 1100 - Date.now()); // Nominatim policy: max 1 request per second
  lastGeo = Date.now() + wait;
  await new Promise((r) => setTimeout(r, wait));
  try {
    const raw = await nominatim(q);
    const results = raw.map((r) => ({ label: r.name || r.display_name.split(",")[0], address: r.display_name, lat: +r.lat, lng: +r.lon, kind: "Address (OpenStreetMap)" }))
      .filter((p) => inLahore(p));
    geoCache.set(key, results);
    res.json({ results });
  } catch (e) {
    res.status(502).json({ error: "Address search is not available right now. Try a landmark or use the map.", detail: e.message });
  }
});

/* Resolve short map links (e.g. maps.app.goo.gl/...) to the full URL that contains the coordinates.
   Only well-known map link hosts are allowed, and at most 5 redirects are followed. */
const SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl", "g.co", "maps.google.com", "www.google.com", "google.com", "www.google.com.pk", "google.com.pk"]);
function headOnce(u) {
  return new Promise((resolve, reject) => {
    const req = https.request(u, { method: "GET", headers: { "User-Agent": "Mozilla/5.0 (LahoreTripPlanner-StudentPrototype)" }, timeout: 8000 }, (res) => { res.resume(); resolve({ status: res.statusCode, location: res.headers.location }); });
    req.on("timeout", () => req.destroy(new Error("The link took too long to open")));
    req.on("error", reject); req.end();
  });
}
app.get("/api/resolve-link", async (req, res) => {
  let u;
  try { u = new URL(String(req.query.url || "")); } catch (e) { return res.status(400).json({ error: "That is not a valid link" }); }
  if (u.protocol !== "https:" || !SHORT_HOSTS.has(u.hostname)) return res.status(400).json({ error: "Only Google Maps short links can be opened here" });
  try {
    for (let i = 0; i < 5; i++) {
      const r = await headOnce(u.toString());
      if (r.status >= 300 && r.status < 400 && r.location) {
        u = new URL(r.location, u);
        if (/[@!]|[?&](q|ll|query|center)=/.test(decodeURIComponent(u.toString())) && /-?\d+\.\d+/.test(u.toString())) break;
        if (!SHORT_HOSTS.has(u.hostname)) break;
      } else break;
    }
    res.json({ url: u.toString() });
  } catch (e) { res.status(502).json({ error: "The short link could not be opened: " + e.message }); }
});

app.get("/api/nearest", (req, res) => {
  const lat = parseFloat(req.query.lat), lng = parseFloat(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return res.status(400).json({ error: "lat and lng must be numbers" });
  const near = R.nearestPlace(DATA, { lat, lng });
  res.json({ name: near.name, distanceM: Math.round(near.d), inLahore: inLahore({ lat, lng }) });
});

app.get("/api/route", (req, res) => {
  const a = readPoint(req.query, "from"), b = readPoint(req.query, "to");
  if (a.error || b.error) return res.status(400).json({ error: a.error || b.error });
  const pref = ["fastest", "cheapest", "fewest"].includes(req.query.pref) ? req.query.pref : "fastest";
  if (R.distM(a.point, b.point) < 50) return res.status(400).json({ error: "Start and destination are the same place" });
  const t0 = process.hrtime.bigint();
  const only = ["train", "metro", "bus"].includes(req.query.only) ? req.query.only : "any";
  const result = R.plan(DATA, a.point, b.point, pref, new Set(db.activeAlerts), only);
  result.ms = Number(process.hrtime.bigint() - t0) / 1e6;
  result.source = "server";
  res.json(result);
});

app.get("/api/alerts", (req, res) => res.json({ alerts: DATA.alerts.map((a) => ({ ...a, active: db.activeAlerts.includes(a.id) })), updatedAt: db.updatedAt }));

app.patch("/api/alerts/:id", (req, res) => {
  const a = DATA.alerts.find((x) => x.id === req.params.id);
  if (!a) return res.status(404).json({ error: "Alert not found" });
  if (typeof req.body.active !== "boolean") return res.status(400).json({ error: "Body must be { active: true | false }" });
  db.activeAlerts = db.activeAlerts.filter((id) => id !== a.id);
  if (req.body.active) db.activeAlerts.push(a.id);
  saveDb();
  res.json({ ...a, active: req.body.active });
});

/* Spoken Urdu for browsers that have no Urdu voice (Chrome on Mac, Windows and Linux has none).
   The server fetches the audio from Google Translate's free text-to-speech and passes it on.
   Browsers cannot load it directly (Google refuses requests from other websites), so it goes through here.
   Short pieces only (max 200 letters), cached in memory. */
const ttsCache = new Map();
function ttsFetch(lang, q) {
  const u = "https://translate.googleapis.com/translate_tts?" + new URLSearchParams({ ie: "UTF-8", client: "gtx", tl: lang, q });
  return new Promise((resolve, reject) => {
    const req = https.get(u, { headers: { "User-Agent": "Mozilla/5.0 (LahoreTripPlanner-StudentPrototype)" }, timeout: 8000 }, (res) => {
      if (res.statusCode !== 200) { res.resume(); return reject(new Error("Speech service answered " + res.statusCode)); }
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve(Buffer.concat(parts)));
    });
    req.on("timeout", () => req.destroy(new Error("Speech service timed out")));
    req.on("error", reject);
  });
}
app.get("/api/tts", async (req, res) => {
  const lang = String(req.query.lang || "ur");
  const q = String(req.query.q || "").trim();
  if (!["ur", "en", "hi"].includes(lang)) return res.status(400).json({ error: "lang must be ur, en or hi" });
  if (!q || q.length > 200) return res.status(400).json({ error: "q must be 1 to 200 letters" });
  const key = lang + "|" + q;
  try {
    let buf = ttsCache.get(key);
    if (!buf) {
      buf = await ttsFetch(lang, q);
      ttsCache.set(key, buf);
      if (ttsCache.size > 300) ttsCache.delete(ttsCache.keys().next().value);
    }
    res.set({ "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400" }).send(buf);
  } catch (e) { res.status(502).json({ error: "Spoken Urdu is not available right now.", detail: e.message }); }
});

/* ---------- speech to text with Groq Whisper (AI, free plan) ----------
   The browser records the trip and sends the audio here. The server sends it to Groq's Whisper model
   together with the names of Lahore places as spelling hints, and returns the words.
   The key is kept on the server (environment variable GROQ_API_KEY), never in the browser or in GitHub.
   Without a key, /api/health says stt:false and the app uses the browser's own speech recognition. */
function sttHints(lang) {
  const ur = lang === "ur", seen = new Set(), names = [];
  const add = (n) => { if (n && !seen.has(n)) { seen.add(n); names.push(n); } };
  DATA.landmarks.forEach((l) => add(ur ? l.ur : l.name));
  ["OL", "MB"].forEach((id) => { const line = DATA.lines.find((l) => l.id === id); (line ? line.stops : []).forEach((sid) => { const st = DATA.stops[sid]; if (st) add(ur ? st.ur : st.name); }); });
  const head = ur ? "لاہور میں سفر۔ جگہیں: " : "A trip in Lahore, from one place to another. Places: ";
  let out = head;
  for (const n of [ur ? "اورنج لائن" : "Orange Line", ur ? "میٹرو بس" : "Metro Bus", ur ? "سپیڈو" : "Speedo"].concat(names)) {
    if ((out + n).length > (ur ? 420 : 650)) break; // Whisper reads at most 224 tokens of hints
    out += n + (ur ? "، " : ", ");
  }
  return out.replace(/[،,] $/, ur ? "۔" : ".");
}
app.post("/api/stt", express.raw({ type: () => true, limit: "4mb" }), async (req, res) => {
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(503).json({ error: "Speech AI is not set up (no GROQ_API_KEY)." });
  const lang = req.query.lang === "ur" ? "ur" : "en";
  const audio = req.body;
  if (!Buffer.isBuffer(audio) || audio.length < 1000) return res.status(400).json({ error: "No audio received" });
  const type = String(req.headers["content-type"] || "audio/webm").split(";")[0];
  const ext = /mp4|m4a|aac/.test(type) ? "mp4" : /ogg/.test(type) ? "ogg" : /wav/.test(type) ? "wav" : "webm";
  try {
    const form = new FormData();
    form.append("file", new Blob([audio], { type }), "trip." + ext);
    form.append("model", "whisper-large-v3");
    form.append("language", lang);
    form.append("prompt", sttHints(lang));
    form.append("temperature", "0");
    form.append("response_format", "json");
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 9000);
    const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: "Bearer " + key }, body: form, signal: c.signal });
    clearTimeout(t);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: r.status === 429 ? "The free speech AI limit is used up for now." : "The speech AI did not answer.", detail: j.error && j.error.message });
    res.json({ text: String(j.text || "").trim(), lang, engine: "groq-whisper-large-v3" });
  } catch (e) { res.status(502).json({ error: "The speech AI did not answer.", detail: e.message }); }
});

app.use("/api", (req, res) => res.status(404).json({ error: "Unknown API endpoint" }));

// static website (only the public files)
["index.html", "sw.js", "design-system.html"].forEach((f) => app.get("/" + (f === "index.html" ? "" : f), (req, res) => res.sendFile(path.join(ROOT, f))));
app.get("/index.html", (req, res) => res.sendFile(path.join(ROOT, "index.html")));
["css", "js", "vendor"].forEach((d) => app.use("/" + d, express.static(path.join(ROOT, d))));
app.use((req, res) => res.status(404).sendFile(path.join(ROOT, "404.html")));

if (require.main === module) app.listen(PORT, () => console.log(`Lahore Trip Planner running at http://localhost:${PORT}  (API at /api)`));
module.exports = app;
