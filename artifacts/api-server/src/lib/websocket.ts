import crypto from "crypto";
import { IncomingMessage, Server } from "http";
import { WebSocket, WebSocketServer } from "ws";
import { eq, or, and, desc, isNull, ne } from "drizzle-orm";
import {
  db,
  usersTable,
  sessionsTable,
  auctionListingsTable,
  buyOrdersTable,
  pendingDeliveriesTable,
  chatMessagesTable,
  tradesTable,
  friendsTable,
  loginRewardsTable,
} from "@workspace/db";
import { logger } from "./logger";
import { sendVerificationEmail } from "./email";
import { addQuestToEmptySlot, claimQuest, completeDungeonQuestEvents, getQuestState, recordQuestEvent, refreshQuest, upgradeQuest } from "./quests";

// ─── Server-side types ────────────────────────────────────────────────────────

interface Player {
  id: string;
  name: string;
  username: string | null;
  ws: WebSocket;
  cachedGameState: unknown;
  cacheDirty: boolean;
  stateRevision: number;
  questSnapshot: Map<string, string> | null;
}

interface AuctionListing {
  id: string;
  sellerId: string;
  sellerName: string;
  material: { type: string; rarity: string; version: number };
  count: number;
  price: number;
  listedAt: number;
  item?: Record<string, unknown>;
}

interface BuyOrder {
  id: string;
  buyerId: string;
  buyerName: string;
  material: { type: string; rarity: string; version: number | null; slot?: string; quality?: string; statPref?: string; potionType?: string };
  count: number;
  filled: number;
  pricePerUnit: number;
  createdAt: number;
}

interface ServerTrade {
  id: string;
  initiator: string;
  recipient: string;
  status: string;
  initiatorOffer: Record<string, unknown>;
  recipientOffer: Record<string, unknown>;
  initiatorConfirmed: boolean;
  recipientConfirmed: boolean;
  createdAt: number;
  updatedAt: number;
}

type LoginRewardKind = "daily" | "weekly" | "monthly";
type RewardChestRarity =
  | "Common" | "Uncommon" | "Rare" | "Epic"
  | "Elite" | "Legendary" | "Superior" | "Cosmic";
type RewardChestTier = 0 | 1 | 2 | 3;

interface LoginRewardChest {
  id: string;
  rarity: RewardChestRarity;
  tier: RewardChestTier;
  tradable: false;
  rewardType: LoginRewardKind;
}

interface LoginRewardDefinition {
  rubyShards: number;
  rubies: number;
  rarityWeights: readonly number[];
  tierWeights: readonly number[];
}

const LOGIN_REWARD_RARITIES: readonly RewardChestRarity[] = [
  "Common", "Uncommon", "Rare", "Epic",
  "Elite", "Legendary", "Superior", "Cosmic",
];

const LOGIN_REWARD_DEFINITIONS: Record<LoginRewardKind, LoginRewardDefinition> = {
  daily: {
    rubyShards: 10,
    rubies: 0,
    rarityWeights: [37, 30, 15, 9, 6, 2.45, 0.5, 0.05],
    tierWeights: [70, 20, 7, 3],
  },
  weekly: {
    rubyShards: 0,
    rubies: 1,
    rarityWeights: [24, 25, 20, 15, 10, 4.9, 1, 0.1],
    tierWeights: [60, 25, 10, 5],
  },
  monthly: {
    rubyShards: 0,
    rubies: 5,
    rarityWeights: [17, 25, 10, 20, 15, 10.25, 2.5, 0.25],
    tierWeights: [32, 40, 20, 8],
  },
};

// ─── Runtime state (connections + caches) ─────────────────────────────────────

const players = new Map<string, Player>();
const userIdMap = new Map<string, string>();         // usernameLower → playerId
const auctionListings = new Map<string, AuctionListing>();
const buyOrders = new Map<string, BuyOrder>();
const tradeExecutionLocks = new Set<string>();
const accountStateLocks = new Set<string>();
const accountStateLockWaiters = new Map<string, Array<() => void>>();
const accountMutationLocks = new Set<string>();
let counter = 0;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function hashPassword(pw: string): string {
  return crypto.createHash("sha256").update("mountain_salt_2025:" + pw).digest("hex");
}

function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function send(ws: WebSocket, data: object) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

function broadcastAll(data: object) {
  for (const p of players.values()) send(p.ws, data);
}

function broadcastAhUpsert(listing: AuctionListing) {
  broadcastAll({ type: "ah_delta", upsert: listing });
}

function broadcastAhRemove(listingId: string) {
  broadcastAll({ type: "ah_delta", removeId: listingId });
}

function broadcastBoMutation(order: BuyOrder) {
  if (buyOrders.has(order.id)) {
    broadcastAll({ type: "bo_delta", upsert: order });
  } else {
    broadcastAll({ type: "bo_delta", removeId: order.id });
  }
}

function sysMsg(text: string) {
  broadcastAll({ type: "system", text, id: `sys-${Date.now()}`, ts: Date.now() });
}

/** Returns a stable, persistent ID for a player (username if authenticated, ephemeral id otherwise). */
function stableId(player: Player): string {
  return player.username ?? player.id;
}

/** Reassign any in-memory listings/orders that used oldId to newId (e.g. after auth). */
function reassignOwnedEntries(oldId: string, newId: string) {
  for (const listing of auctionListings.values()) {
    if (listing.sellerId === oldId) listing.sellerId = newId;
  }
  for (const order of buyOrders.values()) {
    if (order.buyerId === oldId) order.buyerId = newId;
  }
}

function clearPlayerIdentity(player: Player) {
  const username = player.username?.trim().toLowerCase();
  if (username && userIdMap.get(username) === player.id) {
    userIdMap.delete(username);
  }
}

function releaseAccountStateLock(usernameLower: string) {
  const normalized = usernameLower.trim().toLowerCase();
  accountStateLocks.delete(normalized);
  const waiters = accountStateLockWaiters.get(normalized);
  if (!waiters || waiters.length === 0) return;
  accountStateLockWaiters.delete(normalized);
  for (const resolve of waiters) resolve();
}

/**
 * Serialize server-side account mutations with save_state. Payment fulfillment
 * uses this lock so a stale online save cannot land between the database credit
 * and the live-session reconciliation.
 */
export async function runWithAccountStateLock<T>(
  usernameLower: string,
  operation: () => Promise<T>,
): Promise<T> {
  const normalized = usernameLower.trim().toLowerCase();
  while (accountStateLocks.has(normalized)) {
    await new Promise<void>((resolve) => {
      const waiters = accountStateLockWaiters.get(normalized) ?? [];
      waiters.push(resolve);
      accountStateLockWaiters.set(normalized, waiters);
    });
  }

  accountStateLocks.add(normalized);
  try {
    return await operation();
  } finally {
    releaseAccountStateLock(normalized);
  }
}

/** Find a connected player by their stable ID (username or ephemeral id). */
function getPlayerByStableId(id: string): Player | undefined {
  const normalized = id.trim().toLowerCase();
  const direct = players.get(id);
  if (direct?.username === null) return direct;
  if (direct?.username?.trim().toLowerCase() === normalized) return direct;
  const pid = userIdMap.get(normalized);
  const mapped = pid ? players.get(pid) : undefined;
  return mapped?.username?.trim().toLowerCase() === normalized ? mapped : undefined;
}

/** Resolve an authenticated account directly from the live connections.
 * The map is a fast path, but scanning as a fallback prevents a stale map
 * entry during reconnect/auth races from returning the wrong player's cache.
 */
function getOnlineUser(username: string): Player | undefined {
  const normalized = username.trim().toLowerCase();
  const mapped = userIdMap.get(normalized);
  const mappedPlayer = mapped ? players.get(mapped) : undefined;
  if (mappedPlayer?.username?.toLowerCase() === normalized) return mappedPlayer;
  for (const candidate of players.values()) {
    if (candidate.username?.toLowerCase() === normalized) return candidate;
  }
  return undefined;
}

function rollWeightedIndex(weights: readonly number[]): number {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = Math.random() * total;
  for (let index = 0; index < weights.length; index += 1) {
    roll -= weights[index];
    if (roll <= 0) return index;
  }
  return weights.length - 1;
}

function getNewYorkCalendarDate(now = Date.now()): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(now));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}

function formatCalendarKey(date: Date): string {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function getLoginRewardPeriods(now = Date.now()): Record<LoginRewardKind, string> {
  const { year, month, day } = getNewYorkCalendarDate(now);
  const localCalendarDate = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (localCalendarDate.getUTCDay() + 6) % 7;
  const weekStart = new Date(localCalendarDate);
  weekStart.setUTCDate(weekStart.getUTCDate() - daysSinceMonday);
  return {
    daily: formatCalendarKey(localCalendarDate),
    weekly: formatCalendarKey(weekStart),
    monthly: `${year}-${String(month).padStart(2, "0")}`,
  };
}

function buildLoginRewardStatus(
  claims: { dailyPeriod: string | null; weeklyPeriod: string | null; monthlyPeriod: string | null } | null,
  now = Date.now(),
) {
  const periods = getLoginRewardPeriods(now);
  return {
    resetTimeZone: "America/New_York",
    daily: {
      available: claims?.dailyPeriod !== periods.daily,
      period: periods.daily,
    },
    weekly: {
      available: claims?.weeklyPeriod !== periods.weekly,
      period: periods.weekly,
    },
    monthly: {
      available: claims?.monthlyPeriod !== periods.monthly,
      period: periods.monthly,
    },
  };
}

function createLoginRewardChest(kind: LoginRewardKind): LoginRewardChest {
  const definition = LOGIN_REWARD_DEFINITIONS[kind];
  return {
    id: `${kind}-chest-${crypto.randomUUID()}`,
    rarity: LOGIN_REWARD_RARITIES[rollWeightedIndex(definition.rarityWeights)],
    tier: rollWeightedIndex(definition.tierWeights) as RewardChestTier,
    tradable: false,
    rewardType: kind,
  };
}

function applyLoginRewardToState(
  currentState: unknown,
  kind: LoginRewardKind,
  chest: LoginRewardChest,
): Record<string, unknown> {
  const state = currentState && typeof currentState === "object"
    ? currentState as Record<string, unknown>
    : {};
  const character = state.character && typeof state.character === "object"
    ? state.character as Record<string, unknown>
    : {};
  const definition = LOGIN_REWARD_DEFINITIONS[kind];
  const chestBag = Array.isArray(character.chestBag) ? [...character.chestBag] : [];
  chestBag.push(chest);

  const materials = Array.isArray(character.materials)
    ? character.materials.map((entry) => (
        entry && typeof entry === "object"
          ? { ...(entry as Record<string, unknown>) }
          : entry
      ))
    : [];
  if (definition.rubyShards > 0) {
    const shardIndex = materials.findIndex((entry) => {
      const material = entry && typeof entry === "object"
        ? (entry as Record<string, unknown>).material
        : null;
      return material && typeof material === "object"
        && (material as Record<string, unknown>).type === "RubyShard";
    });
    if (shardIndex >= 0) {
      const entry = materials[shardIndex] as Record<string, unknown>;
      materials[shardIndex] = {
        ...entry,
        count: Math.max(0, Number(entry.count ?? 0)) + definition.rubyShards,
      };
    } else {
      materials.push({
        key: "RubyShard|Epic|0",
        material: { type: "RubyShard", rarity: "Epic", version: 0 },
        count: definition.rubyShards,
      });
    }
  }

  return {
    ...state,
    character: {
      ...character,
      chestBag,
      materials,
      rubies: Math.max(0, Number(character.rubies ?? 0)) + definition.rubies,
    },
  };
}

// ─── Anti-cheat: server-side game state validation ────────────────────────────

function calcXpToNext(level: number): number {
  return 987 + level * 223;
}

function totalXpFromState(level: number, xp: number): number {
  const l = Math.max(0, level);
  return 987 * l + (223 * l * (l - 1)) / 2 + Math.max(0, xp);
}

function levelFromTotalXp(totalXp: number): { level: number; xp: number; xpToNext: number } {
  let level = 0;
  let remaining = Math.max(0, totalXp);
  while (remaining >= calcXpToNext(level)) {
    remaining -= calcXpToNext(level);
    level++;
    if (level > 99999) break;
  }
  return { level, xp: Math.floor(remaining), xpToNext: calcXpToNext(level) };
}

const MAX_GOLD_DELTA_PER_SAVE    = 5_000_000;
const MAX_XP_DELTA_PER_SAVE      = 50_000_000;
const BASELINE_MISMATCH_TOLERANCE = 1; // allow 1G rounding tolerance

/**
 * Apply a gold delta to a player's in-memory cachedGameState immediately when
 * server-side events (AH sale, BO fill, BO cancel refund) credit them gold while
 * they are connected.  This keeps the server baseline in sync so that the
 * client-supplied baselineGold matches on the next save_state.
 */
function updateCachedGold(player: Player, delta: number) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = ((state.character ?? {}) as Record<string, unknown>);
  const current = Math.max(0, Number(char.gold ?? 0));
  player.cachedGameState = { ...state, character: { ...char, gold: Math.max(0, current + delta) } };
  player.cacheDirty = true;
}

/**
 * Apply an absolute ruby balance from a server-originated credit to every live
 * session for the account. The revision bump invalidates snapshots that were
 * created before the credit, while the full state payload lets the client
 * replace its local balance immediately.
 */
