import http from "http";
import app from "./app";
import { logger } from "./lib/logger";
import { attachWebSocketServer } from "./lib/websocket";
import { pool } from "@workspace/db";
import { runMigrations } from "stripe-replit-sync";
import { getStripeSync } from "./stripeClient";

/**
 * Render deployments use an existing external PostgreSQL database and do not
 * automatically apply Drizzle schema changes. Keep the account table
 * compatible with the current auth code before the server accepts traffic.
 * Every statement is additive and safe to run on already-current databases.
 */
async function ensureUserAuthColumns() {
  await pool.query(`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS email TEXT,
      ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS verification_token TEXT,
      ADD COLUMN IF NOT EXISTS verification_token_expires BIGINT,
      ADD COLUMN IF NOT EXISTS reset_token TEXT,
      ADD COLUMN IF NOT EXISTS reset_token_expires BIGINT,
      ADD COLUMN IF NOT EXISTS game_state JSONB,
      ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT,
      ADD COLUMN IF NOT EXISTS last_seen_at BIGINT,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW()
  `);
  logger.info("User auth columns verified");
}

async function ensureSocialTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS friends (
      id SERIAL PRIMARY KEY,
      user1 TEXT NOT NULL,
      user2 TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trades (
      id TEXT PRIMARY KEY,
      initiator TEXT NOT NULL,
      recipient TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      initiator_offer JSONB NOT NULL DEFAULT '{}'::jsonb,
      recipient_offer JSONB NOT NULL DEFAULT '{}'::jsonb,
      initiator_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
      recipient_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      channel TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      sender_username TEXT,
      sender_name TEXT NOT NULL,
      recipient_username TEXT,
      text TEXT NOT NULL,
      created_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS login_rewards (
      username_lower TEXT PRIMARY KEY REFERENCES users(username_lower) ON DELETE CASCADE,
      daily_period TEXT,
      weekly_period TEXT,
      monthly_period TEXT,
      updated_at BIGINT NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS quest_state (
      username_lower TEXT PRIMARY KEY REFERENCES users(username_lower) ON DELETE CASCADE,
      quests JSONB NOT NULL DEFAULT '[]'::jsonb,
      points INTEGER NOT NULL DEFAULT 3,
      point_cap INTEGER NOT NULL DEFAULT 3,
      slots INTEGER NOT NULL DEFAULT 4,
      next_point_at BIGINT NOT NULL DEFAULT 0,
      next_slot_at BIGINT NOT NULL DEFAULT 0,
      updated_at BIGINT NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS stripe_ruby_credits (
      session_id TEXT PRIMARY KEY,
      username_lower TEXT NOT NULL REFERENCES users(username_lower) ON DELETE CASCADE,
      rubies INTEGER NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  logger.info("Social tables verified");
}

async function initStripe() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    logger.warn("DATABASE_URL not set — skipping Stripe init");
    return;
  }

  // FORCE BYPASS ON RENDER: Skip if no real Stripe Secret Key is present
  if (!process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY === "mock_key") {
    logger.warn("⚠️ Running outside of Replit with no valid STRIPE_SECRET_KEY. Skipping Stripe sync entirely.");
    return;
  }

  try {
    await runMigrations({ databaseUrl });
    const stripeSync = await getStripeSync();
    const webhookBaseUrl = `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}`;
    await stripeSync.findOrCreateManagedWebhook(`${webhookBaseUrl}/api/stripe/webhook`);
    stripeSync.syncBackfill().catch((err: unknown) => 
      logger.error({ err }, "Stripe backfill error")
    );
    logger.info("Stripe initialized");
  } catch (err) {
    logger.error({ err }, "Stripe init failed — payments unavailable");
  }
}


const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

await initStripe();
await ensureUserAuthColumns();
await ensureSocialTables();

const server = http.createServer(app);

attachWebSocketServer(server).then(() => {
  server.listen(port, (err?: Error) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }
    logger.info({ port }, "Server listening");
  });
}).catch((err) => {
  logger.error({ err }, "Failed to attach WebSocket server");
  process.exit(1);
});
