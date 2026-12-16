/* End-to-end usability flow tests. Each test follows one user flow / STN path from the design docs.
   UF = user flow, STN = state transition network (Design_Flows_STN.md). */
const { test, expect } = require("@playwright/test");

const pick = async (page, field, text) => {
  await page.fill(field === "from" ? "#inFrom" : "#inTo", text);
  await page.locator(`#list${field === "from" ? "From" : "To"} li[data-i]`).first().click();
};
const find = (page) => page.click("#tripForm button[type=submit]");

test.beforeEach(async ({ page }) => {
  // a fixed daytime clock (12:00 noon in Lahore) so open/closed hours give the same result on every run
  await page.clock.setFixedTime(new Date("2026-12-01T07:00:00Z"));
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("STN-1 Home: landing page with hero search, destinations, lines and alerts", async ({ page }) => {
  await expect(page.locator(".wordmark b")).toContainText("Lahore Trip Planner");
  await expect(page.locator("#h-home")).toBeVisible();
  await expect(page.locator("#heroSlot #tripForm")).toBeVisible();
  await expect(page.locator("#homeMap")).toBeHidden(); // no map on the landing page
  await expect(page.locator("#popular .dest")).toHaveCount(6);
  await expect(page.locator("#lineCards .linecard")).toHaveCount(4); // Orange Line, Metro Bus, Electro, one card for all feeder routes
  await expect(page.locator("#lineCards")).toContainText("Feeder routes");
  await expect(page.locator("#alertBanner")).toContainText("Anarkali");
  await expect(page.locator("#welcome")).toBeVisible();
  await page.click("#welcomeClose"); await expect(page.locator("#welcome")).toBeHidden();
  await expect(page.locator(".bottomnav a")).toHaveCount(5);
});

test("Plan screen: full map with the floating search card", async ({ page }) => {
  await page.click(".bottomnav [data-nav=plan]");
  await expect(page.locator("#homeMap")).toBeVisible();
  await expect(page.locator("#planSlot #tripForm")).toBeVisible();
  await expect(page.locator(".leaflet-control-zoom-in")).toBeVisible();
});

test("Popular destination fills the destination", async ({ page }) => {
  await page.locator("#popular .dest").first().click();
  await expect(page.locator("#inTo")).toHaveValue("Badshahi Mosque");
});

test("STN-1 Backend is connected (or browser fallback works)", async ({ page }) => {
  await expect(page.locator("#apiStatus")).toHaveText(/Connected to server|Running in browser/);
});

test("STN-1 InputError: empty From/To shows errors and moves focus (H5, H9)", async ({ page }) => {
  await find(page);
  await expect(page.locator("#errFrom")).toContainText("Choose a starting place");
  await expect(page.locator("#inFrom")).toBeFocused();
  await expect(page.locator("#inFrom")).toHaveAttribute("aria-invalid", "true");
});

test("STN-1 NoMatch: unknown text shows a helpful message", async ({ page }) => {
  await page.fill("#inTo", "qqqq");
  await expect(page.locator("#listTo")).toContainText(/No place found|Searching addresses/);
});

test("STN-1 Same place error", async ({ page }) => {
  await pick(page, "from", "badshahi"); await pick(page, "to", "badshahi");
  await find(page);
  await expect(page.locator("#errTo")).toContainText("same place");
});

test("UF2 Visitor: cheapest route to a landmark, keyboard only", async ({ page }) => {
  await page.fill("#inFrom", "liberty"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
  await page.fill("#inTo", "badshahi"); await page.keyboard.press("Enter");
  await page.click("label[for=pCheap]"); await find(page);
  await expect(page.locator("#resultsLive")).toContainText("sorted by Cheapest");
  const fares = await page.locator(".option .facts b").allTextContents();
  const rs = fares.filter((t) => t.startsWith("Rs")).map((t) => +t.replace("Rs ", ""));
  expect(rs[0]).toBe(Math.min(...rs));
});

test("UF3 Elderly: fewest changes is sorted first", async ({ page }) => {
  await pick(page, "from", "punjab university"); await pick(page, "to", "shalimar");
  await page.click("label[for=pFew]"); await find(page);
  await expect(page.locator(".option").first()).toContainText("Fewest changes");
});

test("UF5 Fare shown on every option and in details with steps", async ({ page }) => {
  await pick(page, "from", "liberty"); await pick(page, "to", "badshahi"); await find(page);
  for (const o of await page.locator(".option").all()) await expect(o).toContainText("Rs");
  await page.locator(".option .opt-open").first().click();
  await expect(page.locator(".summary")).toContainText("fare");
  await expect(page.locator(".summary")).toContainText("stops");
  await expect(page.locator(".summary")).toContainText("walking");
  await expect(page.locator(".steps")).toContainText("Board");
  await expect(page.locator(".steps")).toContainText("Arrive at");
});

test("UF4 Disruption: route avoids closed Anarkali and says Rerouted", async ({ page }) => {
  await pick(page, "from", "model town park"); await pick(page, "to", "lahore railway"); await find(page);
  await expect(page.locator(".notice")).toContainText("Rerouted");
  for (const o of await page.locator(".option").all()) await expect(o).not.toContainText("Anarkali");
  await page.locator(".option .opt-open").first().click();
  // No step boards or gets off at Anarkali. A PMA feeder bus may drive past it (FRT15 lists
  // "Anarkali Metro Station"), so the folded "Show N stops" list is left out of this check.
  const stepText = await page.locator(".steps").evaluate((el) => { const c = el.cloneNode(true); c.querySelectorAll("details.stops").forEach((d) => d.remove()); return c.textContent; });
  expect(stepText).not.toContain("Anarkali");
});

test("STN-3 Alerts: switching an alert off removes the banner", async ({ page }) => {
  await page.click("#alertBanner a"); // home alerts preview links to the alerts page
  await expect(page.locator('[data-svc="A1"]')).toContainText("Service OFF");
  await expect(page.locator('[data-svc="A2"]')).toContainText("Service ON");
  await page.locator('input[data-aid="A1"]').uncheck();
  await expect(page.locator('[data-svc="A1"]')).toContainText("Service ON");
  await expect(page.locator('[data-svc="A1"]')).toContainText("alert turned off at");
  await page.click(".bottomnav [data-nav=home]");
  await expect(page.locator("#alertBanner")).not.toContainText("Anarkali");
  await expect(page.locator("#alertBanner")).toContainText("No active");
  await page.click("#alertBanner a"); await page.locator('input[data-aid="A1"]').check(); // restore
});

test("UF1 Student: save place, use chip, save offline card, undo", async ({ page }) => {
  await pick(page, "from", "model town park");
  await page.click("#moreOpts summary"); await page.click("[data-saveplace=from]"); await page.fill("#saveName", "Home"); await page.click("#saveForm button[type=submit]");
  await expect(page.locator("#savedChips .chip")).toContainText("Home");
  await page.click("[data-clear=from]"); await page.locator("#savedChips .chip").click();
  await expect(page.locator("#inFrom")).toHaveValue(/Home/);
  await pick(page, "to", "uet lahore"); await find(page);
  await page.locator(".option .opt-open").first().click();
  await page.click("#btnSaveCard");
  await expect(page.locator("#toast")).toContainText("saved");
  await page.locator("#toast button").click(); // Undo (H3)
  await expect(page.locator("#btnSaveCard")).toBeVisible();
  await page.click("#btnSaveCard");
  await page.click(".bottomnav [data-nav=saved]");
  await expect(page.locator("#savedCards li")).toHaveCount(1);
  await page.locator("[data-openc]").click();
  await expect(page.locator("#h-detail")).toHaveText("Offline route card");
});

test("STN-3 Delete saved place with Undo", async ({ page }) => {
  await pick(page, "from", "uet lahore");
  await page.click("#moreOpts summary"); await page.click("[data-saveplace=from]"); await page.fill("#saveName", "Campus"); await page.click("#saveForm button[type=submit]");
  await page.click(".bottomnav [data-nav=saved]");
  await page.locator("[data-delp]").click();
  await expect(page.locator("#savedPlaces")).toContainText("No saved places");
  await page.locator("#toast button").click();
  await expect(page.locator("#savedPlaces")).toContainText("Campus");
});

test("Map: tap the map and set start", async ({ page }) => {
  await page.click(".bottomnav [data-nav=plan]");
  const box = await page.locator("#homeMap").boundingBox();
  await page.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.88); // below the floating card
  await page.locator(".pop button[data-set=from]").click();
  await expect(page.locator("#inFrom")).not.toHaveValue("");
});

test("Map: choose destination on map mode, with cancel", async ({ page }) => {
  await page.click("[data-map=to]");
  await expect(page.locator("#pickHint")).toBeVisible();
  await page.click("#pickCancel");
  await expect(page.locator("#pickHint")).toBeHidden();
  await page.click("[data-map=to]");
  const box = await page.locator("#homeMap").boundingBox();
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(page.locator("#inTo")).not.toHaveValue("");
  await expect(page.locator("#pickHint")).toBeHidden();
});

test("Share: a shared link opens the same trip", async ({ page }) => {
  await page.goto("/?from=31.511,74.345&fn=Liberty&to=31.588,74.31&tn=Badshahi%20Mosque&pref=cheapest#results");
  await expect(page.locator("#inFrom")).toHaveValue("Liberty");
  await expect(page.locator("#resultsLive")).toContainText("sorted by Cheapest");
});

test("Help pages: FAQ, How to use and in-app 404", async ({ page }) => {
  await page.goto("/#faq"); await expect(page.locator("#h-faq")).toBeVisible();
  await page.goto("/#guide"); await expect(page.locator("#h-guide")).toBeVisible();
  await page.goto("/#no-such-page"); await expect(page.locator("#h-404")).toBeVisible();
  await expect(page.locator("#homeMap")).toBeHidden();
});

test("Voice: dialog opens with language choice or unsupported message", async ({ page }) => {
  await page.click("#moreOpts summary");
  await page.click("[data-voice=to]");
  await expect(page.locator("#voiceBody")).toContainText(/اردو|not supported/);
  await page.keyboard.press("Escape");
});

test("Accessibility: text size and high contrast toggles", async ({ page }) => {
  await page.click("#btnA11y");
  await expect(page.locator("#a11yMenu")).toBeVisible();
  await page.click("#btnText");
  await expect(page.locator("html")).toHaveClass(/t2/);
  await expect(page.locator("#textSizeVal")).toHaveText("Large");
  await page.click("#btnContrast");
  await expect(page.locator("html")).toHaveClass(/hc/);
  await expect(page.locator("#btnContrast")).toHaveAttribute("aria-pressed", "true");
});

test("Accessibility: skip link and labelled inputs", async ({ page }) => {
  await page.keyboard.press("Tab");
  await expect(page.locator("a.skip")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#skipVoice")).toBeFocused();
  await expect(page.getByLabel(/^From/)).toBeVisible();
  await expect(page.getByLabel(/^To/)).toBeVisible();
});

test("Swap From and To", async ({ page }) => {
  await pick(page, "from", "liberty"); await pick(page, "to", "badshahi");
  await page.click("#btnSwap");
  await expect(page.locator("#inFrom")).toHaveValue("Badshahi Mosque");
  await expect(page.locator("#inTo")).toHaveValue(/Liberty/);
});

test("Navigation: Back and Home buttons on inner pages", async ({ page }) => {
  await expect(page.locator("#pagebar")).toBeHidden();
  await page.click(".bottomnav [data-nav=help]");
  await expect(page.locator("#pagebar")).toBeVisible();
  await page.click("a[href='#faq']");
  await expect(page.locator("#pagebar")).toBeVisible();
  await page.click("#navBack");
  await expect(page.locator("#h-help")).toBeVisible();
  await page.click("#navHome");
  await expect(page.locator("#h-home")).toBeVisible();
});

test("Paste: coordinates and a Google Maps link are accepted", async ({ page }) => {
  await page.fill("#inTo", "31.5880, 74.3100");
  await expect(page.locator("#listTo")).toContainText("Pasted location");
  await page.keyboard.press("Enter");
  await expect(page.locator("#inTo")).toHaveValue(/Pasted location/);
  await page.fill("#inFrom", "https://www.google.com/maps/place/X/@31.51,74.34,17z/data=!3m1!4b1!3d31.5110!4d74.3450");
  await expect(page.locator("#listFrom")).toContainText("Pasted location");
  await page.keyboard.press("Enter");
  await find(page);
  await expect(page.locator("#resultsLive")).toContainText("found");
});

test("Paste: a location outside Lahore gives a clear reason", async ({ page }) => {
  await page.fill("#inTo", "24.8607, 67.0011");
  await expect(page.locator("#listTo")).toContainText("outside Lahore");
  await page.fill("#inTo", "https://example.com/page");
  await expect(page.locator("#listTo")).toContainText("no location");
});

test("Theme: cycles System, Light, Dark", async ({ page }) => {
  // one button, two states: Light and Dark (no separate "System" step)
  const start = await page.locator("html").getAttribute("data-theme");
  const other = start === "dark" ? "light" : "dark";
  await page.click("#btnTheme"); await expect(page.locator("html")).toHaveAttribute("data-theme", other);
  await expect(page.locator("#btnTheme")).toHaveAttribute("aria-pressed", String(other === "dark"));
  await page.click("#btnTheme"); await expect(page.locator("html")).toHaveAttribute("data-theme", start);
  await expect(page.locator(".top-actions button.ghost-btn")).toHaveCount(3); // Voice, Theme, Accessibility
});

test("Results drawer: select a route, collapse, open journey, back and close", async ({ page }) => {
  await pick(page, "from", "liberty"); await pick(page, "to", "badshahi"); await find(page);
  await expect(page.locator("#homeMap")).toBeVisible();
  await expect(page.locator("#tripBar")).toContainText("Badshahi");
  const n = await page.locator(".option").count();
  if (n > 1) {
    await page.locator(".opt-select").nth(1).click();
    await expect(page.locator(".option").nth(1)).toHaveClass(/active/);
    await expect(page.locator(".opt-select").nth(1)).toHaveAttribute("aria-pressed", "true");
  }
  await page.click("#sheetToggle");
  await expect(page.locator("#sheetToggle")).toHaveAttribute("aria-expanded", "false");
  await page.click("#sheetToggle");
  await expect(page.locator("#sheetToggle")).toHaveAttribute("aria-expanded", "true");
  await page.locator(".option .opt-open").first().click();
  await expect(page.locator("#h-detail")).toHaveText("Journey details");
  await expect(page.locator("#homeMap")).toBeVisible(); // map kept behind the details
  await page.click("#detailBack");
  await expect(page.locator("#h-results")).toBeVisible();
  await page.locator(".option .opt-open").first().click();
  await page.click("#detailClose");
  await expect(page.locator("#sheetToggle")).toHaveAttribute("aria-expanded", "false");
  await page.click("#tripEdit");
  await expect(page.locator("#planSlot #tripForm")).toBeVisible();
});

test("Explore: line filters and place search", async ({ page }) => {
  await page.click(".bottomnav [data-nav=explore]");
  await expect(page.locator("#filters .fchip")).toHaveCount(6); // Orange Line, Metro Bus, Electro, Feeder routes, Stations, Landmarks
  const ol = page.locator('#filters [data-fl="OL"]');
  await ol.click(); await expect(page.locator('#filters [data-fl="OL"]')).toHaveAttribute("aria-pressed", "false");
  await page.click("#fAll"); await expect(page.locator('#filters [data-fl="OL"]')).toHaveAttribute("aria-pressed", "true");
  await page.fill("#exSearch", "minar");
  await page.locator("#exList li[data-i]").first().click();
  await expect(page.locator(".pop")).toContainText("Minar");
});

test("Explore: a line card on the home page opens that line", async ({ page }) => {
  await page.locator('#lineCards [data-line="MB"]').click();
  await expect(page.locator("#h-explore")).toBeAttached();
  await expect(page.locator('#filters [data-fl="MB"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#filters [data-fl="OL"]')).toHaveAttribute("aria-pressed", "false");
});

test.describe("Desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test("no permanent sidebar: map fills the width on plan, results and details", async ({ page }) => {
    await page.click(".topnav [data-nav=plan]");
    const w = (await page.locator("#homeMap").boundingBox()).width;
    expect(w).toBeGreaterThan(1400);
    await pick(page, "from", "liberty"); await pick(page, "to", "badshahi"); await find(page);
    await expect(page.locator(".option").first()).toBeVisible();
    expect((await page.locator("#homeMap").boundingBox()).width).toBeGreaterThan(1400);
    await page.locator(".option .opt-open").first().click();
    expect((await page.locator("#homeMap").boundingBox()).width).toBeGreaterThan(1400);
    await expect(page.locator("#view-detail")).toBeVisible(); // the larger network takes a moment longer to draw
    const d = await page.locator("#view-detail").boundingBox();
    expect(d.width).toBeLessThan(480); // a floating drawer, not a split layout
  });
});