export function reconcileRubyCredit(usernameLower: string, rubies: number) {
  const normalized = usernameLower.trim().toLowerCase();
  if (!normalized || !Number.isSafeInteger(rubies) || rubies < 0) return;

  for (const player of players.values()) {
    if (player.username?.trim().toLowerCase() !== normalized) continue;

    const state = player.cachedGameState && typeof player.cachedGameState === "object"
      ? player.cachedGameState as Record<string, unknown>
      : {};
    const char = state.character && typeof state.character === "object"
      ? state.character as Record<string, unknown>
      : {};
    const currentRubies = Math.max(0, Number(char.rubies ?? 0));
    const nextRubies = Math.max(currentRubies, rubies);
    const nextState = {
      ...state,
      character: { ...char, rubies: nextRubies },
    };

    player.cachedGameState = nextState;
    // The Stripe transaction has already persisted the credit. Keep this
    // session dirty so any newer server-side fields in its cache are flushed
    // without ever lowering the reconciled ruby balance.
    player.cacheDirty = true;
    player.stateRevision += 1;
    send(player.ws, {
      type: "ruby_balance_updated",
      rubies: nextRubies,
      gameState: nextState,
      stateRevision: player.stateRevision,
    });
  }
}

function updateCachedMaterials(player: Player, material: { type: string; rarity: string; version: number }, delta: number) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = (state.character ?? {}) as Record<string, unknown>;
  const materials = Array.isArray(char.materials) ? [...char.materials] : [];
  const key = `${material.type}|${material.rarity}|${material.version}`;
  const idx = materials.findIndex(
    (e: any) =>
      e.key === key ||
      (e.material?.type === material.type && e.material?.rarity === material.rarity && e.material?.version === material.version)
  );
  if (idx >= 0) {
    const entry = materials[idx] as Record<string, unknown>;
    const newCount = Math.max(0, (Number(entry.count) || 0) + delta);
    if (newCount <= 0) {
      materials.splice(idx, 1);
    } else {
      materials[idx] = { ...entry, count: newCount };
    }
  } else if (delta > 0) {
    materials.push({
      key,
      material: { type: material.type, rarity: material.rarity, version: material.version },
      count: delta,
    });
  }
  player.cachedGameState = { ...state, character: { ...char, materials } };
  player.cacheDirty = true;
}

function removeCachedItemById(player: Player, itemId: string) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = (state.character ?? {}) as Record<string, unknown>;
  const itemBag = Array.isArray(char.itemBag) ? [...char.itemBag] : [];
  const idx = itemBag.findIndex((i: any) => i.id === itemId);
  if (idx >= 0) {
    itemBag.splice(idx, 1);
    player.cachedGameState = { ...state, character: { ...char, itemBag } };
    player.cacheDirty = true;
  }
}

function addCachedItem(player: Player, item: Record<string, unknown>) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = (state.character ?? {}) as Record<string, unknown>;
  const itemBag = Array.isArray(char.itemBag) ? [...char.itemBag] : [];
  itemBag.push(item);
  player.cachedGameState = { ...state, character: { ...char, itemBag } };
  player.cacheDirty = true;
}

function removeCachedChestById(player: Player, chestId: string) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = (state.character ?? {}) as Record<string, unknown>;
  const chestBag = Array.isArray(char.chestBag) ? [...char.chestBag] : [];
  const idx = chestBag.findIndex((c: any) => c.id === chestId);
  if (idx >= 0) {
    chestBag.splice(idx, 1);
    player.cachedGameState = { ...state, character: { ...char, chestBag } };
    player.cacheDirty = true;
  }
}

function addCachedChest(player: Player, chest: Record<string, unknown>) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = (state.character ?? {}) as Record<string, unknown>;
  const chestBag = Array.isArray(char.chestBag) ? [...char.chestBag] : [];
  chestBag.push(chest);
  player.cachedGameState = { ...state, character: { ...char, chestBag } };
  player.cacheDirty = true;
}

function removeCachedPotionById(player: Player, potionId: string) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = (state.character ?? {}) as Record<string, unknown>;
  const potionBag = Array.isArray(char.potionBag) ? [...char.potionBag] : [];
  const idx = potionBag.findIndex((p: any) => p.id === potionId);
  if (idx >= 0) {
    potionBag.splice(idx, 1);
    player.cachedGameState = { ...state, character: { ...char, potionBag } };
    player.cacheDirty = true;
  }
}

function addCachedPotion(player: Player, potion: Record<string, unknown>) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = (state.character ?? {}) as Record<string, unknown>;
  const potionBag = Array.isArray(char.potionBag) ? [...char.potionBag] : [];
  potionBag.push(potion);
  player.cachedGameState = { ...state, character: { ...char, potionBag } };
  player.cacheDirty = true;
}

function removeCachedToolById(player: Player, toolId: string) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = (state.character ?? {}) as Record<string, unknown>;
  const toolBag = Array.isArray(char.toolBag) ? char.toolBag.filter((t: any) => t.id !== toolId) : [];
  player.cachedGameState = { ...state, character: { ...char, toolBag } };
  player.cacheDirty = true;
}

function addCachedTool(player: Player, tool: Record<string, unknown>) {
  if (!player.cachedGameState || typeof player.cachedGameState !== "object") return;
  const state = player.cachedGameState as Record<string, unknown>;
  const char = (state.character ?? {}) as Record<string, unknown>;
  const toolBag = Array.isArray(char.toolBag) ? [...char.toolBag] : [];
  toolBag.push(tool);
  player.cachedGameState = { ...state, character: { ...char, toolBag } };
  player.cacheDirty = true;
}

function clampGameState(
  incoming: unknown,
  stored: unknown,
  preserveRubyBalance = false,
): unknown {
  if (!incoming || typeof incoming !== "object") return incoming;
  const inc = incoming as Record<string, unknown>;
  const inChar = (inc.character ?? {}) as Record<string, unknown>;
  const old = (stored && typeof stored === "object" ? stored : {}) as Record<string, unknown>;
  const oldChar = (old.character ?? {}) as Record<string, unknown>;

  // ── Gold ──────────────────────────────────────────────────────────────────
  const oldGold = Math.max(0, Number(oldChar.gold ?? 0));
  const rawGold = Math.max(0, Number(inChar.gold ?? 0));
  const newGold = rawGold - oldGold > MAX_GOLD_DELTA_PER_SAVE
    ? oldGold + MAX_GOLD_DELTA_PER_SAVE
    : rawGold;

  // Current clients send stateRevision and may legitimately spend rubies after
  // applying a server update. Revision-less legacy saves cannot prove that
  // they include the latest server credit, so never let one lower the cached
  // balance.
  const oldRubies = Math.max(0, Number(oldChar.rubies ?? 0));
  const rawRubies = Math.max(0, Number(inChar.rubies ?? 0));
  const newRubies = preserveRubyBalance
    ? Math.max(oldRubies, rawRubies)
    : rawRubies;

  // ── XP / Level ────────────────────────────────────────────────────────────
  const oldLevel = Math.max(0, Number(oldChar.level ?? 0));
  const oldXp    = Math.max(0, Number(oldChar.xp    ?? 0));
  const oldTotal = totalXpFromState(oldLevel, oldXp);

  const inLevel = Math.max(0, Number(inChar.level ?? 0));
  const inXp    = Math.max(0, Number(inChar.xp    ?? 0));
  const inTotal = totalXpFromState(inLevel, inXp);

  const clampedTotal = inTotal - oldTotal > MAX_XP_DELTA_PER_SAVE
    ? oldTotal + MAX_XP_DELTA_PER_SAVE
    : inTotal;

  const { level, xp, xpToNext } = levelFromTotalXp(Math.max(0, clampedTotal));

  // ── Stat points: not clamped here — items will grant bonus stat points ────
  const pendingStatPoints = Math.max(0, Number(inChar.pendingStatPoints ?? 0));

  // ── Materials & other fields: preserve from incoming, falling back to stored ──
  const materials = Array.isArray(inChar.materials) ? inChar.materials : (Array.isArray(oldChar.materials) ? oldChar.materials : []);
  const stats = (inChar.stats && typeof inChar.stats === "object")
    ? inChar.stats
    : (oldChar.stats && typeof oldChar.stats === "object" ? oldChar.stats : {});

  return {
    ...inc,
    character: {
      ...inChar,
      gold: newGold,
      rubies: newRubies,
      level,
      xp,
      xpToNext,
      pendingStatPoints,
      materials,
      stats,
    },
  };
}

// ─── DB helpers ───────────────────────────────────────────────────────────────

// Keep authentication reads compatible with databases created before the
// optional last_seen_at column was added. Selecting the whole Drizzle table
// would include that column and make login fail against those older schemas.
const userSelectFields = {
  usernameLower: usersTable.usernameLower,
  username: usersTable.username,
  passwordHash: usersTable.passwordHash,
  email: usersTable.email,
  emailVerified: usersTable.emailVerified,
  verificationToken: usersTable.verificationToken,
  verificationTokenExpires: usersTable.verificationTokenExpires,
  resetToken: usersTable.resetToken,
  resetTokenExpires: usersTable.resetTokenExpires,
  gameState: usersTable.gameState,
  stripeCustomerId: usersTable.stripeCustomerId,
  createdAt: usersTable.createdAt,
} as const;

async function dbGetUser(usernameLower: string) {
  const rows = await db.select(userSelectFields).from(usersTable).where(eq(usersTable.usernameLower, usernameLower));
  return rows[0] ?? null;
}

async function dbGetUserByEmail(email: string) {
  const rows = await db.select(userSelectFields).from(usersTable).where(eq(usersTable.email, email));
  return rows[0] ?? null;
}

async function dbUserExists(usernameLower: string): Promise<boolean> {
  const rows = await db.select({ u: usersTable.usernameLower }).from(usersTable).where(eq(usersTable.usernameLower, usernameLower));
  return rows.length > 0;
}

async function dbEmailExists(email: string): Promise<boolean> {
  const rows = await db.select({ u: usersTable.usernameLower }).from(usersTable).where(eq(usersTable.email, email));
  return rows.length > 0;
}

async function dbCreateUser(
  username: string,
  passwordHash: string,
  gameState: unknown,
  email: string,
) : Promise<boolean> {
  const inserted = await db.insert(usersTable).values({
    usernameLower: username.toLowerCase(),
    username,
    passwordHash,
    email,
    emailVerified: false,
    gameState: gameState ?? null,
  }).onConflictDoNothing().returning({ usernameLower: usersTable.usernameLower });
  return inserted.length > 0;
}

async function dbUpdateVerificationToken(usernameLower: string, token: string, expires: number) {
  await db.update(usersTable)
    .set({ verificationToken: token, verificationTokenExpires: expires })
    .where(eq(usersTable.usernameLower, usernameLower));
}

async function dbUpdateGameState(usernameLower: string, gameState: unknown) {
  await db.update(usersTable).set({ gameState }).where(eq(usersTable.usernameLower, usernameLower));
}

async function dbGetLoginRewardClaims(usernameLower: string) {
  await db.insert(loginRewardsTable)
    .values({ usernameLower, updatedAt: Date.now() })
    .onConflictDoNothing();
  const rows = await db.select().from(loginRewardsTable)
    .where(eq(loginRewardsTable.usernameLower, usernameLower));
  return rows[0] ?? null;
}

async function dbClaimLoginReward(
  usernameLower: string,
  kind: LoginRewardKind,
  period: string,
  gameState: unknown,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.insert(loginRewardsTable)
      .values({ usernameLower, updatedAt: Date.now() })
      .onConflictDoNothing();

    const periodColumn = kind === "daily"
      ? loginRewardsTable.dailyPeriod
      : kind === "weekly"
        ? loginRewardsTable.weeklyPeriod
        : loginRewardsTable.monthlyPeriod;
    const updates = kind === "daily"
      ? { dailyPeriod: period, updatedAt: Date.now() }
      : kind === "weekly"
        ? { weeklyPeriod: period, updatedAt: Date.now() }
        : { monthlyPeriod: period, updatedAt: Date.now() };
    const claimed = await tx.update(loginRewardsTable)
      .set(updates)
      .where(and(
        eq(loginRewardsTable.usernameLower, usernameLower),
        or(isNull(periodColumn), ne(periodColumn, period)),
      ))
      .returning({ usernameLower: loginRewardsTable.usernameLower });

    if (claimed.length === 0) return false;
    await tx.update(usersTable)
      .set({ gameState })
      .where(eq(usersTable.usernameLower, usernameLower));
    return true;
  });
}

async function sendLoginRewardStatus(player: Player) {
  if (!player.username) return;
  try {
    const claims = await dbGetLoginRewardClaims(player.username.toLowerCase());
    send(player.ws, { type: "login_rewards", status: buildLoginRewardStatus(claims) });
  } catch (err) {
    // Reward status must never prevent authentication. This also keeps older
    // Render databases usable while the startup schema check creates the table.
    logger.error({ err, username: player.username.toLowerCase() }, "Failed to load login reward status");
  }
}

function rememberQuestState(player: Player, state: any) {
  player.questSnapshot = new Map(
    (Array.isArray(state?.quests) ? state.quests : []).map((quest: any) => [
      String(quest.id),
      JSON.stringify(quest),
    ]),
  );
}

function sendFullQuestState(player: Player, state: any) {
  send(player.ws, { type: "quest_state", state });
  rememberQuestState(player, state);
}

function sendQuestDelta(player: Player, state: any) {
  if (!player.questSnapshot) {
    sendFullQuestState(player, state);
    return;
  }
  const quests = Array.isArray(state?.quests) ? state.quests : [];
  const currentIds = new Set(quests.map((quest: any) => String(quest.id)));
  const changed = quests.filter((quest: any) =>
    player.questSnapshot!.get(String(quest.id)) !== JSON.stringify(quest),
  );
  const removedQuestIds = Array.from(player.questSnapshot.keys()).filter(
    (questId) => !currentIds.has(questId),
  );
  send(player.ws, {
    type: "quest_delta",
    points: state.points,
    pointCap: state.pointCap,
    slots: state.slots,
    nextPointAt: state.nextPointAt,
    nextSlotAt: state.nextSlotAt,
    quests: changed,
    removedQuestIds,
  });
  rememberQuestState(player, state);
}

