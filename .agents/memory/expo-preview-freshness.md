---
name: Mobile preview freshness
description: Diagnose device wording that disagrees with the workspace and served Expo bundles
---
When a user reports old wording after a change, verify the actual served native and web bundles and identify the client/build they are opening before making further UI edits.

**Why:** The user repeatedly saw the old quit-exclusion explanation even though the source and live iPhone/web bundles both contained the inclusion explanation. Source inspection and empty-state screenshots alone did not explain the mismatch.

**How to apply:** Distinguish Expo Go, the workspace web preview and published/installed builds. Establish which server/build the client loads, then address refresh or publication as appropriate. Do not reinstall or clear app storage as a refresh fix: Tally's native records are local and must be protected.
