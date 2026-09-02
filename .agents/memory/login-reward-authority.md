---
name: Login reward authority
description: Rules for preserving secure, non-accumulating daily, weekly, and monthly login claims.
---

Login reward eligibility and grants must remain server-authoritative. Periods are calendar keys in America/New_York: day, Monday-starting week, and month. Unclaimed periods expire rather than accumulating.

**Why:** Device clocks, reconnects, multiple sessions, and rapid repeated requests must not produce duplicate rewards. A claim marker and the rewarded game state need to commit together so a partial failure cannot consume or duplicate a reward.

**How to apply:** Keep eligibility in a dedicated per-account ledger and update it in the same database transaction as the granted game state. The client may display status and request a claim, but must not calculate or persist claim authority.