---
name: Native SDK API documentation mismatch
description: Native Expo API mismatches, Android Expo Go import restrictions and diagnostic-launcher limits.
---
Use the installed native SDK's actual declarations and exports when implementing phone integrations; inline examples can describe an older API.

**Why:** Expo Contacts SDK 57's Contact examples show camel-case field enum members, but the installed API exports uppercase members. Copying the examples produced type errors.

**How to apply:** Check the current field enum and modern Contact API instead of copying older snippets or deprecated compatibility wrappers. Native permissions and picker presentation require verification on a phone; browser fallback checks do not verify them.

An Android Expo Go remote-push error during startup can come from SDK import-time registration, even when Tally only uses local reminders. The following missing-route-export warnings may be cascading errors, not broken screen components.

**Why:** The notification SDK's eager push-token listener threw during import on Android Expo Go, while iOS and browser checks passed. Its compatible patch guarded that listener, but a subsequent phone screenshot still showed a missing topic-subscription native module imported by the SDK's root barrel. Version alignment alone did not establish Expo Go runtime compatibility.

**How to apply:** Check Expo dependency alignment and native notification bootstrap before rewriting valid route exports or disabling local reminders. Tally only needs local notifications: do not eagerly import remote-push/topic features. Verify both native bundle graphs exclude unsupported modules, and preserve reminder scheduling and tap behaviour in regression tests. A successful bundle build alone does not prove native modules exist on a phone.

A diagnostic launcher failure is not itself evidence that app configuration is invalid.

**Why:** The Expo doctor launcher repeatedly exited before its checks while the same project's direct Expo configuration command and dependency-alignment check succeeded.

**How to apply:** Distinguish tool-launch failures from app errors, report the limitation, and use targeted checks rather than repeatedly changing working application code.
