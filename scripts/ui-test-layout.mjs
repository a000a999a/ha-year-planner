// Layout regression test: card inside a flex container like HA's panel view,
// mounted while hidden (no width yet), "today" = 22 Dec 2026.
// Checks the card never gets wider than its container and opens on December
// (also with 6 months, and again after leaving and re-opening the dashboard).
// Usage: node scripts/ui-test-layout.mjs <output-dir> [bundle]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const out = resolve(process.argv[2] || "test-output");
const bundle = resolve(process.argv[3] || "dist/year-planner-card.js");
mkdirSync(out, { recursive: true });
const pageHtml = `<!doctype html><html><head><style>
body{margin:0;font-family:sans-serif;--divider-color:#444;--primary-color:#03a9f4;--secondary-text-color:#aaa;--primary-text-color:#eee;--card-background-color:#1c1c1c;background:#111;color:#eee}
#view{display:flex;width:1200px}
#view > *{flex:1 1 auto}
</style></head><body><div id="view" style="display:none"></div></body></html>`;

const check = (cond, label) => { console.log(`${cond ? "PASS" : "FAIL"} ${label}`); return cond; };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
await page.clock.setFixedTime(new Date("2026-12-22T10:00:00"));
await page.route("http://planner.test/**", (route) => (route.request().url().endsWith("/card.js")
  ? route.fulfill({ path: bundle, contentType: "text/javascript" })
  : route.fulfill({ body: pageHtml, contentType: "text/html" })));
await page.goto("http://planner.test/");
await page.addScriptTag({ url: "http://planner.test/card.js", type: "module" });
await page.evaluate(() => {
  localStorage.setItem("year-planner:view", "3");
  const card = document.createElement("year-planner-card");
  card.setConfig({ calendar: "calendar.familie", settings_entity: "input_text.year_planner_settings" });
  card.hass = {
    language: "en", locale: { language: "en" }, user: { is_admin: true },
    states: { "calendar.familie": { state: "off", attributes: {} } },
    connection: { subscribeMessage: async (cb) => { setTimeout(() => cb({ events: [] }), 10); return () => {}; } },
    callWS: async () => null, callApi: async () => null, callService: async () => null,
  };
  document.getElementById("view").appendChild(card);
});
await page.waitForTimeout(300);
await page.evaluate(() => { document.getElementById("view").style.display = "flex"; });
await page.waitForTimeout(500);

const m = await page.evaluate(() => {
  const card = document.querySelector("year-planner-card");
  const scroller = card.shadowRoot.querySelector(".months");
  const col = scroller.clientWidth / 3;
  const months = [...scroller.querySelectorAll(".mhead")];
  const first = months[Math.round(scroller.scrollLeft / col)]?.textContent.trim();
  return { cardWidth: card.getBoundingClientRect().width, scroller: scroller.clientWidth, first };
});
check(m.cardWidth <= 1200, `card width ${Math.round(m.cardWidth)} <= container 1200`);
check(m.scroller <= 1200, `month strip width ${m.scroller} <= 1200`);
check(m.first === "December", `opens on December (got ${m.first})`);
await page.screenshot({ path: `${out}/7-layout.png` });

await page.evaluate(() => { document.getElementById("view").style.width = "900px"; });
await page.waitForTimeout(400);
const m2 = await page.evaluate(() => {
  const scroller = document.querySelector("year-planner-card").shadowRoot.querySelector(".months");
  const col = scroller.clientWidth / 3;
  return scroller.querySelectorAll(".mhead")[Math.round(scroller.scrollLeft / col)]?.textContent.trim();
});
check(m2 === "December", `still December after resize (got ${m2})`);

// Rows fill the window down to its bottom edge, and follow window resizes
const lastRowBottom = () => page.evaluate(() => {
  const rows = document.querySelector("year-planner-card").shadowRoot.querySelectorAll(".month")[0].querySelectorAll(".day");
  return rows[rows.length - 1].getBoundingClientRect().bottom;
});
let bottom = await lastRowBottom();
check(bottom > 1000 - 60 && bottom <= 1000, `rows end near the window bottom (last row at ${Math.round(bottom)} of 1000)`);
await page.setViewportSize({ width: 1400, height: 1300 });
await page.waitForTimeout(400);
bottom = await lastRowBottom();
check(bottom > 1300 - 60 && bottom <= 1300, `after resize rows end near 1300 (at ${Math.round(bottom)})`);

