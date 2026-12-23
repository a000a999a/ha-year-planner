// Headless test of the one-time "Set up" button with a stand-in hass that has
// neither the calendar nor the settings field yet.
// Usage: node scripts/ui-test-setup.mjs <output-dir>
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const out = resolve(process.argv[2] || "test-output");
mkdirSync(out, { recursive: true });
const bundle = resolve("dist/year-planner-card.js");
const pageHtml = "<!doctype html><html><head><style>body{margin:0;font-family:sans-serif;--divider-color:#ccc;--primary-color:#03a9f4;--secondary-text-color:#666;--primary-text-color:#111;--card-background-color:#fff}</style></head><body></body></html>";

const harness = ({ isAdmin, calendarAbort }) => {
  window.__calls = [];
  const card = () => document.querySelector("year-planner-card");
  const setState = (id, state, attributes = {}) => {
    const h = card().hass;
    card().hass = { ...h, states: { ...h.states, [id]: { state, attributes } } };
  };
  const hass = {
    language: "de",
    locale: { language: "de" },
    user: { is_admin: isAdmin },
    states: {},
    connection: {
      subscribeMessage: async (cb, msg) => {
        window.__calls.push({ ...msg });
        setTimeout(() => cb({ events: [] }), 10);
        return () => {};
      },
    },
    callApi: async (method, path, data) => {
      window.__calls.push({ method, path, data });
      if (path === "config/config_entries/flow") return { type: "form", flow_id: "f1", step_id: "user" };
      if (calendarAbort) return { type: "abort", reason: "already_configured" };
      setTimeout(() => setState("calendar.familie", "off"), 300);
      return { type: "create_entry", result: { entry_id: "x" } };
    },
    callWS: async (msg) => {
      window.__calls.push(msg);
      if (msg.type === "input_text/create") {
        setTimeout(() => setState("input_text.year_planner_settings", "", { max: msg.max }), 300);
        return { id: "year_planner_settings", ...msg };
      }
      return null;
    },
    callService: async (domain, service, data) => {
      window.__calls.push({ domain, service, data });
      setState(data.entity_id, data.value, { max: 255 });
    },
  };
  localStorage.setItem("year-planner:view", "3");
  const el = document.createElement("year-planner-card");
  el.setConfig({ calendar: "calendar.familie", settings_entity: "input_text.year_planner_settings" });
  el.hass = hass;
  document.body.appendChild(el);
};

const check = (cond, label) => console.log(`${cond ? "PASS" : "FAIL"} ${label}`);
const browser = await chromium.launch();
const errors = [];

async function open(opts) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
  await page.clock.setFixedTime(new Date("2027-01-20T10:00:00"));
  await page.route("http://planner.test/**", (route) => (route.request().url().endsWith("/card.js")
    ? route.fulfill({ path: bundle, contentType: "text/javascript" })
    : route.fulfill({ body: pageHtml, contentType: "text/html" })));
  await page.goto("http://planner.test/");
  await page.addScriptTag({ url: "http://planner.test/card.js", type: "module" });
  await page.evaluate(harness, opts);
  await page.waitForSelector("year-planner-card .day");
  return page;
}

// Admin: setup creates both and writes the defaults
let page = await open({ isAdmin: true, calendarAbort: false });
check(await page.locator("year-planner-card .setup").isVisible(), "admin: setup box shown");
await page.screenshot({ path: `${out}/5-setup-needed.png` });
await page.locator("year-planner-card .setup .btn.primary").click();
await page.waitForSelector("year-planner-card .setup", { state: "detached", timeout: 8000 });
// The defaults are written just after the box disappears: wait for that call.
await page.waitForFunction(() => window.__calls.some((c) => c.service === "set_value"), null, { timeout: 5000 }).catch(() => {});
const calls = await page.evaluate(() => window.__calls);
const step = calls.find((c) => c.path === "config/config_entries/flow/f1");
check(calls.some((c) => c.path === "config/config_entries/flow" && c.data.handler === "local_calendar"), "starts local_calendar flow");
check(step && step.data.calendar_name === "Familie" && step.data.import === "create_empty", `flow step data: ${JSON.stringify(step?.data)}`);
const create = calls.find((c) => c.type === "input_text/create");
check(create && create.name === "Year planner settings" && create.max === 255 && !("initial" in create), `input_text/create: ${JSON.stringify(create)}`);
const setv = calls.find((c) => c.service === "set_value");
check(setv && JSON.parse(setv.data.value).h.length === 3, `defaults written: ${setv?.data.value}`);
check(calls.some((c) => c.type === "calendar/event/subscribe"), "subscribes to the calendar after setup");
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/6-setup-done.png` });
await page.close();

// Non-admin: no button, a hint instead
page = await open({ isAdmin: false, calendarAbort: false });
check(await page.locator("year-planner-card .setup .btn").count() === 0, "non-admin: no setup button");
check(/Admin/.test(await page.locator("year-planner-card .setup").textContent()), "non-admin: admin hint shown");
check(!(await page.evaluate(() => window.__calls)).some((c) => c.type === "calendar/event/subscribe"), "no subscribe while calendar missing");
await page.close();

// Calendar name already taken by another entity
page = await open({ isAdmin: true, calendarAbort: true });
await page.locator("year-planner-card .setup .btn.primary").click();
await page.waitForSelector("year-planner-card .setup-msg");
check(/existiert schon/.test(await page.locator("year-planner-card .setup-msg").textContent()), "abort already_configured: clear message");
await page.close();

console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no page errors");
await browser.close();
