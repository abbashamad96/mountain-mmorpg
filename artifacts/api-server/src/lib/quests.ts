import crypto from "crypto";
import { eq } from "drizzle-orm";
import { db, questStateTable, usersTable } from "@workspace/db";

export const QUEST_CATEGORIES = [
  "map_materials",
  "map_monsters",
  "all_materials",
  "all_monsters",
  "crafting",
  "salvaging",
  "chests_opened",
  "energy_spent",
  "map_explores",
  "all_explores",
] as const;
export type QuestCategory = (typeof QUEST_CATEGORIES)[number];
type Rarity =
  | "Common"
  | "Uncommon"
  | "Rare"
  | "Epic"
  | "Elite"
  | "Legendary"
  | "Superior"
  | "Cosmic";
const RARITIES: Rarity[] = [
  "Common",
  "Uncommon",
  "Rare",
  "Epic",
  "Elite",
  "Legendary",
  "Superior",
  "Cosmic",
];
const RARITY_WEIGHTS = [36, 22, 18, 12, 8, 3.12, 0.8, 0.08];
const TIER_WEIGHTS = [60, 25, 10, 5];
const POINT_MS = 3 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DUNGEON_MAP_CONTEXT = "dungeon";
const MAPS = {
  m1: { name: "Verdant Summit", materials: true, monsters: true },
  m2: { name: "Iron Peak", materials: true, monsters: true },
  m3: { name: "Blood Moor", materials: true, monsters: true },
  m4: { name: "Whispering Isle", materials: true, monsters: true },
  m5: { name: "Scorched Dunes", materials: true, monsters: true },
  m6: { name: "Crimson Ruins", materials: true, monsters: true },
  m7: { name: "Aether City", materials: true, monsters: true },
  m8: { name: "Golden Fields", materials: true, monsters: true },
} as const;
export type QuestEventType =
  | "materials"
  | "monsters"
  | "crafting"
  | "salvaging"
  | "chests_opened"
  | "energy_spent"
  | "explores";
