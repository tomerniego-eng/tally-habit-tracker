---
name: Native preview typing
description: React Native Web declaration gaps encountered when extracting Expo UI into the isolated design sandbox.
---
React Native Web's ambient declarations can omit or misdescribe runtime exports and native accessibility props. A valid native Expo component can therefore fail the sandbox's type check even though React Native Web renders it correctly.

**Why:** During the Quit extraction, the declaration package treated Platform as type-only, conflicted with the DOM StyleSheet global, and rejected valid View accessibility properties. The runtime implementation supported those features.

**How to apply:** Verify the installed declarations against runtime exports. Keep a small compatibility adapter inside the isolated preview; do not change the real mobile app's native imports or strip its accessibility to accommodate preview-only typing. Keep sample data isolated from device storage.

SVG also has real runtime differences: native accessibility booleans can leak into the web DOM, and SVG `onPress` can add native responder handlers that React DOM ignores. An SVG child can also prevent a surrounding chart pressable from selecting the intended point.

**Why:** Populated Report charts exposed an invalid DOM boolean and later ignored responder-handler warnings. A native/web accessibility branch fixed only the first issue; chart selection still needed a normal pressable event target. Empty-state screenshots could not exercise either path.

**How to apply:** Separate decorative SVG drawing from React Native Pressable hit targets where necessary. Disable pointer events on the drawing, keep date labels/selection accessibility on the pressables, and avoid SVG's web responder mixin. For date charts, assign each touch section its date/index directly: disabling SVG pointer events alone did not make parent local-coordinate selection reliable. Capture full browser console arguments before diagnosing a truncated warning. Distinguish these runtime fixes from sandbox-only declaration workarounds.
