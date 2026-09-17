---
name: PvP duel state authority
description: Durable constraints for live dungeon PvP state, disconnects, and loot settlement.
---

Live PvP must retain a server-side battle snapshot for both participants and settle both resulting account states in one database transaction. A disconnected client cannot be required to provide state or action input for the duel to finish.

**Why:** A client autosave or disconnect during a duel can otherwise overwrite authoritative battle state or leave the winner's transferred loot and loser's death state split across separate writes.

**How to apply:** Block ordinary client saves while a duel is active, use server timers for missing turns, fall back to the battle snapshot when a participant is offline, and atomically persist both accounts before notifying connected clients.