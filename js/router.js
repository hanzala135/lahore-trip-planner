/* Routing module ("backend" role). Pure functions, no UI code.
   The network is a graph. Node types:
     S:<stop>         = standing at a stop (on foot)
     V:<line>:<stop>  = on a vehicle of <line> at <stop>
     O / D            = trip origin / destination
   Edges: walk, board (wait + fare), ride, alight. Dijkstra finds the lowest-cost path.
   Cost depends on the user's preference (fastest / cheapest / fewest transfers). */
(function () {
  const R = {};

  R.distM = function (a, b) {
    const toRad = (x) => (x * Math.PI) / 180, Rm = 6371000;
    const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * Rm * Math.asin(Math.sqrt(h));
  };

  function walkEdge(data, from, to, a, b) {
    const m = Math.round(R.distM(a, b) * data.settings.walkDetourFactor);
    return { from, to, kind: "walk", time: m / data.settings.walkSpeedMPerMin, fare: 0, walk: m, board: 0 };
  }

  // closed = { stops:Set, lines:Set }
  R.buildGraph = function (data, origin, dest, closed) {
    const S = data.settings, edges = {};
    const add = (e) => (edges[e.from] = edges[e.from] || []).push(e);
    const stopIds = Object.keys(data.stops);

    data.lines.forEach((line) => {
      if (closed.lines.has(line.id)) return;
      const st = line.stops;
      st.forEach((sid, i) => {
        if (!closed.stops.has(sid)) {
          add({ from: "S:" + sid, to: `V:${line.id}:${sid}`, kind: "board", line: line.id, stop: sid, time: line.headwayMin / 2, fare: line.fare, walk: 0, board: 1 });
          add({ from: `V:${line.id}:${sid}`, to: "S:" + sid, kind: "alight", line: line.id, stop: sid, time: 0, fare: 0, walk: 0, board: 0 });
        }
        [i - 1, i + 1].forEach((j) => {
          if (j < 0 || j >= st.length) return;
          const nid = st[j], km = R.distM(data.stops[sid], data.stops[nid]) / 1000;
          // a closed stop is passed through (vehicle does not stop) but nobody can board/alight there
          add({ from: `V:${line.id}:${sid}`, to: `V:${line.id}:${nid}`, kind: "ride", line: line.id, stop: nid, time: (km / line.speedKmh) * 60 + S.dwellMinPerStop, fare: 0, walk: 0, board: 0 });
        });
      });
    });

    // walking transfers between nearby stops
    stopIds.forEach((a) => stopIds.forEach((b) => {
      if (a === b || closed.stops.has(a) || closed.stops.has(b)) return;
      if (R.distM(data.stops[a], data.stops[b]) <= S.maxTransferWalkM) add(walkEdge(data, "S:" + a, "S:" + b, data.stops[a], data.stops[b]));
    }));

    // access / egress walks
    stopIds.forEach((sid) => {
      if (closed.stops.has(sid)) return;
      const s = data.stops[sid];
      if (R.distM(origin, s) <= S.maxAccessWalkM) add(walkEdge(data, "O", "S:" + sid, origin, s));
      if (R.distM(s, dest) <= S.maxAccessWalkM) add(walkEdge(data, "S:" + sid, "D", s, dest));
    });
    if (R.distM(origin, dest) <= S.maxAccessWalkM) add(walkEdge(data, "O", "D", origin, dest));
    return edges;
  };

  const COST = {
    // each boarding counts 5 extra minutes when ranking (not shown to the user): a change of vehicle
    // costs effort and risk, so a direct bus beats a 2-change detour that is 1-2 minutes faster on paper
    // walking minutes also count 1.5x when ranking: people avoid a long walk to save a minute
    fastest: (e) => e.time + e.board * 5 + (e.kind === "walk" ? e.time * 0.5 : 0),
    cheapest: (e) => e.fare * 10 + e.time,          // fare dominates, time breaks ties
    fewest: (e) => e.board * 60 + e.time            // each boarding counts like 60 minutes
  };

  function dijkstra(edges, pref) {
    const cost = COST[pref], dist = { O: 0 }, prev = {}, done = new Set();
    const pq = [["O", 0]];
    while (pq.length) {
      let bi = 0;
      for (let i = 1; i < pq.length; i++) if (pq[i][1] < pq[bi][1]) bi = i;
      const [u] = pq.splice(bi, 1)[0];
      if (done.has(u)) continue;
      done.add(u);
      if (u === "D") break;
      (edges[u] || []).forEach((e) => {
        const nd = dist[u] + cost(e);
        if (dist[e.to] === undefined || nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = e; pq.push([e.to, nd]); }
      });
    }
    if (!prev.D) return null;
    const path = [];
    for (let n = "D"; n !== "O"; n = prev[n].from) path.unshift(prev[n]);
    return path;
  }

  // Turn raw edges into human-readable legs
  function toLegs(data, path, originLabel, destLabel) {
    const legs = [], lineById = Object.fromEntries(data.lines.map((l) => [l.id, l]));
    const nodeName = (n) => (n === "O" ? originLabel : n === "D" ? destLabel : data.stops[n.split(":").pop()].name);
    path.forEach((e) => {
      if (e.kind === "walk") {
        const last = legs[legs.length - 1];
        if (last && last.type === "walk") { last.to = nodeName(e.to); last.toId = e.to; last.walk += e.walk; last.time += e.time; }
        else legs.push({ type: "walk", from: nodeName(e.from), to: nodeName(e.to), toId: e.to, walk: e.walk, time: e.time });
      } else if (e.kind === "board") {
        const l = lineById[e.line];
        legs.push({ type: "ride", line: l.id, lineName: l.name, lineShort: l.short, mode: l.mode, color: l.color, fare: l.fare,
          wait: e.time, from: data.stops[e.stop].name, fromId: e.stop, to: null, stopsList: [], time: 0 });
      } else if (e.kind === "ride") {
        const leg = legs[legs.length - 1];
        leg.time += e.time; leg.stopsList.push(e.stop);
      } else if (e.kind === "alight") {
        const leg = legs[legs.length - 1];
        leg.to = data.stops[e.stop].name; leg.toId = e.stop;
        // direction = last stop of the line in travel direction
        const st = lineById[leg.line].stops, i0 = st.indexOf(leg.fromId), i1 = st.indexOf(leg.toId);
        leg.towards = data.stops[i1 > i0 ? st[st.length - 1] : st[0]].name;
        leg.hours = lineById[leg.line].hours || null;
        // distance-based fare (e.g. Orange Line): measure the ride along the stops
        const fb = lineById[leg.line].fareByKm;
        if (fb) {
          let km = 0, prev = data.stops[leg.fromId];
          leg.stopsList.forEach((sid) => { km += R.distM(prev, data.stops[sid]) / 1000; prev = data.stops[sid]; });
          leg.km = km; leg.fare = (fb.find((b) => km <= b[0]) || fb[fb.length - 1])[1];
        }
      }
    });
    // drop zero-length walks (e.g. the start point is the station itself)
    for (let i = legs.length - 1; i >= 0; i--) if (legs[i].type === "walk" && legs[i].walk < 15 && legs.length > 1) legs.splice(i, 1);
    const rides = legs.filter((l) => l.type === "ride");
    const totals = {
      time: Math.round(legs.reduce((s, l) => s + l.time + (l.wait || 0), 0)),
      fare: rides.reduce((s, l) => s + l.fare, 0),
      walk: Math.round(legs.filter((l) => l.type === "walk").reduce((s, l) => s + l.walk, 0)),
      transfers: Math.max(0, rides.length - 1),
      rides: rides.length
    };
    return { legs, totals, signature: rides.map((r) => r.line + r.fromId + r.toId).join("|") || "walk" };
  }

  R.closedFromAlerts = function (data, activeIds) {
    const closed = { stops: new Set(), lines: new Set() }, used = [];
    data.alerts.forEach((a) => {
      if (!activeIds.has(a.id)) return;
      (a.type === "stop" ? closed.stops : closed.lines).add(a.target); used.push(a);
    });
    return { closed, used };
  };

  /* Travel-by groups: Orange Line = "train", Metro Bus = "metro", Speedo / feeder / Electro = "bus". */
  R.GROUPS = ["train", "metro", "bus"];
  R.groupOf = (l) => (l.mode === "Train" ? "train" : l.mode === "Bus" ? "metro" : "bus");
  // closed set that also shuts every line outside one group
  const restrict = (data, closed, only) => {
    if (!R.GROUPS.includes(only)) return closed;
    const lines = new Set(closed.lines); data.lines.forEach((l) => { if (R.groupOf(l) !== only) lines.add(l.id); });
    return { stops: closed.stops, lines };
  };
  const usesOf = (data, opt) => [...new Set(opt.legs.filter((l) => l.type === "ride").map((l) => R.groupOf(data.lines.find((x) => x.id === l.line))))];

  /* Main entry. Returns { options:[...], rerouted:[alert titles] }.
     only: "train" | "metro" | "bus" uses that kind of transport alone; anything else = best mix,
     plus the best single-kind alternative for each kind (marked opt.alt) when it differs. */
  R.plan = function (data, origin, dest, pref, activeAlertIds, only) {
    const { closed: alertClosed, used } = R.closedFromAlerts(data, activeAlertIds);
    const closed = restrict(data, alertClosed, only);
    const g = R.buildGraph(data, origin, dest, closed);
    const seen = new Set(), options = [];
    [pref, "fastest", "cheapest", "fewest"].forEach((p) => {
      const path = dijkstra(g, p);
      if (!path) return;
      const opt = toLegs(data, path, origin.label, dest.label);
      if (seen.has(opt.signature)) return;
      seen.add(opt.signature); opt.foundBy = p; options.push(opt);
    });
    R.sortOptions(options, pref);
    // two options that ride the same lines in the same order look identical to a person: keep the better one
    const chain = (o) => o.legs.filter((l) => l.type === "ride").map((l) => l.line).join("+") || "walk";
    const chains = new Set();
    const main = options.filter((o) => !chains.has(chain(o)) && chains.add(chain(o))).slice(0, 3), alts = [];
    if (!R.GROUPS.includes(only)) {
      R.GROUPS.forEach((grp) => {
        const path = dijkstra(R.buildGraph(data, origin, dest, restrict(data, alertClosed, grp)), pref);
        if (!path) return;
        const opt = toLegs(data, path, origin.label, dest.label);
        if (seen.has(opt.signature) || chains.has(chain(opt)) || !opt.legs.some((l) => l.type === "ride")) return;
        seen.add(opt.signature); chains.add(chain(opt)); opt.foundBy = pref; opt.alt = grp; alts.push(opt);
      });
    }
    main.concat(alts).forEach((o) => (o.uses = usesOf(data, o)));

    // Reroute check: would the normal (no-disruption) best route use a closed stop or line?
    let rerouted = [];
    if (used.length) {
      const free = dijkstra(R.buildGraph(data, origin, dest, restrict(data, { stops: new Set(), lines: new Set() }, only)), pref);
      if (free) {
        const touched = new Set();
        free.forEach((e) => { if (e.line) touched.add("L:" + e.line); if (e.stop && (e.kind === "board" || e.kind === "alight")) touched.add("S:" + e.stop); });
        rerouted = used.filter((a) => touched.has((a.type === "stop" ? "S:" : "L:") + a.target)).map((a) => a.title);
      }
    }
    return { options: main.concat(alts), rerouted, only: R.GROUPS.includes(only) ? only : "any" };
  };

  R.sortOptions = function (options, pref) {
    const key = { fastest: (o) => [o.totals.time, o.totals.fare], cheapest: (o) => [o.totals.fare, o.totals.time], fewest: (o) => [o.totals.transfers, o.totals.walk, o.totals.time] }[pref];
    options.sort((a, b) => { const ka = key(a), kb = key(b); for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i]; return 0; });
  };

  // Nearest named place (stop or landmark) to a point — used for map taps
  R.nearestPlace = function (data, pt) {
    let best = null;
    const all = Object.values(data.stops).map((s) => ({ name: s.name + (s.type === "stop" ? " stop" : " station"), lat: s.lat, lng: s.lng }))
      .concat(data.landmarks.map((l) => ({ name: l.name, lat: l.lat, lng: l.lng })));
    all.forEach((p) => { const d = R.distM(pt, p); if (!best || d < best.d) best = { name: p.name, d }; });
    return best;
  };

  if (typeof window !== "undefined") window.TP_ROUTER = R;
  if (typeof module !== "undefined") module.exports = R;
})();
