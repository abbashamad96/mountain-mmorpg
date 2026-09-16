---
name: WebSocket bandwidth protocol
description: Durable rules for keeping multiplayer synchronization authoritative without repeatedly sending full collections.
---

Routine quest progress and marketplace mutations must be sent as compact deltas. Full quest, Auction House, and buy-order snapshots are reserved for initial synchronization and explicit refresh requests.

**Why:** Full collection broadcasts multiplied payload size by gameplay frequency and connected-player count. A second application heartbeat also generated continuous traffic despite the server already maintaining the socket with native WebSocket pings.

**How to apply:** When adding frequently repeated multiplayer events, send only changed or removed records and merge them on the client. Keep one full-snapshot path for connection recovery. Do not add an application-level heartbeat while the server-native heartbeat remains active.