const EVENT_TYPES: readonly QuestEventType[] = [
  "materials",
  "monsters",
  "crafting",
  "salvaging",
  "chests_opened",
  "energy_spent",
  "explores",
];
// Batch salvage can report a whole inventory selection in one authenticated
// event. Quest progress is still capped at each quest's requirement below.
const MAX_EVENT_AMOUNT = 2500;
const req: number[][][] = [
  [
    [20, 10, 100, 30, 10, 15, 30, 10, 65, 130],
    [24, 12, 120, 36, 12, 18, 36, 12, 78, 156],
    [30, 15, 150, 45, 15, 23, 45, 15, 98, 195],
    [40, 20, 200, 60, 20, 30, 60, 20, 130, 260],
  ],
  [
    [28, 14, 140, 42, 14, 21, 42, 14, 91, 182],
    [34, 17, 168, 50, 17, 25, 50, 17, 110, 218],
    [42, 21, 210, 63, 21, 32, 63, 21, 140, 273],
    [56, 28, 280, 84, 28, 42, 84, 28, 182, 364],
  ],
  [
    [38, 19, 190, 57, 19, 29, 57, 19, 125, 247],
    [46, 23, 228, 68, 23, 34, 68, 23, 150, 296],
    [57, 29, 285, 86, 29, 43, 86, 29, 185, 371],
    [76, 38, 380, 114, 38, 57, 114, 38, 247, 494],
  ],
  [
    [50, 25, 250, 75, 25, 38, 75, 25, 165, 325],
    [60, 30, 300, 90, 30, 45, 90, 30, 195, 390],
    [75, 38, 375, 113, 38, 56, 113, 38, 245, 488],
    [100, 50, 500, 150, 50, 75, 150, 50, 325, 650],
  ],
  [
    [68, 34, 340, 102, 34, 51, 102, 34, 221, 442],
    [82, 41, 408, 122, 41, 61, 122, 41, 265, 530],
    [102, 51, 510, 153, 51, 77, 153, 51, 335, 663],
    [136, 68, 680, 204, 68, 102, 204, 68, 442, 884],
  ],
  [
    [90, 45, 450, 135, 45, 68, 135, 45, 295, 585],
    [108, 54, 540, 162, 54, 81, 162, 54, 351, 702],
    [135, 68, 675, 203, 68, 101, 203, 68, 440, 878],
    [180, 90, 900, 270, 90, 135, 270, 90, 585, 1170],
  ],
  [
    [122, 61, 610, 183, 61, 92, 183, 61, 400, 793],
    [146, 73, 732, 220, 73, 110, 220, 73, 475, 952],
    [183, 92, 915, 275, 92, 137, 275, 92, 595, 1190],
    [244, 122, 1220, 366, 122, 183, 366, 122, 793, 1586],
  ],
  [
    [160, 80, 800, 240, 80, 120, 240, 80, 520, 1040],
    [192, 96, 960, 288, 96, 144, 288, 96, 624, 1248],
    [240, 120, 1200, 360, 120, 180, 360, 120, 780, 1560],
    [320, 160, 1600, 480, 160, 240, 480, 160, 1040, 2080],
  ],
];
const chestRarities: Rarity[] = [
  "Rare",
  "Rare",
  "Rare",
  "Rare",
  "Epic",
  "Epic",
  "Epic",
  "Epic",
  "Elite",
  "Elite",
  "Elite",
  "Elite",
  "Legendary",
  "Legendary",
  "Legendary",
  "Legendary",
  "Superior",
  "Superior",
  "Superior",
  "Superior",
  "Cosmic",
  "Cosmic",
  "Cosmic",
  "Cosmic",
  "Cosmic",
  "Cosmic",
  "Cosmic",
  "Cosmic",
  "Cosmic",
  "Cosmic",
  "Cosmic",
  "Cosmic",
];
const multipliers = [
  [1, 1.2, 1.4, 1.75],
  [1.3, 1.56, 1.82, 2.28],
  [1.7, 2.04, 2.38, 2.98],
  [2.2, 2.64, 3.08, 3.86],
  [2.9, 3.48, 4.06, 5.08],
  [3.8, 4.56, 5.32, 6.66],
  [5, 6, 7, 8.76],
  [6.5, 7.8, 9.1, 11.38],
];
const currencies = [
  [1, 1, 2, 3],
  [2, 3, 4, 5],
  [3, 4, 5, 6],
  [4, 6, 8, 10],
  [6, 10, 15, 21],
  [14, 21, 29, 40],
  [1, 2, 3, 4],
  [2, 4, 6, 10],
];
export const QUEST_ECONOMY = {
  categories: QUEST_CATEGORIES,
  rarities: RARITIES,
  requirements: req,
  multipliers,
  currencies,
  chestRarities,
} as const;
/** Pure invariant check, kept exported for focused server tests. */
export function assertQuestEconomyInvariants() {
  if (
    req.length !== RARITIES.length ||
    req.some(
      (rarity) =>
        rarity.length !== 4 ||
        rarity.some((row) => row.length !== QUEST_CATEGORIES.length),
    )
  ) {
    throw new Error(
      "Quest requirement matrix must contain 8 rarity × 4 tier × 10 category values.",
    );
  }
  if (
    multipliers.some((row) => row.length !== 4) ||
    currencies.some((row) => row.length !== 4)
  ) {
    throw new Error(
      "Quest reward matrices must contain four tiers per rarity.",
    );
  }
}
assertQuestEconomyInvariants();
export interface Quest {
  id: string;
  category: QuestCategory;
  mapId?: string;
  /** Dungeon events wait here until the player exits to the matching map. */
  dungeonProgress?: number;
  title: string;
  description: string;
  rarity: Rarity;
  tier: number;
  requirement: number;
  progress: number;
  completed: boolean;
  reward: {
    chests: { rarity: Rarity; tier: number; count: number }[];
    xp: number;
    rubyShards: number;
    rubies: number;
  };
  createdAt: number;
}
export interface QuestState {
  quests: Quest[];
  points: number;
  pointCap: number;
  slots: number;
  nextPointAt: number;
  nextSlotAt: number;
}
function weighted<T>(items: readonly T[], weights: readonly number[]): T {
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}
function nextBoundary(now: number) {
  return (Math.floor(now / HOUR_MS) + 1) * HOUR_MS;
}
function validMapId(value: unknown): string | undefined {
  return typeof value === "string" && value in MAPS ? value : undefined;
}
function questMapContext(gameState: unknown): string | undefined {
  const state = gameState && typeof gameState === "object" ? (gameState as any) : {};
  const character =
    state.character && typeof state.character === "object" ? state.character : {};
  return (
    validMapId(character.inDungeon ? character.lastMapBeforeEntry : undefined) ??
    validMapId(state.currentMap)
  );
}
function questText(
  category: QuestCategory,
  mapId: string | undefined,
  requirement: number,
) {
  const mapName = mapId
    ? MAPS[mapId as keyof typeof MAPS]?.name ?? ""
    : "";
  const texts: Record<QuestCategory, [string, string]> = {
    map_materials: [
      `Gatherer of ${mapName}`,
      `Gather ${requirement} materials in ${mapName}.`,
    ],
    map_monsters: [
      `Defender of ${mapName}`,
      `Defeat ${requirement} monsters in ${mapName}.`,
    ],
    all_materials: [
      "Master Gatherer",
      `Gather ${requirement} materials anywhere.`,
    ],
    all_monsters: [
      "Monster Hunter",
      `Defeat ${requirement} monsters anywhere.`,
    ],
    crafting: ["Craftsman's Task", `Craft ${requirement} items.`],
    salvaging: ["Salvager's Task", `Salvage ${requirement} items.`],
    chests_opened: ["Treasure Seeker", `Open ${requirement} chests.`],
    energy_spent: ["Energy Investment", `Spend ${requirement} energy.`],
    map_explores: mapName
      ? [
          `Explorer of ${mapName}`,
          `Explore ${mapName} ${requirement} times.`,
        ]
      : ["World Explorer", `Explore ${requirement} times.`],
    all_explores: ["World Explorer", `Explore ${requirement} times.`],
  };
  return { title: texts[category][0], description: texts[category][1] };
}
function normalize(
  row: any,
  now: number,
  xpToNext = 987,
  mapContext?: string,
  playerLevel = 51,
): QuestState {
  const state: QuestState = {
    quests: Array.isArray(row?.quests) ? row.quests : [],
    points: Math.max(0, Number(row?.points ?? 3)),
    pointCap: Math.min(99, Math.max(3, Number(row?.pointCap ?? 3))),
    slots: Math.min(7, Math.max(4, Number(row?.slots ?? 4))),
    nextPointAt: Number(row?.nextPointAt ?? 0),
    nextSlotAt: Number(row?.nextSlotAt ?? 0),
  };
  state.quests = state.quests.map((quest: Quest) => {
    if (quest?.category !== "map_explores") return quest;
    const mapId = validMapId(quest.mapId) ?? mapContext;
    return mapId
      ? { ...quest, mapId, ...questText("map_explores", mapId, quest.requirement) }
      : quest;
  });
  if (state.points < state.pointCap && state.nextPointAt <= 0)
    state.nextPointAt = now + POINT_MS;
  if (state.points < state.pointCap && state.nextPointAt > 0)
    while (state.points < state.pointCap && now >= state.nextPointAt) {
      state.points++;
      state.nextPointAt += POINT_MS;
    }
  if (state.points >= state.pointCap) state.nextPointAt = 0;
  while (
    state.quests.length < state.slots &&
    state.nextSlotAt &&
    now >= state.nextSlotAt
  ) {
    state.quests.push(createQuest(state.nextSlotAt, xpToNext, mapContext, playerLevel));
    state.nextSlotAt += HOUR_MS;
  }
  if (state.quests.length >= state.slots) state.nextSlotAt = 0;
  return state;
}
function createQuest(
  now: number,
  xpToNext = 987,
  mapContext?: string,
  playerLevel = 51,
): Quest {
  const availableCategories = playerLevel <= 50
    ? QUEST_CATEGORIES.filter((candidate) => !candidate.startsWith("map_"))
    : QUEST_CATEGORIES;
  const category =
      availableCategories[Math.floor(Math.random() * availableCategories.length)],
    rarity = weighted(RARITIES, RARITY_WEIGHTS),
    ri = RARITIES.indexOf(rarity),
    tier = weighted([0, 1, 2, 3], TIER_WEIGHTS),
    ci = QUEST_CATEGORIES.indexOf(category);
  const mapEligible =
    category === "map_materials" || category === "map_explores"
      ? Object.keys(MAPS).filter((m) => MAPS[m as keyof typeof MAPS].materials)
      : category === "map_monsters"
        ? Object.keys(MAPS).filter((m) => MAPS[m as keyof typeof MAPS].monsters)
        : [];
  const currency = currencies[ri][tier],
    ruby = ri >= 6 ? currency : 0,
    shards = ri < 6 ? currency : 0,
     count = ri === 6 ? 2 : ri === 7 ? (tier === 3 ? 6 : 4) : 1;
  const contextMapId = validMapId(mapContext);
  const mapId = mapEligible.length
    ? contextMapId && mapEligible.includes(contextMapId)
      ? contextMapId
      : mapEligible[Math.floor(Math.random() * mapEligible.length)]
    : undefined;
  const requirement = req[ri][tier][ci];
  const text = questText(category, mapId, requirement);
  return {
    id: `quest-${crypto.randomUUID()}`,
    category,
    mapId,
    ...text,
    rarity,
    tier,
    requirement,
    progress: 0,
    completed: false,
    createdAt: now,
    reward: {
      chests: Array.from({ length: count }, () => ({
        rarity: chestRarities[ri * 4 + tier],
        tier: ri === 7 ? Math.min(3, tier + 1) : tier,
        count: 1,
      })),
      xp: Math.floor(xpToNext * multipliers[ri][tier]),
      rubyShards: shards,
      rubies: ruby,
    },
  };
}
function matchesQuestEvent(
  quest: Pick<Quest, "category" | "mapId">,
  categories: readonly QuestCategory[],
  mapId: unknown,
) {
  const isDungeonEvent = mapId === DUNGEON_MAP_CONTEXT;
  return (
    categories.includes(quest.category) &&
    (isDungeonEvent
      ? !quest.mapId
      : !quest.mapId || quest.mapId === mapId)
  );
}
/** Only a brand-new account receives its starting slots immediately. Empty
 * upgraded slots are intentionally governed by the universal hourly timer. */
