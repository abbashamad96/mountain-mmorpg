import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import crypto from "node:crypto";
import { after, afterEach, before, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import WebSocket from "ws";
import {
  db,
  pool,
  sessionsTable,
  stripeRubyCreditsTable,
  usersTable,
} from "@workspace/db";
import type Stripe from "stripe";
import {
  creditRubyPurchase,
  fulfillRubyCheckoutSession,
} from "../src/routes/stripe.ts";
import { attachWebSocketServer } from "../src/lib/websocket.ts";
import { WebhookHandlers } from "../src/webhookHandlers.ts";

let fixtureUsername = "";
let fixtureSessionToken = "";
let server: Server;
let websocketServer: Awaited<ReturnType<typeof attachWebSocketServer>>;
let wsUrl = "";
let activeClient: TestClient | null = null;

type Message = Record<string, any>;

class TestClient {
  readonly ws: WebSocket;
  private readonly queued: Message[] = [];
  private readonly waiting: Array<{
    predicate: (message: Message) => boolean;
    resolve: (message: Message) => void;
    reject: (error: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on("message", (raw) => {
      const message = JSON.parse(raw.toString()) as Message;
      const waiterIndex = this.waiting.findIndex(({ predicate }) => predicate(message));
      if (waiterIndex < 0) {
        this.queued.push(message);
        return;
      }
      const waiter = this.waiting.splice(waiterIndex, 1)[0];
      clearTimeout(waiter.timer);
      waiter.resolve(message);
    });
  }

  async open() {
    await new Promise<void>((resolve, reject) => {
      this.ws.once("open", () => resolve());
      this.ws.once("error", reject);
    });
  }

  next(
    predicate: (message: Message) => boolean,
    timeoutMs = 10_000,
  ): Promise<Message> {
    const queuedIndex = this.queued.findIndex(predicate);
    if (queuedIndex >= 0) return Promise.resolve(this.queued.splice(queuedIndex, 1)[0]);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = this.waiting.findIndex((waiter) => waiter.timer === timer);
        if (index >= 0) this.waiting.splice(index, 1);
        reject(new Error(`Timed out waiting for WebSocket message; queued: ${this.queued.map((message) => message.type).join(", ")}`));
      }, timeoutMs);
      this.waiting.push({ predicate, resolve, reject, timer });
    });
  }

  send(message: Message) {
    this.ws.send(JSON.stringify(message));
  }

  async close() {
    if (this.ws.readyState === WebSocket.CLOSED) return;
    await new Promise<void>((resolve) => {
      this.ws.once("close", () => resolve());
      this.ws.close();
    });
  }
}

function passwordHash(value: string) {
  return crypto
    .createHash("sha256")
    .update("mountain_salt_2025:" + value)
    .digest("hex");
}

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

  server = createServer();
  websocketServer = await attachWebSocketServer(server);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind");
  wsUrl = `ws://127.0.0.1:${address.port}/api/ws`;
});

beforeEach(async () => {
  fixtureUsername = `stripe_test_${process.pid}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2)}`;
  await db.insert(usersTable).values({
    usernameLower: fixtureUsername,
    username: fixtureUsername,
    passwordHash: passwordHash("test"),
    gameState: gameState(100),
  });
  fixtureSessionToken = `stripe_test_session_${process.pid}_${Date.now()}_${Math.random()}`;
  await db.insert(sessionsTable).values({
    token: fixtureSessionToken,
    usernameLower: fixtureUsername,
  });
});

afterEach(async () => {
  if (activeClient) {
    await activeClient.close();
    activeClient = null;
  }
  await db.delete(usersTable).where(eq(usersTable.usernameLower, fixtureUsername));
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    websocketServer.close((error) => (error ? reject(error) : resolve()));
  });
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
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

test("online ruby credit wins a racing stale save and survives reconnect", async () => {
  const client = new TestClient(wsUrl);
  activeClient = client;
  await client.open();
  client.send({ type: "auth", token: fixtureSessionToken });
  const auth = await client.next((message) => message.type === "auth_ok");
  await client.next((message) => message.type === "quest_state");
  assert.equal(auth.gameState.character.rubies, 100);
  const staleRevision = Number(auth.stateRevision);
  const staleState = gameState(100);
  const clientSaveResult = client.next(
    (message) => message.type === "state_saved" || message.type === "state_conflict",
  );

  client.send({
    type: "save_state",
    gameState: staleState,
    stateRevision: staleRevision,
    clientUsername: fixtureUsername,
  });
  const webhook = WebhookHandlers.processWebhook(
    checkoutCompletedPayload("cs_online_save_race"),
    "valid_signature",
    {
      sync: { processWebhook: async () => undefined } as any,
      fulfillRubyCheckout: () =>
        fulfillRubyCheckoutSession(
          "cs_online_save_race",
          undefined,
          stripeClient("cs_online_save_race", 250),
        ),
    },
  );
  const [fulfillment, saveResult] = await Promise.all([
    webhook,
    clientSaveResult,
  ]);

  assert.equal(fulfillment, undefined);
  const [userAfterWebhook] = await db
    .select({ gameState: usersTable.gameState })
    .from(usersTable)
    .where(eq(usersTable.usernameLower, fixtureUsername));
  assert.equal((userAfterWebhook.gameState as any).character.rubies, 350);
  assert.ok(saveResult.type === "state_saved" || saveResult.type === "state_conflict");
  const creditMessage = await client.next(
    (message) => message.type === "ruby_balance_updated",
  );
  assert.equal(creditMessage.rubies, 350);
  assert.equal(creditMessage.gameState.character.rubies, 350);

  // A delayed snapshot from before the payment must still be rejected after
  // the credit transaction and live-session update have both completed.
  client.send({
    type: "save_state",
    gameState: staleState,
    stateRevision: staleRevision,
    clientUsername: fixtureUsername,
  });
  const conflict = await client.next((message) => message.type === "state_conflict");
  assert.equal(conflict.gameState.character.rubies, 350);

  const [user] = await db
    .select({ gameState: usersTable.gameState })
    .from(usersTable)
    .where(eq(usersTable.usernameLower, fixtureUsername));
  assert.equal((user.gameState as any).character.rubies, 350);

  const token = String(auth.token);
  await client.close();
  activeClient = null;

  const reconnect = new TestClient(wsUrl);
  activeClient = reconnect;
  await reconnect.open();
  reconnect.send({ type: "auth", token });
  const reconnectedAuth = await reconnect.next((message) => message.type === "auth_ok");
  await reconnect.next((message) => message.type === "quest_state");
  assert.equal(reconnectedAuth.gameState.character.rubies, 350);
});