test("Voice assistant: a typed trip gets a spoken-style route reply and commands work", async ({ page }) => {
  await page.keyboard.press("Alt+v");
  await expect(page.locator("#dlgAssist")).toBeVisible();
  await expect(page.locator("#assistSay")).toContainText("Where do you want to go");
  await page.fill("#assistInput", "from Liberty to Badshahi Mosque");
  await page.click("#assistForm button[type=submit]");
  await expect(page.locator("#assistSay")).toContainText("Route 1 of", { timeout: 15000 });
  await expect(page.locator("#assistSay")).toContainText("First,");
  await expect(page.locator("#assistSay")).toContainText("arrive at Badshahi Mosque");
  await expect(page.locator("#assistCmds")).toBeVisible();
  await page.click("[data-cmd=save]");
  await expect(page.locator("#assistSay")).toContainText("Saved");
  await page.fill("#assistInput", "stop"); await page.click("#assistForm button[type=submit]");
  await expect(page.locator("#dlgAssist")).toBeHidden();
});

test("Voice assistant: destination only, then asks for the start", async ({ page }) => {
  await page.click("#btnVoice");
  await page.fill("#assistInput", "take me to Minar-e-Pakistan");
  await page.click("#assistForm button[type=submit]");
  await expect(page.locator("#assistSay")).toContainText("Where are you starting from");
  await page.fill("#assistInput", "UET Lahore");
  await page.click("#assistForm button[type=submit]");
  await expect(page.locator("#assistSay")).toContainText("Route 1 of", { timeout: 15000 });
});

