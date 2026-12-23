# Appointments from other calendars

The planner can show appointments from any calendar that Home Assistant knows, read-only, as
small pink labels. This guide shows how to get them from **Google**, **iCloud** or
**Outlook.com** into Home Assistant.

The card itself does not care where a calendar comes from: in the card's form, under
**Appointment calendars (read-only)**, you pick one or more HA calendar entities.

## Two ways to do it

**A. Invite inbox:** you choose each appointment.
One account (for example a free Gmail account just for the planner) collects invitations.
Everyone invites that address to the appointments that should appear on the planner, from
their own calendar app. Home Assistant reads that one account's calendar.

```
Your calendar (Google / Outlook / iCloud)
   │  invite the planner address as a guest
   ▼
Planner account ── its calendar collects every invitation
   │  read-only link or integration
   ▼
Home Assistant calendar entity  →  Year planner: pink labels
```

**B. A whole calendar:** no email in between.
Connect a calendar directly, ideally a separate calendar named e.g. "Planner" that people
put their planner appointments into. Each connected calendar becomes its own HA entity.

## Which provider, which way

| Provider | How it gets into HA | Updates | Status |
|---|---|---|---|
| **Google** | Secret iCal address → **Remote Calendar** | once a day, plus ⟳ | ✅ tested |
| **iCloud** | **CalDAV** integration with an app-specific password | every 15 minutes, plus ⟳ | ⚠️ not tested yet |
| **iCloud** | Public calendar link → **Remote Calendar** | once a day, plus ⟳ | ⚠️ not tested yet |
| **Outlook.com** | Published calendar (ICS link) → **Remote Calendar** | once a day, plus ⟳ | ⚠️ not tested yet |

Remote Calendar and CalDAV are built into Home Assistant. "Not tested yet" means the steps
follow the providers' own settings, but nobody has confirmed the whole chain with this card.
If you try one, please report what worked.

