---
name: Render schema bootstrap
description: Deployment constraint for database tables when the API is run on Render.
---

When this app is deployed outside Replit Publish on Render, a new Drizzle table is not automatically created as part of deploying the server bundle. Schema additions used during startup must have an idempotent bootstrap path, or the first query can fail against an older database.

**Why:** The app's authentication path may query new account data immediately after login, so a missing table can surface as a login failure instead of a feature-only failure.

**How to apply:** Keep startup DDL guarded with CREATE TABLE IF NOT EXISTS for Render-managed databases, and make optional feature-status queries non-blocking for authentication.