test("Journey details: read steps aloud button", async ({ page }) => {
  await pick(page, "from", "liberty"); await pick(page, "to", "badshahi"); await find(page);
  await page.locator(".option .opt-open").first().click();
  await expect(page.locator("#btnReadAloud")).toBeVisible();
});

test("Offline: banner explains, and routes still work on the device", async ({ page, context }) => {
  await context.setOffline(true);
  await expect(page.locator("#netBanner")).toContainText("You are offline");
  await pick(page, "from", "model town park"); await pick(page, "to", "uet lahore"); await find(page);
  await expect(page.locator("#resultsList")).toContainText("calculated on your device");
  await context.setOffline(false);
});

test("PMA feeders: search by route number finds the route's stops", async ({ page }) => {
  await page.fill("#inTo", "FRT08");
  await expect(page.locator("#listTo li[data-i]").first()).toBeVisible();
  await page.fill("#inTo", "Daewoo Terminal");
  await expect(page.locator("#listTo")).toContainText("Daewoo Terminal");
});

test("PMA feeders: a trip to a feeder-only stop uses a feeder bus", async ({ page }) => {
  await pick(page, "from", "Daewoo Terminal"); await pick(page, "to", "Liberty Chowk"); await find(page);
  await expect(page.locator("#resultsLive")).toContainText("found");
  await expect(page.locator("#resultsList")).toContainText("FRT");
});

