---
name: Measure and journal semantics
description: Goal-free readings, mood day identity and independent quit-note history
---

Measure habits represent observations, not accumulated effort. Use the latest numeric reading on a day; a legitimate zero or negative reading is not an empty note. Exclude these habits from completion percentages, goal streaks and consistency ranking.

**Why:** The approved Phase 4 examples include body weight and sleep. Summing successive body-weight readings or marking an unmeasured day as a failed goal would misrepresent the data.

**How to apply:** Use a trailing seven-calendar-day average of available daily observations; missing days are absent, never zero. Keep earlier readings in history when a new reading replaces the displayed daily value.

Journal supports multiple independent mood check-ins per day as well as an explicit “Mixed day” choice. New always opens a fresh entry; choosing another date while editing opens a new blank entry, never moves the saved entry.

**Why:** The user wants to record fluctuating moods multiple times per day, not overwrite one daily score. Carrying a saved entry's identity into another date would silently remove its original history.

**How to apply:** Edit or delete only the selected entry, retain its recorded time and bookmarks, and reject implicit cross-date moves. Numeric insights use one daily mean of scored check-ins; Mixed is descriptive, not a neutral numeric score, and Mixed-only days are excluded from numeric averages. Display habit and quit-confirmation notes on their reported dates, including notes retained after Undo. Mood entries remain separate from quit confirmations and continuous quit counters.
