// Headless UI test for read-only appointment calendars (e.g. a Remote Calendar
// from an ICS link): pink labels in the grid, the read-only list in the editor,
// nothing ever written to them, a warning for a missing one.
// Usage: node scripts/ui-test-appointments.mjs <output-dir> [bundle]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const out = resolve(process.argv[2] || "test-output");
const bundle = resolve(process.argv[3] || "dist/year-planner-card.js");
mkdirSync(out, { recursive: true });
const pageHtml = "<!doctype html><html><head><style>body{margin:0;font-family:sans-serif;--divider-color:#444;--primary-color:#03a9f4;--secondary-text-color:#aaa;--primary-text-color:#eee;--card-background-color:#1c1c1c;background:#111;color:#eee}</style></head><body></body></html>";

const fakeHass = () => {
  window.__calls = [];
  const data = {
    "calendar.familie": [
      { uid: "f1", summary: "Ferien Berge", start: "2027-01-25", end: "2027-01-30", description: "[urlaub]" },
    ],
    "calendar.termine": [
      { uid: "a1", summary: "Zahnarzt", start: "2027-01-26T10:00:00+01:00", end: "2027-01-26T11:00:00+01:00", location: "Praxis" },
      { uid: "a2", summary: "Kurs", start: "2027-02-03", end: "2027-02-06" },
      { uid: "a3", summary: "Elternabend", start: "2027-02-03T19:30:00+01:00", end: "2027-02-03T21:00:00+01:00" },
    ],
  };
  window.__hass = {
    language: "de",
    locale: { language: "de" },
    user: { is_admin: false },
    states: {
      "calendar.familie": { state: "off", attributes: {} },
      "calendar.termine": { state: "off", attributes: {} },
      "input_text.year_planner_settings": { state: JSON.stringify({ v: 1, h: [[1, "DE", "NW"], [0, "CH", "ZH"], [0, "BR", "SP"]], x: 0 }), attributes: { max: 255 } },
    },
    connection: {
      subscribeMessage: async (cb, msg) => {
        window.__calls.push({ ...msg });
        const send = () => cb({ events: JSON.parse(JSON.stringify(data[msg.entity_id] || [])) });
        (listeners[msg.entity_id] ||= []).push(send);
        setTimeout(send, 10);
        return () => { listeners[msg.entity_id] = listeners[msg.entity_id].filter((f) => f !== send); };
      },
    },
    callWS: async (msg) => { window.__calls.push(JSON.parse(JSON.stringify(msg))); return null; },
    callApi: async () => null,
    // Like HA: "update entity" on a Remote Calendar fetches the ICS link again,
    // then the calendar pushes the new events to its subscribers.
    callService: async (domain, service, d) => {
      window.__calls.push({ domain, service, data: d });
      if (domain === "homeassistant" && service === "update_entity") {
        await new Promise((r) => setTimeout(r, 300));
        data["calendar.termine"].push({ uid: "a9", summary: "Neu eingeladen", start: "2027-01-28T08:00:00+01:00", end: "2027-01-28T09:00:00+01:00" });
        for (const id of d.entity_id) (listeners[id] || []).forEach((f) => f());
      }
    },
  };
  const listeners = {};
  window.__mount = (config) => {
    document.querySelector("year-planner-card")?.remove();
    window.__calls = [];
    localStorage.setItem("year-planner:view", "3");
    const card = document.createElement("year-planner-card");
    card.setConfig({ calendar: "calendar.familie", settings_entity: "input_text.year_planner_settings", ...config });
    card.hass = window.__hass;
    document.body.appendChild(card);
  };
};

const check = (cond, label) => { console.log(`${cond ? "PASS" : "FAIL"} ${label}`); return cond; };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
await page.clock.setFixedTime(new Date("2027-01-20T10:00:00"));
await page.route("http://planner.test/**", (route) => (route.request().url().endsWith("/card.js")
  ? route.fulfill({ path: bundle, contentType: "text/javascript" })
  : route.fulfill({ body: pageHtml, contentType: "text/html" })));