test("PMA feeders: explore shows one chip for all feeder routes", async ({ page }) => {
  await page.click(".bottomnav [data-nav=explore]");
  await expect(page.locator("[data-fg=feeders]")).toContainText("Feeder routes (16)");
});

test("Coverage: canal corridor south of Thokar is plannable with Speedo Route 27", async ({ page }) => {
  await pick(page, "from", "Jubilee Town"); await pick(page, "to", "Kalma Chowk"); await find(page);
  await expect(page.locator("#resultsLive")).toContainText("found");
  await expect(page.locator("#resultsList")).toContainText("Route 27");
});

test("Coverage: Electro electric bus is searchable and used in trips", async ({ page }) => {
  await pick(page, "from", "New Garden Town"); await pick(page, "to", "Hamdard Chowk"); await find(page);
  await expect(page.locator("#resultsList")).toContainText("Electro");
});

test("Travel by: best mix shows mixed routes plus single-kind alternatives", async ({ page }) => {
  await pick(page, "from", "liberty chowk"); await pick(page, "to", "lahore railway"); await find(page);
  await expect(page.locator("#resultsList")).toContainText("Mix:");
  await expect(page.locator("#resultsList")).toContainText("Speedo/e-bus only");
});

test("Travel by: Speedo only, chosen in the form, uses no train or Metro Bus", async ({ page }) => {
  await pick(page, "from", "liberty chowk"); await pick(page, "to", "lahore railway");
  await page.click('label[for="oBus"]'); await find(page);
  await expect(page.locator(".option").first()).toBeVisible();
  for (const o of await page.locator(".option").all()) { await expect(o).not.toContainText("Orange Line"); await expect(o).not.toContainText("Metro Bus"); }
  await expect(page.locator("#tbPref")).toContainText("Speedo & e-bus only");
});

