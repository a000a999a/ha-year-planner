// Year Planner card for Home Assistant.
// Months side by side, one row per day. Typed entries are all-day events in
// one Local Calendar; the category (vacation / work / note) is a marker in the
// event description. Public holidays for up to 3 countries come from the
// bundled date-holidays library, so anyone can change them on the page.
// Optional "appointments": further calendars (e.g. an ICS link) shown
// read-only as small pink labels.

import { LitElement, html, css, nothing } from "lit";
import Holidays from "date-holidays";

const VERSION = "0.6.0";
const CARD_TAG = "year-planner-card";

// Marker written into the first line of the event description.
const MARKERS = { vacation: "[urlaub]", work: "[arbeit]", note: "[notiz]" };
const MARKER_RE = /^\s*\[(urlaub|arbeit|notiz|vacation|work|note)\]\s*\n?/i;
const MARKER_TO_CAT = {
  urlaub: "vacation", vacation: "vacation",
  arbeit: "work", work: "work",
  notiz: "note", note: "note",
};

const DEFAULT_HOLIDAYS = [
  { on: true, c: "DE", s: "NW" },
  { on: true, c: "CH", s: "ZH" },
  { on: true, c: "BR", s: "SP" },
];
const VIEW_CHOICES = [3, 4, 5, 6];
const LS_PREFIX = "year-planner:";

const T = {
  de: {
    weekdays: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
    week: "KW",
    vacation: "Urlaub", work: "Arbeit", note: "Notiz",
    months: "Monate", holidays: "Feiertage", extras: "+ inoffizielle Tage",
    country: "Land", state: "Region", national: "(ganzes Land)",
    from: "Von", to: "Bis", text: "Text",
    save: "Speichern", del: "Löschen", cancel: "Abbrechen", add: "+ Neu",
    today: "Heute",
    recurring: "Wiederholender Termin – bitte im HA-Kalender bearbeiten.",
    timed: "Termin mit Uhrzeit – nur Text und Farbe änderbar.",
    confirmDelete: "Ganzen Eintrag löschen",
    noCalendar: "Kalender nicht gefunden",
    noSettings: "Einstellungs-Feld nicht gefunden – Feiertage werden nur in diesem Browser gespeichert",
    failed: "Fehler",
    settingsTooLong: "Einstellungen zu lang für das Textfeld",
    textSize: "Schrift",
    width: "Breite",
    auto: "auto",
    saved: "✓ gespeichert",
    deviceOnly: "Gilt nur für dieses Gerät",
    widthHint: "Monatsbreite in Pixel, leer = automatisch",
    setupTitle: "Einrichtung nötig",
    setupCal: "Familienkalender (Local Calendar)",
    setupSettings: "Gemeinsame Einstellungen (Text-Helfer)",
    setupBtn: "Einrichten",
    setupBusy: "Wird eingerichtet …",
    setupAdminOnly: "Ein Admin muss die Karte einmal einrichten.",
    setupDone: "Eingerichtet.",
    createdAs: "Angelegt als {id} – bitte diesen Namen in der Karten-Konfiguration eintragen.",
    notInputText: "Das Einstellungs-Feld muss ein input_text sein",
    alreadyThere: "Ein Kalender mit diesem Namen existiert schon, aber unter einer anderen Entität. Bitte unter Einstellungen → Entitäten prüfen.",
    appointments: "Termine",
    apReadOnly: "Termine (nur lesen – im eigenen Kalender ändern)",
    noApCalendar: "Termin-Kalender nicht gefunden",
    apReload: "Termine jetzt neu laden (sonst einmal am Tag)",
    apReloaded: "✓ neu geladen",
  },
  en: {
    weekdays: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
    week: "Week",
    vacation: "Vacation", work: "Work", note: "Note",
    months: "Months", holidays: "Holidays", extras: "+ unofficial days",
    country: "Country", state: "Region", national: "(whole country)",
    from: "From", to: "To", text: "Text",
    save: "Save", del: "Delete", cancel: "Cancel", add: "+ New",
    today: "Today",
    recurring: "Recurring event – please edit it in the HA calendar.",
    timed: "Event with a time – only text and colour can be changed.",
    confirmDelete: "Delete the whole entry",
    noCalendar: "Calendar not found",
    noSettings: "Settings field not found – holidays are saved in this browser only",
    failed: "Error",
    settingsTooLong: "Settings too long for the text field",
    textSize: "Text",
    width: "Width",
    auto: "auto",
    saved: "✓ saved",
    deviceOnly: "This device only",
    widthHint: "Month width in pixels, empty = automatic",
    setupTitle: "Setup needed",
    setupCal: "Family calendar (Local Calendar)",
    setupSettings: "Shared settings (text helper)",
    setupBtn: "Set up",
    setupBusy: "Setting up …",
    setupAdminOnly: "An admin needs to set up this card once.",
    setupDone: "Set up.",
    createdAs: "Created as {id} – please put this name into the card configuration.",
    notInputText: "The settings field must be an input_text",
    alreadyThere: "A calendar with this name already exists under a different entity. Please check Settings → Entities.",
    appointments: "Appointments",
    apReadOnly: "Appointments (read-only – change them in their own calendar)",
    noApCalendar: "Appointment calendar not found",
    apReload: "Reload appointments now (otherwise once a day)",
    apReloaded: "✓ reloaded",
  },
  fr: {
    weekdays: ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"],
    week: "Sem.",
    vacation: "Vacances", work: "Travail", note: "Note",
    months: "Mois", holidays: "Jours fériés", extras: "+ jours non officiels",
    country: "Pays", state: "Région", national: "(tout le pays)",
    from: "Du", to: "Au", text: "Texte",
    save: "Enregistrer", del: "Supprimer", cancel: "Annuler", add: "+ Nouveau",
    today: "Aujourd'hui",
    recurring: "Événement récurrent – à modifier dans le calendrier HA.",
    timed: "Événement avec heure – seuls le texte et la couleur sont modifiables.",
    confirmDelete: "Supprimer toute l'entrée",
    noCalendar: "Calendrier introuvable",
    noSettings: "Champ des réglages introuvable – les jours fériés ne sont enregistrés que dans ce navigateur",
    failed: "Erreur",
    settingsTooLong: "Réglages trop longs pour le champ de texte",
    textSize: "Texte",
    width: "Largeur",
    auto: "auto",
    saved: "✓ enregistré",
    deviceOnly: "Uniquement sur cet appareil",
    widthHint: "Largeur d'un mois en pixels, vide = automatique",
    setupTitle: "Configuration nécessaire",
    setupCal: "Calendrier familial (Local Calendar)",
    setupSettings: "Réglages partagés (champ texte)",
    setupBtn: "Configurer",
    setupBusy: "Configuration en cours …",
    setupAdminOnly: "Un administrateur doit configurer cette carte une fois.",
    setupDone: "Configuré.",
    createdAs: "Créé sous {id} – veuillez indiquer ce nom dans la configuration de la carte.",
    notInputText: "Le champ des réglages doit être un input_text",
    alreadyThere: "Un calendrier portant ce nom existe déjà sous une autre entité. Vérifiez sous Paramètres → Entités.",
    appointments: "Rendez-vous",
    apReadOnly: "Rendez-vous (lecture seule – à modifier dans leur propre calendrier)",
    noApCalendar: "Calendrier des rendez-vous introuvable",
    apReload: "Recharger les rendez-vous maintenant (sinon une fois par jour)",
    apReloaded: "✓ rechargé",
  },
  es: {
    weekdays: ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"],
    week: "Sem.",
    vacation: "Vacaciones", work: "Trabajo", note: "Nota",
    months: "Meses", holidays: "Festivos", extras: "+ días no oficiales",
    country: "País", state: "Región", national: "(todo el país)",
    from: "Desde", to: "Hasta", text: "Texto",
    save: "Guardar", del: "Eliminar", cancel: "Cancelar", add: "+ Nuevo",
    today: "Hoy",
    recurring: "Evento periódico – edítalo en el calendario de HA.",
    timed: "Evento con hora – solo se pueden cambiar el texto y el color.",
    confirmDelete: "Eliminar toda la entrada",
    noCalendar: "Calendario no encontrado",
    noSettings: "Campo de ajustes no encontrado – los festivos solo se guardan en este navegador",
    failed: "Error",
    settingsTooLong: "Ajustes demasiado largos para el campo de texto",
    textSize: "Texto",
    width: "Ancho",
    auto: "auto",
    saved: "✓ guardado",
    deviceOnly: "Solo en este dispositivo",
    widthHint: "Ancho del mes en píxeles, vacío = automático",
    setupTitle: "Configuración necesaria",
    setupCal: "Calendario familiar (Local Calendar)",
    setupSettings: "Ajustes compartidos (campo de texto)",
    setupBtn: "Configurar",
    setupBusy: "Configurando …",
    setupAdminOnly: "Un administrador debe configurar esta tarjeta una vez.",
    setupDone: "Configurado.",
    createdAs: "Creado como {id} – indica este nombre en la configuración de la tarjeta.",
    notInputText: "El campo de ajustes debe ser un input_text",
    alreadyThere: "Ya existe un calendario con este nombre, pero con otra entidad. Revisa Ajustes → Entidades.",
    appointments: "Citas",
    apReadOnly: "Citas (solo lectura – cámbialas en su propio calendario)",
    noApCalendar: "Calendario de citas no encontrado",
    apReload: "Recargar las citas ahora (si no, una vez al día)",
    apReloaded: "✓ recargado",
  },
  // Portuguese with Brazilian wording (Salvar, Excluir, …)
  pt: {
    weekdays: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"],
    week: "Sem.",
    vacation: "Férias", work: "Trabalho", note: "Nota",
    months: "Meses", holidays: "Feriados", extras: "+ dias não oficiais",
    country: "País", state: "Região", national: "(país inteiro)",
    from: "De", to: "Até", text: "Texto",
    save: "Salvar", del: "Excluir", cancel: "Cancelar", add: "+ Novo",
    today: "Hoje",
    recurring: "Evento recorrente – edite no calendário do HA.",
    timed: "Evento com horário – só o texto e a cor podem ser alterados.",
    confirmDelete: "Excluir a entrada inteira",
    noCalendar: "Calendário não encontrado",
    noSettings: "Campo de configurações não encontrado – os feriados ficam salvos só neste navegador",
    failed: "Erro",
    settingsTooLong: "Configurações longas demais para o campo de texto",
    textSize: "Texto",
    width: "Largura",
    auto: "auto",
    saved: "✓ salvo",
    deviceOnly: "Só neste dispositivo",
    widthHint: "Largura do mês em pixels, vazio = automático",
    setupTitle: "Configuração necessária",
    setupCal: "Calendário da família (Local Calendar)",
    setupSettings: "Configurações compartilhadas (campo de texto)",
    setupBtn: "Configurar",
    setupBusy: "Configurando …",
    setupAdminOnly: "Um administrador precisa configurar este cartão uma vez.",
    setupDone: "Configurado.",
    createdAs: "Criado como {id} – coloque este nome na configuração do cartão.",
    notInputText: "O campo de configurações precisa ser um input_text",
    alreadyThere: "Já existe um calendário com este nome, mas com outra entidade. Verifique em Configurações → Entidades.",
    appointments: "Compromissos",
    apReadOnly: "Compromissos (só leitura – altere no próprio calendário)",
    noApCalendar: "Calendário de compromissos não encontrado",
    apReload: "Recarregar os compromissos agora (senão uma vez por dia)",
    apReloaded: "✓ recarregado",
  },
  nl: {
    weekdays: ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"],
    week: "Wk",
    vacation: "Vakantie", work: "Werk", note: "Notitie",
    months: "Maanden", holidays: "Feestdagen", extras: "+ onofficiële dagen",
    country: "Land", state: "Regio", national: "(heel het land)",
    from: "Van", to: "Tot", text: "Tekst",
    save: "Opslaan", del: "Verwijderen", cancel: "Annuleren", add: "+ Nieuw",
    today: "Vandaag",
    recurring: "Terugkerende afspraak – bewerk deze in de HA-agenda.",
    timed: "Afspraak met tijd – alleen tekst en kleur zijn te wijzigen.",
    confirmDelete: "Hele item verwijderen",
    noCalendar: "Agenda niet gevonden",
    noSettings: "Instellingenveld niet gevonden – feestdagen worden alleen in deze browser opgeslagen",
    failed: "Fout",
    settingsTooLong: "Instellingen te lang voor het tekstveld",
    textSize: "Tekst",
    width: "Breedte",
    auto: "auto",
    saved: "✓ opgeslagen",
    deviceOnly: "Alleen op dit apparaat",
    widthHint: "Maandbreedte in pixels, leeg = automatisch",
    setupTitle: "Instellen nodig",
    setupCal: "Gezinsagenda (Local Calendar)",
    setupSettings: "Gedeelde instellingen (tekstveld)",
    setupBtn: "Instellen",
    setupBusy: "Bezig met instellen …",
    setupAdminOnly: "Een beheerder moet deze kaart één keer instellen.",
    setupDone: "Ingesteld.",
    createdAs: "Aangemaakt als {id} – vul deze naam in bij de kaartconfiguratie.",
    notInputText: "Het instellingenveld moet een input_text zijn",
    alreadyThere: "Er bestaat al een agenda met deze naam, maar onder een andere entiteit. Controleer onder Instellingen → Entiteiten.",
    appointments: "Afspraken",
    apReadOnly: "Afspraken (alleen lezen – wijzig ze in hun eigen agenda)",
    noApCalendar: "Afsprakenagenda niet gevonden",
    apReload: "Afspraken nu opnieuw laden (anders één keer per dag)",
    apReloaded: "✓ opnieuw geladen",
  },
};
// Order of the language list on the card.
const LANGS = ["de", "en", "fr", "es", "pt", "nl"];

