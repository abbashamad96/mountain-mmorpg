---
name: Quest authority and timers
description: Durable authority, reward-locking, and refill rules for the multiplayer quest economy.
---

# Quest authority and timers

Quest inventory, progress, points, upgrades, refreshes, and claims are server-owned state. Never move editable quest progress into the client game-state snapshot or trust client-supplied rewards, completion flags, requirements, or quest identifiers beyond selecting an existing server-issued quest.

**Why:** the general game save accepts broad client state for compatibility, while quests award premium currency and tradable chests. Keeping a separate authoritative ledger prevents ordinary save reconciliation from overwriting or forging the quest economy.

**How to apply:** clients report successful gameplay event facts only. The server maps those events to objectives, clamps progress, serializes account mutations, and returns authoritative snapshots.

Quest rewards are calculated and stored when the quest is generated. XP uses the full XP requirement of the player's current level at creation time, ignoring partial progress within that level.

**Why:** later level changes must not reroll or silently alter an accepted quest's payout.

**How to apply:** every path that creates a quest—including hourly refill and paid refresh—must receive the current `xpToNext` value and persist the resulting immutable reward.

Completed or claimed slots remain empty until universal exact-hour processing fills at most one empty slot per elapsed boundary. Purchased slots also wait for that boundary.

**Why:** immediate replacement would bypass the shared refill cadence and let collection timing create extra quests.

**How to apply:** claims schedule the next hour boundary; timer catch-up processes one slot per elapsed hour and stops at the purchased slot count.

Gameplay quest events, refreshes, slot fills, quest claims, and login rewards must wait for a concurrent account save rather than being rejected.

**Why:** batch salvage can overlap autosave; rejecting on lock contention silently loses otherwise valid server-authoritative quest progress.

**How to apply:** serialize gameplay facts, refreshes, slot fills, quest claims, and login rewards with the account-state lock; keep duplicate-sensitive refresh/add/upgrade requests reject-on-overlap.

Account saves wait behind an in-flight quest mutation before validating and persisting the submitted snapshot.

**Why:** rejecting the save during dungeon exit can reload the server's still-in-dungeon snapshot and undo the local exit transition.

**How to apply:** keep the save's revision check inside the account lock so an exited snapshot can persist after the quest-exit mutation, while stale revisions still receive a conflict.

Map-specific quest progress earned inside the dungeon is deferred until exit and is applied only to quests for the map the player entered from; monster kills use that entry map immediately, while dungeon exploration/material progress remains deferred.

**Why:** the dungeon is not one of the overworld maps, so treating its event context as matching every map-specific quest caused progress to appear on the wrong objectives.

**How to apply:** map-specific quests retain their map identity when generated in the dungeon; monster events report the entry map directly, while other map-specific events accumulate hidden pending dungeon progress and flush against the saved entry map on exit. Global quests may continue progressing immediately.