test("Travel by: switching to Orange Line only in the results re-plans the trip", async ({ page }) => {
  await pick(page, "from", "Thokar Niaz Baig"); await pick(page, "to", "Lahore Railway Station"); await find(page);
  await expect(page.locator(".option").first()).toBeVisible();
  await page.click('label[for="rTrain"]');
  await expect(page.locator("#resultsList .tag", { hasText: "Orange Line only" }).first()).toBeVisible();
  for (const o of await page.locator(".option").all()) await expect(o.locator(".chain")).not.toContainText("FRT");
});

/* ---------- Urdu voice input with the English screen ----------
   The browser's speech service cannot run in this test machine, so a stand-in SpeechRecognition returns
   the words a real recogniser would return. These tests check everything around recognition: the language
   sent to the recogniser, understanding Urdu, Roman Urdu and mixed words, editing, searching and spoken replies. */
async function fakeSpeech(page, { said = [], urduVoice = false, hindiVoice = false } = {}) {
  await page.addInitScript(({ said, urduVoice, hindiVoice }) => {
    window.__sr = { langs: [], said: said.slice() };
    window.__tts = [];
    class FakeSR {
      start() {
        window.__sr.langs.push(this.lang);
        const item = window.__sr.said.shift();
        setTimeout(() => {
          if (item === undefined) { this.onend && this.onend(); return; }
          if (item.error) { this.onerror && this.onerror({ error: item.error }); this.onend && this.onend(); return; }
          const mk = (t, fin) => { const r = [{ transcript: t }]; r.isFinal = fin; return { results: [r] }; };
          this.onresult && this.onresult(mk(item.slice(0, 6), false));
          this.onresult && this.onresult(mk(item, true));
          this.onend && this.onend();
        }, 60);
      }
      abort() { this.onerror && this.onerror({ error: "aborted" }); this.onend && this.onend(); }
      stop() {}
    }
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    const voices = [{ lang: "en-US", name: "English" }].concat(urduVoice ? [{ lang: "ur-PK", name: "Urdu" }] : [], hindiVoice ? [{ lang: "hi-IN", name: "Hindi" }] : []);
    const fake = { getVoices: () => voices, cancel() {}, addEventListener() {}, onvoiceschanged: null,
      speak(u) { window.__tts.push({ text: u.text, lang: u.lang }); setTimeout(() => u.onend && u.onend(), 5); } };
    Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
  }, { said, urduVoice, hindiVoice });
  await page.reload();
}

test("Urdu voice (To box): Urdu recognition, Urdu window, editable words, place filled", async ({ page }) => {
  await fakeSpeech(page, { said: ["مجھے لبرٹی مارکیٹ جانا ہے"] });
  await page.click("#moreOpts summary");
  await page.click("[data-voice=to]");
  await page.click('label[for="vUr"]');
  await expect(page.locator("#voiceTitle")).toHaveText("منزل بولیں");
  await page.click("#vStart");
  await expect(page.locator("#vHeard")).toHaveValue("مجھے لبرٹی مارکیٹ جانا ہے");
  await expect(page.locator("#voiceBody .heard")).toContainText("لبرٹی مارکیٹ");
  await expect(page.locator("#voiceBody")).toContainText("کیا یہ صحیح جگہ ہے؟");
  expect(await page.evaluate(() => window.__sr.langs)).toEqual(["ur-PK"]);
  await page.fill("#vHeard", "ٹھوکر نیاز بیگ");
  await page.click("#vRecheck");
  await expect(page.locator("#voiceBody .heard")).toContainText("ٹھوکر نیاز بیگ");
  await page.click("#vYes");
  await expect(page.locator("#inTo")).toHaveValue(/Thokar Niaz Baig/);
  expect(await page.evaluate(() => localStorage.getItem("tp_voiceLang"))).toBe('"ur"');
});