await page.goto("http://planner.test/");
await page.evaluate(fakeHass);
await page.addScriptTag({ url: "http://planner.test/card.js", type: "module" });

const ap = (date) => page.locator(`year-planner-card .day[title^="${date}"] .ap`);
const subs = () => page.evaluate(() => window.__calls.filter((c) => c.type === "calendar/event/subscribe").map((c) => c.entity_id));

// 1. Without the option: nothing new
await page.evaluate(() => window.__mount({}));
await page.waitForTimeout(400);
check((await subs()).join() === "calendar.familie", `no option: only the family calendar is read (${(await subs()).join()})`);
check(await page.locator("year-planner-card .sw.appt").count() === 0, "no option: no pink legend entry");
check(await page.locator("year-planner-card .ap").count() === 0, "no option: no pink labels");

// 2. With one appointment calendar (single string, as typed in YAML)
await page.evaluate(() => window.__mount({ appointments: "calendar.termine" }));
await page.waitForTimeout(400);
check((await subs()).sort().join() === "calendar.familie,calendar.termine", "reads the family calendar and calendar.termine");
check((await ap("2027-01-26").textContent()).trim() === "10:00 Zahnarzt", "26 Jan: pink label '10:00 Zahnarzt'");
const bg = await ap("2027-01-26").evaluate((el) => getComputedStyle(el).backgroundColor);
check(bg === "rgb(246, 198, 218)", `label colour is the subtle pink #f6c6da (${bg})`);
const cell26 = await page.locator('year-planner-card .day[title^="2027-01-26"]').getAttribute("class");
check(cell26.includes("cat-vacation") && (await page.locator('year-planner-card .day[title^="2027-01-26"] .ev').textContent()).includes("Ferien Berge"),
  "same day keeps the yellow family entry next to the appointment");
check((await ap("2027-02-04").textContent()).trim() === "Kurs"
  && (await ap("2027-02-05").textContent()).trim() === "Kurs" && (await ap("2027-02-06").count()) === 0, "all-day appointment over 3 days: 3–5 Feb, not 6 Feb");
check((await ap("2027-02-03").textContent()).trim() === "Kurs · 19:30 Elternabend", "3 Feb: all-day first, then timed");
check(await page.locator("year-planner-card .sw.appt").count() === 1, "pink legend entry 'Termine'");
const swW = await page.locator("year-planner-card .sw.appt").evaluate((el) => el.getBoundingClientRect().width);
check(swW < 20, `legend swatch is a small dot, not a stretched label (${Math.round(swW)}px)`);
const tip = await page.locator('year-planner-card .day[title^="2027-01-26"]').getAttribute("title");
check(tip.includes("♦ 10:00 Zahnarzt"), "hover text lists the appointment");
await page.locator("year-planner-card .months").evaluate((el) => { el.scrollLeft = 0; });
await page.screenshot({ path: `${out}/10-appointments.png` });

// 3. Click the day: read-only list in the editor; saving writes only to the family calendar
await page.locator('year-planner-card .day[title^="2027-01-27"] .txt').click();
await page.waitForSelector("year-planner-card .dialog");
check(await page.locator("year-planner-card .aplist").count() === 0, "day without appointment: no list in the editor");
await page.locator("year-planner-card .btn", { hasText: "Abbrechen" }).click();
await page.locator('year-planner-card .day[title^="2027-01-26"] .txt').click();
await page.waitForSelector("year-planner-card .dialog");
const list = await page.locator("year-planner-card .aplist").textContent();
check(/nur lesen/.test(list) && /10:00\s+Zahnarzt/.test(list) && /Praxis/.test(list), "editor shows the appointment read-only with time and place");
check(await page.locator("year-planner-card .tabs .chip", { hasText: "Zahnarzt" }).count() === 0, "appointment is not offered as an editable entry");
await page.screenshot({ path: `${out}/11-appointment-editor.png` });
await page.locator("year-planner-card .tabs .chip", { hasText: "+ Neu" }).click();
await page.locator("year-planner-card .dialog input.text").fill("Test Eintrag");
await page.locator("year-planner-card .btn.primary").click();
await page.waitForTimeout(300);
const writes = await page.evaluate(() => window.__calls.filter((c) => c.type && c.type !== "calendar/event/subscribe"));
check(writes.length === 1 && writes[0].type === "calendar/event/create" && writes[0].entity_id === "calendar.familie",
  `save writes only to calendar.familie (${writes.map((w) => `${w.type}→${w.entity_id}`).join(", ")})`);

