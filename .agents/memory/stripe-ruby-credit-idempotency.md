---
name: Stripe ruby credit idempotency
description: Durable transaction rule for applying Stripe-funded ruby purchases exactly once.
---

# Stripe ruby credit idempotency

Use the Stripe Checkout session ID as the unique idempotency key for ruby credits. Recording that key and updating the player's balance must happen in the same database transaction, with the player row locked before rewriting its game-state balance.

**Why:** success-page refreshes, provider retries, and concurrent requests can all process the same paid session more than once. A process-local lock cannot protect multiple requests or server instances, and a separate ledger write can leave payment and balance state inconsistent after a failure.

**How to apply:** insert the session into the application-owned credit ledger with conflict-ignore semantics. Only the transaction that inserted the key may mutate the balance; duplicates are logged and return without changing player state.

Signed `checkout.session.completed` webhooks are the durable fulfillment trigger; the browser success page is only a redundant fast path. Both must retrieve the Checkout session from Stripe, derive the player and ruby amount from server-controlled session/product metadata, and invoke the same idempotent transaction.

**Why:** browser redirects are not guaranteed when a buyer closes the payment page, while webhook delivery is retried by Stripe. Sharing one resolver prevents the two paths from interpreting a purchase differently.

**How to apply:** verify the webhook signature before parsing or fulfilling its event. Return an error on transient fulfillment failure so Stripe retries; rely on the session ledger to absorb duplicate and out-of-order delivery.

Online saves and server-originated ruby credits must share an account-level critical section. A successful credit updates every matching live session, increments its state revision, and sends the reconciled snapshot immediately; revision-less saves must not lower that balance.

**Why:** an old client snapshot can arrive after Stripe has committed and otherwise overwrite the paid balance in memory or in the database.

**How to apply:** route any new server-side account mutation or dirty-cache flush through the same lock, and treat a revision bump as invalidating all snapshots created before the credit.