The table is about the **planner account** (where Home Assistant reads from). Who sends
the invitations is a separate question: invitations from Google and Outlook are tested,
see [Inviting from your own calendar](#inviting-from-your-own-calendar).

## Prerequisites

| | What | Why |
|---|---|---|
| 1 | **Year Planner Card 0.5.0 or newer** | Appointments option in the card's form |
| 2 | **Admin access in Home Assistant** | To add the integration and edit the card |
| 3 | For an invite inbox: **a separate account just for the planner** | It receives the invitations; its password then guards only this |
| 4 | For an invite inbox: **calendars that can send invitations** (Google, Outlook, iCloud and most others) | To add the planner address as a guest |

## Keeping appointments up to date

- **Automatically:** a Remote Calendar reloads its link **once a day** and when Home
  Assistant starts. A CalDAV or Google Calendar integration updates **every 15 minutes**.
- **Right now:** click **● Appointments ⟳** in the planner's legend. It asks Home Assistant
  to update all appointment calendars at once; any user can do this. New, changed and
  deleted appointments then show up by themselves.
- **Slight delay from the provider:** a calendar link is not live. Google and Microsoft
  refresh their secret or published links on their own schedule, which can take **a few
  hours**. Until then the link still contains the old state: a new appointment is
  missing, or a deleted one is still there, even after ⟳. Try ⟳ again later; at the
  latest, the next daily update after the provider has refreshed its link gets it right.
  CalDAV reads the calendar directly and has no such delay.
- Optional, if once a day is too slow: an automation that runs
  `homeassistant.update_entity` for the calendar every few hours:

```yaml
alias: Planner appointments refresh
triggers:
  - trigger: time_pattern
    hours: "/3"
actions:
  - action: homeassistant.update_entity
    target:
      entity_id: calendar.appointments
```

## Google (tested)

Way A, with a free Gmail account as the invite inbox. The account must be a normal personal
account: Google Workspace (company or school) accounts often have the secret address
switched off by their admin.

### 1. Accept all invitations automatically

Sign in to [calendar.google.com](https://calendar.google.com) **with the planner account**.

1. ⚙ **Settings** → **General** → **Event settings**.
2. **Add invitations to my calendar** → **From everyone**.

Without this, invitations from senders the account does not know may only arrive as emails
and never reach the calendar.

### 2. Copy the secret iCal address

1. ⚙ **Settings** → on the left under **Settings for my calendars**, click the account's
   calendar. It carries the account's name.
2. Scroll to **Integrate calendar**. Check that **Calendar ID** is the planner address,
   not your personal one.
3. Copy **Secret address in iCal format** (it ends in `basic.ics`).

> **Keep this address secret.** Anyone who has it can read every appointment in this
> calendar. Paste it only into Home Assistant. If it leaks, click **Reset** next to it in
> Google and put the new address into Home Assistant.

### 3. Add it to Home Assistant

1. **Settings → Devices & services → Add integration** → **Remote Calendar**.
2. **Calendar name:** e.g. `Appointments` (this decides the entity id,
   `calendar.appointments`).
3. **Calendar URL:** paste the secret address → **Submit**.

Then [show it on the planner](#show-it-on-the-planner).

## iCloud (not tested yet)

### Option 1: CalDAV integration (recommended)

A direct connection to iCloud that updates every 15 minutes. Every iCloud calendar of the
account becomes its own HA entity.

1. Two-factor authentication must be on for the Apple Account.
2. Create an **app-specific password**: [account.apple.com](https://account.apple.com) →
   **Sign-In and Security** → **App-Specific Passwords** → **+** → name it
   "Home Assistant" → copy the password.
3. In Home Assistant: **Settings → Devices & services → Add integration** → **CalDAV**:
   - **URL:** `https://caldav.icloud.com`
   - **Username:** the Apple Account email address
   - **Password:** the app-specific password from step 2
4. Pick the calendar in the planner card ([show it on the planner](#show-it-on-the-planner)).

The app-specific password gives Home Assistant access to all calendars of that Apple
Account; the planner card only reads. To cut the connection, delete the app-specific
password on account.apple.com. For a family, a separate Apple Account just for the planner,
or a separate "Planner" calendar, keeps personal calendars out of Home Assistant.

### Option 2: Public calendar link

1. On [icloud.com/calendar](https://www.icloud.com/calendar), create a calendar, e.g.
   "Planner", and put the planner appointments in it.
2. Click the share icon next to that calendar → tick **Public Calendar** → copy the link
   (it starts with `webcal://`).
3. Add it as a **Remote Calendar** like in [Google step 3](#3-add-it-to-home-assistant).
   Home Assistant turns `webcal://` into `https://` by itself.

Anyone with the link can read that calendar, so use it only for a calendar meant for the
planner.

### iCloud as invite inbox

Invitations sent to an iCloud address should go straight into its calendar: on
icloud.com/calendar, open the calendar settings and set **receive invitations as in-app
notifications** instead of email. Once accepted, the appointments are in the calendar and
reach Home Assistant through option 1 or 2.

## Outlook.com (not tested yet)

1. Open [outlook.live.com/calendar](https://outlook.live.com/calendar) → ⚙ **Settings** →
   **Calendar** → **Shared calendars**.
2. Under **Publish a calendar**, pick the calendar and **Can view all details** →
   **Publish**.
3. Copy the **ICS** link.
4. Add it as a **Remote Calendar** like in [Google step 3](#3-add-it-to-home-assistant).

Anyone with the ICS link can read that calendar. Microsoft can take a while to update a
published calendar, so new appointments may appear later than with Google.

**Outlook.com as invite inbox:** Outlook puts invitations it receives into the calendar
as tentative, so a published calendar of a planner Outlook account also shows them.

**Work accounts (Microsoft 365):** organisations often switch publishing off, and copying
work appointments to private accounts is often against company rules. Keep work calendars
out of the family planner.

## Show it on the planner

1. Open the planner dashboard, click the pencil (edit), then **Edit** on the card.
2. Under **Appointment calendars (read-only)**, pick the calendar. Add more with
   **+ Add entity**.
3. **Save**.

Or in YAML, below `settings_entity`:

```yaml
appointments:
  - calendar.appointments
```

The legend now shows a pink **● Appointments ⟳**. Test it: create an appointment (or invite
the planner address), click **⟳**, and it appears as a pink label on its day.

## Inviting from your own calendar

For an invite inbox, add the planner address as a **guest** / **attendee**, like any other
person:

- **Google Calendar:** open the event → **Add guests** → the planner address → **Save** →
  **Send**. ✅ Tested.
- **Outlook:** open the event → **Invite attendees** → the planner address → **Send**.
  ✅ Tested with a Google planner account: the appointment appears, and deleting it in
  Outlook removes it from the planner.
- **iCloud / Apple Calendar:** open the event → **Invitees** / **Add invitees** → the
  planner address → **Done** / **Send**.

Tip: save the planner address as a contact named "Planner" in each calendar app, so it's
quick to add. In the planner account, add the family's addresses as contacts too: some
providers treat invitations from known senders more reliably.

## Good to know

- **Other guests see the address.** Everyone invited to the same appointment sees the
  planner address in the guest list. Use it for family and private appointments.
- **One colour for all appointments.** Home Assistant passes on the title, time, place and
  description of an appointment, but not who sent it, so the planner cannot colour
  appointments by person.
- **Deleting an appointment.** The planner shows what is in the planner account's
  calendar. If you organised the appointment, deleting or cancelling it removes it for all
  guests, the planner account included, so it disappears from the planner after the next
  update. If someone else invited you, deleting it from your own calendar only removes your
  copy: ask the organiser to cancel it, or delete it in the planner account's calendar.
- **Repeating appointments.** A weekly event (e.g. swimming every Saturday) appears on
  every matching day. See [Repeating entries](usage.md#repeating-entries) for the two ways
  to add one.
- **Who can see them.** Everyone who can open the dashboard sees the appointments' titles
  and places.
- **Links are like passwords.** Secret, public and published calendar links give read
  access to anyone who has them. Put them only into Home Assistant.
- **Any calendar works.** `appointments` accepts any Home Assistant calendar entity, e.g. a
  school's published holiday calendar.

## Troubleshooting

| Problem | What to check |
|---|---|
| The invitation is not in the planner account's calendar | Google: the **From everyone** setting. All providers: look in the inbox and in spam, mark it as not spam, open the invitation and answer **Yes** |
| It is in the provider's calendar but not on the planner | Click **● Appointments ⟳**. If still missing, the provider's link may not be updated yet; try again later |
| Yellow warning "Appointment calendar not found" | The entity under **Appointment calendars** must exist; check **Settings → Entities** |
| The integration shows an error | Remote Calendar: the link was copied completely (Google: the **secret** address). CalDAV: app-specific password, not the normal Apple password |
| An appointment was deleted or cancelled but still shows | Check it is gone from the planner account's calendar (see **Deleting an appointment**). Then click **● Appointments ⟳**. The provider's link can lag by a few hours; otherwise it updates within a day (CalDAV: 15 minutes) |