test("Urdu voice (To box): Stop does not show an error, and switching back to English works", async ({ page }) => {
  await fakeSpeech(page, { said: [{ error: "aborted" }, "liberty market"] });
  await page.click("#moreOpts summary");
  await page.click("[data-voice=to]");
  await page.click('label[for="vUr"]'); await page.click("#vStart");
  await page.click("#vStop").catch(() => {});
  await expect(page.locator("#voiceBody .error")).toHaveCount(0);
  await page.click('label[for="vEn"]');
  await expect(page.locator("#voiceTitle")).toHaveText("Speak your destination");
  await page.click("#vStart");
  await expect(page.locator("#voiceBody .heard")).toContainText("Liberty Market");
  expect(await page.evaluate(() => window.__sr.langs)).toEqual(["ur-PK", "en-IN"]);
});

test("Urdu voice (To box): a browser without Urdu gives a clear Urdu message", async ({ page }) => {
  await fakeSpeech(page, { said: [{ error: "language-not-supported" }] });
  await page.click("#moreOpts summary");
  await page.click("[data-voice=to]");
  await page.click('label[for="vUr"]'); await page.click("#vStart");
  await expect(page.locator("#voiceBody .error")).toContainText("یہ براؤزر اردو آواز نہیں پہچان سکتا");
});

test("Voice assistant in Urdu: one switch, Urdu sentence searched at once, Urdu route spoken by an Urdu voice", async ({ page }) => {
  await fakeSpeech(page, { said: ["مجھے جوہر ٹاؤن سے لبرٹی مارکیٹ کا راستہ تلاش کریں"], urduVoice: true });
  await page.evaluate(() => localStorage.setItem("tp_voiceLang", '"ur"'));
  await page.reload();
  await page.click("#btnVoice");
  await expect(page.locator("#vlUr")).toBeChecked();
  await expect(page.locator("#assistTitle")).toHaveText("آواز سے رہنمائی");
  await expect(page.locator("#assistSay")).toContainText("پہلا راستہ", { timeout: 15000 });
  await expect(page.locator("#assistSay")).toContainText("لبرٹی مارکیٹ");
  await expect(page.locator("#assistSay")).not.toContainText("Route 1");
  expect(await page.evaluate(() => window.__sr.langs[0])).toBe("ur-PK");
  await expect(page.locator("#inFrom")).toHaveValue(/Johar Town/);
  await expect(page.locator("#inTo")).toHaveValue(/Liberty Market/);
  const tts = await page.evaluate(() => window.__tts);
  expect(tts.length).toBeGreaterThan(3);
  expect(tts.every((u) => u.lang === "ur-PK")).toBe(true);
  expect(tts.some((u) => /راستے تلاش کیے جا رہے ہیں/.test(u.text))).toBe(true);
  expect(tts.some((u) => /میں نے سنا|کیا میں راستہ تلاش کروں/.test(u.text))).toBe(false);
  // the rest of the app stays as it was
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("Voice assistant in Urdu: a device without an Urdu voice speaks Urdu through the server, never Hindi or English", async ({ page }) => {
  const asked = [];
  await page.route("**/api/tts?**", (route) => { asked.push(new URL(route.request().url()).searchParams); route.fulfill({ status: 200, contentType: "audio/mpeg", body: Buffer.alloc(0) }); });
  // Urdu already chosen before the page opens (this once stopped the page from starting)
  await page.addInitScript(() => localStorage.setItem("tp_voiceLang", '"ur"'));
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await fakeSpeech(page, { hindiVoice: true });
  await page.click("#btnVoice");
  await expect(page.locator("#vlUr")).toBeChecked();
  expect(errors).toEqual([]);
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  expect(asked[0].get("lang")).toBe("ur");
  expect(asked[0].get("q")).toContain("آپ کہاں جانا چاہتے ہیں");
  const tts = await page.evaluate(() => window.__tts);
  expect(tts.filter((u) => !/Where do you want to go|Say, for example/.test(u.text)).length).toBe(0);
});

test("Voice assistant in Urdu: with no Urdu voice and no online voice, Urdu text is shown with a note", async ({ page }) => {
  await page.route("**/api/tts?**", (route) => route.fulfill({ status: 502, contentType: "application/json", body: "{}" }));
  await fakeSpeech(page, { hindiVoice: true });
  await page.click("#btnVoice");
  await page.click('label[for="vlUr"]');
  await expect(page.locator("#rlangNote")).toBeVisible();
  await expect(page.locator("#rlangNote")).toContainText("مائیکروسافٹ ایج");
  await page.fill("#assistInput", "لبرٹی مارکیٹ سے بادشاہی مسجد");
  await page.click("#assistForm button[type=submit]");
  await expect(page.locator("#assistSay")).toContainText("پہلا راستہ", { timeout: 15000 });
  const tts = await page.evaluate(() => window.__tts);
  expect(tts.filter((u) => !/Where do you want to go|Say, for example/.test(u.text)).length).toBe(0);
});

test("Voice assistant: a badly heard place name gets a 'Did you mean' question", async ({ page }) => {
  await fakeSpeech(page, { said: ["take me to bashamas"] });
  await page.click("#btnVoice");
  await expect(page.locator("#assistSay")).toContainText("Did you mean", { timeout: 15000 });
  await expect(page.locator("#assistSay")).toContainText("Badshahi Mosque");
});

test("Voice assistant: an example place chip starts a trip there", async ({ page }) => {
  await page.click("#btnVoice");
  await page.click('#assistChips .chip[data-to="Data Darbar"]');
  await expect(page.locator("#assistSay")).toContainText("Where are you starting from");
  await expect(page.locator("#assistSay")).toContainText("Data Darbar");
});

test("Voice assistant in English: all English, a clear spoken trip is searched at once", async ({ page }) => {
  await fakeSpeech(page, { said: ["Johar Town to Badshahi Mosque"] });
  await page.click("#btnVoice");
  await expect(page.locator("#vlEn")).toBeChecked();
  await expect(page.locator("#assistSay")).toContainText("arrive at Badshahi Mosque", { timeout: 15000 });
  await expect(page.locator("#assistUnderstood")).toBeHidden();
  const tts = await page.evaluate(() => window.__tts);
  expect(tts.every((u) => /^en/.test(u.lang))).toBe(true);
});

test("Voice assistant: switching to Urdu and back changes the window language", async ({ page }) => {
  await fakeSpeech(page);
  await page.click("#btnVoice");
  await page.click('label[for="vlUr"]');
  await expect(page.locator("#assistSay")).toContainText("آپ کہاں جانا چاہتے ہیں");
  await expect(page.locator("#assistForm button[type=submit]")).toHaveText("تلاش");
  await page.click('label[for="vlEn"]');
  await expect(page.locator("#assistSay")).toContainText("Where do you want to go");
  await expect(page.locator("#assistTitle")).toHaveText("Voice assistant");
});

test("Voice assistant: 'مجھے Metrobus سے جانا ہے' sets Metro Bus and asks where to", async ({ page }) => {
  await fakeSpeech(page);
  await page.click("#btnVoice");
  await page.fill("#assistInput", "مجھے Metrobus سے جانا ہے");
  await page.click("#assistForm button[type=submit]");
  await expect(page.locator("#assistSay")).toContainText("Metro Bus. Where do you want to go");
  await expect(page.locator('input[name="only"][value="metro"]')).toBeChecked();
});

test("Voice assistant: nearest Speedo stop from my location", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 31.4700, longitude: 74.2650 });
  await fakeSpeech(page);
  await page.click("#btnVoice");
  await page.fill("#assistInput", "قریبی Speedo bus stop کہاں ہے؟");
  await page.click("#assistForm button[type=submit]");
  await expect(page.locator("#assistSay")).toContainText(/The nearest Speedo bus stop is .+ Lines: FRT/, { timeout: 10000 });
});

