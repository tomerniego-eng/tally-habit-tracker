---
name: Reporting semantics
description: Report denominators, percentage units and rolling-window boundaries
---

Keep the different Report denominators explicit: individual goal habit rates and goal rankings count each goal period once; the overall calendar and trend count goal habit-days plus applicable daily quit check-ins. Measures and neutral skipped/paused periods are excluded. Weekday comparisons omit Today and unfinished unmet periods; a build goal reached early can credit its applicable past days before the period ends.

**Why:** Shared weekly/monthly/yearly completion intentionally applies across the period's calendar days, but treating every credited day as a separate goal period would inflate per-habit consistency. The user specifically asked whether completion meant only daily tasks.

**How to apply:** Explain the denominator beside the relevant report and distinguish provisional overall completion from scored periods. Closed over-limit periods count as unsuccessful, not absent.

Quit consistency measures scheduled confirmations, never inferred sobriety from an elapsed timer. Past scheduled days without a confirmation count as unconfirmed, not a recorded relapse. Off-days are excluded. Each tracker's Today is left out until its own confirmation time unlocks, unless already confirmed. Quit rankings score past applicable days plus an already-confirmed Today; weekdays still exclude Today.

**Why:** The user explicitly wants quit trackers included in consistency because they also appear on Today. The independent continuous counters must not invent daily confirmations or turn missing check-ins into relapses.

**How to apply:** Reuse the existing logical-day, attempt attribution and unlock rules. Count one record per tracker/day and retain historical attempts. Existing quit archives do not record inactive date ranges, so report only their saved check-ins rather than guessing absent days; more precise archive history requires recording those ranges first.

Include quit check-ins consistently in the Report heatmap, Today's calendar and Today's completion summary, and label their inclusion explicitly.

**Why:** The user repeated that quit trackers must be included in the heatmap after Report was updated; the separate Today calendar still used habit-only scoring.

**How to apply:** Use the same combined daily calculation on these surfaces, including quit-only setups. Refresh at the confirmation cutoff and on app resume, not every second; keep missing check-ins distinct from relapse and never alter elapsed counters.

The rolling trend uses completed/scheduled counts over seven calendar days, including available history before the visible chart range; a busy day has more weight than a quiet day. A whole window without scheduled goals is absent, not zero.

**Why:** The first visible point should not change its calculation merely because the user changes the displayed range. Omitting prior history shortens the first six windows.

**How to apply:** Keep the trend in percentage units end to end (0–100), unlike fractional weekday rates (0–1). Convert overall percentages to fractions only at the calendar-shading boundary. A second percentage conversion previously plotted normal sample results outside the trend; directly clamping a percentage to one made every positive calendar day look fully completed.

Use distinct semantic colours for overall calendar states, with clearly labelled quarter-range bands for partial completion. Keep exact percentages in the selected-day detail rather than relying on subtle colour intensity.

**Why:** The user found the overall heatmap's shades difficult to distinguish compared with individual habit calendars, then clarified that 20% and 80% days must look different rather than sharing one partial colour.

**How to apply:** Keep the legend and cells on the same theme-aware palette, independent of the user's chosen accent colour. A partial day must remain visibly different from a fully completed day.
