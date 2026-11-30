---
name: Native touch target layout
description: Native flex-row title sizing can differ from the web preview when a press animation wraps an inner styled view.
---
Put flex sizing on the outer native pressable when a tappable title must share a row with sibling controls. Styling only an inner animated view does not give the outer touch target the same flex behaviour.

**Why:** Quit titles appeared in the browser but were repeatedly reported as missing on the phone. The animated touch wrapper sized its child, while the outer pressable had no flex allocation; nested title content could collapse on native.

**How to apply:** Use an explicitly sized native Pressable for layout-sensitive card headers and percentage-width selector grids, including a flexible text container where needed. A browser screenshot alone cannot establish native flex behaviour. Do not change a shared animation wrapper globally without auditing existing touch-target layouts.

Assign button roles to individual controls, not globally to the shared animated touch wrapper.

**Why:** Habit cards contain their own action controls. React Native Web can turn a button-role parent and its inner controls into invalid nested HTML buttons.

**How to apply:** Preserve card containers' existing semantics and add explicit roles/labels to standalone buttons, chips and icon controls.
