---
name: Trade system architecture
description: How the player-to-player trade system is structured across DB, server WS, and client.
---

## Rule
Trades are DB-backed and complete only when both players are online simultaneously (online-completion only).

## Structure
- **DB**: `trades` table — id, initiator, recipient, status, initiatorOffer (jsonb), recipientOffer (jsonb), initiatorConfirmed, recipientConfirmed, createdAt, updatedAt (bigint ms timestamps).
- **Server** (`websocket.ts`): `dbGetTrade`, `dbCreateTrade`, `dbUpdateTrade`, `dbGetActiveTradesForUser`, `dbGetActiveTradeBetween`, `dbGetTradeHistory`, `tryExecuteTrade`. WS handlers: `trade_request`, `trade_respond`, `trade_update_offer`, `trade_confirm`, `trade_cancel`, `trade_list`, `trade_get_history`. Active trades sent on auth_ok/login.
- **Client** (`MultiplayerContext.tsx`): `Trade`, `TradeOffer`, `IncomingTradeRequest` types. State: `activeTrades`, `incomingTradeRequest`, `tradeError`. Functions: `requestTrade`, `respondTrade`, `updateTradeOffer`, `confirmTrade`, `cancelTrade`, `refreshTrades`. `trade_completed` applies gold/item deltas via game context.
- **UI**: `TradeModal.tsx` (full offer editor, pending/active states). `🔁` button in game HUD appears when active trades or incoming request exist.

## FantasyButton variants
Only `"gold" | "ruby" | "sapphire" | "emerald" | "amethyst" | "ember" | "dark"` — no `"primary"`.

## Why
Online-completion keeps server validation simple: check cachedGameState for gold/item existence at confirm time. Async delivery pattern (like AH) not needed since both must be online anyway.
