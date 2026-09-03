---
name: Stripe ruby credit idempotency
description: Durable transaction rule for applying Stripe-funded ruby purchases exactly once.
---

# Stripe ruby credit idempotency

Use the Stripe Checkout session ID as the unique idempotency key for ruby credits. Recording that key and updating the player's balance must happen in the same database transaction, with the player row locked before rewriting its game-state balance.

**Why:** success-page refreshes, provider retries, and concurrent requests can all process the same paid session more than once. A process-local lock cannot protect multiple requests or server instances, and a separate ledger write can leave payment and balance state inconsistent after a failure.

**How to apply:** insert the session into the application-owned credit ledger with conflict-ignore semantics. Only the transaction that inserted the key may mutate the balance; duplicates are logged and return without changing player state.