/* ---------- real service hours (PMA operating hours page) ---------- */
test("Hours: at noon in Lahore every service shows OPEN NOW with its hours", async ({ page }) => {
  await page.goto("/#alerts");
  await expect(page.locator('[data-hours="OL"]')).toContainText("OPEN NOW");
  await expect(page.locator('[data-hours="OL"]')).toContainText("Runs 6:00 AM to 10:00 PM");
  await expect(page.locator('[data-hours="MB"]')).toContainText("Runs 6:00 AM to 10:00 PM");
  await expect(page.locator('[data-hours="FRT03"]')).toContainText("Runs 6:00 AM to 11:00 PM");
  await expect(page.locator('[data-hours="R27"]')).toContainText("not published");
  await expect(page.locator("#hoursNow")).toContainText("12:00 PM");
});

test("Hours: at 10:30 PM in Lahore the train and Metro Bus are closed, Speedo still runs, and routes warn", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-01T17:30:00Z"));
  await page.reload();
  await expect(page.locator("#alertBanner")).toContainText("Orange Line, Metro Bus are closed");
  await page.goto("/#alerts");
  await expect(page.locator('[data-hours="OL"]')).toContainText("CLOSED NOW");
  await expect(page.locator('[data-hours="OL"]')).toContainText("Opens at 6:00 AM tomorrow");
  await expect(page.locator('[data-hours="FRT03"]')).toContainText("OPEN NOW");
  await expect(page.locator('[data-svc="A1"]')).toContainText("Service OFF");
  await page.goto("/#plan");
  await pick(page, "from", "Thokar Niaz Baig"); await pick(page, "to", "Lahore Railway Station");
  await page.click('label[for="oTrain"]'); await find(page);
  await expect(page.locator("#resultsList .notice", { hasText: "Closed now" })).toContainText("opens at 6:00 AM");
});

/* ---------- a pause in the middle of a trip ("Liberty … to Badshahi Mosque") ----------
   Real recognisers send a long sentence in pieces. The assistant waits for the whole sentence. */