function hydrate(state: QuestState, gameState: any, now: number) {
  const mapContext = questMapContext(gameState);
  if (state.quests.length === 0 && !state.nextSlotAt) {
    while (state.quests.length < state.slots)
      state.quests.push(
        createQuest(
          now,
          Number(gameState?.character?.xpToNext ?? 987),
          mapContext,
          Number(gameState?.character?.level ?? 51),
        ),
      );
  }
  return state;
}
async function load(username: string, gameState?: unknown, now = Date.now()) {
  await db
    .insert(questStateTable)
    .values({ usernameLower: username, updatedAt: now })
    .onConflictDoNothing();
  const rows = await db
    .select()
    .from(questStateTable)
    .where(eq(questStateTable.usernameLower, username));
  const xpToNext = Number(
    (gameState as { character?: { xpToNext?: number } } | undefined)?.character
      ?.xpToNext ?? 987,
  );
  const state = hydrate(
    normalize(
      rows[0],
      now,
      xpToNext,
      questMapContext(gameState),
      Number((gameState as any)?.character?.level ?? 51),
    ),
    gameState,
    now,
  );
  await save(username, state, now);
  return state;
}
async function save(username: string, state: QuestState, now = Date.now()) {
  await db
    .update(questStateTable)
    .set({
      quests: state.quests,
      points: state.points,
      pointCap: state.pointCap,
      slots: state.slots,
      nextPointAt: state.nextPointAt,
      nextSlotAt: state.nextSlotAt,
      updatedAt: now,
    })
    .where(eq(questStateTable.usernameLower, username));
}
export async function getQuestState(username: string, gameState?: unknown) {
  return load(username, gameState);
}
export async function recordQuestEvent(
  username: string,
  gameState: unknown,
  eventType: unknown,
  amount: unknown,
  mapId: unknown,
) {
  if (
    !EVENT_TYPES.includes(eventType as QuestEventType) ||
    !Number.isInteger(amount) ||
    Number(amount) < 1 ||
    Number(amount) > MAX_EVENT_AMOUNT
  )
    throw new Error("Invalid quest event.");
  const isDungeonEvent = mapId === DUNGEON_MAP_CONTEXT;
  // The server owns the dungeon's entry-map context. Older clients may still
  // send "dungeon", but area-specific quests should progress immediately
  // against the map where the run began.
  const effectiveMapId = isDungeonEvent ? questMapContext(gameState) : mapId;
  if (
    !isDungeonEvent &&
    mapId !== undefined &&
    (!(typeof mapId === "string") || !(mapId in MAPS))
  )
    throw new Error("Invalid map.");
  const s = await load(username, gameState),
    a = Number(amount),
    type = eventType as QuestEventType;
  const category: Partial<Record<QuestEventType, QuestCategory[]>> = {
    materials: ["map_materials", "all_materials"],
    monsters: ["map_monsters", "all_monsters"],
    crafting: ["crafting"],
    salvaging: ["salvaging"],
    chests_opened: ["chests_opened"],
    energy_spent: ["energy_spent"],
    explores: ["map_explores", "all_explores"],
  };
  for (const q of s.quests) {
    if (q.completed || !category[type]?.includes(q.category)) continue;
    if (matchesQuestEvent(q, category[type] ?? [], effectiveMapId)) {
      q.progress = Math.min(q.requirement, q.progress + a);
      q.completed = q.progress >= q.requirement;
    }
  }
  await save(username, s);
  return s;
}

