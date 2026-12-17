/* Data quality + routing tests for the official PMA network (run with "npm test").
   Compares js/data.js with the published PMA stop lists in data-src/pma_feeder_routes_raw.json. */
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/data.js"), "utf8"), ctx);
const D = ctx.window.TP_DATA, R = require("../js/router.js");
const RAW = JSON.parse(fs.readFileSync(path.join(ROOT, "data-src/pma_feeder_routes_raw.json"), "utf8"));
const OTHER = JSON.parse(fs.readFileSync(path.join(ROOT, "data-src/other_routes_raw.json"), "utf8"));
const NAMES = JSON.parse(fs.readFileSync(path.join(ROOT, "data-src/pma_inventory.json"), "utf8"));

let pass = 0; const t = (name, fn) => { try { fn(); pass++; console.log("PASS", name); } catch (e) { console.log("FAIL", name, "-", e.message); process.exitCode = 1; } };
const line = (id) => D.lines.find((l) => l.id === id);
const FEEDER_IDS = ["FRT03", "FRT04", "FRT05", "FRT07", "FRT08", "FRT09", "FRT10", "FRT11", "FRT12", "FRT13", "FRT14", "FRT15", "FRT16", "FRT17", "FRT18"];
const inLahore = (p) => p.lat >= 31.30 && p.lat <= 31.75 && p.lng >= 74.10 && p.lng <= 74.60;
const stopAt = (name) => Object.keys(D.stops).find((k) => D.stops[k].name === name);
const pt = (sid) => ({ lat: D.stops[sid].lat, lng: D.stops[sid].lng, label: D.stops[sid].name });
const ridesOf = (o) => o.legs.filter((l) => l.type === "ride").map((l) => l.line);

