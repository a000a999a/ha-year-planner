# Year Planner Card for Home Assistant

A family year planner for your dashboard, like the classic wall planner or spreadsheet:
months side by side, one row per day, text typed straight into the days.

![Year planner with vacation, work, appointments and public holidays](docs/images/planner.png)

- **Months side by side**, 3 to 6 per view, scrolling from January to December of the next
  year. Opens at the current month.
- **Type into the days**: click a day (or drag over several), type, pick a colour:
  yellow = vacation, blue = work, or a plain note. Entries are saved in a Home Assistant
  **Local Calendar**, so they also work in automations and the HA calendar view.
- **Public holidays** for up to 3 countries (with state/canton), switched on and off right
  on the card. Works offline.
- **Appointments** (optional): show other calendars read-only as small pink labels, from
  Google, iCloud or Outlook.com, for example appointments people invite a shared address to.
  See [Appointments from other calendars](docs/appointments.md).
- **Weekends** shaded, ISO week numbers on Mondays, today outlined.
- **Six languages**: German, English, French, Spanish, Portuguese (Brazilian wording) and Dutch,
  chosen per device. Month, weekday and country names follow; holiday names where the
  holiday data has them.

## Requirements

- Home Assistant with the built-in **Local Calendar** integration (tested with 2026.12).
- For appointments: the built-in **Remote Calendar** integration, or any other calendar
  integration.
- An admin account for the one-time setup.

## Installation

### With HACS (recommended)

1. Open **HACS** in the sidebar, then the menu **⋮** (top right) → **Custom repositories**.
2. Repository: `https://github.com/a000a999a/ha-year-planner`, type: **Dashboard** →
   **Add**, then close the dialog.
3. Search for **Year Planner Card** and open it.
4. Click **Install** (older HACS versions: **Download**). HACS warns that community
   cards are not reviewed by the Home Assistant project; confirm with **Install**.
5. Reload the browser page (Ctrl+Shift+R).

HACS adds the dashboard resource for you (under **Settings → Dashboards → ⋮ →
Resources** it appears as `/local/community/ha-year-planner/year-planner-card.js?v=…`)
and offers future updates under **Settings → Updates**.

**Switching from a manual install:** after installing with HACS, open the resources list
and delete your old entry for the card (e.g. `/local/year-planner-card/…`), keeping the
`/local/community/…` one. Then reload the page. Your entries, settings and card
configuration stay as they are.

### Manual

