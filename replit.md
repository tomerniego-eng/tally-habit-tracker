# Tally

A private, on-device iPhone habit tracker. Phases 1–5 are implemented, with an optional Friends section.

## Run & Operate

- Managed workflow: `artifacts/tally: expo`.
- `pnpm --filter @workspace/tally run typecheck` — check the mobile package.
- `pnpm --filter @workspace/tally run test` — pure calculation tests, run in Australia/Sydney.
- Use Replit's **Preview on your phone** panel and scan its QR code with an iPhone running Expo Go.
- Core tracking remains on-device. Optional AI writing prompts and Friends use the shared API; server credentials are never bundled into the app. Friends uses Clerk accounts and Postgres for private connections, explicit per-friend progress snapshots and encouragement—not full tracking histories or Journal data.

## Stack

- Expo, React Native, TypeScript, Expo Router.
- Native persistence: expo-sqlite with transactional, versioned schema migrations.
- Reanimated, SVG progress rings, local haptics.

## Where things live

- `artifacts/tally/app/` — tab screens, templates, habit editor/details, archived habits.
- `artifacts/tally/lib/` — data types, pure date/progress/streak logic, templates, sample generator, local storage.
- `artifacts/tally/contexts/HabitContext.tsx` — shared state, serialized durable mutations.
- `artifacts/tally/constants/colors.ts` — light/dark themes.
- `artifacts/tally/tests/` — calculation, notification-adapter and SQLite persistence tests.
- The original six-phase user brief is preserved in `.local/conversation-workspace/files/attached_assets/Pasted-Build-a-personal-habit-tracking-iPhone-app-with-Expo-Re_1791360483240.txt`.

## Architecture decisions

- Native data uses SQLite; web preview data uses browser-local storage and is deliberately separate. Do not replace native SQLite with a server or AsyncStorage.
- Local date keys and calendar arithmetic must not use UTC ISO dates or fixed 24-hour millisecond increments. DST-aware local calendar boundaries are essential.
- Limit periods succeed only after they end; unfinished current periods never reset streaks. Skips preserve, but do not extend, streaks.
- Logged amounts on historical dates use only logs through that date's end; today is evaluated so far. Daily completion stays day-by-day. Once a weekly/monthly/yearly goal is completed, completion status, calendar shading and streak credit cover the same period's earlier eligible dates, without moving logs. Multi-day limits gain this credit only after the actual period ends. Incomplete-period amounts remain selected-date snapshots. Best streak retains earlier earned snapshots even if later subtraction or skipping changes a period.
- Inactive ranges use inclusive archive/pause starts and exclusive restore ends. Dates before an archive stay visible, regardless of the current archive-management flag.
- Old archived habits had no timestamps. Upgrading starts their open range on the upgrade's effective date; inventing an earlier date would silently hide retained history.
- Custom amounts default to updating the tap increment; switching this off logs once only. Save the amount and increment in one transaction.
- Editing goals/type/period/schedule re-evaluates retained logs; the editor warns about this.
- Sample data is opt-in and clears only sample habits and their entries. Reloading replaces existing sample history, never personal history.

## Product

Phase 1: build/limit habits; daily/weekly/monthly/yearly goals; increments and custom logs; skip/subtract/notes; historical date selection; streaks and completion rate; 61 templates; create/edit/archive/restore/delete; drag order; haptics, celebrations, system dark mode; day/week boundaries; opt-in 100-day sample data.

Phase 2: persistent stopwatch/countdown timers with adjustable finish logging; unlimited saved fixed/interval reminders; local notification permission/deep links and a rolling notification schedule; appearance, accent, sound and notification settings; selected-date period countdowns on weekly/monthly/yearly cards.

Phase 3: multiple quit trackers; tracking-first dashboard with quit-type-specific elapsed labels and optional money/time saved; total-hour/day/week live counters; calendar anniversaries and custom milestones; reasons/photos; urge logging and follow-ups; “Feeling an urge?” support with breathing and contacts; insights; preserved reset attempts; cautious recovery information; date-gated Today confirmations and past-day confirmations with independent notes. Quotes, pledges and the old daily reviews are no longer exposed; stored legacy data remains compatible. The replacement brief is `attached_assets/0_phase-3-brief_1791383744884.md`, with later user direction in agent memory.