async function sendQuestState(player: Player) {
  if (!player.username) return;
  const state = await getQuestState(player.username.toLowerCase(), player.cachedGameState);
  sendFullQuestState(player, state);
}

async function dbCreateSession(token: string, usernameLower: string) {
  await db.insert(sessionsTable).values({ token, usernameLower });
}

async function dbGetSession(token: string) {
  const rows = await db.select().from(sessionsTable).where(eq(sessionsTable.token, token));
  return rows[0] ?? null;
}

async function dbDeleteSession(token: string) {
  await db.delete(sessionsTable).where(eq(sessionsTable.token, token));
}

async function dbDeleteSessionsByUser(usernameLower: string) {
  await db.delete(sessionsTable).where(eq(sessionsTable.usernameLower, usernameLower));
}

async function dbSaveAhListing(listing: AuctionListing) {
  const materialToStore = listing.item
    ? { ...listing.material, _item: listing.item }
    : listing.material;
  await db.insert(auctionListingsTable).values({
    id: listing.id,
    sellerId: listing.sellerId,
    sellerName: listing.sellerName,
    material: materialToStore,
    count: listing.count,
    price: listing.price,
    createdAt: listing.listedAt,
  }).onConflictDoUpdate({
    target: auctionListingsTable.id,
    set: { count: listing.count, price: listing.price },
  });
}

async function dbDeleteAhListing(id: string) {
  await db.delete(auctionListingsTable).where(eq(auctionListingsTable.id, id));
}

async function dbSaveBuyOrder(order: BuyOrder) {
  await db.insert(buyOrdersTable).values({
    id: order.id,
    buyerId: order.buyerId,
    buyerName: order.buyerName,
    material: order.material,
    count: order.count,
    filled: order.filled,
    pricePerUnit: order.pricePerUnit,
    createdAt: order.createdAt,
  }).onConflictDoUpdate({
    target: buyOrdersTable.id,
    set: { filled: order.filled },
  });
}

async function dbDeleteBuyOrder(id: string) {
  await db.delete(buyOrdersTable).where(eq(buyOrdersTable.id, id));
}

async function dbQueueDelivery(usernameLower: string, deliveryType: string, payload: Record<string, unknown>) {
  await db.insert(pendingDeliveriesTable).values({ usernameLower, deliveryType, payload });
}

async function dbFlushDeliveries(usernameLower: string) {
  const rows = await db.select().from(pendingDeliveriesTable).where(eq(pendingDeliveriesTable.usernameLower, usernameLower));
  if (rows.length > 0) {
    await db.delete(pendingDeliveriesTable).where(eq(pendingDeliveriesTable.usernameLower, usernameLower));
  }
  return rows;
}

type StoredChatMessage = {
  id: string;
  senderId: string;
  senderUsername: string | null;
  senderName: string;
  recipientUsername?: string | null;
  text: string;
  ts: number;
};

async function dbSaveChatMessage(message: StoredChatMessage, channel: "public" | "dm") {
  await db.insert(chatMessagesTable).values({
    id: message.id,
    channel,
    senderId: message.senderId,
    senderUsername: message.senderUsername,
    senderName: message.senderName,
    recipientUsername: message.recipientUsername ?? null,
    text: message.text,
    createdAt: message.ts,
  }).onConflictDoNothing();
}

async function dbGetMessageHistory(usernameLower: string) {
  const [publicRows, dmRows] = await Promise.all([
    db.select().from(chatMessagesTable)
      .where(eq(chatMessagesTable.channel, "public"))
      .orderBy(desc(chatMessagesTable.createdAt))
      .limit(200),
    db.select().from(chatMessagesTable)
      .where(and(
        eq(chatMessagesTable.channel, "dm"),
        or(
          eq(chatMessagesTable.senderUsername, usernameLower),
          eq(chatMessagesTable.recipientUsername, usernameLower),
        ),
      ))
      .orderBy(desc(chatMessagesTable.createdAt))
      .limit(500),
  ]);

  const toMessage = (row: typeof publicRows[number]) => ({
    id: row.id,
    senderId: row.senderId,
    senderUsername: row.senderUsername,
    senderName: row.senderName,
    text: row.text,
    ts: Number(row.createdAt),
  });

  return {
    publicMessages: publicRows.reverse().map(toMessage),
    directMessages: dmRows.reverse().map((row) => ({
      ...toMessage(row),
      toUsername: row.recipientUsername,
    })),
  };
}

async function sendMessageHistory(ws: WebSocket, usernameLower: string) {
  try {
    const history = await dbGetMessageHistory(usernameLower);
    send(ws, { type: "chat_history", messages: history.publicMessages });
    send(ws, { type: "dm_history", messages: history.directMessages });
  } catch (err) {
    logger.error({ err, username: usernameLower }, "Failed to load message history");
  }
}

function normalizeTradeEntries(offer: Record<string, unknown> | undefined): any[] {
  return Array.isArray(offer?.items) ? offer!.items as any[] : [];
}

function tradeEntryKind(entry: any): "item" | "chest" | "potion" | "tool" | "material" {
  if (entry?.kind === "chest" || entry?.kind === "potion" || entry?.kind === "tool" || entry?.kind === "material") {
    return entry.kind;
  }
  return "item";
}

function validateTradeOffer(char: Record<string, unknown>, offer: Record<string, unknown>) {
  const itemBag = Array.isArray(char.itemBag) ? char.itemBag as any[] : [];
  const chestBag = Array.isArray(char.chestBag) ? char.chestBag as any[] : [];
  const potionBag = Array.isArray(char.potionBag) ? char.potionBag as any[] : [];
  const toolBag = Array.isArray(char.toolBag) ? char.toolBag as any[] : [];
  const materials = Array.isArray(char.materials) ? char.materials as any[] : [];
  const used = new Set<string>();
  const materialCounts = new Map<string, number>();

  for (const entry of normalizeTradeEntries(offer)) {
    const kind = tradeEntryKind(entry);
    if (kind === "material") {
      const material = entry.material;
      const count = Math.floor(Number(entry.count));
      if (!material || count < 1) return `Invalid material offer.`;
      const key = `${material.type}|${material.rarity}|${material.version}`;
      const available = materials.find((m) => m.key === key)?.count ?? 0;
      const nextCount = (materialCounts.get(key) ?? 0) + count;
      if (nextCount > Number(available)) {
        return `You don't have enough ${material.rarity} ${material.type} to make that offer.`;
      }
      materialCounts.set(key, nextCount);
      continue;
    }

    const offeredItem = entry.item ?? entry;
    const id = String(offeredItem?.id ?? "");
    if (!id || used.has(`${kind}:${id}`)) return "An item was offered more than once.";
    if (offeredItem?.tradable === false) return `"${offeredItem?.name ?? offeredItem?.type ?? "This item"}" cannot be traded.`;
    used.add(`${kind}:${id}`);
    const bag = kind === "chest" ? chestBag : kind === "potion" ? potionBag : kind === "tool" ? toolBag : itemBag;
    if (!bag.some((item) => String(item.id) === id)) {
      return `Item "${offeredItem?.name ?? offeredItem?.type ?? "Unknown"}" is no longer in your inventory.`;
    }
  }

  const gold = Math.floor(Number(offer.gold ?? 0));
  if (!Number.isFinite(gold) || gold < 0) return "Gold offer is invalid.";
  return null;
}

function removeTradeOfferFromState(char: Record<string, unknown>, offer: Record<string, unknown>) {
  const next = {
    itemBag: Array.isArray(char.itemBag) ? [...char.itemBag as any[]] : [],
    chestBag: Array.isArray(char.chestBag) ? [...char.chestBag as any[]] : [],
    potionBag: Array.isArray(char.potionBag) ? [...char.potionBag as any[]] : [],
    toolBag: Array.isArray(char.toolBag) ? [...char.toolBag as any[]] : [],
    materials: Array.isArray(char.materials) ? [...char.materials as any[]] : [],
  };
  for (const entry of normalizeTradeEntries(offer)) {
    const kind = tradeEntryKind(entry);
    if (kind === "material") {
      const material = entry.material;
      const count = Math.floor(Number(entry.count));
      const key = `${material.type}|${material.rarity}|${material.version}`;
      next.materials = next.materials
        .map((m) => m.key === key ? { ...m, count: m.count - count } : m)
        .filter((m) => m.count > 0);
      continue;
    }
    const offeredItem = entry.item ?? entry;
    const bagKey = kind === "chest" ? "chestBag" : kind === "potion" ? "potionBag" : kind === "tool" ? "toolBag" : "itemBag";
    next[bagKey] = next[bagKey].filter((item: any) => String(item.id) !== String(offeredItem.id));
  }
  return next;
}

function addTradeOfferToState(char: Record<string, unknown>, offer: Record<string, unknown>) {
  const next = {
    itemBag: Array.isArray(char.itemBag) ? [...char.itemBag as any[]] : [],
    chestBag: Array.isArray(char.chestBag) ? [...char.chestBag as any[]] : [],
    potionBag: Array.isArray(char.potionBag) ? [...char.potionBag as any[]] : [],
    toolBag: Array.isArray(char.toolBag) ? [...char.toolBag as any[]] : [],
    materials: Array.isArray(char.materials) ? [...char.materials as any[]] : [],
  };
  for (const entry of normalizeTradeEntries(offer)) {
    const kind = tradeEntryKind(entry);
    if (kind === "material") {
      const material = entry.material;
      const count = Math.floor(Number(entry.count));
      const key = `${material.type}|${material.rarity}|${material.version}`;
      const idx = next.materials.findIndex((m) => m.key === key);
      if (idx >= 0) next.materials[idx] = { ...next.materials[idx], count: next.materials[idx].count + count };
      else next.materials.push({ key, material, count });
      continue;
    }
    const offeredItem = entry.item ?? entry;
    const bagKey = kind === "chest" ? "chestBag" : kind === "potion" ? "potionBag" : kind === "tool" ? "toolBag" : "itemBag";
    next[bagKey].push(offeredItem);
  }
  return next;
}

// ─── Startup: load AH data from DB ───────────────────────────────────────────

async function loadFromDb() {
  const [listingRows, orderRows] = await Promise.all([
    db.select().from(auctionListingsTable),
    db.select().from(buyOrdersTable),
  ]);

  for (const row of listingRows) {
    const mat = row.material as Record<string, unknown>;
    const _item = mat._item as Record<string, unknown> | undefined;
    const cleanMat = {
      type: String(mat.type ?? ""),
      rarity: String(mat.rarity ?? ""),
      version: parseInt(String(mat.version ?? "0")) || 0,
    };
    auctionListings.set(row.id, {
      id: row.id,
      sellerId: row.sellerId,
      sellerName: row.sellerName,
      material: cleanMat,
      count: row.count,
      price: row.price,
      listedAt: Number(row.createdAt),
      item: _item,
    });
  }

  for (const row of orderRows) {
    buyOrders.set(row.id, {
      id: row.id,
      buyerId: row.buyerId,
      buyerName: row.buyerName,
      material: row.material as { type: string; rarity: string; version: number | null },
      count: row.count,
      filled: row.filled,
      pricePerUnit: row.pricePerUnit,
      createdAt: Number(row.createdAt),
    });
  }

  logger.info(`Loaded ${auctionListings.size} AH listings and ${buyOrders.size} buy orders from DB`);
}

// ─── Trade DB helpers ─────────────────────────────────────────────────────────

async function dbGetTrade(id: string): Promise<ServerTrade | null> {
  const rows = await db.select().from(tradesTable).where(eq(tradesTable.id, id));
  return rows[0] ? (rows[0] as unknown as ServerTrade) : null;
}

async function dbCreateTrade(trade: ServerTrade): Promise<void> {
  await db.insert(tradesTable).values({
    id: trade.id,
    initiator: trade.initiator,
    recipient: trade.recipient,
    status: trade.status,
    initiatorOffer: trade.initiatorOffer,
    recipientOffer: trade.recipientOffer,
    initiatorConfirmed: trade.initiatorConfirmed,
    recipientConfirmed: trade.recipientConfirmed,
    createdAt: trade.createdAt,
    updatedAt: trade.updatedAt,
  });
}

async function dbUpdateTrade(id: string, updates: Partial<Omit<ServerTrade, "id">>): Promise<void> {
  await db.update(tradesTable).set(updates as any).where(eq(tradesTable.id, id));
}

async function dbGetActiveTradesForUser(username: string): Promise<ServerTrade[]> {
  const rows = await db.select().from(tradesTable).where(
    or(eq(tradesTable.initiator, username), eq(tradesTable.recipient, username))
  );
  return (rows as unknown as ServerTrade[]).filter(r => r.status === "pending" || r.status === "active");
}

async function dbGetActiveTradeBetween(user1: string, user2: string): Promise<ServerTrade | null> {
  const rows = await db.select().from(tradesTable).where(
    or(
      and(eq(tradesTable.initiator, user1), eq(tradesTable.recipient, user2)),
      and(eq(tradesTable.initiator, user2), eq(tradesTable.recipient, user1))
    )
  );
  return (rows as unknown as ServerTrade[]).find(r => r.status === "pending" || r.status === "active") ?? null;
}

async function dbGetTradeHistory(user1: string, user2: string): Promise<ServerTrade[]> {
  const rows = await db.select().from(tradesTable).where(
    or(
      and(eq(tradesTable.initiator, user1), eq(tradesTable.recipient, user2)),
      and(eq(tradesTable.initiator, user2), eq(tradesTable.recipient, user1))
    )
  );
  return (rows as unknown as ServerTrade[])
    .filter(r => r.status === "completed" || r.status === "cancelled" || r.status === "rejected")
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 20);
}