// ---------- date helpers (all dates are local "YYYY-MM-DD" strings) ----------

const pad = (n) => String(n).padStart(2, "0");
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const fromDate = (dt) => ymd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
const parseYmd = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s, n) => {
  const dt = parseYmd(s);
  dt.setDate(dt.getDate() + n);
  return fromDate(dt);
};
const daysInMonth = (y, m) => new Date(y, m, 0).getDate();
const weekdayIdx = (y, m, d) => (new Date(y, m - 1, d).getDay() + 6) % 7; // Mon = 0
const isoWeek = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  const dayNum = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - dayNum + 3); // Thursday of this week
  const firstThursday = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const diff = (t - firstThursday) / 86400000;
  return 1 + Math.round((diff - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
};
const isDateOnly = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);

// The calendar API gives either "2027-01-25" / "2027-01-25T10:00:00+01:00"
// (websocket) or {date: ...} / {dateTime: ...} (REST). Accept both.
const rawTime = (v) => (v && typeof v === "object" ? v.date || v.dateTime : v);

function normalizeEvent(ev) {
  const start = rawTime(ev.start);
  const end = rawTime(ev.end);
  if (!start || !end) return null;
  const allDay = isDateOnly(start);
  let first;
  let last;
  let timeLabel = "";
  if (allDay) {
    first = start;
    last = addDays(end, -1);
    if (last < first) last = first;
  } else {
    const s = new Date(start);
    const e = new Date(end);
    first = fromDate(s);
    last = fromDate(new Date(Math.max(s.getTime(), e.getTime() - 1)));
    timeLabel = `${pad(s.getHours())}:${pad(s.getMinutes())}`;
  }
  const desc = ev.description || "";
  const m = desc.match(MARKER_RE);
  const cat = m ? MARKER_TO_CAT[m[1].toLowerCase()] : "note";
  return {
    uid: ev.uid,
    recurrenceId: ev.recurrence_id || null,
    recurring: Boolean(ev.rrule || ev.recurrence_id),
    summary: ev.summary || "",
    description: desc,
    location: ev.location || "",
    rawStart: start,
    rawEnd: end,
    allDay,
    first,
    last,
    timeLabel,
    cat,
  };
}

// date -> events on that day (multi-day events on every day), all-day first, then by start.
function spreadByDay(events) {
  const map = new Map();
  for (const ev of events) {
    let d = ev.first;
    let guard = 0;
    while (d <= ev.last && guard < 800) {
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(ev);
      d = addDays(d, 1);
      guard += 1;
    }
  }
  for (const list of map.values()) {
    list.sort((a, b) => (a.allDay === b.allDay ? a.rawStart.localeCompare(b.rawStart) : a.allDay ? -1 : 1));
  }
  return map;
}

const evLabel = (e) => (e.timeLabel ? `${e.timeLabel} ${e.summary}` : e.summary);

