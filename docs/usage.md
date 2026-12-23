# User guide

## Moving around

| Control | What it does |
|---|---|
| **«** / **»** | Previous / next year |
| **‹** / **›** | Scroll one month back / forward (or scroll sideways with the mouse or a finger) |
| **Today** | Back to the current month |
| **Months 3 4 5 6** | How many months fit side by side |
| **Width … px** | Fixed month width in pixels instead (empty = automatic). The month buttons switch back to automatic |
| **Text A− / A+** | Smaller / larger text in the grid |
| **DE / EN / FR / ES / PT / NL** | Language of the card on this device (first time: your HA language, else English) |

The planner always opens at the current month, also when you come back to the dashboard.

## Entries

1. **Click a day.** To cover several days, hold the mouse button and drag over them.
2. **Type a text** and pick a colour: **Note** (no colour), **Vacation** (yellow) or
   **Work** (blue).
3. **Save** (or press Enter). **Cancel** or Escape closes without saving.

To change an entry, click one of its days. If a day has several entries, pick one at the
top of the dialog, or **+ New** to add another. You can change the text, the colour and
the dates (From / To).

To delete an entry, click **Delete**, or clear the text and save.

Entries are all-day events in the Home Assistant calendar you configured, so they also
appear in HA's own calendar view. Events created there show up in the planner too:

- An all-day event made in HA appears as a note. To give it a colour, open it in the
  planner and pick one.
- An event with a time can only get a new text or colour in the planner; change its time
  in HA.
- A recurring event is shown but read-only; change it in HA (see
  [Repeating entries](#repeating-entries)).

(The colour is stored as a marker on the first line of the event description:
`[urlaub]` = vacation, `[arbeit]` = work, `[notiz]` = note.)

## Repeating entries

For things that happen every week, such as a swimming lesson every Saturday or football
training every Wednesday, there are two ways. The planner's own dialog has no repeat
option, on purpose: changing one day of a series from the planner could change or delete
the whole series.

**1. In Home Assistant's calendar** ✅ tested

1. Open **Calendar** in the Home Assistant sidebar and add an event.
2. Pick the planner's calendar, type the text and set **Repeat** to **Weekly**. Give it a
   time if you want one, and an end date if it should stop, e.g. at the end of the school
   year.
3. The planner shows it on every matching day: as a note, or with its time, e.g.
   "10:00 Swimming".

It is read-only in the planner. To change it, or to skip a single date (holidays, illness),
open that date in Home Assistant's calendar and edit or delete only that one.

**2. In your own calendar app, as an appointment** ✅ tested

If the activity already lives in Google, Outlook or iCloud, create it there as a repeating
event and invite the planner address (see
[Appointments from other calendars](appointments.md)). It then appears every week as a
pink appointment. Cancelling a single date, or the whole series, in your app removes it
from the planner after the next update.

Use this way if the family's phones should remind you too; use the first if the planner is
the only place the activity needs to be.

## Public holidays

The second bar has three holiday rows. Each row has:

- a **tick box**: untick it to hide that country's holidays,
- a **country**,
- a **region** (state, canton, …), or *(whole country)* for national holidays only.

**+ unofficial days** adds days that are not official public holidays everywhere but are
commonly free, such as Berchtoldstag (2 January) in Zürich. They appear in a lighter style.

Holidays appear in the day row in italics, with the country codes in front. A holiday that
several countries share is shown once, e.g. "DE CH New Year's Day". Days that are official public
holidays have a reddish background.

## Appointments

If the card has appointment calendars configured, their appointments appear as small
**pink labels** with the start time, e.g. "10:00 Dentist". Hovering a day shows all its
details; clicking the day lists the appointments at the bottom of the dialog, with time and
place. They are read-only: change them in the calendar they come from.

**● Appointments ⟳** in the legend reloads the appointment calendars right away (a Remote
Calendar otherwise updates once a day). The ⟳ spins while it works, then "✓ reloaded"
appears and new appointments show up by themselves.

![The dialog of a day with an entry and a read-only appointment](images/editor.png)

To connect Google, iCloud or Outlook.com calendars, see
[Appointments from other calendars](appointments.md).

## What is shared and what is per device

| Shared with everyone (saved in Home Assistant) | Only this device (saved in the browser) |
|---|---|
| Entries | Language |
| Holiday rows and "+ unofficial days" | Months per view and month width |
| | Text size |

Changes are saved straight away; there is no Save button for settings. Holiday changes
show a short **✓ saved**.

Everyone who can open the dashboard can add, change and delete entries and change the
holiday rows.