1. Download `year-planner-card.js` from the **Assets** of the
   [latest release](https://github.com/a000a999a/ha-year-planner/releases/latest) and copy
   it to `/config/www/year-planner-card/` on your HA system. (The repository itself holds
   only the source; the file is built for each release.)
2. Open **Settings → Dashboards → ⋮ → Resources** (or go to `/config/lovelace/resources`)
   → **Add resource**:
   - URL: `/local/year-planner-card/year-planner-card.js?v=0.6.0` (the `?v=` is the
     version; see [Updating](#updating))
   - Type: **JavaScript module**
3. Reload the browser page (Ctrl+Shift+R).

## Add the card

The planner needs the full width, so give it a **panel** view. The easiest way is a new
dashboard:

1. **Settings → Dashboards → Add dashboard → New dashboard from scratch**, name it e.g.
   "Planner".
2. Open it, click the pencil (edit), then **⋮ → Raw configuration editor**, and replace
   the content with:

```yaml
views:
  - title: Planner
    type: panel
    cards:
      - type: custom:year-planner-card
        calendar: calendar.family
        settings_entity: input_text.year_planner_settings
```

3. **Save** and close the editor.

### First start: the Set up button

The calendar and the settings field do not exist yet, so the card shows **Setup needed**.
An admin clicks **Set up** once. The card then:

- creates the Local Calendar (its name comes from the entity id: `calendar.family` →
  "Family"),
- creates the text helper `input_text.year_planner_settings`, which stores the shared
  holiday settings,
- writes three example holiday rows, which you change right on the card.

Entities that already exist are reused. Other users see a short note instead of the
button. You can also use an existing Local Calendar: put its entity id under `calendar`.

## Configuration

**Easiest: the visual editor.** Edit the dashboard, click the card's **Edit**, and pick the
calendars from lists; colours and sizes are in the collapsible sections **Colours** and
**Size and layout**. The labels follow your HA language (German or English). Adding the card
with **+ Add card → Year Planner** opens the same form.

Or in YAML. Only `calendar` is required.

| Option | Default | What it does |
|---|---|---|
| `calendar` | – | Local Calendar for the typed entries (required) |
| `settings_entity` | – | `input_text` that stores the holiday settings for everyone. Without it, each browser keeps its own holiday settings |
| `appointments` | – | List of calendar entity ids, shown read-only as pink labels; the card never writes to them. (A single id without the list also works in YAML, but the visual editor needs a list) |
| `appointment_color` | `"#f6c6da"` | Colour of the appointment labels |
| `vacation_color` | `"#ffe14d"` | Colour of vacation days |
| `work_color` | `"#3aa7e6"` | Colour of work days |
| `row_height` | `auto` | `auto` = rows fill the window down to its bottom edge; or a number of pixels |
| `min_row_height` | `0` | Smallest row height in px for `auto`; `0` = 1.5 × text size |
| `font_size` | `12` | Default text size of the grid in px (each device can change it with A− / A+) |
| `bar_font_size` | `18` | Text size of the two bars above the grid in px |
| `month_width` | `0` | Default month width in px; `0` = fit 3/4/5/6 months into the width |

Example with appointments:

```yaml
type: custom:year-planner-card
calendar: calendar.family
settings_entity: input_text.year_planner_settings
appointments:
  - calendar.appointments
```

## Using the planner

See the [user guide](docs/usage.md): entries, colours, holidays, what is shared with
everyone and what is saved per device.

## Appointments from other calendars

Show appointments from Google, iCloud or Outlook.com: either everyone invites one shared
address to the appointments that should appear, or you connect a whole calendar. Setup takes
about 10 minutes: [Appointments from other calendars](docs/appointments.md).

## Updating

- **HACS:** install the update under **Settings → Updates**, then reload the browser page.
- **Manual:** replace the file, then change the `?v=` at the end of the resource URL to the
  new version and reload with Ctrl+Shift+R. Without the new `?v=`, browsers keep the old
  card for up to 31 days.

## Credits and licences

This project's code is under the [MIT licence](LICENSE). The bundled libraries keep their
own licences:

- Public holidays: [date-holidays](https://github.com/commenthol/date-holidays) by commenthol.
  Code under the ISC licence. **Holiday data under
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)**, based on Wikipedia
  articles; the list of sources is in the date-holidays
  [LICENSE](https://github.com/commenthol/date-holidays/blob/master/LICENSE) file.
  The data is bundled unchanged.
- [Lit](https://lit.dev) under the BSD-3-Clause licence.
- All bundled libraries with their licence texts:
  [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Development

```sh
npm install
npm run build              # -> dist/year-planner-card.js (not in git)
npm run notices            # -> THIRD-PARTY-NOTICES.md (run after changing dependencies)
npm run check              # print holidays for the example regions
npm test                   # headless UI test with a stand-in hass
npm run test:setup         # the Set up button
npm run test:layout        # opens on the current month, never wider than its container
npm run test:appointments  # read-only appointment calendars
npm run test:editor        # visual editor definition and add-card defaults
npm run screenshots        # -> docs/images/*.png
```

The tests run the built card in headless Chromium (Playwright) against a stand-in `hass`
object; no Home Assistant is needed.

### Releasing

`dist/` is not in git. To release, set the new version in `package.json` and in `VERSION`
in `src/year-planner-card.js`, commit, push, then publish a GitHub release with the tag
`v<version>` (e.g. `v0.6.0`). The **Release** workflow checks that the tag matches
`package.json`, builds the card and attaches `year-planner-card.js` to the release. HACS
installs it from there.
