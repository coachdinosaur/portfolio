# Ballecer Planner

Ballecer Planner by Ballecer Digital combines tasks, meeting notes and Shiftbook. Type a new task
in the bar at the bottom (pick Work or Personal and Critical / High / Medium / Low above it). New tasks go on today's list.
Use the All / Work / Personal tabs to see only one kind of task.
To check or plan another day, tap the date at the top ("Today ▾") or the date pill in the bottom bar to pull up
the calendar, pick a day, then add tasks for that date. Tap **All tasks** in the calendar to see every task from every
date, grouped by date (Overdue, Today, Tomorrow, later), with finished ones under Completed.

[Open the planner](https://coachdinosaur.github.io/portfolio/todo-calendar/)

## From Taglish transcription to English minutes

1. In **All** or **Work**, open **Meetings → New meeting**. Paste a transcript or use **Open .txt file** with a UTF-8 file. Try the [fictional Taglish transcript](../tests/fixtures/taglish-meeting.txt). Recording and audio transcription happen separately.
2. Choose the free AI route below. Press **Generate minutes**. Keep the planner open while the draft is being generated. Cancel stops the browser request. It cannot recall text already sent to an online service.
3. Review the draft against **Original transcript**. Check the meeting date, names, amounts, decisions, deadlines and next schedule. AI can miss details or misinterpret mixed-language speech. Correct uncertain dates by hand. Use **Add from notes** to recover a missed assignment.
4. Optional actions stay in Meetings unless you choose a Work task or follow-up. Add the preparer's name. Enter an approver only after approval. Leave the final checkbox clear to save a draft, or mark the reviewed copy final. Select **Save minutes**.
5. Open the saved minutes for **Word (.docx)** or **Print / PDF**. In the print dialog select Save as PDF where available. The formal record includes action status but omits original transcripts and personal reminders. Drafts are labeled. Search saved meetings by title, people, agenda, date, decisions and actions.

### Private PC option

Install Python 3 and [Ollama](https://ollama.com/download/windows) on the PC if needed. Run `ollama pull qwen3:4b` once while connected to download the [free multilingual model](https://ollama.com/library/qwen3:4b) (about 2.5 GB).

Open **Start Planner.cmd** in the project root and keep the window open. The Python launcher serves just the app folder at [the local planner](http://127.0.0.1:8765/) on this PC. On other systems, run `python scripts/planner.py` with Ollama running. Choose **On this PC · Ollama**. The planner sends text only to the local Ollama service on port 11434. After setup, this works without internet or a key. Longer transcripts are processed in parts and combined. If a draft is too long, split the transcript and retry. Errors keep your text in the open form. There is no automatic cloud fallback.

### Phone or hosted site

Choose **Online · OpenRouter Free**. Use a personal [OpenRouter key](https://openrouter.ai/settings/keys) in the key field. Keep the key private. The planner holds it for the request and excludes it from saved meetings and backups. Allow sharing only if everyone involved and workplace policy permit the upload. The transcript passes through OpenRouter and a selected model provider under their [data policies](https://openrouter.ai/docs/guides/privacy/data-collection). For sensitive material, use the private PC option.

The app requests only [free models](https://openrouter.ai/docs/guides/routing/routers/free-router). Availability, model quality and [usage limits](https://openrouter.ai/docs/api/reference/limits) vary. If limited, retry later or use the local option. AI generation accepts up to 100 KB of text per draft and individual providers may have tighter limits.

**The hosted site and local PC have separate storage.** To move meetings between them, export and import a private full backup, or share only an exported Word or PDF file. There is no automatic sync.

### Import prepared notes without AI

Choose **Review notes** to parse an existing English summary on the device. The file picker accepts up to 1 MB. The **Recording and AI summary guide** under Meetings includes a copyable prompt for external transcription tools.

Try the [sample text file](../tests/fixtures/meeting.txt) or paste the following practice notes.

```text
Title: Operations review
Date: 2026-12-21
Summary:
The team discussed meeting again next week but did not set a date.
Decisions:
Use the new report template.
Action items:
Send the report | Ana | Friday
Check inventory | Me | 2026-12-24
```

Missing meeting dates default to today. Only explicit YYYY-MM-DD action dates fill the due date field. Confirm which Friday Ana meant. When the format differs, use **Add action** or select a line under **Original notes → Add from notes**. Revise the owner, deadline and task title before saving.

| Choice | What happens when you save |
| --- | --- |
| Keep in Meetings only | Store the commitment with its own status. This is the default. |
| Add my Work task | Create a Medium task on the confirmed due date. The meeting shows the linked task’s status. |
| Schedule my follow-up | Choose a separate date, such as Thursday to check with Ana. Completing your reminder leaves her commitment open until you mark it done. |

Tap a linked task to edit it on the calendar. Calendar titles allow 200 characters. Keep the full wording in the commitment. Removing a task leaves the meeting intact. Deleting a meeting keeps calendar entries, reminders and the original recording.

### Storage and backups

Each browser profile keeps its own data. Make a private **Settings → Export backup** before clearing storage or changing devices. Meeting text, including original notes, is in plain text even with a diary PIN. Version 9 includes formal minutes, original transcripts, draft status and task links. Imports merge by ID and keep existing entries. Older task backups leave meetings intact. Manage recordings and copies on the phone, on the PC and in external services separately.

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
- **Daily reminder** · In Alerts, enable notifications and select a time. Open Critical tasks and chosen
  meeting follow-ups due today or overdue share one notification per day. The red badge counts only Critical tasks.
  A follow-up added after today’s notification joins tomorrow’s check if still open. The Work calendar works with
  notifications off. Background delivery depends on installation, permissions and browser scheduling and may be late or skipped.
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
- Works offline; an **Install** button appears when Chrome allows installing it (or Chrome ⋮ → *Add to Home screen*). It shows up as "Ballecer Planner" in your apps
- ⋮ Settings: theme (Auto / Light / Dark), accent colour, export / import a JSON backup, and About

## Weekly work schedule

In **Alerts → Weekly work schedule**, choose each workday and set the times for **Check-in**, **Break-out**,
**Break-in**, and **Check-out**. Leave a time blank to skip it. If your weekday hours match, fill in one day and
tap **Copy these times to Mon–Fri**. Save the schedule. It stays on the device and is included in the JSON backup.

For overnight shifts, select the day the shift starts and enter check-in first. Reminder times earlier than
check-in are marked **Next day** and carry over in both Ballecer Planner and the calendar export. For example, a Friday
shift with a 5:00 PM check-in and a 2:00 AM check-out sends the check-out reminder on Saturday morning.

### When the phone is locked or Ballecer Planner is closed

Use the phone’s **Clock** app. Ballecer Planner can’t set, read or update alarms in Clock.

1. Open [Set up phone alarms](https://coachdinosaur.github.io/portfolio/todo-calendar/#phone-alarms)
   on the device and in the browser where you saved your schedule. You can also tap the next work reminder
   on the home screen or go to **Alerts → Weekly work schedule**.
2. In [Clock → Alarm → +](https://support.google.com/clock/answer/2840926), enter each listed time,
   select its repeat days and choose an audible sound. To use [Seven O’Clock Sharp](seven-o-clock-sharp.mp3),
   download it and select it under **Alarm sound → Add new**.
3. Verify each alarm is on in Clock, then check it off in Ballecer Planner. The checkmarks stay on this device.
   When a time or repeat day changes, review the old alarm in Clock and update it.
4. Turn up **Alarm volume**, set a one-time alarm in Clock for two minutes from now, lock your phone and listen.

If you already use [Gemini on Android](https://support.google.com/android/answer/15235441),
**Copy unchecked alarms for Gemini** puts a request with the punch names, times and repeat days on your
clipboard. Paste it into Gemini if you want it to set the alarms. Verify the results in Clock.

### While Ballecer Planner is on screen

Turn on **In-app alarm** and tap **Test in app** or **Test in 15 sec** with your media volume up.
Seven O’Clock Sharp and the backup chime stop automatically after one minute. Tap **Stop alarm** to silence
the alarm sooner. If you’re away, the reminder stays on screen until you tap **Dismiss** or the next alarm arrives.
Your phone’s Clock app controls its own repeat and silence settings. The in-app alarm is independent of the daily
reminder. After reopening Ballecer Planner, tap to activate sound if prompted. **Allow notifications**
adds a system notification on supported devices. If the browser pauses Ballecer Planner, it checks for the most
recent missed alarm within ten minutes of its scheduled time when it resumes.
You still need to record each punch in Employee Time Record yourself.

For calendar notifications, use **Export calendar alerts** to save the repeating events. Import the `.ics` into the calendar you use on your
phone. [Google Calendar imports on a computer](https://support.google.com/calendar/answer/37118). Check that the
imported events use your work hours and have a notification at the event time in your calendar. If your hours
change, replace the old calendar events with a new export.

Tasks are stored in the browser's `localStorage`, so they stay on the device you use.
The app is plain HTML, CSS and JavaScript. Serve the folder over localhost or HTTPS for offline support.

## Verification

- Run `node --test tests/planner.test.cjs tests/minutes.test.cjs` from the repository root for text parsing, minutes validation, privacy, document scope, merge logic and simulated daily checks.
- With Playwright and Chrome available, run `node tests/planner-smoke.cjs`. It serves the app on a temporary local port and uses isolated browser profiles. To check an upgrade, set `PLANNER_PREVIOUS` to the Git revision containing the previous release. The test checks previous data, paste and file input, calendar links, storage failure, notifications with intercepted delivery, double restore, offline use and deletion. It also simulates online AI responses, consent checks, cancellation, rate limits, export and archive search without sending transcripts or using real credentials.
- On a real phone, test a nonconfidential 15-minute and 30-minute recording with a decision near the end. Compare both processing routes with the recording and verify the PC works disconnected. Test the installed app online and offline, check background reminders and confirm the recording still plays after deleting the meeting. Browser automation cannot establish speech accuracy or phone background delivery.

---

© 2026 CDDigital. All rights reserved. Designed with Claude Code.
