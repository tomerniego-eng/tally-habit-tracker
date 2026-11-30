---
name: Backup restore intent
description: Why merging existing tracking history is intentionally conservative and restores retain the device lock.
---

Merge is an additive import of new habits/quit trackers and missing mood entries, not a way to append another version of an existing habit or quit attempt. Keep existing history and settings intact; use a clearly confirmed Replace for a full snapshot restore.

**Why:** Records with the same tracker identity can have different goals, quit dates or reset attempts. Mixing those histories without resolving their meaning could change past completion and milestones silently.

**How to apply:** When extending merge behavior, preserve this default unless the user explicitly asks for conflict resolution. Detect inconsistent ID collisions rather than silently dropping new history.

Retain the current phone's lock preference when restoring a backup.

**Why:** A backup from an unlocked device must not disable the recipient's protection; a backup must not enable unsupported authentication either.

**How to apply:** Treat device authentication as device-local security state, not portable tracking data.
