import assert from "node:assert/strict";
import { afterEach, before, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import { db, pool, stripeRubyCreditsTable, usersTable } from "@workspace/db";
import { creditRubyPurchase } from "../src/routes/stripe.ts";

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