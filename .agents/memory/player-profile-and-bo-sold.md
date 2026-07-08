---
name: Player profile viewing + bo_sold auto-removal idempotency
description: How player profiles are fetched (no prior mechanism existed) and why quicksell/AH code can call bag-removal helpers optimistically without double-removal bugs.
---

## Player profile viewing
No client→server mechanism existed for viewing another player's profile before this feature. Added WS message pair:
- Client sends `get_player_profile` with `{ username }`.
- Server responds `player_profile` (public summary: level, equippedItems, craftingSkillLevel, salvagingSkillLevel, online) or `player_profile_fail` if the user doesn't exist.
- Server looks up online players via the in-memory `players`/`getPlayerByStableId` map first (uses live `cachedGameState`), falling back to `dbGetUser` for offline players.

**Why:** Keeps sensitive fields (gold, session tokens) out of the public payload, and avoids a DB read for players who are already connected.

**How to apply:** Any future "view other player" feature (leaderboards, trade requests, etc.) should reuse this same online-first/DB-fallback lookup pattern rather than inventing a new one.

## bo_sold client-side removal is idempotent by id
`MultiplayerContext`'s `bo_sold` handler removes Equipment/Chest/Potion/Tool from the local bag by item id (`removeItemFromBag`/`removeChestFromBag`/etc.), and removes materials by count with a guard (`existing.count >= msg.count`).

Because id-based removal is a no-op if the id is already gone, calling the same removal helper optimistically (e.g. right when quicksell is triggered, before the server's `bo_sold` echo arrives) is safe — it will not double-delete or throw. Only material removal needs the count-based guard to avoid over-subtracting, and that guard already exists in the `bo_sold` handler.

**Why:** Confirmed while wiring quicksell — avoids being overly cautious about skipping optimistic UI updates out of fear of double-removal.

**How to apply:** When adding new sell/consume flows for Equipment/Chest/Potion/Tool, it's fine to optimistically remove by id immediately; don't add extra dedup guards for those types.