// Text size A+ / A−, kept per device
const fontOf = () => page.evaluate(() => getComputedStyle(document.querySelector("year-planner-card").shadowRoot.querySelector(".day")).fontSize);
const before = await fontOf();
await page.locator("year-planner-card .nav", { hasText: "A+" }).click();
await page.locator("year-planner-card .nav", { hasText: "A+" }).click();
const after = await fontOf();
check(before === "12px" && after === "14px", `A+ twice: ${before} -> ${after}`);
check(await page.evaluate(() => localStorage.getItem("year-planner:font")) === "14", "text size saved on this device");
await page.locator("year-planner-card .nav", { hasText: "A−" }).click();
check(await fontOf() === "13px", "A− once: 13px");

// Month width in px, then back to "fit 3" via the month buttons
await page.locator("year-planner-card input.mw").fill("250");
await page.locator("year-planner-card input.mw").press("Enter");
await page.locator("year-planner-card input.mw").blur();
await page.waitForTimeout(300);
const colW = await page.evaluate(() => document.querySelector("year-planner-card").shadowRoot.querySelector(".month").getBoundingClientRect().width);
check(Math.round(colW) === 250, `month width 250px (got ${Math.round(colW)})`);
check(await page.evaluate(() => localStorage.getItem("year-planner:month-width")) === "250", "month width saved on this device");
const firstAt250 = await page.evaluate(() => {
  const sc = document.querySelector("year-planner-card").shadowRoot.querySelector(".months");
  const col = sc.querySelector(".month").getBoundingClientRect().width;
  return sc.querySelectorAll(".mhead")[Math.round(sc.scrollLeft / col)]?.textContent.trim();
});
check(firstAt250 === "December", `fixed width keeps December first (got ${firstAt250})`);
await page.screenshot({ path: `${out}/8-width250-font13.png` });
await page.locator("year-planner-card .chip", { hasText: /^4$/ }).click();
await page.waitForTimeout(300);
const fit = await page.evaluate(() => {
  const sc = document.querySelector("year-planner-card").shadowRoot.querySelector(".months");
  return Math.round(sc.querySelector(".month").getBoundingClientRect().width * 4) - sc.clientWidth;
});
check(Math.abs(fit) <= 4, `button 4 switches back to fit (4 columns fill the strip, diff ${fit}px)`);
check(await page.evaluate(() => localStorage.getItem("year-planner:month-width")) === "", "month width reset to auto");

// 6 months in December: still starts at December, runs to May of next year
const visible = () => page.evaluate(() => {
  const sc = document.querySelector("year-planner-card").shadowRoot.querySelector(".months");
  const heads = [...sc.querySelectorAll(".mhead")];
  const col = sc.querySelector(".month").getBoundingClientRect().width;
  const i = Math.round(sc.scrollLeft / col);
  const n = Math.round(sc.clientWidth / col);
  return { first: heads[i]?.textContent.trim(), last: heads[i + n - 1]?.textContent.trim() };
});
await page.locator("year-planner-card .chip", { hasText: /^6$/ }).click();
await page.waitForTimeout(300);
let v6 = await visible();
check(v6.first === "December" && v6.last === "May 2027", `6 months: December .. May 2027 (got ${v6.first} .. ${v6.last})`);
await page.screenshot({ path: `${out}/9-six-months-december.png` });

// Scroll away, leave the dashboard and come back: starts at December again
await page.evaluate(() => { document.querySelector("year-planner-card").shadowRoot.querySelector(".months").scrollLeft = 0; });
await page.waitForTimeout(200);
check((await visible()).first === "January", "scrolled back to January");
await page.evaluate(() => {
  const card = document.querySelector("year-planner-card");
  const view = document.getElementById("view");
  card.remove();
  view.appendChild(card);
});
await page.waitForTimeout(500);
v6 = await visible();
check(v6.first === "December", `back on the dashboard: starts at December again (got ${v6.first})`);

console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no page errors");
await browser.close();
