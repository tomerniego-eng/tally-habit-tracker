---
name: Native and web drag behaviour
description: Gesture-only lift animations do not prove ordering works; web and native drag may need separate implementations.
---
Verify an actual pointer or touch movement, changed saved order and reopening persistence. A lifted card alone is not evidence that dragging works.

**Why:** The native gesture-based draggable list lifted cards in the web preview without moving or saving their order, and emitted no runtime error. A separate pointer-based web path was needed.

**How to apply:** Keep web DOM handling in platform-specific web files, not the phone implementation. Preserve the native gesture path. Test both directions after gesture changes.

For handles near the top of a card, choose web drop destinations using the pointer position relative to the measured rows, not the dragged card's centre.

**Why:** Centre-based hit testing let downward dragging work but required an unexpectedly large upward movement; a real upward-drag test failed despite a successful downward test.

**How to apply:** Account for scrolling and variable card heights, and include an upward header-grip regression when changing destination calculations.

Native style shorthands are not DOM CSS. Use shared explicit left/right or top/bottom values when a platform adapter forwards styles directly to an HTML element.

**Why:** Forwarding native horizontal padding directly to the web scroller removed the card gutters, although the same style worked on the phone.

**How to apply:** Do not assume a type cast converts React Native styles into CSS; translate aliases or pass properties that both platforms support.

Today quit-card dragging should match the smooth motion of ordinary habit cards, but not their fixed-slot geometry.

**Why:** The user reported that quit dragging felt less smooth, then approved the animation refinement with “Amazing”. Quit check-ins can have different heights because of notes and confirmation states, so copying the habit-row slot size would break positioning.

**How to apply:** Keep finger movement off the per-event React render path, animate neighbouring cards, and retain measured heights and scroll-aware coordinates. Clear displaced offsets when ending or cancelling a drag.