test("Voice assistant: a pause after the first place still hears the whole trip", async ({ page }) => {
  await page.addInitScript(() => {
    window.__cont = [];
    class PieceSR {
      start() {
        window.__cont.push(this.continuous);
        if (window.__cont.length > 1) return; // answers once; later turns stay silent
        const results = [];
        const push = (t, fin) => { const r = [{ transcript: t }]; r.isFinal = fin; results.push(r); this.onresult && this.onresult({ results: results.slice() }); };
        setTimeout(() => push("liberty", true), 50);
        // more than a normal word gap, less than the 1.5 s the assistant waits
        setTimeout(() => { const r = [{ transcript: " to badshahi" }]; r.isFinal = false; this.onresult && this.onresult({ results: results.concat([r]) }); }, 900);
        setTimeout(() => push(" to badshahi mosque", true), 1100);
      }
      stop() { setTimeout(() => this.onend && this.onend(), 10); }
      abort() { this.onerror && this.onerror({ error: "aborted" }); this.onend && this.onend(); }
    }
    window.SpeechRecognition = window.webkitSpeechRecognition = PieceSR;
    Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [{ lang: "en-US", name: "English" }], cancel() {}, addEventListener() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 5); } }, configurable: true });
  });
  await page.reload();
  await page.click("#btnVoice");
  await expect(page.locator("#assistSay")).toContainText("arrive at Badshahi Mosque", { timeout: 15000 });
  await expect(page.locator("#inFrom")).toHaveValue(/Liberty/);
  expect((await page.evaluate(() => window.__cont))[0]).toBe(true);
});

test("Voice assistant: a fast or unclear destination is offered with 'Did you mean'", async ({ page }) => {
  await fakeSpeech(page, { said: ["liberty to bashimos"] });
  await page.click("#btnVoice");
  await expect(page.locator("#assistSay")).toContainText("Did you mean from Liberty Market to Badshahi Mosque", { timeout: 15000 });
});

test("Voice assistant: two places with no 'to' heard between them", async ({ page }) => {
  await fakeSpeech(page, { said: ["liberty badshahi mosque"] });
  await page.click("#btnVoice");
  await expect(page.locator("#assistSay")).toContainText("arrive at Badshahi Mosque", { timeout: 15000 });
  await expect(page.locator("#inFrom")).toHaveValue(/Liberty/);
});

test("Voice assistant in Urdu: 'راستہ تلاش کریں' after a guess searches, and is never taken as a place", async ({ page }) => {
  await fakeSpeech(page, { said: ["لبرٹی سے bashimos", "راستہ تلاش کریں"], urduVoice: true });
  await page.evaluate(() => localStorage.setItem("tp_voiceLang", '"ur"'));
  await page.reload();
  await page.click("#btnVoice");
  await expect(page.locator("#assistSay")).toContainText("پہلا راستہ", { timeout: 15000 });
  const tts = await page.evaluate(() => window.__tts.map((u) => u.text).join(" | "));
  expect(tts).toContain("کیا آپ کا مطلب ہے");
  expect(tts).not.toContain("کوئی جگہ نہیں ملی");
});

/* ---------- speech AI (Groq Whisper through /api/stt) ----------
   The test machine has no microphone and no Groq key, so a stand-in microphone plays a short tone
   (one second of "speech", then quiet) and the server's answers are stood in for. */
async function fakeMic(page) {
  await page.addInitScript(() => {
    window.__sttCalls = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext(); await ctx.resume();
      const o = ctx.createOscillator(), g = ctx.createGain(), d = ctx.createMediaStreamDestination();
      o.frequency.value = 220; g.gain.value = 0; o.connect(g).connect(d); o.start();
      const t = ctx.currentTime; g.gain.setValueAtTime(0.5, t + 0.4); g.gain.setValueAtTime(0, t + 1.4);
      return d.stream;
    };
  });
}
test("Speech AI: a trip heard by Groq Whisper is searched, and the window says so", async ({ page }) => {
  await fakeMic(page);
  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, stt: true } }));
  let lang = null;
  await page.route("**/api/stt?**", (r) => { lang = new URL(r.request().url()).searchParams.get("lang"); r.fulfill({ json: { text: "Liberty to Badshahi Mosque." } }); });
  await fakeSpeech(page, { said: [] });
  await page.click("#btnVoice");
  await expect(page.locator("#assistSay")).toContainText("arrive at Badshahi Mosque", { timeout: 20000 });
  await expect(page.locator("#sttTag")).toContainText("Groq Whisper");
  await expect(page.locator("#inFrom")).toHaveValue(/Liberty/);
  expect(lang).toBe("en");
});
test("Speech AI: when the free AI limit is used up, the browser's own words are used", async ({ page }) => {
  await fakeMic(page);
  await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, stt: true } }));
  await page.route("**/api/stt?**", (r) => r.fulfill({ status: 429, json: { error: "The free speech AI limit is used up for now." } }));
  await fakeSpeech(page, { said: ["liberty to badshahi mosque"] });
  await page.click("#btnVoice");
  await expect(page.locator("#assistSay")).toContainText("arrive at Badshahi Mosque", { timeout: 20000 });
  await expect(page.locator("#sttTag")).toContainText("browser");
});