async function dbGetTradeHistoryForUser(username: string): Promise<ServerTrade[]> {
  const rows = await db.select().from(tradesTable).where(
    or(eq(tradesTable.initiator, username), eq(tradesTable.recipient, username)),
  );
  return (rows as unknown as ServerTrade[])
    .filter((r) => r.status === "completed" || r.status === "cancelled" || r.status === "rejected")
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50);
}

// ─── Friends DB helpers ──────────────────────────────────────────────────────────────────

interface FriendRow {
  id: number;
  user1: string;
  user2: string;
  status: string;
  createdAt: number;
  updatedAt: number;
}

async function dbCreateFriendRequest(user1: string, user2: string): Promise<FriendRow | null> {
  const now = Date.now();
  const [inserted] = await db.insert(friendsTable).values({
    user1: user1.toLowerCase(),
    user2: user2.toLowerCase(),
    status: "pending",
    createdAt: now,
    updatedAt: now,
  }).returning();
  return inserted as unknown as FriendRow | null;
}

async function dbGetFriendRequests(username: string): Promise<FriendRow[]> {
  try {
    const rows = await db.select({
      id: friendsTable.id,
      user1: friendsTable.user1,
      user2: friendsTable.user2,
      status: friendsTable.status,
      createdAt: friendsTable.createdAt,
      updatedAt: friendsTable.updatedAt,
    }).from(friendsTable).where(
      or(
        eq(friendsTable.user1, username.toLowerCase()),
        eq(friendsTable.user2, username.toLowerCase()),
      )
    );
    return rows.filter(r => r.status === "pending") as unknown as FriendRow[];
  } catch (err) {
    logger.error({ err, username }, "Failed to load friend requests");
    return [];
  }
}

async function dbGetFriends(username: string): Promise<FriendRow[]> {
  const rows = await db.select({
    id: friendsTable.id,
    user1: friendsTable.user1,
    user2: friendsTable.user2,
    status: friendsTable.status,
    createdAt: friendsTable.createdAt,
    updatedAt: friendsTable.updatedAt,
  }).from(friendsTable).where(
    or(eq(friendsTable.user1, username.toLowerCase()), eq(friendsTable.user2, username.toLowerCase()))
  );
  return rows.filter(r => r.status === "accepted") as unknown as FriendRow[];
}

async function dbGetFriendBetween(user1: string, user2: string): Promise<FriendRow | null> {
  const rows = await db.select().from(friendsTable).where(
    or(
      and(eq(friendsTable.user1, user1.toLowerCase()), eq(friendsTable.user2, user2.toLowerCase())),
      and(eq(friendsTable.user1, user2.toLowerCase()), eq(friendsTable.user2, user1.toLowerCase()))
    )
  );
  return (rows as unknown as FriendRow[])[0] ?? null;
}

async function dbUpdateFriendStatus(id: number, status: string): Promise<void> {
  await db.update(friendsTable).set({ status, updatedAt: Date.now() } as any).where(eq(friendsTable.id, id));
}

async function dbRemoveFriend(id: number): Promise<void> {
  await db.delete(friendsTable).where(eq(friendsTable.id, id));
}

async function dbUpdateLastSeen(usernameLower: string): Promise<void> {
  try {
    await db.update(usersTable).set({ lastSeenAt: Date.now() }).where(eq(usersTable.usernameLower, usernameLower));
  } catch {
    // Graceful: column may not exist in older schema
  }
}

// ─── Offline-capable trade execution ─────────────────────────────────────────────────────────

async function executeTradeUnlocked(tradeId: string, trade: ServerTrade): Promise<boolean> {
  // Idempotency guard: if trade is already completed, skip
  if (trade.status === "completed") return true;

  const aOffer = trade.initiatorOffer as Record<string, unknown>;
  const bOffer = trade.recipientOffer as Record<string, unknown>;

  // Use the server's live cache for connected players so recent gameplay
  // changes that have not reached the periodic DB flush are not lost. Fall
  // back to DB for disconnected players.
  const aUser = await dbGetUser(trade.initiator);
  const bUser = await dbGetUser(trade.recipient);
  if (!aUser || !bUser) return false;

  const aOnlinePlayer = getOnlineUser(trade.initiator);
  const bOnlinePlayer = getOnlineUser(trade.recipient);
  if (aOnlinePlayer && bOnlinePlayer && aOnlinePlayer.id === bOnlinePlayer.id) {
    logger.error(
      { tradeId, initiator: trade.initiator, recipient: trade.recipient, playerId: aOnlinePlayer.id },
      "Refusing trade routed to one connection for two accounts",
    );
    return false;
  }
  const aState = (aOnlinePlayer?.cachedGameState && typeof aOnlinePlayer.cachedGameState === "object"
    ? aOnlinePlayer.cachedGameState
    : aUser.gameState ?? {}) as Record<string, unknown>;
  const bState = (bOnlinePlayer?.cachedGameState && typeof bOnlinePlayer.cachedGameState === "object"
    ? bOnlinePlayer.cachedGameState
    : bUser.gameState ?? {}) as Record<string, unknown>;
  const aChar = (aState.character ?? {}) as Record<string, unknown>;
  const bChar = (bState.character ?? {}) as Record<string, unknown>;

  const aGold = Math.max(0, Number(aChar.gold ?? 0));
  const bGold = Math.max(0, Number(bChar.gold ?? 0));

  const aGoldOffer = Math.floor(Number(aOffer.gold ?? 0));
  const bGoldOffer = Math.floor(Number(bOffer.gold ?? 0));
  const aOfferError = validateTradeOffer(aChar, aOffer);
  const bOfferError = validateTradeOffer(bChar, bOffer);
  if (aOfferError) {
    const aPlayer = getPlayerByStableId(trade.initiator);
    if (aPlayer) send(aPlayer.ws, { type: "trade_error", reason: aOfferError });
    else await dbQueueDelivery(trade.initiator, "trade_error", { reason: aOfferError });
    return false;
  }
  if (bOfferError) {
    const bPlayer = getPlayerByStableId(trade.recipient);
    if (bPlayer) send(bPlayer.ws, { type: "trade_error", reason: bOfferError });
    else await dbQueueDelivery(trade.recipient, "trade_error", { reason: bOfferError });
    return false;
  }

  if (aGoldOffer > 0 && aGold < aGoldOffer) {
    const aPlayer = getPlayerByStableId(trade.initiator);
    if (aPlayer) send(aPlayer.ws, { type: "trade_error", reason: "You don't have enough gold for your offer." });
    else await dbQueueDelivery(trade.initiator, "trade_error", { reason: "You don't have enough gold for your offer." });
    return false;
  }
  if (bGoldOffer > 0 && bGold < bGoldOffer) {
    const bPlayer = getPlayerByStableId(trade.recipient);
    if (bPlayer) send(bPlayer.ws, { type: "trade_error", reason: "The other player doesn't have enough gold." });
    else await dbQueueDelivery(trade.recipient, "trade_error", { reason: "The other player doesn't have enough gold." });
    return false;
  }

  // Execute only after both offers have been validated against the latest
  // database state. This handles equipment and all inventory categories.
  const aRemoved = removeTradeOfferFromState(aChar, aOffer);
  const bRemoved = removeTradeOfferFromState(bChar, bOffer);
  const aReceived = addTradeOfferToState(aRemoved, bOffer);
  const bReceived = addTradeOfferToState(bRemoved, aOffer);

  const aNewGold = Math.max(0, aGold - aGoldOffer + bGoldOffer);
  const bNewGold = Math.max(0, bGold - bGoldOffer + aGoldOffer);

  const aNewState = {
    ...aState,
    character: { ...aChar, ...aReceived, gold: aNewGold },
  };
  const bNewState = {
    ...bState,
    character: { ...bChar, ...bReceived, gold: bNewGold },
  };

  await dbUpdateGameState(trade.initiator, aNewState);
  await dbUpdateGameState(trade.recipient, bNewState);

  const now = Date.now();
  await dbUpdateTrade(tradeId, { status: "completed", updatedAt: now });
  const completedTrade = { ...trade, status: "completed", updatedAt: now };

  // Deliver to initiator
  const aPlayer = getPlayerByStableId(trade.initiator);
  if (aPlayer) {
    aPlayer.cachedGameState = aNewState;
    aPlayer.cacheDirty = true;
    aPlayer.stateRevision += 1;
    send(aPlayer.ws, {
      type: "trade_completed",
      trade: completedTrade,
      removeOffer: aOffer,
      receiveOffer: bOffer,
      gameState: aNewState,
      stateRevision: aPlayer.stateRevision,
    });
  } else {
    await dbQueueDelivery(trade.initiator, "trade_completed", {
      trade: completedTrade,
      removeOffer: aOffer,
      receiveOffer: bOffer,
      gameState: aNewState,
    });
  }

  // Deliver to recipient
  const bPlayer = getPlayerByStableId(trade.recipient);
  if (bPlayer) {
    bPlayer.cachedGameState = bNewState;
    bPlayer.cacheDirty = true;
    bPlayer.stateRevision += 1;
    send(bPlayer.ws, {
      type: "trade_completed",
      trade: completedTrade,
      removeOffer: bOffer,
      receiveOffer: aOffer,
      gameState: bNewState,
      stateRevision: bPlayer.stateRevision,
    });
  } else {
    await dbQueueDelivery(trade.recipient, "trade_completed", {
      trade: completedTrade,
      removeOffer: bOffer,
      receiveOffer: aOffer,
      gameState: bNewState,
    });
  }

  logger.info({ tradeId, initiator: trade.initiator, recipient: trade.recipient }, "Trade completed (offline-safe)");
  return true;
}

async function tryExecuteTrade(tradeId: string, trade: ServerTrade): Promise<boolean> {
  // Both confirmation messages can arrive at nearly the same time. Only one
  // request may validate, transfer, and finalize a given trade.
  if (tradeExecutionLocks.has(tradeId)) return true;
  tradeExecutionLocks.add(tradeId);
  try {
    return await executeTradeUnlocked(tradeId, trade);
  } finally {
    tradeExecutionLocks.delete(tradeId);
  }
}

// ─── Message handler ──────────────────────────────────────────────────────────

