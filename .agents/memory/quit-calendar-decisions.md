---
name: Quit calendar and quote decisions
description: Product interpretations that must stay consistent for quit counters, savings and anniversary celebrations.
---
The largest card element is an elapsed HH:MM:SS clock, not the current wall-clock time. It wraps hours at 24 physical hours; the separately labelled calendar-day total retains local-calendar anniversary rules.

**Why:** The user chose elapsed time with hours 00–23, while existing calendar-day counting and savings must remain unchanged.

**How to apply:** Do not derive calendar-day totals by dividing elapsed milliseconds by 24 hours. Keep calendar-selected custom milestones fixed to their selected dates; old duration milestones remain relative. Only milestones within the current attempt count for it.

Quit dates include a local wall-clock time and may predate the Unix epoch. Calendar-day progress and daily savings opportunities follow local-day anniversaries, including 23/25-hour days; total-hours counters measure elapsed physical hours. Monthly/yearly savings projections use the current calendar month's/year's length, not fixed 30/365-day estimates.

**Why:** The user explicitly requested actual calendar days and leap-year accuracy. Daily spending/time opportunities should not lose a fraction of a day simply because daylight saving starts.

**How to apply:** Preserve the distinction between calendar counters and elapsed hours. If changing the projection convention, explicitly label the new convention rather than silently changing amounts.

The user requires every yearly anniversary to get its own celebration, including years between the five-year major milestones after year ten. Do not silently acknowledge old anniversaries as a group when the user celebrates only one.

**Why:** The brief separately lists the major milestone cadence and says “Every yearly anniversary gets its own celebration.”

**How to apply:** Keep historical anniversary access and individual celebrations after resetting an attempt; avoid forcing a succession of old modal dialogs for a decades-old tracker.