export async function completeDungeonQuestEvents(
  username: string,
  gameState: unknown,
  mapId: unknown,
) {
  const targetMapId = validMapId(mapId);
  if (!targetMapId) throw new Error("Invalid map.");
  const s = await load(username, gameState);
  for (const q of s.quests) {
    const pending = Number(q.dungeonProgress ?? 0);
    if (pending > 0 && !q.completed && q.mapId === targetMapId) {
      q.progress = Math.min(q.requirement, q.progress + pending);
      q.completed = q.progress >= q.requirement;
    }
    delete q.dungeonProgress;
  }
  await save(username, s);
  return s;
}
export async function refreshQuest(
  username: string,
  gameState: unknown,
  id: unknown,
) {
  if (typeof id !== "string") throw new Error("Invalid quest.");
  const s = await load(username, gameState),
    i = s.quests.findIndex((q) => q.id === id);
  if (i < 0 || s.quests[i].completed)
    throw new Error("Only active quests can be refreshed.");
  const refreshCost = 1;
  if (s.points < refreshCost) throw new Error("You need 1 quest point to refresh a quest.");
  const wasFull = s.points === s.pointCap;
  s.points -= refreshCost;
  if (wasFull) s.nextPointAt = Date.now() + POINT_MS;
  s.quests[i] = createQuest(
    Date.now(),
    Number((gameState as any)?.character?.xpToNext ?? 987),
    questMapContext(gameState),
    Number((gameState as any)?.character?.level ?? 51),
  );
  await save(username, s);
  return s;
}