// 3b. The legend entry is the reload button: update_entity, spinner, new appointment appears
if (await page.locator("year-planner-card .dialog").count()) await page.locator("year-planner-card .btn", { hasText: "Abbrechen" }).click();
check(await page.locator("year-planner-card button.aprl").getAttribute("title") === "Termine jetzt neu laden (sonst einmal am Tag)", "legend 'Termine' is a button with a reload hint");
check(await ap("2027-01-28").count() === 0, "before reload: nothing on 28 Jan");
await page.locator("year-planner-card button.aprl").click();
await page.waitForTimeout(100);
check(await page.locator("year-planner-card .rl.spin").count() === 1 && await page.locator("year-planner-card button.aprl").isDisabled(), "while reloading: ⟳ spins, button disabled");
await page.waitForTimeout(500);
const upd = await page.evaluate(() => window.__calls.filter((c) => c.service === "update_entity"));
check(upd.length === 1 && upd[0].domain === "homeassistant" && JSON.stringify(upd[0].data.entity_id) === '["calendar.termine"]', `calls homeassistant.update_entity for calendar.termine (${JSON.stringify(upd.map((u) => u.data))})`);
check((await ap("2027-01-28").textContent().catch(() => "")).trim() === "08:00 Neu eingeladen", "after reload: the new appointment appears by itself");
check((await page.locator("year-planner-card .legend .saved").textContent().catch(() => "")).trim() === "✓ neu geladen", "shows ✓ neu geladen");
await page.locator("year-planner-card .months").evaluate((el) => { el.scrollLeft = 0; });
await page.screenshot({ path: `${out}/12-reload.png`, clip: { x: 0, y: 0, width: 1500, height: 120 } });
await page.waitForTimeout(3200);
check(await page.locator("year-planner-card .legend .saved").count() === 0, "✓ note disappears after a few seconds");

// 4. A configured calendar that does not exist (yet): warning, rest still works
await page.evaluate(() => window.__mount({ appointments: ["calendar.termine", "calendar.fehlt"] }));
await page.waitForTimeout(400);
const warn = await page.locator("year-planner-card .warn").allTextContents();
check(warn.some((w) => w.includes("calendar.fehlt")), `warning names the missing calendar (${warn.join(" | ")})`);
check((await ap("2027-01-26").textContent()).trim() === "10:00 Zahnarzt", "existing appointment calendar still shown");
check(!(await subs()).includes("calendar.fehlt"), "missing calendar is not subscribed");
await page.locator("year-planner-card button.aprl").click();
await page.waitForTimeout(500);
const upd2 = await page.evaluate(() => window.__calls.filter((c) => c.service === "update_entity").map((c) => c.data.entity_id));
check(JSON.stringify(upd2) === '[["calendar.termine"]]', `reload skips the missing calendar (${JSON.stringify(upd2)})`);

// 5. Calendar appears later (set up while the page is open): subscribed then
await page.evaluate(() => {
  const card = document.querySelector("year-planner-card");
  card.hass = { ...window.__hass, states: { ...window.__hass.states, "calendar.fehlt": { state: "off", attributes: {} } } };
});
await page.waitForTimeout(400);
check((await subs()).includes("calendar.fehlt"), "calendar that appears later gets subscribed");
check(!(await page.locator("year-planner-card .warn").allTextContents()).some((w) => w.includes("calendar.fehlt")), "warning disappears");

console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no page errors");
await browser.close();
