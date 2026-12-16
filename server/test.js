process.env.TP_DB = require("path").join(require("os").tmpdir(), "tp-test-db.json");
/* API tests: run with "npm test". Checks each endpoint, including error cases (STN error states). */
const app = require("./server");
const assert = require("assert");
const srv = app.listen(0, async () => {
  const base = "http://localhost:" + srv.address().port;
  const get = async (p, opt) => { const r = await fetch(base + p, opt); return { status: r.status, body: await r.json() }; };
  let pass = 0; const t = async (name, fn) => { try { await fn(); pass++; console.log("PASS", name); } catch (e) { console.log("FAIL", name, "-", e.message); process.exitCode = 1; } };
  await t("health", async () => { const r = await get("/api/health"); assert.equal(r.status, 200); assert.equal(r.body.lines, 19); }); // Orange Line + Metrobus + 15 PMA feeder routes + Route 27 + Electro
  await t("network has 26 Orange Line stations", async () => { const r = await get("/api/network"); assert.equal(r.body.lines.find((l) => l.id === "OL").stops.length, 26); });
  await t("network has 27 Metro Bus stations", async () => { const r = await get("/api/network"); assert.equal(r.body.lines.find((l) => l.id === "MB").stops.length, 27); });
  await t("search by landmark", async () => { const r = await get("/api/search?q=badshahi"); assert.equal(r.body.results[0].label, "Badshahi Mosque"); });
  await t("search by Urdu name", async () => { const r = await get("/api/search?q=" + encodeURIComponent("مینار")); assert.ok(r.body.results.length > 0); });
  await t("search without q -> 400", async () => { const r = await get("/api/search"); assert.equal(r.status, 400); });
  await t("route Liberty -> Badshahi", async () => { const r = await get("/api/route?fromLat=31.511&fromLng=74.345&toLat=31.588&toLng=74.31&pref=fastest"); assert.equal(r.status, 200); assert.ok(r.body.options.length >= 1); assert.ok(r.body.options[0].totals.fare > 0); });
  await t("cheapest route is not more expensive than fastest", async () => {
    const q = "fromLat=31.4935&fromLng=74.299&toLat=31.586&toLng=74.382";
    const f = await get("/api/route?" + q + "&pref=fastest"), c = await get("/api/route?" + q + "&pref=cheapest");
    assert.ok(c.body.options[0].totals.fare <= f.body.options[0].totals.fare); });
  await t("fewest-changes route has the fewest transfers", async () => {
    const r = await get("/api/route?fromLat=31.4935&fromLng=74.299&toLat=31.586&toLng=74.382&pref=fewest");
    const m = Math.min(...r.body.options.map((o) => o.totals.transfers)); assert.equal(r.body.options[0].totals.transfers, m); });
  await t("same place -> 400", async () => { const r = await get("/api/route?fromLat=31.5&fromLng=74.3&toLat=31.5&toLng=74.3"); assert.equal(r.status, 400); });
  await t("outside Lahore -> 400", async () => { const r = await get("/api/route?fromLat=24.86&fromLng=67.0&toLat=31.5&toLng=74.3"); assert.equal(r.status, 400); });
  await t("bad numbers -> 400", async () => { const r = await get("/api/route?fromLat=abc&fromLng=74&toLat=31.5&toLng=74.3"); assert.equal(r.status, 400); });
  await t("alert toggles and reroutes", async () => {
    const q = "/api/route?fromLat=31.484&fromLng=74.325&toLat=31.578&toLng=74.337&pref=fastest";
    await get("/api/alerts/A1", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: true }) });
    const on = await get(q);
    const usesAnarkali = on.body.options.some((o) => o.legs.some((l) => l.fromId === "ANK" || l.toId === "ANK"));
    assert.equal(usesAnarkali, false, "route must avoid closed Anarkali");
    const al = await get("/api/alerts"); assert.equal(al.body.alerts.find((a) => a.id === "A1").active, true); });
  await t("bad alert body -> 400", async () => { const r = await get("/api/alerts/A1", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" }); assert.equal(r.status, 400); });
  await t("tts: missing text or other language -> 400", async () => { assert.equal((await get("/api/tts?lang=ur")).status, 400); assert.equal((await get("/api/tts?lang=fr&q=hi")).status, 400); assert.equal((await get("/api/tts?lang=ur&q=" + "a".repeat(201))).status, 400); });
  await t("stt: without GROQ_API_KEY -> 503, and health says stt false", async () => { const h = await get("/api/health"); assert.equal(h.body.stt, false); const r = await fetch(base + "/api/stt?lang=en", { method: "POST", headers: { "Content-Type": "audio/webm" }, body: Buffer.alloc(2000) }); assert.equal(r.status, 503); });
  await t("unknown alert -> 404", async () => { const r = await get("/api/alerts/ZZ", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: '{"active":true}' }); assert.equal(r.status, 404); });
  await t("nearest stop", async () => { const r = await get("/api/nearest?lat=31.5051&lng=74.331"); assert.match(r.body.name, /Kalma Chowk/); });
  await t("website is served", async () => { const r = await fetch(base + "/"); assert.equal(r.status, 200); assert.match(await r.text(), /Lahore Trip Planner/); });
  console.log(`\n${pass} tests passed`);
  srv.close();
});
