// Test of the visual editor definition (getConfigForm) and the add-card stub.
// HA itself draws the form from the schema; this checks what the card gives HA:
// pickers for the right entity types, labels in DE and EN for every field,
// a clear message for a config the form cannot show, defaults for cleared fields.
// Usage: node scripts/ui-test-editor.mjs [bundle]
import { chromium } from "playwright";
import { resolve } from "node:path";

const bundle = resolve(process.argv[2] || "dist/year-planner-card.js");
const check = (cond, label) => { console.log(`${cond ? "PASS" : "FAIL"} ${label}`); return cond; };
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
await page.route("http://planner.test/**", (route) => (route.request().url().endsWith("/card.js")
  ? route.fulfill({ path: bundle, contentType: "text/javascript" })
  : route.fulfill({ body: "<!doctype html><html><body><home-assistant></home-assistant></body></html>", contentType: "text/html" })));
await page.goto("http://planner.test/");
await page.addScriptTag({ url: "http://planner.test/card.js", type: "module" });
await page.waitForFunction(() => customElements.get("year-planner-card"));

const r = await page.evaluate(() => {
  const Card = customElements.get("year-planner-card");
  const form = Card.getConfigForm();
  const leaves = [];
  const walk = (list) => list.forEach((s) => (s.schema ? walk(s.schema) : leaves.push(s)));
  walk(form.schema);
  const byName = Object.fromEntries(leaves.map((s) => [s.name, s]));
  const labels = (lang) => {
    document.querySelector("home-assistant").hass = { language: lang, locale: { language: lang } };
    const all = [...leaves, ...form.schema.filter((s) => s.type === "expandable")];
    return all.map((s) => ({ name: s.name, label: form.computeLabel(s), helper: form.computeHelper(s) }));
  };
  const throws = (cfg) => { try { form.assertConfig(cfg); return ""; } catch (e) { return e.message; } };
  return {
    leafNames: leaves.map((s) => s.name),
    calendar: byName.calendar, settings: byName.settings_entity, appointments: byName.appointments,
    expandables: form.schema.filter((s) => s.type === "expandable").map((s) => ({ name: s.name, flatten: s.flatten })),
    de: labels("de"), en: labels("en"),
    deMsg: (document.querySelector("home-assistant").hass = { language: "de" }, throws({ calendar: "calendar.a", appointments: "calendar.b" })),
    listOk: throws({ calendar: "calendar.a", appointments: ["calendar.b"] }),
    noneOk: throws({ calendar: "calendar.a" }),
    stubDe: Card.getStubConfig({ language: "de", locale: { language: "de" } }),
    stubEn: Card.getStubConfig({ language: "en", locale: { language: "en" } }),
  };
});

const expected = ["calendar", "settings_entity", "appointments", "vacation_color", "work_color", "appointment_color",
  "font_size", "bar_font_size", "row_height", "min_row_height", "month_width"];
check(JSON.stringify(r.leafNames) === JSON.stringify(expected), `form has all ${expected.length} options (${r.leafNames.join(", ")})`);
check(r.calendar.required && r.calendar.selector.entity.domain === "calendar" && !r.calendar.selector.entity.multiple, "family calendar: required, one calendar picker");
check(r.settings.selector.entity.domain === "input_text", "settings field: input_text picker");
check(r.appointments.selector.entity.domain === "calendar" && r.appointments.selector.entity.multiple === true, "appointments: picker for several calendars");
check(r.expandables.length === 2 && r.expandables.every((e) => e.flatten === true), "colours and layout are collapsible, options stay at the top level of the config");
for (const lang of ["de", "en"]) {
  const missing = r[lang].filter((x) => !x.label).map((x) => x.name);
  check(missing.length === 0, `${lang}: every field has a label${missing.length ? ` (missing: ${missing.join(", ")})` : ""}`);
  const noHelp = r[lang].filter((x) => !["colors", "layout"].includes(x.name) && !x.helper).map((x) => x.name);
  check(noHelp.length === 0, `${lang}: every field has a hint${noHelp.length ? ` (missing: ${noHelp.join(", ")})` : ""}`);
}
check(r.de.find((x) => x.name === "appointments").label === "Termin-Kalender (nur lesen)" && r.en.find((x) => x.name === "appointments").label === "Appointment calendars (read-only)", "labels follow the HA language");
check(/Liste/.test(r.deMsg), `single appointment calendar as text: clear message instead of a broken form ("${r.deMsg.slice(0, 50)}…")`);
check(r.listOk === "" && r.noneOk === "", "list or no appointments: form opens");
check(r.stubDe.calendar === "calendar.familie" && r.stubEn.calendar === "calendar.family" && r.stubEn.settings_entity === "input_text.year_planner_settings", "add-card stub: calendar.familie (de) / calendar.family (en)");

// Fields cleared in the form arrive empty: the card uses its defaults, no broken colours
const css = await page.evaluate(async () => {
  localStorage.setItem("year-planner:view", "3");
  const card = document.createElement("year-planner-card");
  card.setConfig({ calendar: "calendar.familie", vacation_color: "", work_color: null, font_size: undefined, appointment_color: "#ff0000" });
  card.hass = {
    language: "de", locale: { language: "de" }, user: { is_admin: false },
    states: { "calendar.familie": { state: "off", attributes: {} } },
    connection: { subscribeMessage: async (cb) => { setTimeout(() => cb({ events: [] }), 10); return () => {}; } },
    callWS: async () => null, callApi: async () => null, callService: async () => null,
  };
  document.body.appendChild(card);
  await card.updateComplete;
  const style = card.shadowRoot.querySelector("ha-card").getAttribute("style");
  return style;
});
check(css.includes("--yp-vacation:#ffe14d") && css.includes("--yp-work:#3aa7e6") && css.includes("--yp-font:12px"), "cleared fields fall back to the defaults");
check(css.includes("--yp-ap:#ff0000"), "a colour set in the form is used");

console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no page errors");
await browser.close();