export async function addQuestToEmptySlot(
  username: string,
  gameState: unknown,
) {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(questStateTable)
      .where(eq(questStateTable.usernameLower, username));
    const now = Date.now();
    const xpToNext = Number(
      (gameState as { character?: { xpToNext?: number } } | undefined)?.character
        ?.xpToNext ?? 987,
    );
    const s = hydrate(
      normalize(
        rows[0],
        now,
        xpToNext,
        questMapContext(gameState),
        Number((gameState as any)?.character?.level ?? 51),
      ),
      gameState,
      now,
    );
    if (s.quests.length >= s.slots)
      throw new Error("There are no empty quest slots.");
    if (s.points < 2)
      throw new Error("You need 2 quest points to add a quest.");

    const wasFull = s.points === s.pointCap;
    s.points -= 2;
    if (wasFull) s.nextPointAt = now + POINT_MS;
    s.quests.push(
      createQuest(
        now,
        xpToNext,
        questMapContext(gameState),
        Number((gameState as any)?.character?.level ?? 51),
      ),
    );
    if (s.quests.length >= s.slots) s.nextSlotAt = 0;

    await tx
      .update(questStateTable)
      .set({
        quests: s.quests,
        points: s.points,
        pointCap: s.pointCap,
        slots: s.slots,
        nextPointAt: s.nextPointAt,
        nextSlotAt: s.nextSlotAt,
        updatedAt: now,
      })
      .where(eq(questStateTable.usernameLower, username));
    return s;
  });
}
function calcXpToNext(level: number) {
  return 987 + level * 223;
}
function applyReward(gameState: any, reward: Quest["reward"]) {
  const state = gameState && typeof gameState === "object" ? gameState : {};
  const c =
    state.character && typeof state.character === "object"
      ? state.character
      : {};
  let level = Math.max(0, Number(c.level ?? 0)),
    xp = Math.max(0, Number(c.xp ?? 0)),
    next = Math.max(1, Number(c.xpToNext ?? calcXpToNext(level))),
    pending = Math.max(0, Number(c.pendingStatPoints ?? 0));
  let stats = c.stats && typeof c.stats === "object" ? { ...c.stats } : {};
  xp += reward.xp;
  while (xp >= next) {
    xp -= next;
    level++;
    next = calcXpToNext(level);
    pending++;
    stats = {
      ...stats,
      health: Number(stats.health ?? 0) + 0.1,
      strength: Number(stats.strength ?? 0) + 0.25,
      speed: Number(stats.speed ?? 0) + 0.1,
    };
  }
  const mats = Array.isArray(c.materials) ? [...c.materials] : [];
  if (reward.rubyShards) {
    const ix = mats.findIndex((x: any) => x?.material?.type === "RubyShard");
    if (ix >= 0)
      mats[ix] = {
        ...mats[ix],
        count: Number(mats[ix].count ?? 0) + reward.rubyShards,
      };
    else
      mats.push({
        key: "RubyShard|Epic|0",
        material: { type: "RubyShard", rarity: "Epic", version: 0 },
        count: reward.rubyShards,
      });
  }
  const chestBag = Array.isArray(c.chestBag) ? [...c.chestBag] : [];
  for (const group of reward.chests)
    for (let i = 0; i < group.count; i++)
      chestBag.push({
        id: `quest-chest-${crypto.randomUUID()}`,
        rarity: group.rarity,
        tier: group.tier,
        tradable: true,
      });
  return {
    ...state,
    character: {
      ...c,
      level,
      xp,
      xpToNext: next,
      pendingStatPoints: pending,
      stats,
      materials: mats,
      chestBag,
      rubies: Math.max(0, Number(c.rubies ?? 0)) + reward.rubies,
    },
  };
}

