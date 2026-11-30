---
name: Timer and reminder rules
description: Non-obvious date, completion, notification-capacity and clock policies
---

Timers log to the selected date captured when starting, even when they run past midnight. Finishing freezes the session for review; saving time and clearing the session must be one transaction.

**Why:** Returning from background or crossing a day boundary must not silently change which day's habit receives the time or lose an unfinished recording.

**How to apply:** Preserve the original date and unit through pause, resume, reload and review. Require finish/discard before editing the associated habit.

Period-card days left include the selected day: Thursday through Sunday is four days, Wednesday through Sunday is five days, and the final day is one day. Build completion replaces the countdown with “Done this week/month/year”; limit habits remain pending until the period ends.

**Why:** The user clarified that Thursday at 1am offers four days, not three. Count remaining calendar opportunities, not only days after the selected day. Limit success must remain compatible with the original end-of-period scoring rule.

**How to apply:** Use the selected date and configured week start, not wall-clock today.

Once a weekly, monthly or yearly habit is completed, earlier eligible dates in that same period show completion too. Daily habits remain day-by-day. Keep original log dates and selected-date amounts; do not duplicate or backdate entries. Multi-day limits still cannot complete before the actual period ends.

**Why:** The user clarified that a non-daily goal belongs to the whole period, rather than only the day on which the target was reached.

**How to apply:** Share period-wide completion between cards, calendar shading and streak/rate calculations. Do not override pre-start, skipped or inactive dates. Incomplete periods and their days-left labels remain based on the selected date.

All local-notification features must share one iOS pending-notification budget. Reminder definitions remain unlimited; only upcoming deliveries are capped. Reserve a slot for a running countdown and never cancel notifications not owned by Tally.

**Why:** iOS allows 64 pending notifications; future quit milestones must not each allocate a separate 64-item schedule or be erased by reminder refreshes.

**How to apply:** Integrate later notification features into the shared rolling planner rather than independently scheduling them. Replenish on open, foreground and data/settings changes. A spring-forward reminder time that does not exist is skipped; fall-back wall-clock times fire once.
