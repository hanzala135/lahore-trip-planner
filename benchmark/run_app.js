/* Runs every benchmark trip through the app's own routing engine (js/router.js + js/data.js),
   the same code the browser and the server use. Usage: node benchmark/run_app.js before|after */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/data.js"), "utf8"), ctx);
const D = ctx.window.TP_DATA, R = require("../js/router.js");
const T = JSON.parse(fs.readFileSync(path.join(__dirname, "trips.json"), "utf8")).trips;
const out = T.map((t) => {
  const o = { lat: t.from[1], lng: t.from[2], label: t.from[0] }, d = { lat: t.to[1], lng: t.to[2], label: t.to[0] };
  const r = R.plan(D, o, d, "fastest", new Set(), "any"); // no sample alerts: they are made up
  const best = r.options[0];
  const sum = (opt) => opt && {
    lines: opt.legs.filter((l) => l.type === "ride").map((l) => l.line),
    rides: opt.legs.filter((l) => l.type === "ride").map((l) => ({ line: l.line, from: l.from, to: l.to, stops: l.stopsList.length })),
    walkM: Math.round(opt.totals.walk), walks: opt.legs.filter((l) => l.type === "walk").map((l) => Math.round(l.walk)),
    timeMin: Math.round(opt.totals.time), transfers: opt.totals.transfers, fare: opt.totals.fare,
  };
  return { id: t.id, best: sum(best), others: r.options.slice(1).map(sum) };
});
const file = path.join(__dirname, `app_${process.argv[2] || "run"}.json`);
fs.writeFileSync(file, JSON.stringify(out, null, 1));
out.forEach((x) => console.log(x.id, x.best ? `${x.best.lines.join("+")} ${x.best.timeMin}m walk ${x.best.walkM}m [${x.best.walks}] ${x.best.rides.map((r) => r.line + ":" + r.from + ">" + r.to).join(" | ")}` : "NO ROUTE"));
