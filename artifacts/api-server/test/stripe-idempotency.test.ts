import assert from "node:assert/strict";
import { afterEach, before, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import { db, pool, stripeRubyCreditsTable, usersTable } from "@workspace/db";
import type Stripe from "stripe";
import {
  creditRubyPurchase,
  fulfillRubyCheckoutSession,
} from "../src/routes/stripe.ts";
import { WebhookHandlers } from "../src/webhookHandlers.ts";

let fixtureUsername = "";

function gameState(rubies: number) {
  return {
    character: {
      level: 1,
      xp: 0,
      xpToNext: 1_210,
      rubies,
      materials: [],
      chestBag: [],
    },
  };
}

function stripeClient(sessionId: string, rubies: number) {
  return {
    checkout: {
      sessions: {
        retrieve: async () =>
          ({
            id: sessionId,
            payment_status: "paid",
            metadata: { username: fixtureUsername },
            line_items: {
              data: [
                {
                  price: {
                    product: {
                      id: "prod_rubies",
                      metadata: { rubies: String(rubies) },
                    },
                  },
                },
              ],
            },
          }) as unknown as Stripe.Checkout.Session,
      },
    },
    products: {
      retrieve: async () => {
        throw new Error("Expanded products should not be retrieved twice.");
      },
    },
  } as any;
}

function checkoutCompletedPayload(sessionId: string) {
  return Buffer.from(
    JSON.stringify({
      id: `evt_${sessionId}`,
      type: "checkout.session.completed",
      data: { object: { id: sessionId } },
    }),
  );
}

before(async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS stripe_ruby_credits (
      session_id TEXT PRIMARY KEY,
      username_lower TEXT NOT NULL REFERENCES users(username_lower) ON DELETE CASCADE,
      rubies INTEGER NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
});

beforeEach(async () => {
  fixtureUsername = `stripe_test_${process.pid}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2)}`;
  await db.insert(usersTable).values({
    usernameLower: fixtureUsername,
    username: fixtureUsername,
    passwordHash: "test",
    gameState: gameState(100),
  });
});

afterEach(async () => {
  await db.delete(usersTable).where(eq(usersTable.usernameLower, fixtureUsername));
});

test("repeated success processing credits one Checkout session once", async () => {
  const first = await creditRubyPurchase("cs_repeat_test", fixtureUsername, 250);
  const second = await creditRubyPurchase("cs_repeat_test", fixtureUsername, 250);

  assert.deepEqual(first, { credited: true, newRubies: 350 });
  assert.deepEqual(second, { credited: false, newRubies: null });

  const [user] = await db
    .select({ gameState: usersTable.gameState })
    .from(usersTable)
    .where(eq(usersTable.usernameLower, fixtureUsername));
  assert.equal((user.gameState as any).character.rubies, 350);

  const credits = await db
    .select()
    .from(stripeRubyCreditsTable)
    .where(eq(stripeRubyCreditsTable.usernameLower, fixtureUsername));
  assert.equal(credits.length, 1);
});

test("concurrent success processing credits one Checkout session once", async () => {
  const results = await Promise.all(
    Array.from({ length: 8 }, () =>
      creditRubyPurchase("cs_concurrent_test", fixtureUsername, 75),
    ),
  );

  assert.equal(results.filter((result) => result.credited).length, 1);
  assert.equal(results.filter((result) => !result.credited).length, 7);

  const [user] = await db
    .select({ gameState: usersTable.gameState })
    .from(usersTable)
    .where(eq(usersTable.usernameLower, fixtureUsername));
  assert.equal((user.gameState as any).character.rubies, 175);
});

test("success-page and signed-webhook races fulfill the same session once", async () => {
  const client = stripeClient("cs_success_webhook_race", 125);
  const fulfill = () =>
    fulfillRubyCheckoutSession("cs_success_webhook_race", undefined, client);

  const [successResult] = await Promise.all([
    fulfillRubyCheckoutSession(
      "cs_success_webhook_race",
      fixtureUsername,
      client,
    ),
    WebhookHandlers.processWebhook(
      checkoutCompletedPayload("cs_success_webhook_race"),
      "valid_signature",
      {
        sync: { processWebhook: async () => undefined } as any,
        fulfillRubyCheckout: fulfill,
      },
    ),
  ]);

  assert.ok(
    successResult.status === "credited" || successResult.status === "duplicate",
  );
  const [user] = await db
    .select({ gameState: usersTable.gameState })
    .from(usersTable)
    .where(eq(usersTable.usernameLower, fixtureUsername));
  assert.equal((user.gameState as any).character.rubies, 225);
});

test("webhook retries and out-of-order duplicates remain exactly once", async () => {
  const client = stripeClient("cs_webhook_retry", 40);
  let verified = 0;
  const dependencies = {
    sync: {
      processWebhook: async () => {
        verified++;
      },
    } as any,
    fulfillRubyCheckout: () =>
      fulfillRubyCheckoutSession("cs_webhook_retry", undefined, client),
  };
  const payload = checkoutCompletedPayload("cs_webhook_retry");

  await Promise.all([
    WebhookHandlers.processWebhook(payload, "signature", dependencies),
    WebhookHandlers.processWebhook(payload, "signature", dependencies),
    WebhookHandlers.processWebhook(payload, "signature", dependencies),
  ]);

  assert.equal(verified, 3);
  const [user] = await db
    .select({ gameState: usersTable.gameState })
    .from(usersTable)
    .where(eq(usersTable.usernameLower, fixtureUsername));
  assert.equal((user.gameState as any).character.rubies, 140);
});

test("failed webhook signature processing never fulfills rubies", async () => {
  let fulfilled = false;
  await assert.rejects(
    WebhookHandlers.processWebhook(
      checkoutCompletedPayload("cs_bad_signature"),
      "bad_signature",
      {
        sync: {
          processWebhook: async () => {
            throw new Error("Invalid signature");
          },
        } as any,
        fulfillRubyCheckout: async () => {
          fulfilled = true;
          return { status: "unpaid" };
        },
      },
    ),
    /Invalid signature/,
  );
  assert.equal(fulfilled, false);
});