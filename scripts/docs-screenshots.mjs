// Screenshots for the documentation, made from the built card with made-up
// sample entries (no real data): docs/images/planner.png and editor.png.
// Usage: node scripts/docs-screenshots.mjs [bundle]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const out = resolve("docs/images");
const bundle = resolve(process.argv[2] || "dist/year-planner-card.js");
mkdirSync(out, { recursive: true });
const pageHtml = "<!doctype html><html><head><style>body{margin:0;padding:8px;font-family:Roboto,'Noto Sans',sans-serif;--divider-color:#3a3a3a;--primary-color:#03a9f4;--secondary-text-color:#a0a0a0;--primary-text-color:#e1e1e1;--card-background-color:#1c1c1c;background:#111;color:var(--primary-text-color)}</style></head><body></body></html>";

const sample = () => {
  // Weekly series, expanded the way Home Assistant sends them (one event per date, with rrule).
  const weekly = (uid, summary, firstDay, time, hours) => {
    const out = [];
    const d = new Date(`${firstDay}T12:00:00Z`);
    while (d < new Date("2027-05-01T00:00:00Z")) {
      const day = d.toISOString().slice(0, 10);
      const off = day < "2027-03-28" ? "+01:00" : "+02:00";
      const end = `${String(Number(time.slice(0, 2)) + hours).padStart(2, "0")}${time.slice(2)}`;
      out.push({ uid, summary, start: `${day}T${time}:00${off}`, end: `${day}T${end}:00${off}`, rrule: "FREQ=WEEKLY", recurrence_id: day.replaceAll("-", "") });
      d.setUTCDate(d.getUTCDate() + 7);
    }
    return out;
  };
  const data = {
    "calendar.family": [
      { uid: "f0", summary: "Training course", start: "2027-01-13", end: "2027-01-15", description: "[arbeit]" },
      { uid: "f1", summary: "Conference", start: "2027-01-26", end: "2027-01-29", description: "[arbeit]" },
      { uid: "f7", summary: "Business trip", start: "2027-02-08", end: "2027-02-11", description: "[arbeit]" },
      { uid: "f2", summary: "Ski holidays", start: "2027-02-13", end: "2027-02-21", description: "[urlaub]" },
      { uid: "f3", summary: "Grandma's birthday", start: "2027-03-04", end: "2027-03-05", description: "" },
      { uid: "f8", summary: "Customer visit", start: "2027-03-15", end: "2027-03-17", description: "[arbeit]" },
      { uid: "f4", summary: "Team workshop", start: "2027-03-23", end: "2027-03-25", description: "[arbeit]" },
      { uid: "f5", summary: "Easter with family", start: "2027-03-26", end: "2027-04-03", description: "[urlaub]" },
      { uid: "f6", summary: "Car service", start: "2027-04-14", end: "2027-04-15", description: "" },
      { uid: "f9", summary: "Trade fair", start: "2027-04-20", end: "2027-04-23", description: "[arbeit]" },
      { uid: "f10", summary: "Long weekend", start: "2027-04-29", end: "2027-05-03", description: "[urlaub]" },
      ...weekly("f-football", "Football training", "2027-01-06", "17:00", 2),
    ],
    "calendar.appointments": [
      { uid: "a1", summary: "Dentist", start: "2027-01-19T10:00:00+01:00", end: "2027-01-19T11:00:00+01:00", location: "Practice" },
      { uid: "a2", summary: "Parents' evening", start: "2027-02-03T19:30:00+01:00", end: "2027-02-03T21:00:00+01:00", location: "School" },
      { uid: "a4", summary: "Hairdresser", start: "2027-03-26T09:00:00+01:00", end: "2027-03-26T10:00:00+01:00" },
      ...weekly("a-swim", "Swimming", "2027-01-02", "10:00", 1),
    ],
  };
  localStorage.setItem("year-planner:view", "4");
  localStorage.setItem("year-planner:lang", "en");
  const card = document.createElement("year-planner-card");
  card.setConfig({ calendar: "calendar.family", settings_entity: "input_text.year_planner_settings", appointments: "calendar.appointments", font_size: 13 });
  card.hass = {
    language: "en",
    locale: { language: "en" },
    user: { is_admin: false },
    states: {
      "calendar.family": { state: "off", attributes: {} },
      "calendar.appointments": { state: "off", attributes: {} },
      "input_text.year_planner_settings": { state: JSON.stringify({ v: 1, h: [[1, "DE", "NW"], [1, "CH", "ZH"], [0, "BR", "SP"]], x: 1 }), attributes: { max: 255 } },
    },
    connection: { subscribeMessage: async (cb, msg) => { setTimeout(() => cb({ events: data[msg.entity_id] || [] }), 10); return () => {}; } },
    callWS: async () => null,
    callApi: async () => null,
    callService: async () => null,
  };
  document.body.appendChild(card);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.clock.setFixedTime(new Date("2027-01-12T10:00:00"));
await page.route("http://planner.test/**", (route) => (route.request().url().endsWith("/card.js")
  ? route.fulfill({ path: bundle, contentType: "text/javascript" })
  : route.fulfill({ body: pageHtml, contentType: "text/html" })));
await page.goto("http://planner.test/");
await page.addScriptTag({ url: "http://planner.test/card.js", type: "module" });
await page.evaluate(sample);
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/planner.png` });

await page.locator('year-planner-card .day[title^="2027-03-26"] .txt').click();
await page.waitForSelector("year-planner-card .dialog");
await page.waitForTimeout(200);
const box = await page.locator("year-planner-card .dialog").boundingBox();
await page.screenshot({ path: `${out}/editor.png`, clip: { x: box.x - 20, y: box.y - 20, width: box.width + 40, height: box.height + 40 } });

console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "docs/images/planner.png, docs/images/editor.png written");
await browser.close();