Phase 4: Report includes archived history, year heatmaps, month calendars, daily/weekly/monthly totals, streaks, 7/30/90/365-day period-based completion rates, overall trends, weekday comparisons and consistency ranking. Goal-free Measure habits accept signed/zero readings; latest reading per day and a trailing seven-calendar-day average replace completion goals. Journal has one editable mood check-in per day with tags, optional note/photo, combined habit and quit-note timeline, search/filters/bookmarks, mood calendar and cautious matched-day mood associations. Prompts are opt-in. Native schema upgrades are additive and transactional; browser preview history remains separate.

Phase 5: calendar-date vacation pauses for all or selected ordinary habits reuse neutral inactive-period scoring and streak freezing, without stopping quit counters. Settings → Data safety exports complete JSON (including embedded reason/journal photos) and CSV logs, validates imports before writes, and supports conservative Merge or confirmed Replace. Restore intent is documented in agent memory. Native restore uses one SQLite transaction; prepared photo files are removed on write failure. Exported files are private, unencrypted local files, not automatic cloud backups.

Monthly export reminders are optional, share the existing notification capacity and fire on the first at local 10:00. Device lock uses supported system authentication and covers the app when backgrounded; Face ID requires a development build rather than Expo Go. English lookup phrases live in `artifacts/tally/locales/en.json`; regenerate with `pnpm --filter @workspace/tally run i18n:extract`. Shared UI text/buttons and alerts use the translation lookup; additional languages are not enabled yet. Settings supports system or selected number formatting and the existing currency choice. First-launch onboarding is optional and replayable without duplicate starter names; existing installations do not get forced into it.

Do not begin Phase 6 until the user explicitly requests it.

Writing suggestions: habit-reason and mood-note fields use genuine AI-generated sentence/question placeholders. The API accepts only habit name/kind or a generic journal request, never notes, reasons, moods, tags, photos or history. Suggestions rotate only in empty unfocused inputs and are never assigned to form values. Offline/provider failures leave ordinary writing/saving available. The AI endpoint remains stateless and uses managed OpenAI server credentials. Small in-memory batches and generation budgets limit requests. SDK credentials must remain server-only. Ordinary habit start time is no longer exposed; legacy timestamps remain compatible. Take medication is an editable Health template, with no dosage or timing advice.

Friends is an explicitly requested social extension, not permission to migrate private tracking or implement unrelated later-phase features. Accounts are optional; no sign-in gate wraps core screens. Each mutually accepted friendship defaults to no sharing. Users choose summary-only or selected goal-habit snapshots for each friend. Summary uploads contain numeric daily-streak aggregates only; detailed snapshots allowlist progress/streak fields. Never upload full habit objects, notes, reasons, photos, quit records or Journal entries. Weekly/monthly/yearly streaks retain their own units. Removing/blocking/reconnecting never restores previous sharing. Account deletion removes social data and identity, not local tracking. Social preference storage is separate from personal backups and bound to account plus connection generation.

Report Overview now keeps one panel cycling year heatmap, month calendar and trend plus the consistency ranking. All overall views share combined goal-habit-day/scheduled-quit-check-in scoring. Ranking retains goal-period scoring, with its range also controlling the trend. Report selection uses one searchable dropdown, not previous/next habit arrows.

## User preferences

- Complete ONLY the current phase, then stop, summarize, explain how to test in Expo Go, and wait for the user to say **"next phase"**.
- Phases 1–5 must run in Expo Go. No custom native modules before Phase 6.
- No accounts, tracking backend, ads, paywalls, or artificial caps on habits, reminders, or entries. Writing and tracking history stay on the device. The user-approved AI prompt feature sends only a habit name/kind or a generic journal topic; generation limits apply only to AI calls, never tracking.
- Keep business calculations in pure, tested functions.
- Australia-aware local dates, default midnight day boundary and Monday week start.
- User specifically wants editable emoji habit icons, despite generic icon-only design guidance.
- No to-do list or calendar/schedule page.

## Gotchas

- Never drop or reset the native database to change schema; append a migration.
- Do not start the Expo server directly from the shell; restart the managed workflow.
- Follow Expo's managed sign-in instructions in **Preview on your phone** if Expo Go requests sign-in. Do not run manual Expo/EAS authentication.
- Browser preview verification is not a physical-iPhone runtime verification; haptics and native SQLite require Expo Go on an iPhone.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
