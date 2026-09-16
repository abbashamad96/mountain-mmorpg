import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { after, afterEach, before, beforeEach, test } from "node:test";
import crypto from "node:crypto";
import WebSocket from "ws";
import { eq, like } from "drizzle-orm";
import { db, questStateTable, sessionsTable, usersTable } from "@workspace/db";
import { attachWebSocketServer } from "../src/lib/websocket.ts";

type Message = Record<string, any>;

const password = "quest-test-password";
let server: Server;
let websocketServer: Awaited<ReturnType<typeof attachWebSocketServer>>;
let wsUrl: string;
let fixtureNumber = 0;
let fixtureUsername = "";
const fixtureRunPrefix = `quest_test_${process.pid}_${crypto.randomUUID()}_`;
const fixtureUsernames = new Set<string>();

function passwordHash(value: string) {
  return crypto
    .createHash("sha256")
    .update("mountain_salt_2025:" + value)
    .digest("hex");
}

function gameState() {
  return {
    character: {
      level: 1,
      xp: 0,
      xpToNext: 1_000,
      pendingStatPoints: 0,
      stats: { health: 10, strength: 10, speed: 10 },
      rubies: 1_000,
      materials: [],
      chestBag: [],
    },
  };
}

class TestClient {
  readonly ws: WebSocket;
  private readonly queued: Message[] = [];
  private questState: Message | null = null;
  private readonly waiting: Array<{
    predicate: (message: Message) => boolean;
    resolve: (message: Message) => void;
    reject: (error: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on("message", (raw) => {
      let message = JSON.parse(raw.toString()) as Message;
      if (message.type === "quest_state") {
        this.questState = message.state;
      } else if (message.type === "quest_delta" && this.questState) {
        const removed = new Set<string>(message.removedQuestIds ?? []);
        const changed = new Map<string, Message>(
          (message.quests ?? []).map((quest: Message) => [quest.id, quest]),
        );
        const quests = this.questState.quests
          .filter((quest: Message) => !removed.has(quest.id))
          .map((quest: Message) => changed.get(quest.id) ?? quest);
        for (const quest of changed.values()) {
          if (!quests.some((existing: Message) => existing.id === quest.id)) quests.push(quest);
        }
        this.questState = {
          ...this.questState,
          points: message.points,
          pointCap: message.pointCap,
          slots: message.slots,
          nextPointAt: message.nextPointAt,
          nextSlotAt: message.nextSlotAt,
          quests,
        };
        message = { ...message, type: "quest_state", state: this.questState, delta: true };
      }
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
    description = "WebSocket message",
  ): Promise<Message> {
    const queuedIndex = this.queued.findIndex(predicate);
    if (queuedIndex >= 0) return Promise.resolve(this.queued.splice(queuedIndex, 1)[0]);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = this.waiting.findIndex((waiter) => waiter.timer === timer);
        if (index >= 0) this.waiting.splice(index, 1);
        reject(
          new Error(
            `Timed out waiting for ${description}; queued: ${this.queued
              .map((message) => message.type)
              .join(", ")}`,
          ),
        );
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

async function login(): Promise<TestClient> {
  const client = new TestClient(wsUrl);
  await client.open();
  client.send({ type: "login", username: fixtureUsername, password });
  const auth = await client.next((message) => message.type === "auth_ok");
  assert.equal(auth.username, fixtureUsername);
  await client.next((message) => message.type === "quest_state");
  return client;
}

function eventForQuest(quest: Message) {
  if (quest.category === "map_materials" || quest.category === "all_materials") {
    return { eventType: "materials", mapId: quest.mapId };
  }
  if (quest.category === "map_monsters" || quest.category === "all_monsters") {
    return { eventType: "monsters", mapId: quest.mapId };
  }
  if (quest.category === "map_explores" || quest.category === "all_explores") {
    return { eventType: "explores", mapId: quest.mapId };
  }
  return { eventType: quest.category };
}

async function completeQuest(client: TestClient, quest: Message) {
  const event = eventForQuest(quest);
  let state: Message | undefined;
  let remaining = quest.requirement;
  while (remaining > 0) {
    const amount = Math.min(100, remaining);
    client.send({ type: "quest_event", ...event, amount });
    const response = await client.next((message) => message.type === "quest_state");
    state = response.state;
    remaining -= amount;
  }
  return state!.quests.find((candidate: Message) => candidate.id === quest.id);
}

async function closeWebSocketServer() {
  await new Promise<void>((resolve, reject) => {
    websocketServer.close((error) => (error ? reject(error) : resolve()));
  });
}

before(async () => {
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
  fixtureNumber++;
  fixtureUsername = `${fixtureRunPrefix}${fixtureNumber}`;
  await db.insert(usersTable).values({
    usernameLower: fixtureUsername,
    username: fixtureUsername,
    passwordHash: passwordHash(password),
    gameState: gameState(),
  });
  fixtureUsernames.add(fixtureUsername);
});

async function cleanupFixture(username: string) {
  await db.delete(sessionsTable).where(eq(sessionsTable.usernameLower, username));
  await db.delete(questStateTable).where(eq(questStateTable.usernameLower, username));
  await db.delete(usersTable).where(eq(usersTable.usernameLower, username));
}

async function cleanupRunFixtures() {
  await db
    .delete(sessionsTable)
    .where(like(sessionsTable.usernameLower, `${fixtureRunPrefix}%`));
  await db
    .delete(questStateTable)
    .where(like(questStateTable.usernameLower, `${fixtureRunPrefix}%`));
  await db
    .delete(usersTable)
    .where(like(usersTable.usernameLower, `${fixtureRunPrefix}%`));
}

afterEach(async () => {
  const username = fixtureUsername;
  if (!username) return;
  try {
    await cleanupFixture(username);
  } finally {
    fixtureUsernames.delete(username);
    fixtureUsername = "";
  }
});

after(async () => {
  try {
    await closeWebSocketServer();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  } finally {
    await Promise.all([...fixtureUsernames].map((username) => cleanupFixture(username)));
    await cleanupRunFixtures();
  }
});

test("authenticated clients can progress, refresh, claim, and receive authoritative rewards", async () => {
  const client = await login();
  try {
    client.send({ type: "quest_get" });
    const initial = (await client.next((message) => message.type === "quest_state")).state;
    const activeQuest = initial.quests.find((quest: Message) => !quest.completed);
    assert.ok(activeQuest);

    client.send({ type: "quest_refresh", questId: activeQuest.id });
    const refreshed = (await client.next((message) => message.type === "quest_state")).state;
     assert.equal(refreshed.points, initial.points - 1);
    assert.equal(refreshed.quests.some((quest: Message) => quest.id === activeQuest.id), false);

    const replacement = refreshed.quests.find((quest: Message) => quest.id !== activeQuest.id);
    assert.ok(replacement);
    const completed = await completeQuest(client, replacement);
    assert.equal(completed.completed, true);
    assert.equal(completed.progress, completed.requirement);

    client.send({ type: "quest_claim", questId: completed.id });
    const claimed = await client.next((message) => message.type === "quest_reward_claimed");
    assert.equal(claimed.reward.xp > 0, true);
    assert.equal(claimed.reward.chests.every((chest: Message) => chest.count === 1), true);
    assert.equal(claimed.gameState.character.chestBag.at(-1).tradable, true);
    assert.equal(claimed.state.quests.some((quest: Message) => quest.id === completed.id), false);
    assert.equal(claimed.state.nextSlotAt > 0, true);

     client.send({ type: "quest_add" });
     const filled = (await client.next((message) => message.type === "quest_state")).state;
     assert.equal(filled.points, claimed.state.points - 2);
     assert.equal(filled.quests.length, claimed.state.slots);
     assert.equal(filled.nextSlotAt, 0);
  } finally {
    await client.close();
  }
});

test("dungeon-specific quest progress is applied to the entry map during the run", async () => {
  const client = await login();
  try {
    client.send({ type: "quest_get" });
    const initial = (await client.next((message) => message.type === "quest_state")).state;
    const [mapQuestTemplate, otherMapQuestTemplate, globalQuestTemplate] = initial.quests;
    assert.ok(mapQuestTemplate);
    assert.ok(otherMapQuestTemplate);
    assert.ok(globalQuestTemplate);

    await db
      .update(questStateTable)
      .set({
        quests: [
          {
            ...mapQuestTemplate,
            id: "dungeon-map-quest",
            category: "map_explores",
            mapId: "m3",
            title: "Explorer of Blood Moor",
            description: "Explore Blood Moor 5 times.",
            requirement: 5,
            progress: 0,
            completed: false,
          },
          {
            ...otherMapQuestTemplate,
            id: "other-map-quest",
            category: "map_explores",
            mapId: "m7",
            title: "Explorer of Aether City",
            description: "Explore Aether City 5 times.",
            requirement: 5,
            progress: 0,
            completed: false,
          },
          {
            ...globalQuestTemplate,
            id: "global-explore-quest",
            category: "all_explores",
            mapId: undefined,
            title: "World Explorer",
            description: "Explore 5 times.",
            requirement: 5,
            progress: 0,
            completed: false,
          },
        ],
      })
      .where(eq(questStateTable.usernameLower, fixtureUsername));

    client.send({ type: "quest_get" });
    const loaded = (await client.next((message) => message.type === "quest_state")).state;
    assert.equal(loaded.quests.length, 3);

    client.send({
      type: "quest_event",
      eventType: "explores",
      amount: 2,
      mapId: "m3",
    });
    const duringDungeon = (
      await client.next((message) => message.type === "quest_state")
    ).state;
    const pendingMapQuest = duringDungeon.quests.find(
      (quest: Message) => quest.id === "dungeon-map-quest",
    );
    const pendingOtherMapQuest = duringDungeon.quests.find(
      (quest: Message) => quest.id === "other-map-quest",
    );
    const progressingGlobalQuest = duringDungeon.quests.find(
      (quest: Message) => quest.id === "global-explore-quest",
    );
    assert.equal(pendingMapQuest.progress, 2);
    assert.equal(pendingMapQuest.dungeonProgress, undefined);
    assert.equal(pendingOtherMapQuest.progress, 0);
    assert.equal(pendingOtherMapQuest.dungeonProgress, undefined);
    assert.equal(progressingGlobalQuest.progress, 2);

    client.send({ type: "quest_dungeon_exit", mapId: "m3" });
    const afterExit = (await client.next((message) => message.type === "quest_state")).state;
    const completedMapQuest = afterExit.quests.find(
      (quest: Message) => quest.id === "dungeon-map-quest",
    );
    const untouchedOtherMapQuest = afterExit.quests.find(
      (quest: Message) => quest.id === "other-map-quest",
    );
    assert.equal(completedMapQuest.progress, 2);
    assert.equal(completedMapQuest.dungeonProgress, undefined);
    assert.equal(untouchedOtherMapQuest.progress, 0);
    assert.equal(untouchedOtherMapQuest.dungeonProgress, undefined);
  } finally {
    await client.close();
  }
});

test("dungeon monster events progress the entry map immediately", async () => {
  const client = await login();
  try {
    client.send({ type: "quest_get" });
    const initial = (await client.next((message) => message.type === "quest_state")).state;
    const [mapQuestTemplate, otherMapQuestTemplate, globalQuestTemplate] = initial.quests;
    assert.ok(mapQuestTemplate);
    assert.ok(otherMapQuestTemplate);
    assert.ok(globalQuestTemplate);

    await db
      .update(questStateTable)
      .set({
        quests: [
          {
            ...mapQuestTemplate,
            id: "dungeon-monster-quest",
            category: "map_monsters",
            mapId: "m3",
            title: "Hunter of Blood Moor",
            description: "Defeat 5 monsters in Blood Moor.",
            requirement: 5,
            progress: 0,
            completed: false,
          },
          {
            ...otherMapQuestTemplate,
            id: "other-monster-quest",
            category: "map_monsters",
            mapId: "m7",
            title: "Hunter of Aether City",
            description: "Defeat 5 monsters in Aether City.",
            requirement: 5,
            progress: 0,
            completed: false,
          },
          {
            ...globalQuestTemplate,
            id: "global-monster-quest",
            category: "all_monsters",
            mapId: undefined,
            title: "World Hunter",
            description: "Defeat 5 monsters anywhere.",
            requirement: 5,
            progress: 0,
            completed: false,
          },
        ],
      })
      .where(eq(questStateTable.usernameLower, fixtureUsername));

    client.send({ type: "quest_get" });
    await client.next((message) => message.type === "quest_state");
    client.send({
      type: "quest_event",
      eventType: "monsters",
      amount: 2,
      mapId: "m3",
    });
    const afterBattle = (await client.next((message) => message.type === "quest_state")).state;
    const entryMapQuest = afterBattle.quests.find(
      (quest: Message) => quest.id === "dungeon-monster-quest",
    );
    const otherMapQuest = afterBattle.quests.find(
      (quest: Message) => quest.id === "other-monster-quest",
    );
    const globalQuest = afterBattle.quests.find(
      (quest: Message) => quest.id === "global-monster-quest",
    );
    assert.equal(entryMapQuest.progress, 2);
    assert.equal(entryMapQuest.dungeonProgress, undefined);
    assert.equal(otherMapQuest.progress, 0);
    assert.equal(globalQuest.progress, 2);
  } finally {
    await client.close();
  }
});

test("save waits for dungeon quest exit before persisting the exited state", async () => {
  const client = await login();
  try {
    const dungeonState = {
      ...gameState(),
      character: {
        ...gameState().character,
        inDungeon: true,
        lastMapBeforeEntry: "m3",
        dungeonLevel: 8,
        dungeonCurrentHp: 100,
        dungeonGold: 250,
      },
    };
    client.send({ type: "save_state", gameState: dungeonState });
    await client.next((message) => message.type === "state_saved");

    const exitedState = {
      ...gameState(),
      character: {
        ...gameState().character,
        inDungeon: false,
        lastMapBeforeEntry: "m3",
        dungeonLevel: 0,
        dungeonCurrentHp: 0,
        dungeonGold: 0,
      },
    };
    client.send({ type: "quest_dungeon_exit", mapId: "m3" });
    client.send({ type: "save_state", gameState: exitedState });
    const [questResult, saveResult] = await Promise.all([
      client.next((message) => message.type === "quest_state"),
      client.next((message) => message.type === "state_saved"),
    ]);
    assert.equal(questResult.type, "quest_state");
    assert.equal(saveResult.type, "state_saved");

    const [user] = await db
      .select({ gameState: usersTable.gameState })
      .from(usersTable)
      .where(eq(usersTable.usernameLower, fixtureUsername));
    assert.equal((user.gameState as any).character.inDungeon, false);
    assert.equal((user.gameState as any).character.dungeonLevel, 0);
  } finally {
    await client.close();
  }
});

test("both ruby upgrades are authenticated and atomically charged", async () => {
  const client = await login();
  try {
    client.send({ type: "quest_upgrade", upgrade: "points" });
    const pointUpgrade = await client.next((message) => message.type === "quest_reward_claimed");
    assert.equal(pointUpgrade.reward, null);
    assert.equal(pointUpgrade.state.pointCap, 4);
    assert.equal(pointUpgrade.gameState.character.rubies, 940);

    client.send({ type: "quest_upgrade", upgrade: "slots" });
    const slotUpgrade = await client.next((message) => message.type === "quest_reward_claimed");
    assert.equal(slotUpgrade.reward, null);
     assert.equal(slotUpgrade.state.slots, 5);
    assert.equal(slotUpgrade.gameState.character.rubies, 440);
     assert.equal(slotUpgrade.state.quests.length, 4);
    assert.equal(slotUpgrade.state.nextSlotAt > 0, true);
  } finally {
    await client.close();
  }
});

test("unauthenticated quest mutations are rejected", async () => {
  const client = new TestClient(wsUrl);
  await client.open();
  try {
    for (const message of [
      { type: "quest_event", eventType: "materials", amount: 1 },
      { type: "quest_refresh", questId: "quest-id" },
      { type: "quest_add" },
      { type: "quest_claim", questId: "quest-id" },
      { type: "quest_upgrade", upgrade: "points" },
    ]) {
      client.send(message);
      const rejected = await client.next((response) => response.type === "quest_error");
      assert.equal(rejected.reason, "Authentication required.");
    }
  } finally {
    await client.close();
  }
});

test("concurrent duplicate upgrades charge and mutate exactly once", async () => {
  const client = await login();
  try {
    client.send({ type: "quest_upgrade", upgrade: "points" });
    client.send({ type: "quest_upgrade", upgrade: "points" });
    const [successful, rejected] = await Promise.all([
      client.next((message) => message.type === "quest_reward_claimed"),
      client.next((message) => message.type === "quest_error"),
    ]);
    assert.equal(successful.state.pointCap, 4);
    assert.equal(successful.gameState.character.rubies, 940);
    assert.equal(rejected.reason, "Account state is updating. Please try again.");

    const [user] = await db
      .select({ gameState: usersTable.gameState })
      .from(usersTable)
      .where(eq(usersTable.usernameLower, fixtureUsername));
    const persisted = user.gameState as ReturnType<typeof gameState>;
    assert.equal(persisted.character.rubies, 940);
  } finally {
    await client.close();
  }
});

test("autosaves do not turn quest refreshes or reward claims into busy errors", async () => {
  const client = await login();
  try {
    client.send({ type: "quest_get" });
    const initial = (await client.next((message) => message.type === "quest_state")).state;
    const activeQuest = initial.quests.find((quest: Message) => !quest.completed);
    assert.ok(activeQuest);

    // save_state acquires the account lock before its database await. Sending
    // the quest action immediately after it exercises the waiting path.
    client.send({ type: "save_state", gameState: gameState() });
    client.send({ type: "quest_refresh", questId: activeQuest.id });
    const [saveResult, refreshResult] = await Promise.all([
      client.next((message) => message.type === "state_saved"),
      client.next((message) => message.type === "quest_state"),
    ]);
    assert.equal(saveResult.type, "state_saved");
    assert.equal(refreshResult.type, "quest_state");

    client.send({ type: "quest_get" });
    const refreshedState = (await client.next((message) => message.type === "quest_state")).state;
    const questToComplete = refreshedState.quests.find((quest: Message) => !quest.completed);
    assert.ok(questToComplete);
    const completed = await completeQuest(client, questToComplete);
    assert.equal(completed.completed, true);

    client.send({ type: "save_state", gameState: gameState() });
    client.send({ type: "quest_claim", questId: completed.id });
    const [claimSave, claimResult] = await Promise.all([
      client.next((message) => message.type === "state_saved"),
      client.next((message) => message.type === "quest_reward_claimed"),
    ]);
    assert.equal(claimSave.type, "state_saved");
    assert.equal(claimResult.reward.xp > 0, true);

    client.send({ type: "save_state", gameState: gameState() });
    client.send({ type: "login_reward_claim", kind: "daily" });
    const [loginSave, loginReward] = await Promise.all([
      client.next((message) => message.type === "state_saved"),
      client.next((message) => message.type === "login_reward_claimed"),
    ]);
    assert.equal(loginSave.type, "state_saved");
    assert.equal(loginReward.kind, "daily");
  } finally {
    await client.close();
  }
});

test("protocol rejects malformed quest events and duplicate mutation", async () => {
  const client = await login();
  try {
    client.send({ type: "quest_event", eventType: "materials", amount: 0 });
    const malformed = await client.next(
      (message) => message.type === "quest_error",
      10_000,
      "malformed quest-event rejection",
    );
    assert.equal(malformed.reason, "Invalid quest event.");

    client.send({ type: "quest_get" });
    const initial = (
      await client.next((message) => message.type === "quest_state", 10_000, "quest state")
    ).state;
    const target = initial.quests.find((quest: Message) => !quest.completed);
    assert.ok(target);
    const completed = await completeQuest(client, target);
    assert.equal(completed.completed, true);

    const duplicateEvent = eventForQuest(target);
    client.send({ type: "quest_event", ...duplicateEvent, amount: 1 });
    const afterDuplicateEvent = await client.next(
      (message) => message.type === "quest_state",
      10_000,
      "state after duplicate event",
    );
    const unchanged = afterDuplicateEvent.state.quests.find(
      (quest: Message) => quest.id === target.id,
    );
    assert.equal(unchanged.progress, target.requirement);
    assert.equal(unchanged.completed, true);

    client.send({ type: "quest_claim", questId: target.id });
    await client.next(
      (message) => message.type === "quest_reward_claimed",
      10_000,
      "first claim",
    );
    client.send({ type: "quest_claim", questId: target.id });
    const duplicateClaim = await client.next(
      (message) => message.type === "quest_error",
      10_000,
      "duplicate claim rejection",
    );
    assert.equal(duplicateClaim.reason, "Quest is not complete.");

    client.send({ type: "quest_refresh", questId: 42 });
    const malformedRefresh = await client.next(
      (message) => message.type === "quest_error",
      10_000,
      "malformed refresh rejection",
    );
    assert.equal(malformedRefresh.reason, "Invalid quest.");

    client.send({ type: "quest_upgrade", upgrade: "invalid" });
    const malformedUpgrade = await client.next(
      (message) => message.type === "quest_error",
      10_000,
      "malformed upgrade rejection",
    );
    assert.equal(malformedUpgrade.reason, "Invalid upgrade.");
  } finally {
    await client.close();
  }
});