async function handleMessage(player: Player, raw: string) {
  let msg: any;
  try { msg = JSON.parse(raw); } catch { return; }

  // ── join ────────────────────────────────────────────────────────────────────
  if (msg.type === "ping") {
    send(player.ws, { type: "pong" });
  } else if (msg.type === "join") {
    const name = String(msg.name || "Wanderer").slice(0, 20);
    const oldName = player.name;
    player.name = name;

    send(player.ws, { type: "joined", yourId: stableId(player) });
    send(player.ws, { type: "ah_update", listings: Array.from(auctionListings.values()) });
    send(player.ws, { type: "bo_update", orders: Array.from(buyOrders.values()) });

    if (oldName !== name) {
      sysMsg(`${name} entered the mountain road.`);
    }

  // ── register ────────────────────────────────────────────────────────────────
  } else if (msg.type === "register") {
    try {
      const username = String(msg.username || "").trim().slice(0, 20);
      const password = String(msg.password || "");
      const email = String(msg.email || "").trim().toLowerCase();

      if (username.length < 3) {
        send(player.ws, { type: "auth_fail", reason: "Username must be at least 3 characters." }); return;
      }
      if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        send(player.ws, { type: "auth_fail", reason: "Only letters, numbers, and underscores allowed." }); return;
      }
      if (password.length < 6) {
        send(player.ws, { type: "auth_fail", reason: "Password must be at least 6 characters." }); return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        send(player.ws, { type: "auth_fail", reason: "A valid email address is required." }); return;
      }

      const [exists, emailExists] = await Promise.all([
        dbUserExists(username.toLowerCase()),
        dbEmailExists(email),
      ]);
      if (exists) {
        send(player.ws, { type: "auth_fail", reason: "Username is already taken." }); return;
      }
      if (emailExists) {
        send(player.ws, { type: "auth_fail", reason: "An account with this email already exists." }); return;
      }

      const created = await dbCreateUser(username, hashPassword(password), msg.gameState ?? null, email);
      if (!created) {
        const [usernameTaken, emailTaken] = await Promise.all([
          dbUserExists(username.toLowerCase()),
          dbEmailExists(email),
        ]);
        send(player.ws, {
          type: "auth_fail",
          reason: usernameTaken
            ? "Username is already taken."
            : emailTaken
              ? "An account with this email already exists."
              : "That username or email is already registered.",
        });
        return;
      }

      const token = generateToken();
      await dbCreateSession(token, username.toLowerCase());

      const existingId = userIdMap.get(username.toLowerCase());
      if (existingId && existingId !== player.id) {
        const oldPlayer = players.get(existingId);
        if (oldPlayer) {
          send(oldPlayer.ws, { type: "kicked", reason: "Logged in from another location." });
          clearPlayerIdentity(oldPlayer);
          oldPlayer.ws.close();
          players.delete(oldPlayer.id);
        }
      }
      clearPlayerIdentity(player);
      reassignOwnedEntries(player.id, username);
      player.username = username;
      player.name = username;
      userIdMap.set(username.toLowerCase(), player.id);

      player.cachedGameState = msg.gameState ?? null;
      player.stateRevision += 1;
      send(player.ws, {
        type: "auth_ok",
        username,
        token,
        gameState: msg.gameState ?? null,
        stateRevision: player.stateRevision,
        yourId: username,
      });
      const safePostRegistrationStep = async (step: string, task: () => Promise<void>) => {
        try {
          await task();
        } catch (err) {
          logger.error({ err, username, step }, "Post-registration sync failed");
        }
      };
      await safePostRegistrationStep("login_rewards", () => sendLoginRewardStatus(player));
      await safePostRegistrationStep("quests", () => sendQuestState(player));
      await safePostRegistrationStep("messages", () => sendMessageHistory(player.ws, username.toLowerCase()));
      send(player.ws, { type: "friend_list", friends: [], requests: [] });
      send(player.ws, { type: "trade_list", trades: [] });
      dbUpdateLastSeen(username.toLowerCase()).catch(() => {});
      logger.info({ username, email }, "User registered and logged in");
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const errStack = err instanceof Error ? err.stack : undefined;
      logger.error({ errMsg, errStack, playerId: player.id, msgType: msg.type }, "Error handling register");
      send(player.ws, { type: "auth_fail", reason: "Registration failed. Please try again." });
    }

  // ── login ───────────────────────────────────────────────────────────────────
  } else if (msg.type === "login") {
    try {
      const uname = String(msg.username || "").trim().toLowerCase();
      const password = String(msg.password || "");
      const user = await dbGetUser(uname);

      if (!user || user.passwordHash !== hashPassword(password)) {
        send(player.ws, { type: "auth_fail", reason: "Invalid username or password." }); return;
      }

      await dbDeleteSessionsByUser(uname);
      const token = generateToken();
      await dbCreateSession(token, uname);

      const existingLoginId = userIdMap.get(uname);
      if (existingLoginId && existingLoginId !== player.id) {
        const oldPlayer = players.get(existingLoginId);
        if (oldPlayer) {
          send(oldPlayer.ws, { type: "kicked", reason: "Logged in from another location." });
          clearPlayerIdentity(oldPlayer);
          oldPlayer.ws.close();
          players.delete(oldPlayer.id);
        }
      }
      clearPlayerIdentity(player);
      reassignOwnedEntries(player.id, user.username);
      player.username = user.username;
      player.name = user.username;
      userIdMap.set(uname, player.id);

      player.cachedGameState = user.gameState;
      player.stateRevision += 1;
      const pending = await dbFlushDeliveries(uname);
      const ws = player.ws;
      send(ws, {
        type: "auth_ok",
        username: user.username,
        token,
        gameState: user.gameState,
        stateRevision: player.stateRevision,
        yourId: user.username,
      });
      await sendLoginRewardStatus(player);
      await sendQuestState(player);
      await sendMessageHistory(ws, uname);
      dbUpdateLastSeen(uname).catch(() => {});
      for (const d of pending) {
        send(ws, { type: d.deliveryType, ...d.payload });
      }
      const loginFriends = await dbGetFriends(uname);
      const loginRequests = await dbGetFriendRequests(uname);
      send(ws, {
        type: "friend_list",
        friends: loginFriends.map((friend) => ({ ...friend, online: !!getOnlineUser(friend.user1 === uname ? friend.user2 : friend.user1) })),
        requests: loginRequests.map((friend) => ({ ...friend, online: !!getOnlineUser(friend.user1 === uname ? friend.user2 : friend.user1) })),
      });
      const loginActiveTrades = await dbGetActiveTradesForUser(uname);
      send(ws, { type: "trade_list", trades: loginActiveTrades.map((trade) => ({
        ...trade,
        initiatorOnline: !!getOnlineUser(trade.initiator),
        recipientOnline: !!getOnlineUser(trade.recipient),
      })) });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const errStack = err instanceof Error ? err.stack : undefined;
      logger.error({ errMsg, errStack, playerId: player.id, msgType: msg.type }, "Error handling login");
      send(player.ws, { type: "auth_fail", reason: "Server error: " + errMsg });
    }

  // ── auth (session restore) ──────────────────────────────────────────────────
  } else if (msg.type === "auth") {
    try {
      const token = String(msg.token || "");
      const session = await dbGetSession(token);
      if (!session) {
        send(player.ws, { type: "auth_fail", reason: "Session expired. Please log in again." }); return;
      }
      const user = await dbGetUser(session.usernameLower);
      if (!user) {
        await dbDeleteSession(token);
        send(player.ws, { type: "auth_fail", reason: "Account not found." }); return;
      }

      await dbDeleteSession(token);
      const newToken = generateToken();
      await dbCreateSession(newToken, session.usernameLower);

      const existingAuthId = userIdMap.get(session.usernameLower);
      if (existingAuthId && existingAuthId !== player.id) {
        const oldPlayer = players.get(existingAuthId);
        if (oldPlayer) {
          send(oldPlayer.ws, { type: "kicked", reason: "Logged in from another location." });
          clearPlayerIdentity(oldPlayer);
          oldPlayer.ws.close();
          players.delete(oldPlayer.id);
        }
      }
      clearPlayerIdentity(player);
      reassignOwnedEntries(player.id, user.username);
      player.username = user.username;
      player.name = user.username;
      userIdMap.set(session.usernameLower, player.id);

      player.cachedGameState = user.gameState;
      player.stateRevision += 1;
      const pending = await dbFlushDeliveries(session.usernameLower);
      const ws = player.ws;
      send(ws, {
        type: "auth_ok",
        username: user.username,
        token: newToken,
        gameState: user.gameState,
        stateRevision: player.stateRevision,
        yourId: user.username,
      });
      await sendLoginRewardStatus(player);
      await sendQuestState(player);
       await sendMessageHistory(ws, session.usernameLower);
      for (const d of pending) {
        send(ws, { type: d.deliveryType, ...d.payload });
      }
       const authUsername = session.usernameLower;
       const authFriends = await dbGetFriends(authUsername);
       const authRequests = await dbGetFriendRequests(authUsername);
       send(ws, {
         type: "friend_list",
         friends: authFriends.map((friend) => ({ ...friend, online: !!getOnlineUser(friend.user1 === authUsername ? friend.user2 : friend.user1) })),
         requests: authRequests.map((friend) => ({ ...friend, online: !!getOnlineUser(friend.user1 === authUsername ? friend.user2 : friend.user1) })),
       });
       const authActiveTrades = await dbGetActiveTradesForUser(authUsername);
       send(ws, { type: "trade_list", trades: authActiveTrades.map((trade) => ({
         ...trade,
         initiatorOnline: !!getOnlineUser(trade.initiator),
         recipientOnline: !!getOnlineUser(trade.recipient),
       })) });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const errStack = err instanceof Error ? err.stack : undefined;
      logger.error({ errMsg, errStack, playerId: player.id, msgType: msg.type }, "Error handling auth");
      send(player.ws, { type: "auth_fail", reason: "Server error: " + errMsg });
    }

  // ── resend_verification ──────────────────────────────────────────────────────
  } else if (msg.type === "resend_verification") {
    const email = String(msg.email || "").trim().toLowerCase();
    if (!email) return;

    const user = await dbGetUserByEmail(email);
    if (!user || user.emailVerified) return;

    const token = generateToken();
    const expires = Date.now() + 24 * 60 * 60 * 1000;
    await dbUpdateVerificationToken(user.usernameLower, token, expires);

    try {
      await sendVerificationEmail(user.email!, user.username, token);
    } catch (err) {
      logger.error({ err }, "Failed to resend verification email");
      send(player.ws, { type: "auth_fail", reason: "Failed to send email. Please try again." });
      return;
    }

    send(player.ws, { type: "verification_resent" });
    logger.info({ username: user.username, email }, "Verification email resent");

  // ── server-authoritative quests ─────────────────────────────────────────────
  } else if (msg.type === "quest_get") {
    if (!player.username) {
      send(player.ws, { type: "quest_error", reason: "Authentication required." });
      return;
    }
    try {
      await sendQuestState(player);
    } catch (err) {
      logger.error({ err, username: player.username }, "Failed to load quest state");
      send(player.ws, { type: "quest_error", reason: "Unable to load quests." });
    }
  } else if (msg.type === "quest_event" || msg.type === "quest_dungeon_exit" || msg.type === "quest_refresh" || msg.type === "quest_add" || msg.type === "quest_claim" || msg.type === "quest_upgrade") {
    if (!player.username) {
      send(player.ws, { type: "quest_error", reason: "Authentication required." });
      return;
    }
    try {
      const usernameLower = player.username.toLowerCase();
      const mutateQuest = async () => {
        if (msg.type === "quest_event") {
          const state = await recordQuestEvent(usernameLower, player.cachedGameState, msg.eventType, msg.amount, msg.mapId);
          sendQuestDelta(player, state);
        } else if (msg.type === "quest_dungeon_exit") {
          const state = await completeDungeonQuestEvents(usernameLower, player.cachedGameState, msg.mapId);
          sendQuestDelta(player, state);
        } else if (msg.type === "quest_refresh") {
          const state = await refreshQuest(usernameLower, player.cachedGameState, msg.questId);
          sendFullQuestState(player, state);
        } else if (msg.type === "quest_add") {
          const state = await addQuestToEmptySlot(usernameLower, player.cachedGameState);
          sendFullQuestState(player, state);
        } else if (msg.type === "quest_claim") {
          const result = await claimQuest(usernameLower, player.cachedGameState, msg.questId);
          player.cachedGameState = result.gameState;
          player.cacheDirty = false;
          player.stateRevision += 1;
          send(player.ws, { type: "quest_reward_claimed", state: result.state, reward: result.reward, gameState: result.gameState, stateRevision: player.stateRevision });
        } else {
          const result = await upgradeQuest(usernameLower, player.cachedGameState, msg.upgrade);
          player.cachedGameState = result.gameState;
          player.cacheDirty = false;
          player.stateRevision += 1;
          send(player.ws, { type: "quest_reward_claimed", state: result.state, reward: null, gameState: result.gameState, stateRevision: player.stateRevision });
        }
      };
      const duplicateProtectedQuestMutation =
        msg.type === "quest_refresh" ||
        msg.type === "quest_add" ||
        msg.type === "quest_upgrade";
      if (duplicateProtectedQuestMutation && accountMutationLocks.has(usernameLower)) {
        send(player.ws, { type: "quest_error", reason: "Account state is updating. Please try again." });
        return;
      }
      if (duplicateProtectedQuestMutation) accountMutationLocks.add(usernameLower);
      try {
        if (
          msg.type === "quest_event" ||
          msg.type === "quest_dungeon_exit" ||
          msg.type === "quest_refresh" ||
          msg.type === "quest_add" ||
          msg.type === "quest_claim"
        ) {
          // Gameplay facts such as a completed batch salvage must not disappear
          // merely because an autosave owns the account lock for a moment.
          // User-initiated refreshes, slot fills, and claims use the same wait
          // behavior so a normal autosave cannot turn an intentional tap into a
          // transient "busy" error.
          await runWithAccountStateLock(usernameLower, mutateQuest);
        } else {
          // Ruby upgrades keep reject-on-overlap behavior so duplicate upgrade
          // messages cannot queue and double-spend. The duplicate guard above
          // also lets refreshes and slot fills wait without double-mutating.
          if (accountStateLocks.has(usernameLower)) {
            send(player.ws, { type: "quest_error", reason: "Account state is updating. Please try again." });
            return;
          }
          accountStateLocks.add(usernameLower);
          try {
            await mutateQuest();
          } finally {
            releaseAccountStateLock(usernameLower);
          }
        }
      } finally {
        if (duplicateProtectedQuestMutation) accountMutationLocks.delete(usernameLower);
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Unable to update quests.";
      send(player.ws, { type: "quest_error", reason });
    }

  // ── login rewards ───────────────────────────────────────────────────────────
  } else if (msg.type === "login_reward_claim") {
    if (!player.username) return;
    const kind = String(msg.kind ?? "") as LoginRewardKind;
    if (kind !== "daily" && kind !== "weekly" && kind !== "monthly") {
      send(player.ws, { type: "login_reward_error", reason: "Invalid reward type." });
      return;
    }

    const usernameLower = player.username.toLowerCase();
    try {
      await runWithAccountStateLock(usernameLower, async () => {
      const periods = getLoginRewardPeriods();
      const claims = await dbGetLoginRewardClaims(usernameLower);
      const currentStatus = buildLoginRewardStatus(claims);
      if (!currentStatus[kind].available) {
        send(player.ws, {
          type: "login_reward_error",
          reason: `Your ${kind} reward has already been claimed.`,
          status: currentStatus,
        });
        return;
      }

      const chest = createLoginRewardChest(kind);
      const rewardedState = applyLoginRewardToState(player.cachedGameState, kind, chest);
      const claimed = await dbClaimLoginReward(
        usernameLower,
        kind,
        periods[kind],
        rewardedState,
      );
      const updatedClaims = await dbGetLoginRewardClaims(usernameLower);
      const status = buildLoginRewardStatus(updatedClaims);
      if (!claimed) {
        send(player.ws, {
          type: "login_reward_error",
          reason: `Your ${kind} reward has already been claimed.`,
          status,
        });
        return;
      }

      player.cachedGameState = rewardedState;
      player.cacheDirty = false;
      player.stateRevision += 1;
      const definition = LOGIN_REWARD_DEFINITIONS[kind];
      send(player.ws, {
        type: "login_reward_claimed",
        kind,
        chest,
        rubies: definition.rubies,
        rubyShards: definition.rubyShards,
        gameState: rewardedState,
        stateRevision: player.stateRevision,
        status,
      });
      logger.info(
        { username: usernameLower, kind, rarity: chest.rarity, tier: chest.tier },
        "Login reward claimed",
      );
      });
    } catch (err) {
      logger.error({ err, username: usernameLower, kind }, "Failed to claim login reward");
      send(player.ws, { type: "login_reward_error", reason: "Could not claim reward. Please try again." });
    }

  // ── save_state ──────────────────────────────────────────────────────────────
  } else if (msg.type === "save_state") {
    if (!player.username) return;

    const requestedUsername = typeof msg.clientUsername === "string"
      ? msg.clientUsername.trim().toLowerCase()
      : null;
    const requestedRevision = msg.stateRevision !== undefined
      ? Number(msg.stateRevision)
      : null;
    const currentUsername = player.username.toLowerCase();

    if (requestedUsername && requestedUsername !== currentUsername) {
      send(player.ws, {
        type: "state_conflict",
        gameState: player.cachedGameState,
        stateRevision: player.stateRevision,
      });
      return;
    }

    await runWithAccountStateLock(currentUsername, async () => {
      if (
        requestedRevision !== null &&
        (!Number.isFinite(requestedRevision) || requestedRevision !== player.stateRevision)
      ) {
        send(player.ws, {
          type: "state_conflict",
          gameState: player.cachedGameState,
          stateRevision: player.stateRevision,
        });
        return;
      }

      // ── Baseline validation ─────────────────────────────────────────────────
      // Client sends baselineGold = gold at the last server-confirmed save.
      // Server compares against its own cachedGameState.character.gold.
      const baselineGold = msg.baselineGold !== undefined ? Number(msg.baselineGold) : null;
      const cachedChar = (player.cachedGameState as Record<string, unknown> | null)?.character as Record<string, unknown> | undefined;
      const cachedGold = Math.max(0, Number(cachedChar?.gold ?? 0));

      if (baselineGold !== null && Math.abs(baselineGold - cachedGold) > BASELINE_MISMATCH_TOLERANCE) {
        logger.warn(
          { username: player.username, clientBaseline: baselineGold, serverCached: cachedGold },
          "save_state baseline mismatch — using server cache as authoritative baseline"
        );
      }

      // Clamp always uses server's own cachedGameState so even if the client
      // lies about baseline, the delta is anchored to the server's truth.
      const validated = clampGameState(
        msg.gameState,
        player.cachedGameState,
        requestedRevision === null,
      );
      player.cachedGameState = validated;
      player.stateRevision += 1;
      await dbUpdateGameState(currentUsername, validated);

      const confirmedGold = ((validated as Record<string, unknown>)?.character as Record<string, unknown> | undefined)?.gold;
      send(player.ws, {
        type: "state_saved",
        confirmedGold: Number(confirmedGold ?? 0),
        stateRevision: player.stateRevision,
      });
    });

  // ── chat ────────────────────────────────────────────────────────────────────
  } else if (msg.type === "chat") {
    const text = String(msg.text || "").trim().slice(0, 300);
    if (!text || !player.name) return;
    const chatPayload = {
      type: "chat",
      id: `msg-${Date.now()}-${player.id}`,
      senderId: stableId(player),
      senderName: player.name,
      senderUsername: player.username?.toLowerCase() ?? null,
      text,
      ts: Date.now(),
    };
    await dbSaveChatMessage(chatPayload, "public").catch((err) =>
      logger.error({ err }, "Failed to persist public chat message"),
    );
    broadcastAll(chatPayload);

  // ── dm ───────────────────────────────────────────────────────────────────────
  } else if (msg.type === "dm") {
    const text = String(msg.text || "").trim().slice(0, 300);
    const toUsername = String(msg.to || "").trim().toLowerCase();
    if (!text || !player.name || !toUsername) return;
    const ts = Date.now();
    const fromName = player.name;
    const fromUsername = (player.username ?? "").toLowerCase();
    const dmId = `dm-${ts}-${player.id}`;
    const dmPayload = { type: "dm", id: dmId, fromName, fromUsername, toUsername, text, ts };
    await dbSaveChatMessage({
      id: dmId,
      senderId: stableId(player),
      senderUsername: fromUsername,
      senderName: fromName,
      recipientUsername: toUsername,
      text,
      ts,
    }, "dm").catch((err) => logger.error({ err }, "Failed to persist direct message"));
    // Deliver to target if they are online
    const target = getOnlineUser(toUsername);
    if (target) {
      send(target.ws, dmPayload);
    } else {
      // DMs must not disappear just because the recipient is offline.
      await dbQueueDelivery(toUsername, "dm", dmPayload);
    }
    // Echo back to sender so they see their own sent message
    send(player.ws, { ...dmPayload, echo: true });

  // ── ah_get ──────────────────────────────────────────────────────────────────
  } else if (msg.type === "ah_get") {
    send(player.ws, { type: "ah_update", listings: Array.from(auctionListings.values()) });

  // ── ah_list ─────────────────────────────────────────────────────────────────
  } else if (msg.type === "ah_list") {
    const price = Math.max(1, parseInt(msg.price) || 1);
    if (msg.item && typeof msg.item === "object") {
      // Equipment item listing
      const item = msg.item as Record<string, unknown>;
      const rarity  = String(item.rarity  ?? "Common").slice(0, 20);
      const tier    = parseInt(String(item.tier ?? "0")) || 0;
      const listing: AuctionListing = {
        id: `ah-${Date.now()}-${player.id}`,
        sellerId: stableId(player),
        sellerName: player.name,
        material: { type: "Equipment", rarity, version: tier },
        count: 1,
        price,
        listedAt: Date.now(),
        item,
      };
      auctionListings.set(listing.id, listing);
      await dbSaveAhListing(listing);
      broadcastAhUpsert(listing);
    } else if (msg.chest && typeof msg.chest === "object") {
      // Chest listing
      const chest = msg.chest as Record<string, unknown>;
      const rarity = String(chest.rarity ?? "Common").slice(0, 20);
      const tier   = parseInt(String(chest.tier ?? "0")) || 0;
      const listing: AuctionListing = {
        id: `ah-${Date.now()}-${player.id}`,
        sellerId: stableId(player),
        sellerName: player.name,
        material: { type: "Chest", rarity, version: tier },
        count: 1,
        price,
        listedAt: Date.now(),
        item: chest,
      };
      auctionListings.set(listing.id, listing);
      await dbSaveAhListing(listing);
      broadcastAhUpsert(listing);
    } else if (msg.potion && typeof msg.potion === "object") {
      // Potion listing
      const potion = msg.potion as Record<string, unknown>;
      const rarity = String(potion.rarity ?? "Common").slice(0, 20);
      const tier   = parseInt(String(potion.tier ?? "0")) || 0;
      const count  = Math.max(1, Math.min(parseInt(String(msg.count ?? "1")) || 1, 999));
      const listing: AuctionListing = {
        id: `ah-${Date.now()}-${player.id}`,
        sellerId: stableId(player),
        sellerName: player.name,
        material: { type: "Potion", rarity, version: tier },
        count,
        price,
        listedAt: Date.now(),
        item: potion,
      };
      auctionListings.set(listing.id, listing);
      await dbSaveAhListing(listing);
      broadcastAhUpsert(listing);
    } else if (msg.tool && typeof msg.tool === "object") {
      // Gathering tool listing
      const tool = msg.tool as Record<string, unknown>;
      const rarity = String(tool.rarity ?? "Common").slice(0, 20);
      const listing: AuctionListing = {
        id: `ah-${Date.now()}-${player.id}`,
        sellerId: stableId(player),
        sellerName: player.name,
        material: { type: "Tool", rarity, version: 0 },
        count: 1,
        price,
        listedAt: Date.now(),
        item: tool,
      };
      auctionListings.set(listing.id, listing);
      await dbSaveAhListing(listing);
      broadcastAhUpsert(listing);
    } else {
      const mat = msg.material;
      if (!mat?.type || !mat?.rarity) return;
      const count = Math.max(1, parseInt(msg.count) || 1);
      const listing: AuctionListing = {
        id: `ah-${Date.now()}-${player.id}`,
        sellerId: stableId(player),
        sellerName: player.name,
        material: { type: String(mat.type).slice(0, 20), rarity: String(mat.rarity).slice(0, 20), version: parseInt(mat.version) || 0 },
        count,
        price,
        listedAt: Date.now(),
      };
      auctionListings.set(listing.id, listing);
      await dbSaveAhListing(listing);
      broadcastAhUpsert(listing);
    }

  // ── ah_cancel ───────────────────────────────────────────────────────────────
  } else if (msg.type === "ah_cancel") {
    const listing = auctionListings.get(String(msg.listingId));
    if (!listing || listing.sellerId !== stableId(player)) return;
    auctionListings.delete(listing.id);
    await dbDeleteAhListing(listing.id);
    send(player.ws, { type: "ah_cancelled", listing });
    broadcastAhRemove(listing.id);

  // ── ah_buy ──────────────────────────────────────────────────────────────────
  } else if (msg.type === "ah_buy") {
    const listing = auctionListings.get(String(msg.listingId));
    if (!listing) { send(player.ws, { type: "ah_buy_fail", reason: "Listing no longer available." }); return; }
    if (listing.sellerId === stableId(player)) { send(player.ws, { type: "ah_buy_fail", reason: "You cannot buy your own listing." }); return; }
    auctionListings.delete(listing.id);
    await dbDeleteAhListing(listing.id);
    send(player.ws, { type: "ah_bought", listing });

    const seller = getPlayerByStableId(listing.sellerId);
    if (seller) {
      updateCachedGold(seller, listing.price);
      send(seller.ws, { type: "ah_sale", listing, buyerName: player.name });
    } else {
      const sellerUname = listing.sellerId.toLowerCase();
      const sellerUser = await dbGetUser(sellerUname);
      if (sellerUser) {
        await dbQueueDelivery(sellerUname, "ah_sale", { listing, buyerName: player.name });
      }
    }
    broadcastAhRemove(listing.id);

  // ── bo_get ──────────────────────────────────────────────────────────────────
  } else if (msg.type === "bo_get") {
    send(player.ws, { type: "bo_update", orders: Array.from(buyOrders.values()) });

  // ── bo_create ───────────────────────────────────────────────────────────────
  } else if (msg.type === "bo_create") {
    const mat = msg.material;
    if (!mat?.type || !mat?.rarity) return;
    const count = Math.max(1, parseInt(msg.count) || 1);
    const pricePerUnit = Math.max(1, parseInt(msg.pricePerUnit) || 1);
    const version = (msg.material.version === null || msg.material.version === undefined)
      ? null : (parseInt(msg.material.version) || 0);
    const material: BuyOrder["material"] = {
      type: String(mat.type).slice(0, 20),
      rarity: String(mat.rarity).slice(0, 20),
      version,
    };
    if (mat.slot) material.slot = String(mat.slot).slice(0, 20);
    if (mat.quality) material.quality = String(mat.quality).slice(0, 20);
    if (mat.statPref) material.statPref = String(mat.statPref).slice(0, 20);
    if (mat.potionType) material.potionType = String(mat.potionType).slice(0, 20);
    if (mat.toolType) (material as any).toolType = String(mat.toolType).slice(0, 20);
    const order: BuyOrder = {
      id: `bo-${Date.now()}-${player.id}`,
      buyerId: stableId(player),
      buyerName: player.name,
      material,
      count,
      filled: 0,
      pricePerUnit,
      createdAt: Date.now(),
    };
    buyOrders.set(order.id, order);
    await dbSaveBuyOrder(order);
    broadcastBoMutation(order);

  // ── bo_cancel ───────────────────────────────────────────────────────────────
  } else if (msg.type === "bo_cancel") {
    const order = buyOrders.get(String(msg.orderId));
    if (!order || order.buyerId !== stableId(player)) return;
    const goldReturn = (order.count - order.filled) * order.pricePerUnit;
    buyOrders.delete(order.id);
    await dbDeleteBuyOrder(order.id);
    updateCachedGold(player, goldReturn);
    send(player.ws, { type: "bo_cancelled", orderId: order.id, goldReturn });
    broadcastBoMutation(order);

  // ── bo_fill ─────────────────────────────────────────────────────────────────
  } else if (msg.type === "bo_fill") {
    const order = buyOrders.get(String(msg.orderId));
    if (!order) { send(player.ws, { type: "bo_fill_fail", reason: "Buy order no longer available." }); return; }
    if (order.buyerId === stableId(player)) return;

    try {
    const remaining = order.count - order.filled;
    if (remaining <= 0) { send(player.ws, { type: "bo_fill_fail", reason: "Buy order is already fully filled." }); return; }
    const isMaterial = !["Equipment", "Chest", "Potion", "Tool"].includes(order.material.type);
    const count = isMaterial
      ? Math.max(1, Math.min(parseInt(msg.count) || 1, remaining))
      : 1;
    const goldEarned = count * order.pricePerUnit;

    // NOTE: order.filled is intentionally NOT incremented here. Each path below
    // validates the seller actually has a matching item before committing the
    // fill, so a failed match never consumes part of the buy order's capacity.
    const commitFill = async () => {
      order.filled += count;
      if (order.filled >= order.count) {
        buyOrders.delete(order.id);
        await dbDeleteBuyOrder(order.id);
      } else {
        await dbSaveBuyOrder(order);
      }
    };

    // ── Material path ───────────────────────────────────────────────
    if (isMaterial) {
      await commitFill();
      const actualVersion = (msg.version !== null && msg.version !== undefined)
        ? parseInt(msg.version) : (order.material.version ?? 0);
      updateCachedGold(player, goldEarned);
      updateCachedMaterials(player, { type: order.material.type, rarity: order.material.rarity, version: actualVersion }, -count);
      send(player.ws, {
        type: "bo_sold",
        orderId: order.id,
        count,
        goldEarned,
        material: { type: order.material.type, rarity: order.material.rarity, version: actualVersion },
      });
      const buyerPlayer = getPlayerByStableId(order.buyerId);
      const receivedPayload = {
        orderId: order.id,
        count,
        material: { type: order.material.type, rarity: order.material.rarity, version: actualVersion },
      };
      if (buyerPlayer) {
        updateCachedMaterials(buyerPlayer, { type: order.material.type, rarity: order.material.rarity, version: actualVersion }, count);
        send(buyerPlayer.ws, { type: "bo_received", ...receivedPayload });
      } else {
        const buyerUname = order.buyerId.toLowerCase();
        const buyerUser = await dbGetUser(buyerUname);
        if (buyerUser) {
          await dbQueueDelivery(buyerUname, "bo_received", receivedPayload as Record<string, unknown>);
        }
      }
      broadcastBoMutation(order);
      return;
    }

    // ── Equipment / Chest path ─────────────────────────────────────
    const itemType = order.material.type;
    if (itemType === "Equipment") {
      const itemId = String(msg.itemId || "");
      if (!itemId) { send(player.ws, { type: "bo_fill_fail", reason: "No item selected to sell." }); return; }
      const sellerState = player.cachedGameState as Record<string, unknown> | undefined;
      const sellerChar = (sellerState?.character ?? {}) as Record<string, unknown>;
      const itemBag = Array.isArray(sellerChar.itemBag) ? sellerChar.itemBag : [];
      const item = itemBag.find((i: any) => i.id === itemId);
      if (!item) { send(player.ws, { type: "bo_fill_fail", reason: "Item not found in your bag." }); return; }
      const slot = (item as any).slot ?? "";
      const rarity = (item as any).rarity ?? "";
      if (order.material.slot && order.material.slot !== slot) { send(player.ws, { type: "bo_fill_fail", reason: "Item slot does not match the order." }); return; }
      if (order.material.rarity !== rarity) { send(player.ws, { type: "bo_fill_fail", reason: "Item rarity does not match the order." }); return; }
      if (order.material.quality && order.material.quality !== (item as any).quality) { send(player.ws, { type: "bo_fill_fail", reason: "Item quality does not match the order." }); return; }
      if (order.material.statPref) {
        const statPref = order.material.statPref;
        const itemStat = (item as any)[statPref] ?? 0;
        const highest = Math.max(
          (item as any).strength ?? 0,
          (item as any).health ?? 0,
          (item as any).defence ?? 0,
          (item as any).speed ?? 0,
        );
        if (itemStat !== highest) { send(player.ws, { type: "bo_fill_fail", reason: "Item does not have the requested highest stat." }); return; }
      }
      await commitFill();
      removeCachedItemById(player, itemId);
      updateCachedGold(player, goldEarned);
      send(player.ws, {
        type: "bo_sold",
        orderId: order.id,
        count: 1,
        goldEarned,
        material: { type: "Equipment", rarity, version: null },
        item,
      });
      const buyerPlayer = getPlayerByStableId(order.buyerId);
      if (buyerPlayer) {
        addCachedItem(buyerPlayer, item as Record<string, unknown>);
        send(buyerPlayer.ws, { type: "bo_received", orderId: order.id, count: 1, material: { type: "Equipment", rarity, version: null }, item });
      } else {
        const buyerUname = order.buyerId.toLowerCase();
        const buyerUser = await dbGetUser(buyerUname);
        if (buyerUser) {
          await dbQueueDelivery(buyerUname, "bo_received", { orderId: order.id, count: 1, material: { type: "Equipment", rarity, version: null }, item } as Record<string, unknown>);
        }
      }
      broadcastBoMutation(order);
      return;
    }

    if (itemType === "Chest") {
      const chestId = String(msg.chestId || "");
      if (!chestId) { send(player.ws, { type: "bo_fill_fail", reason: "No chest selected to sell." }); return; }
      const sellerState = player.cachedGameState as Record<string, unknown> | undefined;
      const sellerChar = (sellerState?.character ?? {}) as Record<string, unknown>;
      const chestBag = Array.isArray(sellerChar.chestBag) ? sellerChar.chestBag : [];
      const chest = chestBag.find((c: any) => c.id === chestId);
      if (!chest) { send(player.ws, { type: "bo_fill_fail", reason: "Chest not found in your bag." }); return; }
      const rarity = (chest as any).rarity ?? "";
      const tier = (chest as any).tier ?? 0;
      if (order.material.rarity !== rarity) { send(player.ws, { type: "bo_fill_fail", reason: "Chest rarity does not match the order." }); return; }
      if (order.material.version !== null && order.material.version !== undefined && order.material.version !== tier) { send(player.ws, { type: "bo_fill_fail", reason: "Chest tier does not match the order." }); return; }
      await commitFill();
      removeCachedChestById(player, chestId);
      updateCachedGold(player, goldEarned);
      send(player.ws, {
        type: "bo_sold",
        orderId: order.id,
        count: 1,
        goldEarned,
        material: { type: "Chest", rarity, version: tier },
        chest,
      });
      const buyerPlayer = getPlayerByStableId(order.buyerId);
      if (buyerPlayer) {
        addCachedChest(buyerPlayer, chest as Record<string, unknown>);
        send(buyerPlayer.ws, { type: "bo_received", orderId: order.id, count: 1, material: { type: "Chest", rarity, version: tier }, chest });
      } else {
        const buyerUname = order.buyerId.toLowerCase();
        const buyerUser = await dbGetUser(buyerUname);
        if (buyerUser) {
          await dbQueueDelivery(buyerUname, "bo_received", { orderId: order.id, count: 1, material: { type: "Chest", rarity, version: tier }, chest } as Record<string, unknown>);
        }
      }
      broadcastBoMutation(order);
      return;
    }

    // ── Potion path ───────────────────────────────────────────────
    if (itemType === "Potion") {
      const potionId = String(msg.potionId || "");
      if (!potionId) { send(player.ws, { type: "bo_fill_fail", reason: "No potion selected to sell." }); return; }
      const sellerState = player.cachedGameState as Record<string, unknown> | undefined;
      const sellerChar = (sellerState?.character ?? {}) as Record<string, unknown>;
      const potionBag = Array.isArray(sellerChar.potionBag) ? sellerChar.potionBag : [];
      const potion = potionBag.find((p: any) => p.id === potionId);
      if (!potion) { send(player.ws, { type: "bo_fill_fail", reason: "Potion not found in your bag." }); return; }
      const rarity = (potion as any).rarity ?? "";
      const tier = (potion as any).tier ?? 0;
      if (order.material.rarity !== rarity) { send(player.ws, { type: "bo_fill_fail", reason: "Potion rarity does not match the order." }); return; }
      if (order.material.version !== null && order.material.version !== undefined && order.material.version !== tier) { send(player.ws, { type: "bo_fill_fail", reason: "Potion tier does not match the order." }); return; }
      const potionType = (potion as any).type ?? "";
      if (order.material.potionType && order.material.potionType !== potionType) { send(player.ws, { type: "bo_fill_fail", reason: "Potion type does not match the order." }); return; }
      await commitFill();
      removeCachedPotionById(player, potionId);
      updateCachedGold(player, goldEarned);
      send(player.ws, {
        type: "bo_sold",
        orderId: order.id,
        count: 1,
        goldEarned,
        material: { type: "Potion", rarity, version: tier },
        potion,
      });
      const buyerPlayer = getPlayerByStableId(order.buyerId);
      if (buyerPlayer) {
        addCachedPotion(buyerPlayer, potion as Record<string, unknown>);
        send(buyerPlayer.ws, { type: "bo_received", orderId: order.id, count: 1, material: { type: "Potion", rarity, version: tier }, potion });
      } else {
        const buyerUname = order.buyerId.toLowerCase();
        const buyerUser = await dbGetUser(buyerUname);
        if (buyerUser) {
          await dbQueueDelivery(buyerUname, "bo_received", { orderId: order.id, count: 1, material: { type: "Potion", rarity, version: tier }, potion } as Record<string, unknown>);
        }
      }
      broadcastBoMutation(order);
      return;
    }

    // ── Tool path ─────────────────────────────────────────────────
    if (itemType === "Tool") {
      const toolId = String(msg.toolId || "");
      if (!toolId) { send(player.ws, { type: "bo_fill_fail", reason: "No tool selected to sell." }); return; }
      const sellerState = player.cachedGameState as Record<string, unknown> | undefined;
      const sellerChar = (sellerState?.character ?? {}) as Record<string, unknown>;
      const toolBag = Array.isArray(sellerChar.toolBag) ? sellerChar.toolBag : [];
      const tool = toolBag.find((t: any) => t.id === toolId);
      if (!tool) { send(player.ws, { type: "bo_fill_fail", reason: "Tool not found in your bag." }); return; }
      const rarity = (tool as any).rarity ?? "";
      if (order.material.rarity !== rarity) { send(player.ws, { type: "bo_fill_fail", reason: "Tool rarity does not match the order." }); return; }
      const orderToolType = (order.material as any).toolType as string | undefined;
      if (orderToolType && orderToolType !== (tool as any).type) { send(player.ws, { type: "bo_fill_fail", reason: "Tool type does not match the order." }); return; }
      await commitFill();
      removeCachedToolById(player, toolId);
      updateCachedGold(player, goldEarned);
      send(player.ws, {
        type: "bo_sold",
        orderId: order.id,
        count: 1,
        goldEarned,
        material: { type: "Tool", rarity },
        tool,
      });
      const buyerPlayer = getPlayerByStableId(order.buyerId);
      if (buyerPlayer) {
        addCachedTool(buyerPlayer, tool as Record<string, unknown>);
        send(buyerPlayer.ws, { type: "bo_received", orderId: order.id, count: 1, material: { type: "Tool", rarity }, tool });
      } else {
        const buyerUname = order.buyerId.toLowerCase();
        const buyerUser = await dbGetUser(buyerUname);
        if (buyerUser) {
          await dbQueueDelivery(buyerUname, "bo_received", { orderId: order.id, count: 1, material: { type: "Tool", rarity }, tool } as Record<string, unknown>);
        }
      }
      broadcastBoMutation(order);
      return;
    }
    } catch (err) {
      logger.error({ err, orderId: order.id, playerId: player.id }, "Error filling buy order");
      send(player.ws, { type: "bo_fill_fail", reason: "Something went wrong filling this order. Please try again." });
    }

  // ── get_player_profile ─────────────────────────────────────────────────────
  } else if (msg.type === "get_player_profile") {
    const requestedUsername = String(msg.username || "").trim();
    if (!requestedUsername) return;
    const uname = requestedUsername.toLowerCase();

    const onlinePlayer = getOnlineUser(uname);
    const isOnline = !!onlinePlayer;
    let state: Record<string, unknown> | null = null;
    let displayName = requestedUsername;

    if (onlinePlayer?.cachedGameState && typeof onlinePlayer.cachedGameState === "object") {
      state = onlinePlayer.cachedGameState as Record<string, unknown>;
      displayName = onlinePlayer.username ?? onlinePlayer.name ?? requestedUsername;
    } else {
      const user = await dbGetUser(uname);
      if (!user) { send(player.ws, { type: "player_profile_fail", username: requestedUsername, reason: "Player not found." }); return; }
      state = (user.gameState ?? null) as Record<string, unknown> | null;
      displayName = user.username ?? requestedUsername;
    }

    const char = (state?.character ?? {}) as Record<string, unknown>;
    const equippedItems = (char.equippedItems && typeof char.equippedItems === "object") ? char.equippedItems : {};
    const equippedTools = (char.equippedTools && typeof char.equippedTools === "object") ? char.equippedTools : {};
    const craftingSkill = (char.craftingSkill && typeof char.craftingSkill === "object") ? char.craftingSkill : {};
    const salvagingSkill = (char.salvagingSkill && typeof char.salvagingSkill === "object") ? char.salvagingSkill : {};

    send(player.ws, {
      type: "player_profile",
      username: displayName,
      online: isOnline,
      level: Number(char.level ?? 0),
      equippedItems,
      equippedTools,
      bestDungeonDepth: Number(char.bestDungeonDepth ?? 0),
      craftingSkillLevel: Number((craftingSkill as any).level ?? 0),
      salvagingSkillLevel: Number((salvagingSkill as any).level ?? 0),
    });

  // ── trade_request ────────────────────────────────────────────────────────────
  } else if (msg.type === "trade_request") {
    if (!player.username) { send(player.ws, { type: "trade_error", reason: "Must be logged in." }); return; }
    const toUser = String(msg.to || "").trim().toLowerCase();
    if (!toUser || toUser === player.username.toLowerCase()) { send(player.ws, { type: "trade_error", reason: "Invalid target." }); return; }

    const targetUser = await dbGetUser(toUser);
    if (!targetUser) { send(player.ws, { type: "trade_error", reason: "Player not found." }); return; }

    const existing = await dbGetActiveTradeBetween(player.username.toLowerCase(), toUser);
    if (existing) { send(player.ws, { type: "trade_error", reason: "You already have an active trade with this player." }); return; }

    const now = Date.now();
    const tradeId = `tr-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const trade: ServerTrade = {
      id: tradeId,
      initiator: player.username.toLowerCase(),
      recipient: toUser,
      status: "pending",
      initiatorOffer: { items: [], gold: 0 },
      recipientOffer: { items: [], gold: 0 },
      initiatorConfirmed: false,
      recipientConfirmed: false,
      createdAt: now,
      updatedAt: now,
    };
    await dbCreateTrade(trade);

    send(player.ws, { type: "trade_state", trade });
    const recipientOnline = getOnlineUser(toUser);
    if (recipientOnline) {
      send(recipientOnline.ws, { type: "trade_request_received", trade, fromUsername: player.username });
    } else {
      await dbQueueDelivery(toUser, "trade_request_received", { trade, fromUsername: player.username });
    }

  // ── trade_respond ────────────────────────────────────────────────────────────
  } else if (msg.type === "trade_respond") {
    if (!player.username) return;
    const tradeId = String(msg.tradeId || "");
    const accept = !!msg.accept;
    const trade = await dbGetTrade(tradeId);
    if (!trade || trade.recipient !== player.username.toLowerCase()) { send(player.ws, { type: "trade_error", reason: "Trade not found." }); return; }
    if (trade.status !== "pending") { send(player.ws, { type: "trade_error", reason: "Trade is no longer pending." }); return; }

    const now = Date.now();
    const newStatus = accept ? "active" : "rejected";
    await dbUpdateTrade(tradeId, { status: newStatus, updatedAt: now });
    const updatedTrade = { ...trade, status: newStatus, updatedAt: now };

    send(player.ws, { type: "trade_state", trade: updatedTrade });
    const initiatorOnline = getOnlineUser(trade.initiator);
    if (initiatorOnline) {
      send(initiatorOnline.ws, { type: "trade_state", trade: updatedTrade });
    } else {
      await dbQueueDelivery(trade.initiator, "trade_state", { trade: updatedTrade });
    }

  // ── trade_update_offer ───────────────────────────────────────────────────────
  } else if (msg.type === "trade_update_offer") {
    if (!player.username) return;
    const tradeId = String(msg.tradeId || "");
    const trade = await dbGetTrade(tradeId);
    if (!trade || trade.status !== "active") { send(player.ws, { type: "trade_error", reason: "Trade not found or not active." }); return; }
    const uname = player.username.toLowerCase();
    const isInitiator = trade.initiator === uname;
    const isRecipient = trade.recipient === uname;
    if (!isInitiator && !isRecipient) { send(player.ws, { type: "trade_error", reason: "Not your trade." }); return; }

    const offer = msg.offer ?? { items: [], gold: 0 };
    const now = Date.now();
    const dbUpdates: Partial<ServerTrade> = {
      initiatorConfirmed: false,
      recipientConfirmed: false,
      updatedAt: now,
    };
    if (isInitiator) dbUpdates.initiatorOffer = offer;
    else dbUpdates.recipientOffer = offer;

    await dbUpdateTrade(tradeId, dbUpdates);
    const updatedTrade: ServerTrade = {
      ...trade,
      initiatorOffer: isInitiator ? offer : trade.initiatorOffer,
      recipientOffer: isRecipient ? offer : trade.recipientOffer,
      initiatorConfirmed: false,
      recipientConfirmed: false,
      updatedAt: now,
    };

    send(player.ws, { type: "trade_state", trade: updatedTrade });
    const otherUsername = isInitiator ? trade.recipient : trade.initiator;
    const otherOnline = getOnlineUser(otherUsername);
    if (otherOnline) {
      send(otherOnline.ws, { type: "trade_state", trade: updatedTrade });
    } else {
      await dbQueueDelivery(otherUsername, "trade_state", { trade: updatedTrade });
    }

  // ── trade_confirm ────────────────────────────────────────────────────────────
  } else if (msg.type === "trade_confirm") {
    if (!player.username) return;
    const tradeId = String(msg.tradeId || "");
    const trade = await dbGetTrade(tradeId);
    if (!trade || trade.status !== "active") { send(player.ws, { type: "trade_error", reason: "Trade not found or not active." }); return; }
    const uname = player.username.toLowerCase();
    const isInitiator = trade.initiator === uname;
    const isRecipient = trade.recipient === uname;
    if (!isInitiator && !isRecipient) { send(player.ws, { type: "trade_error", reason: "Not your trade." }); return; }

    // Guard: no-op if this player already confirmed
    if (isInitiator && trade.initiatorConfirmed) { send(player.ws, { type: "trade_state", trade }); return; }
    if (isRecipient && trade.recipientConfirmed) { send(player.ws, { type: "trade_state", trade }); return; }

    const now = Date.now();

    // Persist this player's confirm first (partial update to avoid overwriting the other confirm)
    const dbUpdates: Partial<ServerTrade> = { updatedAt: now };
    if (isInitiator) dbUpdates.initiatorConfirmed = true;
    else dbUpdates.recipientConfirmed = true;
    await dbUpdateTrade(tradeId, dbUpdates);

    // Re-read from DB to see the actual current state (handles concurrent confirms)
    const freshTrade = await dbGetTrade(tradeId);
    if (!freshTrade) { send(player.ws, { type: "trade_error", reason: "Trade not found." }); return; }

    if (freshTrade.initiatorConfirmed && freshTrade.recipientConfirmed) {
      const executed = await tryExecuteTrade(tradeId, freshTrade);
      if (!executed) {
        send(player.ws, { type: "trade_state", trade: freshTrade });
        const otherUsername = isInitiator ? trade.recipient : trade.initiator;
        const otherOnline = getOnlineUser(otherUsername);
        if (otherOnline) send(otherOnline.ws, { type: "trade_state", trade: freshTrade });
        else await dbQueueDelivery(otherUsername, "trade_state", { trade: freshTrade });
      }
    } else {
      send(player.ws, { type: "trade_state", trade: freshTrade });
      const otherUsername = isInitiator ? trade.recipient : trade.initiator;
      const otherOnline = getOnlineUser(otherUsername);
      if (otherOnline) send(otherOnline.ws, { type: "trade_state", trade: freshTrade });
      else await dbQueueDelivery(otherUsername, "trade_state", { trade: freshTrade });
    }

  // ── trade_cancel ─────────────────────────────────────────────────────────────
  } else if (msg.type === "trade_cancel") {
    if (!player.username) return;
    const tradeId = String(msg.tradeId || "");
    const trade = await dbGetTrade(tradeId);
    if (!trade) return;
    const uname = player.username.toLowerCase();
    if (trade.initiator !== uname && trade.recipient !== uname) return;
    if (trade.status !== "pending" && trade.status !== "active") return;

    const now = Date.now();
    await dbUpdateTrade(tradeId, { status: "cancelled", updatedAt: now });
    const cancelledTrade = { ...trade, status: "cancelled", updatedAt: now };

    send(player.ws, { type: "trade_state", trade: cancelledTrade });
    const otherUsername = trade.initiator === uname ? trade.recipient : trade.initiator;
    const otherOnline = getOnlineUser(otherUsername);
    if (otherOnline) send(otherOnline.ws, { type: "trade_state", trade: cancelledTrade });
    else await dbQueueDelivery(otherUsername, "trade_state", { trade: cancelledTrade });

  // ── trade_list ───────────────────────────────────────────────────────────────
  } else if (msg.type === "trade_list") {
    if (!player.username) return;
    const trades = await dbGetActiveTradesForUser(player.username.toLowerCase());
    send(player.ws, { type: "trade_list", trades: trades.map((trade) => ({
      ...trade,
      initiatorOnline: !!getOnlineUser(trade.initiator),
      recipientOnline: !!getOnlineUser(trade.recipient),
    })) });

  // ── trade_get_history ────────────────────────────────────────────────────────
  } else if (msg.type === "trade_get_history") {
    if (!player.username) return;
    const withUser = String(msg.withUsername || "").trim().toLowerCase();
    const history = withUser
      ? await dbGetTradeHistory(player.username.toLowerCase(), withUser)
      : await dbGetTradeHistoryForUser(player.username.toLowerCase());
    send(player.ws, { type: "trade_history", trades: history, withUsername: withUser || null });

  // ── friend_request ────────────────────────────────────────────────────────────
  } else if (msg.type === "friend_request") {
    if (!player.username) { send(player.ws, { type: "friend_error", reason: "Must be logged in." }); return; }
    const toUser = String(msg.to || "").trim().toLowerCase();
    if (!toUser || toUser === player.username.toLowerCase()) { send(player.ws, { type: "friend_error", reason: "Invalid target." }); return; }
    const targetUser = await dbGetUser(toUser);
    if (!targetUser) { send(player.ws, { type: "friend_error", reason: "Player not found." }); return; }

    const existing = await dbGetFriendBetween(player.username.toLowerCase(), toUser);
    if (existing) { send(player.ws, { type: "friend_error", reason: "You are already friends or have a pending request." }); return; }

    const row = await dbCreateFriendRequest(player.username.toLowerCase(), toUser);
    if (!row) { send(player.ws, { type: "friend_error", reason: "Could not create request." }); return; }

    send(player.ws, { type: "friend_state", friend: row });
    const recipientOnline = getOnlineUser(toUser);
    if (recipientOnline) send(recipientOnline.ws, { type: "friend_request_received", friend: row, fromUsername: player.username });
    else await dbQueueDelivery(toUser, "friend_request_received", { friend: row, fromUsername: player.username });

  // ── friend_respond ────────────────────────────────────────────────────────────
  } else if (msg.type === "friend_respond") {
    if (!player.username) return;
    const friendId = Number(msg.friendId);
    const accept = !!msg.accept;
    const row = await db.select().from(friendsTable).where(eq(friendsTable.id, friendId)).then(r => (r as unknown as FriendRow[])[0] ?? null);
    if (!row || row.user2 !== player.username.toLowerCase()) { send(player.ws, { type: "friend_error", reason: "Request not found." }); return; }
    if (row.status !== "pending") { send(player.ws, { type: "friend_error", reason: "Request is no longer pending." }); return; }

    const newStatus = accept ? "accepted" : "rejected";
    await dbUpdateFriendStatus(friendId, newStatus);
    const updated = { ...row, status: newStatus };

    send(player.ws, { type: "friend_state", friend: updated });
    const initiatorOnline = getOnlineUser(row.user1);
    if (initiatorOnline) send(initiatorOnline.ws, { type: "friend_state", friend: updated });
    else await dbQueueDelivery(row.user1, "friend_state", { friend: updated });

  // ── friend_remove ────────────────────────────────────────────────────────────
  } else if (msg.type === "friend_remove") {
    if (!player.username) return;
    const friendId = Number(msg.friendId);
    const row = await db.select().from(friendsTable).where(eq(friendsTable.id, friendId)).then(r => (r as unknown as FriendRow[])[0] ?? null);
    if (!row) return;
    const uname = player.username.toLowerCase();
    if (row.user1 !== uname && row.user2 !== uname) return;

    await dbRemoveFriend(friendId);
    send(player.ws, { type: "friend_removed", friendId });
    const otherUsername = row.user1 === uname ? row.user2 : row.user1;
    const otherOnline = getOnlineUser(otherUsername);
    if (otherOnline) send(otherOnline.ws, { type: "friend_removed", friendId });
    else await dbQueueDelivery(otherUsername, "friend_removed", { friendId });

  // ── friend_list ───────────────────────────────────────────────────────────────
  } else if (msg.type === "friend_list") {
    if (!player.username) return;
    const friends = await dbGetFriends(player.username.toLowerCase());
    const requests = await dbGetFriendRequests(player.username.toLowerCase());
    const uname = player.username.toLowerCase();
    send(player.ws, {
      type: "friend_list",
      friends: friends.map((friend) => ({ ...friend, online: !!getOnlineUser(friend.user1 === uname ? friend.user2 : friend.user1) })),
      requests: requests.map((friend) => ({ ...friend, online: !!getOnlineUser(friend.user1 === uname ? friend.user2 : friend.user1) })),
    });
  }
}

// ─── Connection lifecycle ─────────────────────────────────────────────────────

function handleClose(player: Player) {
  if (player.username) {
    const uname = player.username.toLowerCase();
    clearPlayerIdentity(player);
    dbUpdateLastSeen(uname).catch(() => {});
  }
  players.delete(player.id);
  if (player.name) {
    for (const p of players.values()) {
      send(p.ws, { type: "system", text: `${player.name} left the mountain road.`, id: `sys-${Date.now()}`, ts: Date.now() });
    }
  }
}

export async function attachWebSocketServer(server: Server): Promise<WebSocketServer> {
  const wss = new WebSocketServer({ server, path: "/api/ws" });

  try {
    await loadFromDb();
  } catch (err) {
    logger.error({ err }, "Failed to load data from DB");
  }

  // Flush dirty player caches to DB every 10 seconds so server-side
  // gold/material changes (AH sales, buy order fills) are never lost.
  const cacheFlushTimer = setInterval(async () => {
    for (const p of players.values()) {
      if (p.cacheDirty && p.username) {
        const usernameLower = p.username.toLowerCase();
        await runWithAccountStateLock(usernameLower, async () => {
          // A payment reconciliation may have superseded the cache while this
          // flush was waiting for the account lock.
          if (!p.cacheDirty) return;
          p.cacheDirty = false;
          await dbUpdateGameState(usernameLower, p.cachedGameState);
        }).catch((err: unknown) => {
          logger.error({ err, username: p.username }, "Periodic cache flush failed");
          p.cacheDirty = true; // retry next interval
        });
      }
    }
  }, 10_000);
  cacheFlushTimer.unref();

  wss.on("connection", (ws: WebSocket, _req: IncomingMessage) => {
    counter++;
    const player: Player = {
      id: `p${counter}`,
      name: "",
      username: null,
      ws,
      cachedGameState: null,
      cacheDirty: false,
      stateRevision: 0,
      questSnapshot: null,
    };
    players.set(player.id, player);
    logger.info({ playerId: player.id }, "WebSocket client connected");

    ws.on("message", (raw) => {
      handleMessage(player, raw.toString()).catch(err => {
        logger.error({ err, playerId: player.id }, "Error handling WebSocket message");
      });
    });
    ws.on("close", () => { handleClose(player); logger.info({ playerId: player.id }, "WebSocket client disconnected"); });
    ws.on("error", (err) => { logger.error({ err, playerId: player.id }, "WebSocket error"); ws.close(); });

    // Keep-alive ping every 30s to prevent proxy idle timeout (60s)
    const pingTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }, 30_000);
    ws.on("pong", () => {
      // Client responded; connection is alive
    });
    ws.on("close", () => clearInterval(pingTimer));
  });

  logger.info("WebSocket server attached at /api/ws");
  return wss;
}