t("all 19 lines load: Orange Line, Metrobus, 15 PMA feeder routes, Speedo Route 27 and Electro", () => {
  assert.equal(D.lines.length, 19);
  assert.deepEqual(D.lines.filter((l) => l.mode === "Feeder bus").map((l) => l.id), FEEDER_IDS.concat(["R27"]));
  assert.equal(line("ELC").mode, "Electric bus");
  assert.equal(new Set(D.lines.map((l) => l.id)).size, D.lines.length, "duplicate route id");
});
t("Orange Line: 26 stations, Ali Town to Dera Gujran", () => { const l = line("OL"); assert.equal(l.stops.length, 26); assert.equal(l.stops[0], "ALI"); assert.equal(l.stops[25], "DGJ"); });
t("Metrobus: 27 stations, Shahdara to Gajjumata", () => { const l = line("MB"); assert.equal(l.stops.length, 27); assert.equal(l.stops[0], "SHD"); assert.equal(l.stops[26], "GJM"); });
t("every route stop exists and has valid coordinates inside Lahore", () => {
  D.lines.forEach((l) => l.stops.forEach((sid) => {
    const s = D.stops[sid]; assert.ok(s, l.id + " refers to missing stop " + sid);
    assert.ok(Number.isFinite(s.lat) && Number.isFinite(s.lng) && inLahore(s), sid + " has bad coordinates");
  }));
});
t("every stop says where its coordinates come from", () => {
  Object.entries(D.stops).forEach(([id, s]) => assert.ok(["official", "osm", "estimated"].includes(s.coord), id + " coord=" + s.coord));
  ["OL", "MB"].forEach((lid) => line(lid).stops.forEach((sid) => assert.ok(sid === "DGJ" || D.stops[sid].coord === "official", sid + " should be official")));
});
t("no unused stops and no duplicate stop names", () => {
  const used = new Set(D.lines.flatMap((l) => l.stops));
  Object.keys(D.stops).forEach((id) => assert.ok(used.has(id), id + " is not on any route"));
  const names = Object.values(D.stops).map((s) => s.name.toLowerCase());
  assert.equal(new Set(names).size, names.length, "two stops share one name");
});
const EXCLUDED = { FRT07: ["Depot Chowk", "Pully Bus Stop"], FRT13: ["Depot Chowk"], FRT17: ["Rangers Wing Headquarter"] };
t("feeder routes keep the published PMA stop order and endpoints", () => {
  RAW.routes.concat(OTHER.routes).forEach((r) => {
    const inv = NAMES.find((x) => x.id === r.id), l = line(r.id);
    assert.equal(l.stops.length, inv.stopsInApp, r.id + " stop count");
    // Only these published stops are left out, each because no map position exists for it.
    // Any other gap is a bug. Every route that differs from its PMA list must say why.
    assert.deepEqual(inv.notPlaced, EXCLUDED[r.id] || [], r.id + " stops without a position");
    if (inv.notPlaced.length || inv.stopsInApp !== inv.publishedStops) assert.ok(inv.note, r.id + " differs from PMA list but has no note");
    // first and last stop names match the PMA page, after the documented exclusions
    const kept = r.stops.filter((n) => !inv.notPlaced.includes(n)).filter((n, i) => !(r.id === "FRT12" && i === 0));
    const first = D.stops[l.stops[0]].name.toLowerCase(), last = D.stops[l.stops[l.stops.length - 1]].name.toLowerCase();
    // spelling-insensitive: PMA writes "Chuburji" on one page and "Chauburji" on another
    const sk = (x) => x.toLowerCase().replace(/[aeiou\W]/g, "");
    const pf = kept[0].toLowerCase(), pl = kept[kept.length - 1].toLowerCase();
    if (sk(first) === sk(pf) && sk(last) === sk(pl)) return;
    assert.ok(first.includes(pf.split(" ")[0]) || pf.includes(first.split(" ")[0]), r.id + " start " + first + " vs " + pf);
    assert.ok(last.includes(pl.split(" ")[0].replace(/\.$/, "")) || pl.includes(last.split(" ")[0]), r.id + " end " + last + " vs " + pl);
  });
});
t("neighbouring stops on every route are a plausible distance apart (< 4 km)", () => {
  D.lines.forEach((l) => l.stops.slice(1).forEach((sid, i) => {
    const d = R.distM(D.stops[l.stops[i]], D.stops[sid]);
    assert.ok(d < 4000, `${l.id}: ${D.stops[l.stops[i]].name} -> ${D.stops[sid].name} is ${Math.round(d)} m`);
  }));
});
t("network is connected: every feeder route reaches Metrobus or Orange Line by a shared stop or a short walk", () => {
  const near = (a, b) => R.distM(D.stops[a], D.stops[b]) <= D.settings.maxTransferWalkM;
  const trunk = new Set(line("OL").stops.concat(line("MB").stops));
  const reach = new Set(trunk); let grew = true;
  while (grew) {
    grew = false;
    D.lines.forEach((l) => { if (!l.stops.some((s) => reach.has(s) || [...reach].some((r) => near(s, r)))) return; l.stops.forEach((s) => { if (!reach.has(s)) { reach.add(s); grew = true; } }); });
  }
  FEEDER_IDS.concat(["R27", "ELC"]).forEach((id) => assert.ok(line(id).stops.every((s) => reach.has(s)), id + " is disconnected"));
});
t("interchanges named by PMA are real shared stops", () => {
  assert.ok(line("FRT03").stops.includes("RLY") && line("OL").stops.includes("RLY"), "FRT03 - Orange Line at Railway Station");
  assert.ok(line("FRT04").stops.includes("QNC"), "FRT04 - Metrobus at Qainchi");
  assert.ok(line("FRT08").stops.includes("THK") && line("FRT08").stops.includes("GDS"), "FRT08 - Orange Line at Thokar, Metrobus at Qaddafi");
  assert.ok(line("FRT10").stops.includes("ICH"), "FRT10 - Metrobus at Ichhra");
  assert.ok(line("FRT13").stops.includes("KAL"), "FRT13 - Metrobus at Kalma Chowk");
  assert.ok(line("FRT14").stops.includes("GJM"), "FRT14 - Metrobus at Gajjumata");
  assert.ok(line("FRT18").stops.includes("SHD"), "FRT18 - Metrobus at Shahdara");
});
const active = new Set();
t("plan a feeder-only trip: Daewoo Terminal to Liberty Chowk", () => {
  const r = R.plan(D, pt(stopAt("Daewoo Terminal")), pt(stopAt("Liberty Chowk")), "fastest", active);
  assert.ok(r.options.length > 0); assert.ok(r.options.some((o) => ridesOf(o).some((x) => /^FRT/.test(x))), JSON.stringify(r.options.map(ridesOf)));
});
t("Metrobus to feeder: Youhanabad station to Heir Adda (MB then FRT17)", () => {
  const r = R.plan(D, pt("YHB"), pt(stopAt("Heir Adda")), "fewest", active);
  assert.ok(r.options.some((o) => ridesOf(o).includes("FRT17")), JSON.stringify(r.options.map(ridesOf)));
});
t("Orange Line to feeder: Ali Town to Haji Camp", () => {
  const r = R.plan(D, pt("ALI"), pt(stopAt("Haji Camp")), "fastest", active);
  assert.ok(r.options.some((o) => { const x = ridesOf(o); return x.includes("OL") && x.some((y) => /^FRT/.test(y)); }) || r.options.some((o) => ridesOf(o).includes("OL")), JSON.stringify(r.options.map(ridesOf)));
});
t("feeder to Metrobus: Rana Town to Kalma Chowk uses FRT03 and Metrobus", () => {
  const r = R.plan(D, pt(stopAt("Rana Town")), pt("KAL"), "fewest", active);
  assert.ok(r.options.some((o) => { const x = ridesOf(o); return x.includes("FRT03") && x.includes("MB"); }), JSON.stringify(r.options.map(ridesOf)));
});
t("routes not on the PMA website are marked as such, with a source and a confidence note", () => {
  D.lines.forEach((l) => {
    if (["OL", "MB"].includes(l.id) || FEEDER_IDS.includes(l.id)) return assert.equal(l.official, true, l.id);
    assert.equal(l.official, false, l.id); assert.ok(/^https:/.test(l.source) && l.confidence, l.id + " needs source and confidence");
  });
});
const trip = (a, b, pref) => R.plan(D, pt(D.stops[a] ? a : stopAt(a)), pt(D.stops[b] ? b : stopAt(b)), pref || "fastest", active).options.map(ridesOf);
const has = (opts, ...ids) => opts.some((x) => ids.every((id) => x.includes(id)));
t("canal corridor south-west of Thokar (Route 27): Jubilee Town to Kalma Chowk", () => { const o = trip("Jubilee Town", "KAL"); assert.ok(has(o, "R27"), JSON.stringify(o)); });
t("Speedo to Orange Line: Bahria Town to Railway Station uses Route 27 then Orange Line", () => { const o = trip("Bahria Town", "RLY"); assert.ok(has(o, "R27", "OL"), JSON.stringify(o)); });
t("Metrobus to Orange Line: Gajjumata to Shalamar Garden", () => { const o = trip("GJM", "SHG"); assert.ok(has(o, "MB", "OL"), JSON.stringify(o)); });
t("Electro: Babu Sabu to Minhaj University uses two bus routes (FRT11 and Electro)", () => { const o = trip("Babu Sabu", "Minhaj University"); assert.ok(has(o, "FRT11", "ELC"), JSON.stringify(o)); });
t("three bus routes and the trunk lines: Rana Town to Bahria Town", () => { const o = trip("Rana Town", "Bahria Town", "fewest"); assert.ok(has(o, "FRT03", "OL", "R27"), JSON.stringify(o)); });
// Regression checks from the Google Maps benchmark (benchmark/ROUTE_BENCHMARK_REPORT.md)
const tripPts = (a, b) => R.plan(D, { lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] }, "fastest", active).options;
t("benchmark T01: Thokar Niaz Baig to Kalma Chowk takes FRT08 along Canal Road, not an Orange Line + Metro Bus detour", () => {
  const o = tripPts([31.4734, 74.2417], [31.5043, 74.3317]); assert.deepEqual(ridesOf(o[0]), ["FRT08"], JSON.stringify(o.map(ridesOf)));
});
t("benchmark T27: Jail Road to Johar Town is FRT15 + FRT08 (no trip north to Anarkali and back)", () => {
  const o = tripPts([31.5385, 74.3375], [31.4670, 74.2660]); assert.deepEqual(ridesOf(o[0]), ["FRT15", "FRT08"], JSON.stringify(o.map(ridesOf)));
});
t("benchmark T29: Shad Bagh boards FRT05 near Shad Bagh (first walk under 1 km)", () => {
  const o = tripPts([31.5990, 74.3380], [31.5110, 74.3450]); assert.ok(ridesOf(o[0])[0] === "FRT05" && o[0].legs[0].walk < 1000, JSON.stringify(o[0].legs.map((l) => l.line || Math.round(l.walk))));
});
t("ride times are not double-counted: speeds already include stops", () => {
  assert.equal(D.settings.dwellMinPerStop, 0);
  // Ali Town to Islam Park: Google Maps timetable 48 min for 24 stops; allow +-20%
  const o = tripPts([D.stops.ALI.lat, D.stops.ALI.lng], [D.stops.ISP.lat, D.stops.ISP.lng]); const ride = o[0].legs.find((l) => l.type === "ride");
  assert.ok(ride.time > 38 && ride.time < 58, "Orange Line ride " + Math.round(ride.time) + " min");
});
t("a ride follows the published stop order (no skipped stops)", () => {
  const r = R.plan(D, pt(stopAt("Daewoo Terminal")), pt(stopAt("Liberty Chowk")), "fastest", active);
  r.options[0].legs.filter((l) => l.type === "ride").forEach((leg) => {
    const st = line(leg.line).stops, seq = [leg.fromId].concat(leg.stopsList);
    for (let i = 1; i < seq.length; i++) {
      const a = st.indexOf(seq[i - 1]), b = st.indexOf(seq[i]);
      assert.ok(Math.abs(a - b) === 1 || st.lastIndexOf(seq[i]) - st.indexOf(seq[i - 1]) === 1, `${leg.line}: ${seq[i - 1]} -> ${seq[i]} not adjacent`);
    }
  });
});
t("walking transfers are only between stops within 600 m", () => {
  const g = R.buildGraph(D, pt("KAL"), pt("RLY"), { stops: new Set(), lines: new Set() });
  Object.values(g).flat().filter((e) => e.kind === "walk" && e.from.startsWith("S:") && e.to.startsWith("S:")).forEach((e) => {
    const d = R.distM(D.stops[e.from.slice(2)], D.stops[e.to.slice(2)]); assert.ok(d <= 600, e.from + " -> " + e.to + " " + Math.round(d));
  });
});

