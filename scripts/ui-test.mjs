// Headless UI test: renders the built card with a stand-in `hass` object
// (fake Local Calendar + fake input_text) and clicks through the main flows.
// Usage: node scripts/ui-test.mjs <output-dir>
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const out = resolve(process.argv[2] || "test-output");
mkdirSync(out, { recursive: true });
const bundle = resolve("dist/year-planner-card.js");

const fakeHass = () => {
  window.__calls = [];
  window.__events = [
    { uid: "e1", summary: "Hamburg", start: "2027-01-26", end: "2027-01-29", description: "[arbeit]" },
    { uid: "e2", summary: "Ski Ferien", start: "2027-02-13", end: "2027-02-21", description: "[urlaub]\nHotel" },
    { uid: "e3", summary: "Elternabend", start: "2027-02-16T19:30:00+01:00", end: "2027-02-16T21:00:00+01:00", description: "" },
    { uid: "e4", summary: "Müll", start: "2027-01-05", end: "2027-01-06", description: "", rrule: "FREQ=WEEKLY" },
  ];
  let listener = null;
  const push = () => listener && listener({ events: JSON.parse(JSON.stringify(window.__events)) });
  let uidN = 100;
  const settings = JSON.stringify({ v: 1, h: [[1, "DE", "NW"], [1, "CH", "ZH"], [1, "BR", "SP"]], x: 1 });
  const hass = {
    language: "de",
    locale: { language: "de" },
    states: {
      "calendar.familie": { state: "off", attributes: {} },
      "input_text.year_planner_settings": { state: settings, attributes: { max: 255 } },
    },
    connection: {
      subscribeMessage: async (cb, msg) => {
        window.__calls.push({ ...msg });
        listener = cb;
        setTimeout(push, 10);
        return () => { listener = null; };
      },
    },
    callWS: async (msg) => {
      window.__calls.push(JSON.parse(JSON.stringify(msg)));
      const ev = msg.event && { summary: msg.event.summary, start: msg.event.dtstart, end: msg.event.dtend, description: msg.event.description || "" };
      if (msg.type === "calendar/event/create") window.__events.push({ uid: `n${uidN++}`, ...ev });
      if (msg.type === "calendar/event/update") window.__events = window.__events.map((e) => (e.uid === msg.uid ? { uid: e.uid, ...ev } : e));
      if (msg.type === "calendar/event/delete") window.__events = window.__events.filter((e) => e.uid !== msg.uid);
      return null;
    },
    callService: async (domain, service, data) => {
      window.__calls.push({ domain, service, data });
      const card = document.querySelector("year-planner-card");
      const next = { ...card.hass, states: { ...card.hass.states } };
      next.states[data.entity_id] = { ...next.states[data.entity_id], state: data.value };
      card.hass = next;
    },
  };
  window.__mount = (view) => {
    localStorage.setItem("year-planner:view", String(view));
    const card = document.createElement("year-planner-card");
    card.setConfig({ calendar: "calendar.familie", settings_entity: "input_text.year_planner_settings" });
    card.hass = hass;
    document.body.appendChild(card);
  };
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1700, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
await page.clock.setFixedTime(new Date("2027-01-20T10:00:00"));
const pageHtml = "<!doctype html><html><head><style>body{margin:0;font-family:sans-serif;--divider-color:#ccc;--primary-color:#03a9f4;--secondary-text-color:#666;--primary-text-color:#111;--card-background-color:#fff}</style></head><body></body></html>";
await page.route("http://planner.test/**", (route) => (route.request().url().endsWith("/card.js")
  ? route.fulfill({ path: bundle, contentType: "text/javascript" })
  : route.fulfill({ body: pageHtml, contentType: "text/html" })));
await page.goto("http://planner.test/");
await page.evaluate(fakeHass);
await page.addScriptTag({ url: "http://planner.test/card.js", type: "module" });
await page.evaluate(() => window.__mount(6));
await page.waitForSelector("year-planner-card .day");
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/1-de-6months.png` });

const check = (cond, label) => console.log(`${cond ? "PASS" : "FAIL"} ${label}`);
const calls = () => page.evaluate(() => window.__calls);
const cell = (date) => page.locator(`year-planner-card .day[title^="${date}"] .txt`);

// Rendering checks
check(await page.locator('year-planner-card .day[title^="2027-01-01"]').getAttribute("title").then((t) => /DE CH BR Neujahr/.test(t)), "1 Jan shows 'DE CH BR Neujahr' (grouped)");
check(await page.locator('year-planner-card .day[title^="2027-01-02"]').getAttribute("title").then((t) => /CH Berchtoldstag/.test(t)), "2 Jan shows CH Berchtoldstag (unofficial)");
check((await page.locator('year-planner-card .day[title^="2027-03-01"] .wd').textContent()).trim() === "Mo", "1 Mar 2027 is a Monday");
check(await page.locator('year-planner-card .day[title^="2027-01-27"]').getAttribute("class").then((c) => c.includes("cat-work")), "Hamburg 27 Jan is blue (work)");
check(await page.locator('year-planner-card .day[title^="2027-02-20"]').getAttribute("class").then((c) => c.includes("cat-vacation")), "Ski Ferien 20 Feb is yellow (vacation)");
check(await page.locator('year-planner-card .day[title^="2027-02-21"]').getAttribute("class").then((c) => !c.includes("cat-vacation")), "21 Feb (end exclusive) not yellow");
check(await page.locator('year-planner-card .day[title^="2027-01-20"]').getAttribute("class").then((c) => c.includes("today")), "today outlined");
check((await page.locator('year-planner-card .day[title^="2027-02-01"] .wk').textContent()).trim() === "KW 5", "1 Feb 2027 = KW 5");

// 1. click an empty day, type, choose work, save
await cell("2027-02-03").click();
await page.waitForSelector("year-planner-card .dialog");
await page.locator("year-planner-card .dialog input.text").fill("Zahnarzt");
await page.locator("year-planner-card .dialog .cat.work").click();
await page.screenshot({ path: `${out}/2-editor.png` });
await page.locator("year-planner-card .dialog input.text").press("Enter");
await page.waitForTimeout(200);
let c = (await calls()).find((x) => x.type === "calendar/event/create");
check(c && c.event.dtstart === "2027-02-03" && c.event.dtend === "2027-02-04" && c.event.description === "[arbeit]" && c.event.summary === "Zahnarzt", "create single day work entry");

// 2. drag across 8–12 Mar, vacation
const a = await cell("2027-03-08").boundingBox();
const b = await cell("2027-03-12").boundingBox();
await page.mouse.move(a.x + 20, a.y + 5);
await page.mouse.down();
await page.mouse.move(b.x + 20, b.y + 5, { steps: 8 });
await page.mouse.up();
await page.waitForSelector("year-planner-card .dialog");
check(await page.locator('year-planner-card .dialog input[type="date"]').first().inputValue() === "2027-03-08", "drag: from = 8 Mar");
check(await page.locator('year-planner-card .dialog input[type="date"]').last().inputValue() === "2027-03-12", "drag: to = 12 Mar");
await page.locator("year-planner-card .dialog input.text").fill("Ferien Berge");
await page.locator("year-planner-card .dialog .cat.vacation").click();
await page.locator("year-planner-card .dialog .btn.primary").click();
await page.waitForTimeout(200);
c = (await calls()).filter((x) => x.type === "calendar/event/create").pop();
check(c && c.event.dtstart === "2027-03-08" && c.event.dtend === "2027-03-13" && c.event.description === "[urlaub]", "create 5-day vacation block");
check(await page.locator('year-planner-card .day[title^="2027-03-10"]').getAttribute("class").then((x) => x.includes("cat-vacation")), "new block shows yellow after push");

// 3. edit existing multi-day entry, keeping extra description text
await cell("2027-02-15").click();
await page.waitForSelector("year-planner-card .dialog");
check(await page.locator("year-planner-card .dialog input.text").inputValue() === "Ski Ferien", "editor opens existing entry");
await page.locator("year-planner-card .dialog input.text").fill("Skiferien Hotel");
await page.locator("year-planner-card .dialog .btn.primary").click();
await page.waitForTimeout(200);
c = (await calls()).find((x) => x.type === "calendar/event/update");
check(c && c.uid === "e2" && c.event.dtstart === "2027-02-13" && c.event.dtend === "2027-02-21" && c.event.description === "[urlaub]\nHotel", "update keeps dates + description");

// 4. recurring is read-only
await cell("2027-01-05").click();
await page.waitForSelector("year-planner-card .dialog");
check(await page.locator("year-planner-card .dialog .btn.primary").count() === 0, "recurring entry has no Save button");
await page.keyboard.press("Escape");

// 5. delete by clearing text
await cell("2027-02-03").click();
await page.waitForSelector("year-planner-card .dialog");
await page.locator("year-planner-card .dialog input.text").fill("");
await page.locator("year-planner-card .dialog .btn.primary").click();
await page.waitForTimeout(200);
c = (await calls()).find((x) => x.type === "calendar/event/delete");
check(c && c.uid.startsWith("n"), "clearing text deletes the entry");

// 6. English, 3 months, untick BR
await page.locator("year-planner-card select.langsel").selectOption("en");
await page.locator("year-planner-card .chip", { hasText: /^3$/ }).click();
await page.locator("year-planner-card .hrow input[type=checkbox]").nth(2).click();
await page.waitForTimeout(300);
c = (await calls()).filter((x) => x.service === "set_value").pop();
check(c && JSON.parse(c.data.value).h[2][0] === 0 && c.data.value.length < 255, `settings saved (${c?.data.value.length} chars): ${c?.data.value}`);
check(await page.locator('year-planner-card .day[title^="2027-01-01"]').getAttribute("title").then((t) => /DE CH New Year/.test(t) && !/BR/.test(t)), "BR unticked: holiday gone");
check(await page.evaluate(() => localStorage.getItem("year-planner:lang") === "en" && localStorage.getItem("year-planner:view") === "3"), "lang + view kept per device");
await page.screenshot({ path: `${out}/3-en-3months.png` });

// 6b. Language list: DE EN FR ES PT NL, complete texts, names in the chosen language
const langInfo = await page.evaluate(() => {
  const Card = customElements.get("year-planner-card");
  const keys = (o) => Object.keys(o).sort().join();
  const ref = keys(Card.texts.en);
  return {
    langs: Card.languages,
    options: [...document.querySelector("year-planner-card").shadowRoot.querySelectorAll("select.langsel option")].map((o) => o.textContent.trim()),
    incomplete: Card.languages.filter((l) => !Card.texts[l] || keys(Card.texts[l]) !== ref || Object.values(Card.texts[l]).some((v) => !v || (Array.isArray(v) && v.length !== 7))),
  };
});
check(langInfo.options.join(" ") === "DE EN FR ES PT NL", `language list: ${langInfo.options.join(" ")}`);
check(langInfo.incomplete.length === 0, `every language has every text${langInfo.incomplete.length ? ` (incomplete: ${langInfo.incomplete.join(", ")})` : ""}`);
const expect = {
  de: { today: "Heute", month: "Januar", country: "Deutschland", wd: "Fr" },
  en: { today: "Today", month: "January", country: "Germany", wd: "Fr" },
  fr: { today: "Aujourd'hui", month: "Janvier", country: "Allemagne", wd: "Ve" },
  es: { today: "Hoy", month: "Enero", country: "Alemania", wd: "Vi" },
  pt: { today: "Hoje", month: "Janeiro", country: "Alemanha", wd: "Sex" },
  nl: { today: "Vandaag", month: "Januari", country: "Duitsland", wd: "Vr" },
};
for (const [lang, e] of Object.entries(expect)) {
  await page.locator("year-planner-card select.langsel").selectOption(lang);
  await page.waitForTimeout(150);
  const got = await page.evaluate(() => {
    const root = document.querySelector("year-planner-card").shadowRoot;
    const firstMonth = [...root.querySelectorAll(".mhead")][0];
    const wdCells = [...root.querySelectorAll(".month")[0].querySelectorAll(".wd")];
    const de = [...root.querySelectorAll(".hrow select")][0].selectedOptions[0].textContent.trim();
    return {
      today: [...root.querySelectorAll(".chip")].find((b) => b.textContent.trim().length > 2 && !/^\d$/.test(b.textContent.trim()))?.textContent.trim(),
      month: getComputedStyle(firstMonth).textTransform === "capitalize" ? firstMonth.textContent.trim().replace(/^./, (c) => c.toUpperCase()) : firstMonth.textContent.trim(),
      country: de.replace(/^DE /, ""),
      wd1: wdCells[0].textContent.trim(),
      clipped: wdCells.filter((c) => c.scrollWidth > c.clientWidth + 1).length,
      stored: localStorage.getItem("year-planner:lang"),
    };
  });
  check(got.today === e.today && got.month.startsWith(e.month) && got.country === e.country && got.wd1 === e.wd && got.clipped === 0 && got.stored === lang,
    `${lang.toUpperCase()}: ${got.today} · ${got.month} · ${got.country} · 1 Jan = ${got.wd1}${got.clipped ? ` · ${got.clipped} weekdays clipped` : ""}`);
}
await page.locator("year-planner-card select.langsel").selectOption("pt");
await page.waitForTimeout(150);
await page.screenshot({ path: `${out}/3b-pt.png` });
const holPt = await page.locator('year-planner-card .day[title^="2027-01-01"]').getAttribute("title");
check(/Ano Novo/.test(holPt), `PT: holiday names in Portuguese (${holPt.split("\n")[1]})`);
await page.locator("year-planner-card select.langsel").selectOption("en");
await page.waitForTimeout(150);

// 7. narrow tablet-ish width
await page.setViewportSize({ width: 1024, height: 800 });
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/4-tablet.png` });

console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no page errors");
await browser.close();
