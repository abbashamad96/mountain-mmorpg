---
name: WebSocket handler mutate-before-validate bug pattern
description: Guard against committing shared/persisted state before all per-branch validation checks pass in multi-type WS message handlers.
---

## The pattern

In `artifacts/api-server`'s WebSocket handlers, a message type that branches by
item type (e.g. `bo_fill` handling material vs. equipment vs. chest vs. potion
vs. tool) is tempting to write with a single "shared" mutation applied once up
front, then per-branch validation after. That ordering is a bug: if a later
branch's validation fails, the shared mutation already happened and corrupts
state (e.g. a buy order's `filled` counter incrementing on a failed match).

**Why:** This exact bug shipped twice under the same buy-order-fill feature
before being caught — the first fix only patched null-guards on `.find()`
results, not the mutate-then-validate ordering itself.

**How to apply:** When a handler has multiple type branches with different
validation requirements, extract the shared "commit" step (state mutation +
persistence) into its own function/closure and call it only after the
specific branch's validation has fully passed — never before. Also wrap the
whole handler body in try/catch and always respond with an explicit failure
message (e.g. `..._fail`) instead of letting an unexpected error crash the
connection.
