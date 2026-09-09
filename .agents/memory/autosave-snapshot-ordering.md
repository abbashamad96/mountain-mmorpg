---
name: Autosave snapshot ordering
description: Durable rules for keeping multiplayer game snapshots ordered while gameplay changes rapidly.
---

Autosaves must be triggered by gameplay-state changes, not by server revision acknowledgements. Keep at most one save in flight and coalesce later changes into the newest pending snapshot.

**Why:** treating every revision acknowledgement as an autosave dependency creates a continuous save loop. Multiple snapshots can then use the same revision, causing the later conflict response to reload an older dungeon run with stale inventory and depth.

**How to apply:** capture the latest game state after gameplay changes, send it with the current revision only when no save is active, and after an acknowledgement send only the newest queued snapshot using the newly confirmed revision.