// "calendar.familie" -> "Familie", "input_text.year_planner_settings" -> "Year planner settings".
// HA turns these names back into the same object ids when it creates the entities.
function nameFromEntityId(entityId) {
  const words = entityId.split(".").pop().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function settingsValue(s) {
  return JSON.stringify({ v: 1, h: s.rows.map((r) => [r.on ? 1 : 0, r.c, r.s]), x: s.extras ? 1 : 0 });
}

function withMarker(description, cat) {
  const rest = (description || "").replace(MARKER_RE, "");
  return rest ? `${MARKERS[cat]}\n${rest}` : MARKERS[cat];
}

// ---------- holidays ----------

const holidayCache = new Map();
function holidaysFor(country, state, year, lang, extras) {
  const key = `${country}|${state}|${year}|${lang}|${extras}`;
  if (holidayCache.has(key)) return holidayCache.get(key);
  let out = [];
  try {
    const hd = state
      ? new Holidays(country, state, { languages: [lang] })
      : new Holidays(country, { languages: [lang] });
    const wanted = extras ? ["public", "bank", "optional"] : ["public"];
    out = (hd.getHolidays(year, lang) || [])
      .filter((h) => wanted.includes(h.type))
      .map((h) => ({ date: h.date.slice(0, 10), name: h.name, official: h.type === "public" }));
  } catch (err) {
    console.warn("year-planner: holidays failed for", country, state, err);
  }
  holidayCache.set(key, out);
  return out;
}

// Country names from the browser (complete in every language); the holiday
// library's own names only as a fallback (it leaves many in the local language).
let countryListCache = {};
function countryList(lang) {
  if (!countryListCache[lang]) {
    const hd = new Holidays();
    const own = hd.getCountries(lang) || {};
    let display = null;
    try {
      display = new Intl.DisplayNames([lang], { type: "region" });
    } catch (_e) {
      // older browser: keep the library's names
    }
    const named = Object.keys(hd.getCountries("en") || own).map((code) => {
      let name = "";
      try {
        name = display?.of(code) || "";
      } catch (_e) {
        name = "";
      }
      return [code, name && name !== code ? name : own[code] || code];
    });
    countryListCache[lang] = named.sort((a, b) => a[1].localeCompare(b[1], lang));
  }
  return countryListCache[lang];
}
function stateList(country, lang) {
  if (!country) return [];
  const names = new Holidays().getStates(country, lang) || {};
  return Object.entries(names).sort((a, b) => a[1].localeCompare(b[1], lang));
}

// ---------- visual editor (HA renders this schema as a form) ----------

const px = (min, max, step = 1) => ({ number: { min, max, step, mode: "box", unit_of_measurement: "px" } });

const EDITOR_SCHEMA = [
  { name: "calendar", required: true, selector: { entity: { domain: "calendar" } } },
  { name: "settings_entity", selector: { entity: { domain: "input_text" } } },
  { name: "appointments", selector: { entity: { domain: "calendar", multiple: true } } },
  {
    name: "colors", type: "expandable", flatten: true,
    schema: [
      { name: "vacation_color", selector: { text: {} } },
      { name: "work_color", selector: { text: {} } },
      { name: "appointment_color", selector: { text: {} } },
    ],
  },
  {
    name: "layout", type: "expandable", flatten: true,
    schema: [
      { type: "grid", name: "", schema: [
        { name: "font_size", selector: px(9, 28) },
        { name: "bar_font_size", selector: px(10, 32) },
        { name: "row_height", selector: px(0, 120) },
        { name: "min_row_height", selector: px(0, 60) },
        { name: "month_width", selector: px(0, 2000, 10) },
      ] },
    ],
  },
];

const EDITOR_TEXT = {
  de: {
    calendar: ["Familienkalender (Local Calendar)", "Fehlt er noch, legt ihn der Knopf „Einrichten“ auf der Karte an."],
    settings_entity: ["Gemeinsame Einstellungen (Text-Helfer)", "Speichert die Feiertage für alle. Ohne: jeder Browser speichert sie selbst."],
    appointments: ["Termin-Kalender (nur lesen)", "Werden als rosa Markierungen gezeigt, z. B. ein Remote Calendar aus einem ICS-Link.",
      "„appointments“ muss für den visuellen Editor eine Liste sein. Zeile im Code-Editor löschen und den Kalender danach hier auswählen, oder als Liste schreiben (- calendar.…)."],
    colors: ["Farben"],
    vacation_color: ["Farbe Urlaub", "z. B. #ffe14d"],
    work_color: ["Farbe Arbeit", "z. B. #3aa7e6"],
    appointment_color: ["Farbe Termine", "z. B. #f6c6da"],
    layout: ["Größe und Layout"],
    font_size: ["Textgröße Raster", "Standard 12; jedes Gerät kann es mit A− / A+ ändern"],
    bar_font_size: ["Textgröße Leisten", "Standard 18"],
    row_height: ["Zeilenhöhe", "0 = bis zum unteren Fensterrand strecken"],
    min_row_height: ["Minimale Zeilenhöhe", "0 = 1,5 × Textgröße"],
    month_width: ["Monatsbreite", "0 = 3–6 Monate in die Breite einpassen"],
  },
  en: {
    calendar: ["Family calendar (Local Calendar)", "If it does not exist yet, the card's Set up button creates it."],
    settings_entity: ["Shared settings (text helper)", "Stores the holidays for everyone. Without it, each browser keeps its own."],
    appointments: ["Appointment calendars (read-only)", "Shown as pink labels, e.g. a Remote Calendar from an ICS link.",
      "For the visual editor, 'appointments' must be a list. Delete the line in the code editor and pick the calendar here, or write it as a list (- calendar.…)."],
    colors: ["Colours"],
    vacation_color: ["Vacation colour", "e.g. #ffe14d"],
    work_color: ["Work colour", "e.g. #3aa7e6"],
    appointment_color: ["Appointment colour", "e.g. #f6c6da"],
    layout: ["Size and layout"],
    font_size: ["Grid text size", "Default 12; each device can change it with A− / A+"],
    bar_font_size: ["Bar text size", "Default 18"],
    row_height: ["Row height", "0 = stretch to the bottom of the window"],
    min_row_height: ["Minimum row height", "0 = 1.5 × text size"],
    month_width: ["Month width", "0 = fit 3–6 months into the width"],
  },
};

// The editor's labels follow the HA user's language (no hass is passed to them).
function editorText(name, kind) {
  const hass = document.querySelector("home-assistant")?.hass;
  const lang = (hass?.locale?.language || hass?.language || navigator.language || "en").startsWith("de") ? "de" : "en";
  const entry = EDITOR_TEXT[lang][name];
  if (!entry) return undefined;
  return entry[{ label: 0, helper: 1, notList: 2 }[kind]];
}

// ---------- the card ----------

class YearPlannerCard extends LitElement {
  static properties = {
    hass: { attribute: false },
    _config: { state: true },
    _year: { state: true },
    _events: { state: true },
    _lang: { state: true },
    _view: { state: true },
    _editor: { state: true },
    _drag: { state: true },
    _error: { state: true },
    _localSettings: { state: true },
    _setup: { state: true },
    _font: { state: true },
    _mw: { state: true },
    _autoRow: { state: true },
    _saved: { state: true },
    _apEvents: { state: true },
    _apReload: { state: true },
  };

  constructor() {
    super();
    this._year = new Date().getFullYear();
    this._events = [];
    this._editor = null;
    this._drag = null;
    this._error = "";
    this._unsub = null;
    this._subKey = "";
    this._scrollPending = true;
    this._lang = localStorage.getItem(`${LS_PREFIX}lang`) || "";
    this._view = Number(localStorage.getItem(`${LS_PREFIX}view`)) || 3;
    this._localSettings = null;
    this._setup = null;
    this._font = Number(localStorage.getItem(`${LS_PREFIX}font`)) || 0; // 0 = config default
    this._mw = localStorage.getItem(`${LS_PREFIX}month-width`); // null = config default, "" = auto
    this._autoRow = 0;
    this._saved = false;
    this._apEvents = {}; // entity id -> normalized events
    this._apSubs = new Map(); // entity id -> { key, unsub }
    this._onKey = this._onKey.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onResize = () => this._fitHeight();
  }

  // Config when the card is added from "+ Add card": the Set up button then
  // creates the calendar ("Familie" or "Family", after the HA language).
  static getStubConfig(hass) {
    const de = (hass?.locale?.language || hass?.language || "").startsWith("de");
    return { calendar: de ? "calendar.familie" : "calendar.family", settings_entity: "input_text.year_planner_settings" };
  }

  // Visual editor: HA renders this schema as a form (no YAML needed).
  static getConfigForm() {
    return {
      schema: EDITOR_SCHEMA,
      computeLabel: (s) => editorText(s.name, "label"),
      computeHelper: (s) => editorText(s.name, "helper"),
      assertConfig: (config) => {
        if (config.appointments !== undefined && !Array.isArray(config.appointments)) {
          throw new Error(editorText("appointments", "notList"));
        }
      },
    };
  }

  setConfig(config) {
    if (!config || !config.calendar) throw new Error("year-planner-card: 'calendar' is required");
    // A field cleared in the visual editor may arrive empty: use the default then.
    const given = Object.fromEntries(Object.entries(config).filter(([, v]) => v !== undefined && v !== null && v !== ""));
    this._config = {
      row_height: "auto", // "auto" = fill the window down to its bottom edge, or a number of pixels
      font_size: 12, // default text size in px; each device can change it with A− / A+
      bar_font_size: 18, // text size of the two bars above the grid, in px
      month_width: 0, // default month width in px; 0 = fit 3/4/5/6 months
      min_row_height: 0, // 0 = 1.5 × text size
      vacation_color: "#ffe14d",
      work_color: "#3aa7e6",
      appointments: [], // extra calendar entity ids, shown read-only (string or list)
      appointment_color: "#f6c6da", // subtle pink
      ...given,
    };
  }

  get _apIds() {
    const a = this._config?.appointments;
    return (Array.isArray(a) ? a : a ? [a] : []).filter((id) => typeof id === "string" && id.startsWith("calendar."));
  }

  getCardSize() {
    return 14;
  }

  getGridOptions() {
    return { columns: "full", min_columns: 12, rows: "auto" };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("keydown", this._onKey);
    window.addEventListener("pointerup", this._onPointerUp);
    window.addEventListener("resize", this._onResize);
    // Coming back to the dashboard always starts again at the current month.
    if (this.hasUpdated) {
      this._year = new Date().getFullYear();
      this._scrollPending = true;
    }
    this._ensureSubscription();
    this._ensureApSubscriptions();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this._onKey);
    window.removeEventListener("pointerup", this._onPointerUp);
    window.removeEventListener("resize", this._onResize);
    this._dropSubscription();
    this._dropApSubscriptions();
    this._ro?.disconnect();
    this._ro = null;
    this._roTarget = null;
  }

  // Re-render on hass changes only when our own entities changed.
  shouldUpdate(changed) {
    if (changed.size === 1 && changed.has("hass")) {
      const old = changed.get("hass");
      if (!old) return true;
      // Appointment calendars only matter when they appear or disappear (setup);
      // their events arrive through the subscription.
      const appeared = this._apIds.some((id) => !old.states[id] !== !this.hass.states[id]);
      const ids = [this._config?.calendar, this._config?.settings_entity];
      return appeared || ids.some((id) => id && old.states[id] !== this.hass.states[id]) || old.language !== this.hass.language;
    }
    return true;
  }

  updated(changed) {
    if (changed.has("hass") || changed.has("_year") || changed.has("_config")) {
      this._ensureSubscription();
      this._ensureApSubscriptions();
    }
    this._watchSize();
    const widthChanged = changed.has("_view") || changed.has("_mw");
    if (this._scrollPending || widthChanged) this._scrollToStart(widthChanged);
    // Anything above the grid may have changed height (setup box, wrapped bars, text size).
    cancelAnimationFrame(this._fitRaf);
    this._fitRaf = requestAnimationFrame(() => this._fitHeight());
  }

  // ---------- sizes ----------

  get fontSize() {
    return this._font || Number(this._config?.font_size) || 12;
  }

  // Month width in px, or 0 for "fit N months into the card".
  get monthWidth() {
    if (this._mw !== null && this._mw !== undefined) return Number(this._mw) || 0;
    return Number(this._config?.month_width) || 0;
  }

  get rowHeight() {
    const fixed = Number(this._config?.row_height);
    if (fixed > 0) return fixed;
    return Math.max(this._minRow, this._autoRow || 0);
  }

  get _minRow() {
    return Number(this._config?.min_row_height) || Math.ceil(this.fontSize * 1.5);
  }

  // Stretch the rows so the 31 days end at the bottom of the window.
  _fitHeight() {
    if (Number(this._config?.row_height) > 0) return;
    const months = this.renderRoot?.querySelector(".months");
    if (!months || !months.clientWidth) return;
    const top = months.getBoundingClientRect().top;
    const scrollbar = months.offsetHeight - months.clientHeight;
    const bottomGap = 16; // card padding + a little air
    const avail = window.innerHeight - top - scrollbar - bottomGap;
    const h = Math.min(120, Math.floor(avail / 32)); // month header + 31 days
    if (h > 0 && h !== this._autoRow) this._autoRow = h;
  }

  _colWidth() {
    const col = this.renderRoot?.querySelector(".month");
    return col ? col.getBoundingClientRect().width : 0;
  }

  _setFont(delta) {
    const next = Math.min(28, Math.max(9, this.fontSize + delta));
    this._font = next;
    localStorage.setItem(`${LS_PREFIX}font`, String(next));
  }

  _setMonthWidth(value) {
    const n = Math.round(Number(value));
    const v = n >= 80 ? String(Math.min(2000, n)) : "";
    this._mw = v;
    localStorage.setItem(`${LS_PREFIX}month-width`, v);
  }

  // The card often renders before it has a width (dashboard still laying out,
  // view hidden). Watch the month strip and do the pending scroll once it has
  // one; keep the first visible month when the width changes later.
  _watchSize() {
    const scroller = this.renderRoot?.querySelector(".months");
    if (!scroller || this._roTarget === scroller) return;
    this._ro?.disconnect();
    this._roTarget = scroller;
    this._ro = new ResizeObserver(() => {
      const w = scroller.clientWidth;
      if (!w) return;
      if (this._scrollPending) this._scrollToStart(false);
      else if (this._lastWidth && this._lastWidth !== w) scroller.scrollLeft = (this._firstIdx || 0) * this._colWidth();
      this._lastWidth = w;
      this._fitHeight();
    });
    this._ro.observe(scroller);
  }

  // ---------- language / settings ----------

  get lang() {
    if (LANGS.includes(this._lang)) return this._lang;
    // Not chosen on this device yet: follow HA's language (pt-BR -> pt), else English.
    const sys = (this.hass?.locale?.language || this.hass?.language || "de").slice(0, 2).toLowerCase();
    return LANGS.includes(sys) ? sys : "en";
  }

  get t() {
    return T[this.lang] || T.en;
  }

  get settings() {
    if (this._localSettings) return this._localSettings;
    const id = this._config?.settings_entity;
    const st = id && this.hass?.states[id];
    let raw = st?.state;
    if (!st) raw = localStorage.getItem(`${LS_PREFIX}settings`);
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.h)) {
        const rows = parsed.h.slice(0, 3).map(([on, c, s]) => ({ on: Boolean(on), c: c || "", s: s || "" }));
        while (rows.length < 3) rows.push({ on: false, c: "", s: "" });
        return { rows, extras: parsed.x === undefined ? true : Boolean(parsed.x) };
      }
    } catch (_e) {
      // empty or not JSON yet: fall through to defaults
    }
    return { rows: DEFAULT_HOLIDAYS.map((r) => ({ ...r })), extras: true };
  }

  async _saveSettings(next) {
    this._localSettings = next; // optimistic, until HA reports the new state
    const value = settingsValue(next);
    const id = this._config?.settings_entity;
    if (!id || !this.hass?.states[id]) {
      localStorage.setItem(`${LS_PREFIX}settings`, value);
      return;
    }
    const max = Number(this.hass.states[id].attributes?.max) || 255;
    if (value.length > max) {
      this._showError(this.t.settingsTooLong);
      return;
    }
    try {
      await this.hass.callService("input_text", "set_value", { entity_id: id, value });
      this._saved = true;
      clearTimeout(this._savedTimer);
      this._savedTimer = setTimeout(() => { this._saved = false; }, 2500);
    } catch (err) {
      this._showError(`${this.t.failed}: ${err?.message || err}`);
    } finally {
      // HA state now carries the value; drop the optimistic copy.
      setTimeout(() => { this._localSettings = null; }, 1500);
    }
  }

  _setRow(i, patch) {
    const s = this.settings;
    const rows = s.rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r));
    this._saveSettings({ ...s, rows });
  }

  _setLang(lang) {
    this._lang = lang;
    localStorage.setItem(`${LS_PREFIX}lang`, lang);
  }

  _setView(n) {
    this._view = n;
    localStorage.setItem(`${LS_PREFIX}view`, String(n));
    // Choosing a month count switches a fixed width back to "fit".
    if (this.monthWidth) this._setMonthWidth("");
  }

  // ---------- events subscription ----------

  get _rangeStart() {
    return new Date(this._year, 0, 1);
  }

  get _rangeEnd() {
    return new Date(this._year + 2, 0, 1); // Jan of this year .. Dec of next year
  }

  async _ensureSubscription() {
    if (!this.hass || !this._config || !this.isConnected) return;
    if (!this.hass.states[this._config.calendar]) return; // not set up yet
    const key = `${this._config.calendar}|${this._year}`;
    if (this._subKey === key) return;
    this._dropSubscription();
    this._subKey = key;
    this._events = [];
    try {
      const unsub = await this.hass.connection.subscribeMessage(
        (msg) => {
          if (this._subKey !== key) return;
          if (msg.events === null) {
            this._showError(`${this.t.failed}: ${this._config.calendar}`);
            return;
          }
          this._events = (msg.events || []).map(normalizeEvent).filter(Boolean);
        },
        {
          type: "calendar/event/subscribe",
          entity_id: this._config.calendar,
          start: this._rangeStart.toISOString(),
          end: this._rangeEnd.toISOString(),
        },
      );
      if (this._subKey === key) this._unsub = unsub;
      else unsub();
    } catch (err) {
      this._subKey = "";
      this._showError(`${this.t.noCalendar}: ${this._config.calendar} (${err?.message || err?.code || err})`);
    }
  }

  _dropSubscription() {
    if (this._unsub) {
      try {
        this._unsub();
      } catch (_e) {
        // connection already gone
      }
    }
    this._unsub = null;
    this._subKey = "";
  }

  _resubscribe() {
    this._dropSubscription();
    this._ensureSubscription();
  }

  // Read-only appointment calendars (e.g. a Remote Calendar from an ICS link).
  // Each one has its own subscription; a missing entity is shown as a warning.
  async _ensureApSubscriptions() {
    if (!this.hass || !this._config || !this.isConnected) return;
    const ids = this._apIds;
    for (const [id, sub] of this._apSubs) {
      if (!ids.includes(id)) this._dropApSubscription(id, sub);
    }
    for (const id of ids) {
      if (!this.hass.states[id]) continue;
      const key = `${id}|${this._year}`;
      if (this._apSubs.get(id)?.key === key) continue;
      const old = this._apSubs.get(id);
      if (old) this._dropApSubscription(id, old);
      const sub = { key, unsub: null };
      this._apSubs.set(id, sub);
      try {
        const unsub = await this.hass.connection.subscribeMessage(
          (msg) => {
            if (this._apSubs.get(id) !== sub || msg.events === null) return;
            const events = (msg.events || []).map(normalizeEvent).filter(Boolean);
            this._apEvents = { ...this._apEvents, [id]: events };
          },
          {
            type: "calendar/event/subscribe",
            entity_id: id,
            start: this._rangeStart.toISOString(),
            end: this._rangeEnd.toISOString(),
          },
        );
        if (this._apSubs.get(id) === sub) sub.unsub = unsub;
        else unsub();
      } catch (err) {
        if (this._apSubs.get(id) === sub) this._apSubs.delete(id);
        console.warn("year-planner: appointment calendar failed", id, err);
      }
    }
  }

  _dropApSubscription(id, sub) {
    try {
      sub.unsub?.();
    } catch (_e) {
      // connection already gone
    }
    this._apSubs.delete(id);
    const { [id]: _gone, ...rest } = this._apEvents;
    this._apEvents = rest;
  }

  _dropApSubscriptions() {
    for (const [id, sub] of [...this._apSubs]) this._dropApSubscription(id, sub);
  }

  // "Update entity" (allowed for every user, unlike reloading the integration):
  // a Remote Calendar fetches its ICS link again; the new events then arrive
  // through the subscription by themselves.
  async _reloadAppointments() {
    const ids = this._apIds.filter((id) => this.hass.states[id]);
    if (!ids.length || this._apReload === "busy") return;
    this._apReload = "busy";
    clearTimeout(this._apReloadTimer);
    try {
      await this.hass.callService("homeassistant", "update_entity", { entity_id: ids });
      this._apReload = "done";
      this._apReloadTimer = setTimeout(() => { this._apReload = ""; }, 3000);
    } catch (err) {
      this._apReload = "";
      this._showError(`${this.t.failed}: ${err?.message || err?.code || err}`);
    }
  }

  // ---------- data maps for rendering ----------

  _apByDay() {
    const all = this._apIds.flatMap((id) => this._apEvents[id] || []);
    return spreadByDay(all);
  }

  _eventsByDay() {
    return spreadByDay(this._events);
  }

  _holidaysByDay() {
    const { rows, extras } = this.settings;
    const byDay = new Map(); // date -> Map(name -> {codes, official})
    for (const row of rows) {
      if (!row.on || !row.c) continue;
      for (const year of [this._year, this._year + 1]) {
        for (const h of holidaysFor(row.c, row.s, year, this.lang, extras)) {
          if (!byDay.has(h.date)) byDay.set(h.date, new Map());
          const names = byDay.get(h.date);
          if (!names.has(h.name)) names.set(h.name, { codes: [], official: false });
          const entry = names.get(h.name);
          if (!entry.codes.includes(row.c)) entry.codes.push(row.c);
          entry.official = entry.official || h.official;
        }
      }
    }
    const out = new Map();
    for (const [date, names] of byDay) {
      const items = [...names.entries()].map(([name, v]) => ({ label: `${v.codes.join(" ")} ${name}`, official: v.official }));
      items.sort((a, b) => Number(b.official) - Number(a.official));
      out.set(date, items);
    }
    return out;
  }

  // ---------- scrolling ----------

  // Jump to the current month (or January) after a year change, and keep the
  // first visible month when the number of months per view changes.
  _scrollToStart(viewChanged) {
    const scroller = this.renderRoot?.querySelector(".months");
    if (!scroller || !scroller.clientWidth) return;
    const col = this._colWidth();
    if (!col) return;
    if (this._scrollPending) {
      const now = new Date();
      this._firstIdx = now.getFullYear() === this._year ? now.getMonth() : 0;
      scroller.scrollLeft = this._firstIdx * col;
      this._scrollPending = false;
    } else if (viewChanged) {
      scroller.scrollLeft = (this._firstIdx || 0) * col;
    }
  }

  _onScroll(e) {
    const scroller = e.currentTarget;
    const col = this._colWidth();
    if (col) this._firstIdx = Math.round(scroller.scrollLeft / col);
  }

  _scrollMonths(n) {
    const scroller = this.renderRoot.querySelector(".months");
    scroller.scrollBy({ left: this._colWidth() * n, behavior: "smooth" });
  }

  _changeYear(delta) {
    this._year += delta;
    this._scrollPending = true;
  }

  _goToday() {
    const y = new Date().getFullYear();
    if (y !== this._year) this._year = y;
    this._scrollPending = true;
    this.requestUpdate();
  }

  // ---------- selecting days ----------

  _onCellDown(e, date) {
    if (e.button !== undefined && e.button !== 0) return;
    this._drag = { from: date, to: date, pointerId: e.pointerId };
  }

  _onCellEnter(date) {
    if (this._drag) this._drag = { ...this._drag, to: date };
  }

  _onPointerUp() {
    if (!this._drag) return;
    const { from, to } = this._drag;
    this._drag = null;
    const a = from < to ? from : to;
    const b = from < to ? to : from;
    this._openEditor(a, b);
  }

  _cancelDrag() {
    this._drag = null;
  }

  _inDrag(date) {
    if (!this._drag) return false;
    const { from, to } = this._drag;
    const a = from < to ? from : to;
    const b = from < to ? to : from;
    return date >= a && date <= b;
  }

  // ---------- editor ----------

  _openEditor(from, to) {
    const dayEvents = from === to ? this._eventsByDay().get(from) || [] : [];
    const existing = dayEvents[0] || null;
    const dayAps = from === to ? this._apByDay().get(from) || [] : [];
    this._editor = { ...this._editorState(existing, from, to, dayEvents), dayAps };
  }

  _editorState(ev, from, to, dayEvents) {
    if (ev) {
      return {
        ev, dayEvents, text: ev.summary, cat: ev.cat,
        from: ev.first, to: ev.last, busy: false,
      };
    }
    return { ev: null, dayEvents, text: "", cat: "note", from, to, busy: false };
  }

  _pickEvent(ev) {
    const e = this._editor;
    this._editor = { ...this._editorState(ev, e.from, e.to, e.dayEvents), dayAps: e.dayAps };
  }

  _closeEditor() {
    this._editor = null;
  }

  async _save() {
    const ed = this._editor;
    if (!ed || ed.busy) return;
    const text = ed.text.trim();
    let { from, to } = ed;
    if (!from) return;
    if (!to || to < from) to = from;
    if (ed.ev && !text) {
      await this._delete();
      return;
    }
    if (!text) {
      this._closeEditor();
      return;
    }
    const entity = this._config.calendar;
    this._editor = { ...ed, busy: true };
    try {
      if (!ed.ev) {
        await this.hass.callWS({
          type: "calendar/event/create",
          entity_id: entity,
          event: { summary: text, dtstart: from, dtend: addDays(to, 1), description: MARKERS[ed.cat] },
        });
      } else {
        const ev = ed.ev;
        const event = {
          summary: text,
          dtstart: ev.allDay ? from : ev.rawStart,
          dtend: ev.allDay ? addDays(to, 1) : ev.rawEnd,
          description: withMarker(ev.description, ed.cat),
        };
        if (ev.location) event.location = ev.location;
        await this.hass.callWS({ type: "calendar/event/update", entity_id: entity, uid: ev.uid, event });
      }
      this._closeEditor();
      this._resubscribe();
    } catch (err) {
      this._editor = { ...ed, busy: false };
      this._showError(`${this.t.failed}: ${err?.message || err?.code || err}`);
    }
  }

  async _delete() {
    const ed = this._editor;
    if (!ed?.ev || ed.busy) return;
    const ev = ed.ev;
    if (ev.first !== ev.last) {
      const ok = window.confirm(`${this.t.confirmDelete} (${ev.summary}: ${ev.first} – ${ev.last})?`);
      if (!ok) return;
    }
    this._editor = { ...ed, busy: true };
    try {
      await this.hass.callWS({ type: "calendar/event/delete", entity_id: this._config.calendar, uid: ev.uid });
      this._closeEditor();
      this._resubscribe();
    } catch (err) {
      this._editor = { ...ed, busy: false };
      this._showError(`${this.t.failed}: ${err?.message || err?.code || err}`);
    }
  }

  _onKey(e) {
    if (!this._editor) return;
    if (e.key === "Escape") this._closeEditor();
    if (e.key === "Enter" && !this._editor.busy) {
      const origin = e.composedPath()[0];
      if (origin?.classList?.contains("text")) {
        e.preventDefault();
        this._save();
      }
    }
  }

  // ---------- one-time setup (admin only) ----------

  async _waitForEntity(entityId, ms = 10000) {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      if (this.hass.states[entityId]) return true;
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  }

  async _runSetup() {
    if (this._setup?.busy) return;
    const t = this.t;
    const cal = this._config.calendar;
    const sid = this._config.settings_entity;
    this._setup = { busy: true, msg: t.setupBusy };
    try {
      if (!this.hass.states[cal]) {
        const flow = await this.hass.callApi("POST", "config/config_entries/flow", {
          handler: "local_calendar",
          show_advanced_options: false,
        });
        let res = flow;
        if (flow.type === "form") {
          res = await this.hass.callApi("POST", `config/config_entries/flow/${flow.flow_id}`, {
            calendar_name: nameFromEntityId(cal),
            import: "create_empty",
          });
        }
        if (res.type === "abort" && res.reason === "already_configured") throw new Error(t.alreadyThere);
        if (res.type !== "create_entry") {
          throw new Error(`local_calendar: ${res.reason || res.type} ${res.errors ? JSON.stringify(res.errors) : ""}`);
        }
        if (!(await this._waitForEntity(cal))) throw new Error(t.alreadyThere);
      }
      if (sid && !this.hass.states[sid]) {
        if (!sid.startsWith("input_text.")) throw new Error(`${t.notInputText}: ${sid}`);
        const item = await this.hass.callWS({
          type: "input_text/create",
          name: nameFromEntityId(sid),
          min: 0,
          max: 255,
          mode: "text",
          icon: "mdi:calendar-month",
        });
        const created = `input_text.${item.id}`;
        if (created !== sid) throw new Error(t.createdAs.replace("{id}", created));
        await this._waitForEntity(sid);
        // No "initial" on purpose: with one, HA would reset the field on every restart.
        await this.hass.callService("input_text", "set_value", { entity_id: sid, value: settingsValue(this.settings) });
      }
      this._setup = { busy: false, msg: t.setupDone };
      setTimeout(() => { if (this._setup && !this._setup.busy) this._setup = null; }, 4000);
      this._ensureSubscription();
    } catch (err) {
      this._setup = { busy: false, msg: `${t.failed}: ${err?.message || err?.body?.message || err}` };
    }
  }

  _renderSetup(calMissing, setMissing) {
    const t = this.t;
    const isAdmin = Boolean(this.hass.user?.is_admin);
    const busy = this._setup?.busy;
    return html`
      <div class="setup">
        <div class="setup-title">${t.setupTitle}</div>
        <ul>
          ${calMissing ? html`<li>${t.setupCal}: <code>${this._config.calendar}</code></li>` : nothing}
          ${setMissing ? html`<li>${t.setupSettings}: <code>${this._config.settings_entity}</code></li>` : nothing}
        </ul>
        ${isAdmin
          ? html`<button class="btn primary" ?disabled=${busy} @click=${this._runSetup}>${busy ? t.setupBusy : t.setupBtn}</button>`
          : html`<div>${t.setupAdminOnly}</div>`}
        ${this._setup?.msg && !busy ? html`<div class="setup-msg">${this._setup.msg}</div>` : nothing}
      </div>
    `;
  }

  _showError(msg) {
    this._error = msg;
    clearTimeout(this._errTimer);
    this._errTimer = setTimeout(() => { this._error = ""; }, 8000);
  }

  // ---------- rendering ----------

  render() {
    if (!this._config || !this.hass) return nothing;
    const t = this.t;
    const calMissing = !this.hass.states[this._config.calendar];
    const setMissing = this._config.settings_entity && !this.hass.states[this._config.settings_entity];
    const byDay = this._eventsByDay();
    const apByDay = this._apByDay();
    const apMissing = this._apIds.filter((id) => !this.hass.states[id]);
    const hols = this._holidaysByDay();
    const today = fromDate(new Date());
    const months = [];
    // 24 months, so any month of this year can be the first column and still
    // have up to 6 months after it (e.g. December -> May of next year).
    for (let i = 0; i < 24; i += 1) {
      const y = this._year + Math.floor(i / 12);
      const m = (i % 12) + 1;
      months.push({ y, m });
    }
    const mw = this.monthWidth;
    const style = `--yp-row:${this.rowHeight}px;--yp-font:${this.fontSize}px;--yp-bar-font:${Number(this._config.bar_font_size) || 18}px;--yp-month:${mw ? `${mw}px` : `calc(100% / ${this._view})`};--yp-vacation:${this._config.vacation_color};--yp-work:${this._config.work_color};--yp-ap:${this._config.appointment_color};--yp-wd:${t.weekdays.some((w) => w.length > 2) ? "2.5em" : "1.9em"};`;

    return html`
      <ha-card style=${style}>
        ${this._renderToolbar()}
        ${this._renderHolidayBar()}
        ${calMissing || setMissing ? this._renderSetup(calMissing, setMissing) : nothing}
        ${this._setup?.msg && !calMissing && !setMissing ? html`<div class="setup-msg ok">${this._setup.msg}</div>` : nothing}
        ${this._error ? html`<div class="warn">${this._error}</div>` : nothing}
        ${apMissing.length && !calMissing ? html`<div class="warn">${t.noApCalendar}: ${apMissing.join(", ")}</div>` : nothing}
        <div class="months" @pointercancel=${this._cancelDrag} @scroll=${this._onScroll}>
          ${months.map(({ y, m }) => this._renderMonth(y, m, byDay, apByDay, hols, today))}
        </div>
        ${this._editor ? this._renderEditor() : nothing}
      </ha-card>
    `;
  }

  _renderToolbar() {
    const t = this.t;
    return html`
      <div class="bar">
        <div class="group">
          <button class="nav" title="${this._year - 1}" @click=${() => this._changeYear(-1)}>«</button>
          <span class="year">${this._year}</span>
          <button class="nav" title="${this._year + 1}" @click=${() => this._changeYear(1)}>»</button>
          <button class="nav" @click=${() => this._scrollMonths(-1)}>‹</button>
          <button class="nav" @click=${() => this._scrollMonths(1)}>›</button>
          <button class="chip" @click=${this._goToday}>${t.today}</button>
        </div>
        <div class="group">
          <span class="lbl">${t.months}</span>
          ${VIEW_CHOICES.map((n) => html`<button class="chip ${!this.monthWidth && this._view === n ? "on" : ""}" title=${t.deviceOnly} @click=${() => this._setView(n)}>${n}</button>`)}
        </div>
        <div class="group" title=${`${t.widthHint} – ${t.deviceOnly}`}>
          <span class="lbl">${t.width}</span>
          <input class="mw" type="number" min="80" max="2000" step="10" placeholder=${t.auto}
            .value=${this.monthWidth ? String(this.monthWidth) : ""}
            @change=${(e) => this._setMonthWidth(e.target.value)} />
          <span class="lbl">px</span>
        </div>
        <div class="group" title=${t.deviceOnly}>
          <span class="lbl">${t.textSize}</span>
          <button class="nav" @click=${() => this._setFont(-1)}>A−</button>
          <span class="fs">${this.fontSize}</span>
          <button class="nav" @click=${() => this._setFont(1)}>A+</button>
        </div>
        <div class="group">
          <select class="langsel" title=${t.deviceOnly} @change=${(e) => this._setLang(e.target.value)}>
            ${LANGS.map((l) => html`<option value=${l} ?selected=${this.lang === l}>${l.toUpperCase()}</option>`)}
          </select>
        </div>
        <div class="group legend">
          <span class="sw vacation"></span>${t.vacation}
          <span class="sw work"></span>${t.work}
          <span class="sw note"></span>${t.note}
          ${this._apIds.length ? html`
            <button class="aprl" title=${t.apReload} ?disabled=${this._apReload === "busy"} @click=${this._reloadAppointments}>
              <span class="sw appt"></span>${t.appointments}<span class="rl ${this._apReload === "busy" ? "spin" : ""}">⟳</span>
            </button>
            ${this._apReload === "done" ? html`<span class="saved">${t.apReloaded}</span>` : nothing}` : nothing}
        </div>
      </div>
    `;
  }

  _renderHolidayBar() {
    const t = this.t;
    const s = this.settings;
    const countries = countryList(this.lang);
    return html`
      <div class="bar hol">
        <span class="lbl">${t.holidays}</span>
        ${s.rows.map((row, i) => html`
          <span class="hrow">
            <input type="checkbox" .checked=${row.on} @change=${(e) => this._setRow(i, { on: e.target.checked })} />
            <select title=${t.country} @change=${(e) => this._setRow(i, { c: e.target.value, s: "" })}>
              <option value="" ?selected=${!row.c}>–</option>
              ${countries.map(([code, name]) => html`<option value=${code} ?selected=${code === row.c}>${code} ${name}</option>`)}
            </select>
            <select title=${t.state} ?disabled=${!row.c} @change=${(e) => this._setRow(i, { s: e.target.value })}>
              <option value="" ?selected=${!row.s}>${t.national}</option>
              ${stateList(row.c, this.lang).map(([code, name]) => html`<option value=${code} ?selected=${code === row.s}>${code} ${name}</option>`)}
            </select>
          </span>
        `)}
        <label class="hrow">
          <input type="checkbox" .checked=${s.extras} @change=${(e) => this._saveSettings({ ...s, extras: e.target.checked })} />
          ${t.extras}
        </label>
        ${this._saved ? html`<span class="saved">${t.saved}</span>` : nothing}
      </div>
    `;
  }

  _renderMonth(y, m, byDay, apByDay, hols, today) {
    const t = this.t;
    const name = new Intl.DateTimeFormat(this.lang, { month: "long" }).format(new Date(y, m - 1, 1));
    const n = daysInMonth(y, m);
    const rows = [];
    for (let d = 1; d <= 31; d += 1) {
      if (d > n) {
        rows.push(html`<div class="day empty"><span></span><span></span><span></span></div>`);
        continue;
      }
      const date = ymd(y, m, d);
      const wd = weekdayIdx(y, m, d);
      const evs = byDay.get(date) || [];
      const hol = hols.get(date) || [];
      const catEv = evs.find((e) => e.cat === "vacation") || evs.find((e) => e.cat === "work");
      const cls = [
        "day",
        wd >= 5 ? "weekend" : "",
        hol.some((h) => h.official) ? "holiday" : "",
        catEv ? `cat-${catEv.cat}` : "",
        date === today ? "today" : "",
        this._inDrag(date) ? "selecting" : "",
      ].join(" ");
      const aps = apByDay.get(date) || [];
      const text = evs.map(evLabel).join(" · ");
      const apText = aps.map(evLabel).join(" · ");
      const tip = [date, ...evs.map(evLabel), ...aps.map((e) => `♦ ${evLabel(e)}`), ...hol.map((h) => h.label)].join("\n");
      rows.push(html`
        <div class=${cls} title=${tip}
          @pointerdown=${(e) => this._onCellDown(e, date)}
          @pointerenter=${() => this._onCellEnter(date)}>
          <span class="num">${d}</span>
          <span class="wd">${t.weekdays[wd]}</span>
          <span class="txt">
            ${text ? html`<span class="ev">${text}</span>` : nothing}
            ${apText ? html`<span class="ap">${apText}</span>` : nothing}
            ${hol.length ? html`<span class="hl ${hol.some((h) => h.official) ? "" : "minor"}">${hol.map((h) => h.label).join(" · ")}</span>` : nothing}
            ${wd === 0 ? html`<span class="wk">${t.week} ${isoWeek(y, m, d)}</span>` : nothing}
          </span>
        </div>
      `);
    }
    return html`
      <div class="month">
        <div class="mhead">${name}${y !== this._year ? ` ${y}` : ""}</div>
        ${rows}
      </div>
    `;
  }

  _renderEditor() {
    const t = this.t;
    const ed = this._editor;
    const ev = ed.ev;
    const readOnly = ev?.recurring;
    const timed = ev && !ev.allDay;
    return html`
      <div class="overlay" @pointerdown=${(e) => { if (e.target === e.currentTarget) this._closeEditor(); }}>
        <div class="dialog" role="dialog">
          ${ed.dayEvents.length ? html`
            <div class="tabs">
              ${ed.dayEvents.map((d) => html`<button class="chip ${ev === d ? "on" : ""}" @click=${() => this._pickEvent(d)}>${d.summary || "…"}</button>`)}
              <button class="chip ${!ev ? "on" : ""}" @click=${() => this._pickEvent(null)}>${t.add}</button>
            </div>` : nothing}
          ${readOnly ? html`<div class="info">${t.recurring}</div>` : nothing}
          ${timed && !readOnly ? html`<div class="info">${t.timed}</div>` : nothing}
          <label class="field">${t.text}
            <input class="text" .value=${ed.text} ?disabled=${readOnly}
              @input=${(e) => { this._editor = { ...this._editor, text: e.target.value }; }} />
          </label>
          <div class="cats">
            ${["note", "vacation", "work"].map((c) => html`
              <button class="chip cat ${c} ${ed.cat === c ? "on" : ""}" ?disabled=${readOnly}
                @click=${() => { this._editor = { ...this._editor, cat: c }; }}>${t[c]}</button>`)}
          </div>
          <div class="dates">
            <label class="field">${t.from}
              <input type="date" .value=${ed.from} ?disabled=${readOnly || timed}
                @change=${(e) => { this._editor = { ...this._editor, from: e.target.value }; }} />
            </label>
            <label class="field">${t.to}
              <input type="date" .value=${ed.to} ?disabled=${readOnly || timed}
                @change=${(e) => { this._editor = { ...this._editor, to: e.target.value }; }} />
            </label>
          </div>
          ${ed.dayAps?.length ? html`
            <div class="aplist">
              <div class="info">${t.apReadOnly}</div>
              ${ed.dayAps.map((a) => html`<div class="apitem">${a.allDay ? nothing : html`<b>${a.timeLabel}</b> `}${a.summary || "…"}${a.location ? html` <span class="aploc">· ${a.location}</span>` : nothing}</div>`)}
            </div>` : nothing}
          <div class="actions">
            ${ev && !readOnly ? html`<button class="btn danger" ?disabled=${ed.busy} @click=${this._delete}>${t.del}</button>` : nothing}
            <span class="spacer"></span>
            <button class="btn" @click=${this._closeEditor}>${t.cancel}</button>
            ${readOnly ? nothing : html`<button class="btn primary" ?disabled=${ed.busy} @click=${this._save}>${t.save}</button>`}
          </div>
        </div>
      </div>
    `;
  }

  firstUpdated() {
    this._scrollToStart(false);
  }

  // Focus the text field whenever the editor opens.
  async _focusEditor() {
    await this.updateComplete;
    this.renderRoot.querySelector(".dialog input.text")?.focus();
  }

  willUpdate(changed) {
    if (changed.has("_editor") && this._editor && !changed.get("_editor")) this._focusEditor();
  }

  static styles = css`
    :host { display: block; min-width: 0; max-width: 100%; }
    ha-card { padding: 8px; overflow: hidden; box-sizing: border-box; width: 100%; min-width: 0; user-select: none; -webkit-user-select: none; }
    .bar { display: flex; flex-wrap: wrap; gap: 0.4em 1em; align-items: center; padding: 2px 4px 6px; font-size: var(--yp-bar-font); }
    .bar input[type="checkbox"] { width: 0.9em; height: 0.9em; margin: 0 0.15em 0 0; }
    .bar.hol { border-bottom: 1px solid var(--divider-color); padding-bottom: 8px; margin-bottom: 6px; }
    .group { display: flex; align-items: center; gap: 4px; }
    .year { font-weight: 600; min-width: 3em; text-align: center; font-size: 1.15em; }
    .lbl { color: var(--secondary-text-color); margin-right: 2px; }
    button { font: inherit; cursor: pointer; }
    .nav, .chip { border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); border-radius: 6px; padding: 0.1em 0.5em; }
    .chip.on { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
    .legend { gap: 4px; color: var(--secondary-text-color); }
    .sw { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 3px; border: 1px solid var(--divider-color); margin-left: 6px; }
    .sw.vacation { background: var(--yp-vacation); }
    .sw.work { background: var(--yp-work); }
    .sw.appt { background: var(--yp-ap); border-radius: 50%; }
    .aprl { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: inherit; border-radius: 6px; padding: 0.1em 0.5em; }
    .aprl .sw { margin-left: 0; }
    .aprl:disabled { cursor: progress; }
    .rl { display: inline-block; color: var(--primary-color); }
    .rl.spin { animation: yp-spin 0.9s linear infinite; }
    @keyframes yp-spin { to { transform: rotate(360deg); } }
    .hrow { display: inline-flex; align-items: center; gap: 3px; }
    select { font: inherit; font-size: 0.9em; max-width: 11em; background: var(--card-background-color); color: var(--primary-text-color); border: 1px solid var(--divider-color); border-radius: 4px; padding: 1px 2px; }
    .setup { border: 1px solid var(--primary-color); border-radius: 8px; padding: 10px 14px; margin: 6px 4px; font-size: 14px; display: flex; flex-direction: column; gap: 6px; align-items: flex-start; user-select: text; }
    .setup-title { font-weight: 600; }
    .setup ul { margin: 0; padding-left: 18px; }
    .setup-msg { font-size: 13px; color: var(--secondary-text-color); }
    .setup-msg.ok { margin: 4px; }
    input.mw { width: 4.5em; font: inherit; font-size: 0.9em; background: var(--card-background-color); color: var(--primary-text-color); border: 1px solid var(--divider-color); border-radius: 4px; padding: 1px 4px; }
    .fs { min-width: 1.6em; text-align: center; }
    .saved { color: var(--success-color, #43a047); font-size: 0.85em; }
    .warn { background: var(--warning-color, #ffa600); color: #000; padding: 4px 8px; border-radius: 4px; margin: 4px; font-size: 13px; }

    .months { display: flex; overflow-x: auto; width: 100%; contain: inline-size; scroll-snap-type: x mandatory; scrollbar-width: thin; }
    .month { flex: 0 0 var(--yp-month); scroll-snap-align: start; box-sizing: border-box; border-right: 1px solid var(--divider-color); min-width: 0; }
    .mhead { text-align: center; font-weight: 600; box-sizing: border-box; height: var(--yp-row); line-height: calc(var(--yp-row) - 1px); border-bottom: 1px solid var(--divider-color); font-size: calc(var(--yp-font) + 1px); overflow: hidden; white-space: nowrap; text-transform: capitalize; }
    .day { display: grid; grid-template-columns: 1.9em var(--yp-wd, 1.9em) 1fr; box-sizing: border-box; height: var(--yp-row); line-height: calc(var(--yp-row) - 1px); border-bottom: 1px solid var(--divider-color); font-size: var(--yp-font); cursor: cell; touch-action: pan-x pan-y; }
    .day > span { overflow: hidden; white-space: nowrap; }
    .num { text-align: right; padding-right: 3px; border-right: 1px solid var(--divider-color); }
    .wd { padding-left: 3px; border-right: 1px solid var(--divider-color); }
    .weekend .wd { background: rgba(128, 128, 128, 0.45); }
    .txt { position: relative; padding: 0 3px; text-overflow: ellipsis; display: flex; gap: 6px; }
    .ev { overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; }
    .ap { overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; min-width: 2.5em; align-self: center; line-height: 1.35; padding: 0 0.4em; border-radius: 0.7em; background: var(--yp-ap); color: #3a1426; font-size: calc(var(--yp-font) * 0.9); }
    .hl { color: var(--secondary-text-color); font-size: calc(var(--yp-font) * 0.9); font-style: italic; overflow: hidden; text-overflow: ellipsis; flex: 1 1 0; min-width: 0; }
    .hl.minor { opacity: 0.7; }
    .wk { margin-left: auto; color: var(--secondary-text-color); font-size: calc(var(--yp-font) * 0.8); flex: 0 0 auto; }
    .holiday .txt, .holiday .num { background: rgba(220, 60, 60, 0.12); }
    .cat-vacation .txt { background: var(--yp-vacation); color: #000; }
    .cat-work .txt { background: var(--yp-work); color: #000; }
    .cat-vacation .hl, .cat-work .hl, .cat-vacation .wk, .cat-work .wk { color: #333; }
    .today { box-shadow: inset 0 0 0 2px var(--primary-color); }
    .selecting .txt { outline: 2px dashed var(--primary-color); outline-offset: -2px; }
    .empty { background: repeating-linear-gradient(45deg, transparent 0 4px, rgba(128, 128, 128, 0.12) 4px 8px); cursor: default; }

    .overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.35); display: flex; align-items: center; justify-content: center; z-index: 10; user-select: text; }
    .dialog { background: var(--card-background-color); color: var(--primary-text-color); border-radius: 12px; padding: 16px; width: min(420px, 92vw); box-shadow: 0 8px 30px rgba(0, 0, 0, 0.3); display: flex; flex-direction: column; gap: 10px; font-size: 14px; }
    .tabs, .cats { display: flex; flex-wrap: wrap; gap: 6px; }
    .cat.vacation.on { background: var(--yp-vacation); color: #000; border-color: #c9a800; }
    .cat.work.on { background: var(--yp-work); color: #000; border-color: #1b7bb3; }
    .field { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--secondary-text-color); flex: 1; }
    .field input { font-size: 15px; padding: 6px; border: 1px solid var(--divider-color); border-radius: 6px; background: var(--card-background-color); color: var(--primary-text-color); }
    .dates { display: flex; gap: 10px; }
    .info { font-size: 12px; color: var(--secondary-text-color); }
    .aplist { display: flex; flex-direction: column; gap: 4px; border-left: 4px solid var(--yp-ap); padding-left: 8px; }
    .apitem { font-size: 14px; }
    .aploc { color: var(--secondary-text-color); }
    .actions { display: flex; gap: 8px; align-items: center; }
    .spacer { flex: 1; }
    .btn { border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); border-radius: 8px; padding: 6px 14px; }
    .btn.primary { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
    .btn.danger { color: var(--error-color, #db4437); }
  `;
}

// For the tests: every language must have every text.
YearPlannerCard.texts = T;
YearPlannerCard.languages = LANGS;

if (!customElements.get(CARD_TAG)) {
  customElements.define(CARD_TAG, YearPlannerCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: CARD_TAG,
    name: "Year Planner",
    description: "Months side by side with typed entries (Local Calendar) and public holidays for up to 3 countries.",
  });
  console.info(`%c YEAR-PLANNER-CARD %c ${VERSION} `, "background:#3aa7e6;color:#000", "");
}
