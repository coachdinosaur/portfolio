# Todo List

A simple todo list with urgency levels and Work / Personal categories. The list is the main screen; type new tasks
in the bar at the bottom (pick Work or Personal and Critical / High / Medium / Low above it). New tasks go on today's list.
Use the All / Work / Personal tabs to see only one kind of task.
To check or plan another day, tap the date at the top ("Today ▾") or the date pill in the bottom bar to pull up
the calendar, pick a day, then add tasks for that date. Tap **All tasks** in the calendar to see every task from every
date, grouped by date (Overdue, Today, Tomorrow, later), with finished ones under Completed.

**Live:** https://coachdinosaur.github.io/portfolio/todo-calendar/

## Urgency levels

| Level    | Use it for                           |
|----------|--------------------------------------|
| Critical | Must be done now / today, no excuses |
| High     | Urgent, do soon                      |
| Medium   | Needed, but can wait a bit           |
| Low      | Normal, whenever there's time        |

## Features

- Today's list is the main screen; the calendar slides up only when you need it
  (close it by tapping outside, dragging it down, or the phone's Back button)
- Coloured dots on the calendar show which days have unfinished tasks
- **Critical alerts:** the bell at the top shows how many Critical tasks are unfinished (today + overdue)
  and lists them. Turn on *Daily reminder* to get a phone notification once a day, after the time you pick,
  while Critical tasks are unfinished. When the app is installed (Add to Home screen) this also works with the
  app closed, using Chrome's periodic background sync; Chrome decides the exact moment, so it can come late.
- Bell button on each Critical task: adds it to Google Calendar for an exact-time alert
- Tap a task to edit its text, change urgency, move it to another date or delete it (with undo)
- **Sub-tasks:** open a task to add a checklist under it; tick sub-tasks right in the list. Finished tasks have a **+**
  button to add a follow-up, which puts the task back in *To do*. Ticking a task ticks its sub-tasks; repeating tasks
  get a fresh checklist each time.
- **Attachments:** open a task and use *Camera*, *Gallery* or *File*.
  Photos (up to 10 per task) are shrunk to ~1600 px JPEG; tap one to view it full screen, swipe between them, or
  delete it (with Undo). Documents (PDF, Word, Excel, anything; up to 10 per task, 25 MB each) are kept as-is:
  tap one to save/open it, share it to another app, or remove it (with Undo). Everything is stored in the browser's
  IndexedDB, shown as camera / paperclip counts in the list, and included in backups.
- **Private diary** (📖 button at the top): write entries with a date and optional mood; they save as you type and
  are listed by month. Set a 4–8 digit PIN to lock it: entries are then encrypted on the phone (AES-GCM, key derived
  from the PIN with PBKDF2) and the diary locks when you leave it or switch apps. A forgotten PIN can't be recovered;
  the only way back in is to erase the diary. Diary entries are kept apart from tasks and included in backups
  (still encrypted when a PIN is set).
- **Overdue tasks** show on Today under *Overdue*, keeping their original date with a red "Nov 20 · 3 days late"
  label. *Move all to today* on that heading reschedules them if you want; ticking one off records it on its own date.
- Finished tasks move to a collapsible *Completed* section
- **Deleting:** delete one task from its edit panel; long-press a task (or tap *Select*) to pick several and delete
  them together; *Clear* on the Completed section removes all finished tasks for that day. Every delete has Undo.
- **Repeating tasks:** open a task and pick Daily, Weekdays, Weekly, Monthly, Quarterly or Yearly. When you tick it off,
  the next one is added automatically (overdue ones skip ahead so the next isn't already late; month-based repeats keep
  their day, e.g. the 31st becomes the 28th in February and back to the 31st in March). Un-ticking takes the next copy back.
- Works offline; an **Install** button appears when Chrome allows installing it (or Chrome ⋮ → *Add to Home screen*). It shows up as "Todo List" in your apps
- ⋮ Settings: theme (Auto / Light / Dark), accent colour, export / import a JSON backup, and About

## Weekly work schedule

In **Alerts → Weekly work schedule**, choose each workday and set the times for **Check-in**, **Break-out**,
**Break-in**, and **Check-out**. Leave a time blank to skip it. If your weekday hours match, fill in one day and
tap **Copy these times to Mon–Fri**. Save the schedule. It stays on the device and is included in the JSON backup.

For overnight shifts, select the day the shift starts and enter check-in first. Reminder times earlier than
check-in are marked **Next day** and carry over in both Todo List and the calendar export. For example, a Friday
shift with a 5:00 PM check-in and a 2:00 AM check-out sends the check-out reminder on Saturday morning.

### When the phone is locked or Todo List is closed

Use the phone’s **Clock** app. Todo List can’t set, read or update alarms in Clock.

1. Open [Set up phone alarms](https://coachdinosaur.github.io/portfolio/todo-calendar/#phone-alarms)
   on the device and in the browser where you saved your schedule. You can also tap the next work reminder
   on the home screen or go to **Alerts → Weekly work schedule**.
2. In [Clock → Alarm → +](https://support.google.com/clock/answer/2840926), enter each listed time,
   select its repeat days and choose an audible sound. To use [Morning Bells](morning-bells.wav),
   download it and select it under **Alarm sound → Add new**.
3. Verify each alarm is on in Clock, then check it off in Todo List. The checkmarks stay on this device.
   When a time or repeat day changes, review the old alarm in Clock and update it.
4. Turn up **Alarm volume**, set a one-time alarm in Clock for two minutes from now, lock your phone and listen.

If you already use [Gemini on Android](https://support.google.com/android/answer/15235441),
**Copy unchecked alarms for Gemini** puts a request with the punch names, times and repeat days on your
clipboard. Paste it into Gemini if you want it to set the alarms. Verify the results in Clock.

### While Todo List is on screen

Turn on **In-app alarm** and tap **Test in app** or **Test in 15 sec** with your media volume up.
Morning Bells repeats until you tap **Stop alarm**. This setting is independent of Clock and the daily
Critical reminder. After reopening Todo List, tap to activate sound if prompted. **Allow notifications**
adds a system notification on supported devices. If the browser pauses Todo List, it checks for the most
recent missed alarm within ten minutes of its scheduled time when it resumes.
You still need to record each punch in Employee Time Record yourself.

For calendar notifications, use **Export calendar alerts** to save the repeating events. Import the `.ics` into the calendar you use on your
phone. [Google Calendar imports on a computer](https://support.google.com/calendar/answer/37118). Check that the
imported events use your work hours and have a notification at the event time in your calendar. If your hours
change, replace the old calendar events with a new export.

Tasks are stored in the browser's `localStorage`, so they stay on the device you use.
No build step: it's plain HTML, CSS and JavaScript in `index.html`.

---

© 2026 CDDigital. All rights reserved. Designed with Claude Code.