/** Test seams for pure economy and timer regression coverage. */
export const questTestHelpers = {
  normalize,
  createQuest,
  questText,
  applyReward,
  matchesEvent: matchesQuestEvent,
};
export async function claimQuest(
  username: string,
  gameState: unknown,
  id: unknown,
) {
  if (typeof id !== "string") throw new Error("Invalid quest.");
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(questStateTable)
      .where(eq(questStateTable.usernameLower, username));
    const now = Date.now();
    const xpToNext = Number(
      (gameState as { character?: { xpToNext?: number } } | undefined)?.character
        ?.xpToNext ?? 987,
    );
    const s = hydrate(
      normalize(rows[0], now, xpToNext, questMapContext(gameState)),
      gameState,
      now,
    ),
      q = s.quests.find((x) => x.id === id);
    if (!q?.completed) throw new Error("Quest is not complete.");
    const reward = q.reward;
    s.quests = s.quests.filter((x) => x.id !== id);
    if (!s.nextSlotAt) s.nextSlotAt = nextBoundary(Date.now());
    const next = applyReward(gameState, reward);
    await tx
      .update(questStateTable)
      .set({
        quests: s.quests,
        points: s.points,
        pointCap: s.pointCap,
        slots: s.slots,
        nextPointAt: s.nextPointAt,
        nextSlotAt: s.nextSlotAt,
        updatedAt: Date.now(),
      })
      .where(eq(questStateTable.usernameLower, username));
    await tx
      .update(usersTable)
      .set({ gameState: next })
      .where(eq(usersTable.usernameLower, username));
    return { state: s, reward, gameState: next };
  });
}
export async function upgradeQuest(
  username: string,
  gameState: unknown,
  upgrade: unknown,
) {
  if (upgrade !== "points" && upgrade !== "slots")
    throw new Error("Invalid upgrade.");
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(questStateTable)
      .where(eq(questStateTable.usernameLower, username));
    const now = Date.now();
    const xpToNext = Number(
      (gameState as { character?: { xpToNext?: number } } | undefined)?.character
        ?.xpToNext ?? 987,
    );
    const s = hydrate(
      normalize(rows[0], now, xpToNext, questMapContext(gameState)),
      gameState,
      now,
    );
    const st: any = gameState && typeof gameState === "object" ? gameState : {};
    const c: any =
      st.character && typeof st.character === "object" ? st.character : {};
    if (Number(c.rubies ?? 0) < (upgrade === "points" ? 60 : 500))
      throw new Error("Not enough rubies.");
    if (upgrade === "points") {
      if (s.pointCap >= 99)
        throw new Error("Quest point capacity is already maximum.");
      s.pointCap++;
      if (s.points < s.pointCap && !s.nextPointAt)
        s.nextPointAt = Date.now() + POINT_MS;
    } else {
      if (s.slots >= 7) throw new Error("Quest slots are already maximum.");
      s.slots++;
      s.nextSlotAt = nextBoundary(Date.now());
    }
    const next = {
      ...st,
      character: {
        ...c,
        rubies: Number(c.rubies) - (upgrade === "points" ? 60 : 500),
      },
    };
    await tx
      .update(questStateTable)
      .set({
        quests: s.quests,
        points: s.points,
        pointCap: s.pointCap,
        slots: s.slots,
        nextPointAt: s.nextPointAt,
        nextSlotAt: s.nextSlotAt,
        updatedAt: Date.now(),
      })
      .where(eq(questStateTable.usernameLower, username));
    await tx
      .update(usersTable)
      .set({ gameState: next })
      .where(eq(usersTable.usernameLower, username));
    return { state: s, gameState: next };
  });
}