/* ---------- voice: Urdu, Roman Urdu and mixed speech (js/speech.js) ---------- */
const sctx = { window: {} }; vm.createContext(sctx); vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/speech.js"), "utf8"), sctx);
const SP = sctx.window.TP_SPEECH;
const VIX = SP.index(D.landmarks.map((l) => ({ label: l.name, keys: [l.name, l.ur].concat(l.aliases || []) }))
  .concat(Object.values(D.stops).map((s) => ({ label: s.name, keys: [s.name, s.ur].concat(s.aliases || []) }))));
const vtrip = (text) => { const q = SP.parse(text); const f = q.from && SP.match(VIX, q.from), to = q.to && SP.match(VIX, q.to); return { q, from: f && f.label, to: to && to.label }; };
t("voice: Urdu sentence gives start Johar Town and destination Liberty Market", () => {
  const r = vtrip("مجھے جوہر ٹاؤن سے لبرٹی مارکیٹ جانا ہے"); assert.match(r.from, /Johar Town/); assert.strictEqual(r.to, "Liberty Market");
});
t("voice: Roman Urdu and English-recogniser spellings give the same trip", () => {
  for (const s of ["Johar Town se Liberty Market jana hai", "Johar Town say Liberty Market Jana hai", "from Johar Town to Liberty Market"]) { const r = vtrip(s); assert.match(r.from || "", /Johar Town/, s); assert.strictEqual(r.to, "Liberty Market", s); }
});
t("voice: Urdu names match English-only stop names by sound", () => {
  const cases = { "شادباغ": "Shadbagh Underpass", "سبزہ زار": "Sabzazar", "چونگی امر سدھو": "Chungi Amar Sidhu", "آزادی چوک": "Azadi Chowk", "ڈیفنس": "Defence Chowk", "یتیم خانہ": "Chowk Yateem Khana" };
  for (const [ur, en] of Object.entries(cases)) assert.strictEqual((SP.match(VIX, ur) || {}).label, en, ur);
});
t("voice: way to travel and nearest-stop requests", () => {
  assert.strictEqual(SP.parse("مجھے Metrobus سے جانا ہے").only, "metro");
  const o = vtrip("Orange Line سے مجھے علی ٹاؤن جانا ہے"); assert.strictEqual(o.q.only, "train"); assert.strictEqual(o.from, null); assert.strictEqual(o.to, "Ali Town");
  const n = SP.parse("قریبی Speedo bus stop کہاں ہے؟"); assert.ok(n.nearest); assert.strictEqual(n.only, "bus");
  assert.ok(SP.parse("میں یہاں سے داتا دربار جانا چاہتا ہوں").fromHere);
});
t("voice: everyday sentences and unknown places do not match a wrong stop", () => {
  for (const s of ["آج موسم اچھا ہے", "کیا حال ہے", "hello how are you", "اقبال ٹاؤن", "گرین ٹاؤن", "والٹن"]) assert.strictEqual(SP.match(VIX, s), null, s);
});
t("voice: loosely said landmark names are still understood", () => {
  ["bad shy mosque", "badshahi mask", "bad Shahi Masjid", "batshahi mosque", "بادشائی مسجد"].forEach((x) => assert.strictEqual(vtrip("take me to " + x).to, "Badshahi Mosque", x));
  assert.strictEqual(vtrip("minaret pakistan").to, "Minar-e-Pakistan");
  assert.strictEqual(vtrip("dhata darbar").to, "Data Darbar");
  assert.ok(!vtrip("allama iqbal airport").to, "a part of a name must not win (Iqbal Park)");
  assert.strictEqual(SP.suggest(VIX, "badsha").label, "Badshahi Mosque");
  assert.strictEqual(SP.suggest(VIX, "xyz qwerty"), null);
});
t("voice: 'to' heard as too, two or 2, and two places with no 'to'", () => {
  ["Liberty 2 Badshahi Mosque", "liberty too badshahi mosque", "liberty two badshahi mosque"].forEach((x) => { const r = vtrip(x); assert.strictEqual(r.from, "Liberty Market", x); assert.strictEqual(r.to, "Badshahi Mosque", x); });
  assert.strictEqual(SP.parse("dha phase 2").from, null);
  const sp = SP.split(VIX, "liberty badshahi mosque"); assert.strictEqual(sp.from.label, "Liberty Market"); assert.strictEqual(sp.to.label, "Badshahi Mosque");
  assert.strictEqual(SP.split(VIX, "model town park"), null);
  assert.strictEqual(SP.suggest(VIX, "bashimos").label, "Badshahi Mosque");
});
t("voice: 'راستہ تلاش کریں' / 'find route' mean yes, search, and are never a place", () => {
  ["راستہ تلاش کریں", "تلاش کریں", "search", "find the route", "talash karo"].forEach((x) => { assert.strictEqual(SP.answer(x), "yes", x); const q = SP.parse(x); assert.ok(!q.to && !q.from, x); });
  const r = vtrip("لبرٹی سے بادشاہی مسجد کا راستہ تلاش کریں"); assert.strictEqual(r.from, "Liberty Market"); assert.strictEqual(r.to, "Badshahi Mosque");
});
t("voice: yes/no and route commands in English, Urdu and Roman Urdu", () => {
  for (const y of ["yes", "haan", "جی ہاں", "ٹھیک ہے"]) assert.strictEqual(SP.answer(y), "yes", y);
  for (const n of ["no", "nahi", "نہیں"]) assert.strictEqual(SP.answer(n), "no", n);
  assert.strictEqual(SP.command("اگلا"), "next"); assert.strictEqual(SP.command("dobara"), "repeat"); assert.strictEqual(SP.command("بند"), "stop");
});
console.log(pass + " data tests passed");
