---
name: Quit check-in schedules
description: Per-tracker cadence, unlock time and backdated self-confirmations remain independent of continuous quit counters.
---
Quit trackers offer self-confirmations on Today: the user records that they refrained, then may add a note. Each tracker can be daily, every N days from the attempt's logical start date, or on selected weekdays, with its own unlock time or the Settings default (20:00). Past scheduled days since tracking began can be confirmed without today's time restriction. Future days and days before tracking began remain blocked.

**Why:** The user wants per-tracker timing and frequency, including every second day, while retaining backdating for missed confirmations at 1am or later.

**How to apply:** Enforce schedule/date eligibility and today's time restriction in mutations and the interface, using calendar-day intervals across overnight boundaries and daylight saving. Off-days are absent, never missed. Keep saved confirmations and undo history when schedules change; note-only records do not make off-days eligible. Skipping notes keeps the confirmation, and notes opened before a day rollover save to their original date. Distinguish the reported day from the actual entry timestamp.

Confirmations do not change the quit date, reset the counter, or change an individual goal habit's score. They do contribute to overall Report consistency alongside goal habits, because the user wants quit trackers on Today included in consistency. Missing a confirmation means unverified, not a relapse. Explicit undo preserves notes. A restarted attempt does not inherit the previous attempt's confirmations, and previous records are retained.

**Why:** Continuous elapsed time and self-reported daily behaviour are different measures; silently conflating them would overwrite personal history or invent relapses.

**How to apply:** Preserve both measures separately when adding history, statistics or future journal features.

Backdated days before a reset belong to the historical attempt, not the current counter. An existing historical record retains its original attempt when edited.

**Why:** A user correcting an old day must not change their current attempt or silently replace old notes.

**How to apply:** Resolve unrecorded past days to an attempt covering that logical Tally day; keep already saved history attached to its original attempt.

Eligible confirmation buttons use exactly “Yes, I refrained” on both Today and previous days. Completed cards should feel finished and celebratory while remaining factual, with Add/Edit note and a confirmed Undo action.

**Why:** The user requested a redesigned finished state, shorter wording and an explicit confirmation before undoing.

**How to apply:** Show the completed result immediately after a successful save; notes remain a separate optional action rather than covering the result with an automatic prompt. Cancelling Undo changes nothing; approving it clears only that day's confirmation and preserves its note and quit counter. Capture the original day and confirmation identity when opening Undo so a date rollover or replaced record cannot redirect it.
