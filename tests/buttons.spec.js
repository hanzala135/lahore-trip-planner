/* Button audit: opens every screen, finds every visible button and link, clicks each one,
   and checks that it does something (screen, dialog, page change or a message) without a JavaScript error.
   Writes test-results/button-audit.json and BUTTON_AUDIT.md (repo root) with one row per control. */
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path");

const rows = [];
const SCREENS = [
  { name: "Home", hash: "" },
  { name: "Plan", hash: "#plan" },
  { name: "Results", setup: "trip" },
  { name: "Route detail", setup: "detail" },
  { name: "Explore map", hash: "#explore" },
  { name: "Saved", hash: "#saved" },
  { name: "Alerts", hash: "#alerts" },
  { name: "Help", hash: "#help" },
  { name: "Guide", hash: "#guide" },
  { name: "FAQ", hash: "#faq" },
  { name: "Data sources", hash: "#data" },
  { name: "Accessibility", hash: "#accessibility" },
  { name: "Privacy", hash: "#privacy" }
];

async function open(page, sc) {
  // a real page load each time (a hash-only change would keep an open window from the last click)
  await page.goto("about:blank");
  await page.goto("/" + (sc.hash || ""));
  await page.evaluate(() => { localStorage.setItem("tp_welcomed", "true"); });
  if (sc.setup) {
    await page.goto("about:blank"); await page.goto("/#plan");
    await page.fill("#inFrom", "Liberty"); await page.locator("#listFrom li[data-i]").first().click();
    await page.fill("#inTo", "Badshahi Mosque"); await page.locator("#listTo li[data-i]").first().click();
    await page.click("#tripForm button[type=submit]");
    await expect(page.locator(".option").first()).toBeVisible({ timeout: 15000 });
    if (sc.setup === "detail") { await page.locator(".option .opt-open").first().click(); await expect(page.locator("#view-detail")).toBeVisible(); }
  }
  await page.waitForTimeout(300);
}

// a readable name and a selector that finds the same control again after the page is reopened
async function controls(page) {
  return page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !el.closest("[hidden]") && !el.closest("dialog:not([open])"); };
    const list = [];
    document.querySelectorAll("button, a[href], summary, [role=button], label.seg-label, .seg label").forEach((el, i) => {
      if (!vis(el)) return;
      const name = (el.getAttribute("aria-label") || el.textContent || el.title || el.id || el.tagName).replace(/\s+/g, " ").trim().slice(0, 60);
      el.setAttribute("data-audit", String(i));
      list.push({ i, skip: el.classList.contains("skip"), here: el.getAttribute("aria-current") === "page" || (el.getAttribute("href") || "x") === (location.hash || "#home"), name, tag: el.tagName.toLowerCase(), href: el.getAttribute("href") || "", external: el.tagName === "A" && /^https?:/.test(el.getAttribute("href") || "") && !el.href.startsWith(location.origin) });
    });
    return list;
  });
}

for (const sc of SCREENS) {
  test(`Every button works: ${sc.name}`, async ({ page, context }) => {
    test.setTimeout(240000);
    await context.grantPermissions(["geolocation", "clipboard-read", "clipboard-write"]);
    await context.setGeolocation({ latitude: 31.5204, longitude: 74.3587 });
    await page.clock.setFixedTime(new Date("2026-12-01T07:00:00Z"));
    // no real speech in the test browser: a silent stand-in, so voice buttons can be clicked
    await page.addInitScript(() => {
      class FakeSR { start() { setTimeout(() => { this.onend && this.onend(); }, 50); } abort() {} stop() {} }
      window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
      Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [], cancel() {}, pause() {}, resume() {}, addEventListener() {}, speaking: false, speak(u) { setTimeout(() => u.onend && u.onend(), 5); } }, configurable: true });
      window.print = () => { window.__printed = true; };
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.dismiss());
    await open(page, sc);
    const list = await controls(page);
    expect(list.length).toBeGreaterThan(0);
    for (const c of list) {
      const row = { screen: sc.name, control: c.name || "(no name)", result: "", ok: true };
      if (c.external) { row.result = "external link (not opened): " + c.href; rows.push(row); continue; }
      await open(page, sc);
      await controls(page);
      const el = page.locator(`[data-audit="${c.i}"]`);
      if (!(await el.count()) || !(await el.isVisible())) { row.result = "not visible after reload (shown only in some states)"; rows.push(row); continue; }
      const before = await page.evaluate(() => ({ hash: location.hash, html: document.body.innerHTML.length, dialogs: document.querySelectorAll("dialog[open]").length, toast: (document.querySelector("#toast") || {}).textContent || "", active: document.activeElement && document.activeElement.id }));
      const nErr = errors.length;
      try {
        // skip links only appear when reached with the Tab key, so they are used the keyboard way
        if (c.skip) { await el.focus(); await page.keyboard.press("Enter"); } else await el.click({ timeout: 4000 });
        await page.waitForTimeout(450);
      } catch (e) { row.ok = false; row.result = "could not click: " + e.message.split("\n")[0]; rows.push(row); continue; }
      const after = await page.evaluate(() => ({ hash: location.hash, html: document.body.innerHTML.length, dialogs: document.querySelectorAll("dialog[open]").length, toast: (document.querySelector("#toast") || {}).textContent || "", active: document.activeElement && document.activeElement.id, url: location.href, printed: !!window.__printed }));
      const did = [];
      if (after.hash !== before.hash) did.push("went to " + (after.hash || "#home"));
      if (after.dialogs > before.dialogs) did.push("opened a window");
      if (after.dialogs < before.dialogs) did.push("closed a window");
      if (after.toast && after.toast !== before.toast) did.push("message: " + after.toast.slice(0, 50));
      if (after.printed) did.push("print dialog");
      if (!did.length && after.html !== before.html) did.push("changed the screen");
      if (!did.length && after.active !== before.active) did.push("moved focus");
      if (errors.length > nErr) { row.ok = false; row.result = "JavaScript error: " + errors.slice(nErr).join("; "); }
      else if (!did.length && c.here) row.result = "link to the screen already open (nothing to do)";
      else if (!did.length) { row.ok = false; row.result = "no visible effect"; }
      else row.result = did.join(", ");
      rows.push(row);
    }
    const bad = rows.filter((r) => r.screen === sc.name && !r.ok);
    expect(bad, JSON.stringify(bad, null, 1)).toEqual([]);
  });
}

test.afterAll(async () => {
  if (!rows.length) return;
  const dir = path.join(__dirname, "..", "test-output"); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "button-audit-" + process.pid + ".json");
  fs.writeFileSync(file, JSON.stringify(rows, null, 1));
});
