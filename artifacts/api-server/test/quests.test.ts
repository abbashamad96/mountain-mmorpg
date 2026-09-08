import assert from "node:assert/strict";
import { mock, test } from "node:test";
import {
  QUEST_ECONOMY,
  assertQuestEconomyInvariants,
  questTestHelpers,
  type Quest,
} from "../src/lib/quests.ts";

const POINT_MS = 3 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const rarityWeights = [36, 22, 18, 12, 8, 3.12, 0.8, 0.08];
const tierWeights = [60, 25, 10, 5];
const expectedCategories = [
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
const expectedRarities = [
  "Common",
  "Uncommon",
  "Rare",
  "Epic",
  "Elite",
  "Legendary",
  "Superior",
  "Cosmic",
] as const;
const expectedRequirements = [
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
] as const;
const expectedMultipliers = [
  [1, 1.2, 1.4, 1.75],
  [1.3, 1.56, 1.82, 2.28],
  [1.7, 2.04, 2.38, 2.98],
  [2.2, 2.64, 3.08, 3.86],
  [2.9, 3.48, 4.06, 5.08],
  [3.8, 4.56, 5.32, 6.66],
  [5, 6, 7, 8.76],
  [6.5, 7.8, 9.1, 11.38],
] as const;
const expectedCurrencies = [
  [1, 1, 2, 3],
  [2, 3, 4, 5],
  [3, 4, 5, 6],
  [4, 6, 8, 10],
  [6, 10, 15, 21],
  [14, 21, 29, 40],
  [1, 2, 3, 4],
  [2, 4, 6, 10],
] as const;
const expectedChestRarities = [
  "Rare", "Rare", "Rare", "Rare",
  "Epic", "Epic", "Epic", "Epic",
  "Elite", "Elite", "Elite", "Elite",
  "Legendary", "Legendary", "Legendary", "Legendary",
  "Superior", "Superior", "Superior", "Superior",
  "Cosmic", "Cosmic", "Cosmic", "Cosmic",
  "Cosmic", "Cosmic", "Cosmic", "Cosmic",
  "Cosmic", "Cosmic", "Cosmic", "Cosmic",
] as const;

function weightedPick(weights: readonly number[], index: number) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return (
    weights.slice(0, index).reduce((sum, weight) => sum + weight, 0) +
    total / 1_000_000
  ) / total;
}

function withRandom(values: number[], callback: () => void) {
  const original = Math.random;
  let index = 0;
  Math.random = () => values[index++] ?? 0;
  try {
    callback();
  } finally {
    Math.random = original;
  }
}

function quest(overrides: Partial<Quest> = {}): Quest {
  return {
    id: `fixture-${Math.random()}`,
    category: "all_materials",
    title: "Fixture",
    description: "Fixture",
    rarity: "Common",
    tier: 0,
    requirement: 10,
    progress: 0,
    completed: false,
    reward: { chests: [], xp: 1, rubyShards: 0, rubies: 0 },
    createdAt: 0,
    ...overrides,
  };
}

test("quest economy contains every 8×4×10 requirement entry", () => {
  assertQuestEconomyInvariants();
  assert.deepEqual(QUEST_ECONOMY.rarities, expectedRarities);
  assert.deepEqual(QUEST_ECONOMY.categories, expectedCategories);
  assert.deepEqual(QUEST_ECONOMY.requirements, expectedRequirements);
  assert.deepEqual(QUEST_ECONOMY.multipliers, expectedMultipliers);
  assert.deepEqual(QUEST_ECONOMY.currencies, expectedCurrencies);
  assert.deepEqual(QUEST_ECONOMY.chestRarities, expectedChestRarities);

  for (const rarity of expectedRequirements) {
    assert.equal(rarity.length, 4);
    for (const tier of rarity) {
      assert.equal(tier.length, 10);
      for (const value of tier) {
        assert.equal(Number.isInteger(value), true);
        assert.ok(value > 0);
      }
    }
  }
});

test("quest slot capacity is capped at seven", () => {
  const state = questTestHelpers.normalize(
    {
      quests: [],
      points: 3,
      pointCap: 3,
      slots: 99,
      nextPointAt: 0,
      nextSlotAt: 0,
    },
    Date.now(),
  );
  assert.equal(state.slots, 7);
  assert.equal(
    questTestHelpers.normalize(
      {
        quests: [],
        points: 3,
        pointCap: 3,
        slots: 3,
        nextPointAt: 0,
        nextSlotAt: 0,
      },
      Date.now(),
    ).slots,
    4,
  );
});

test("dungeon quest events wait instead of progressing specific map quests", () => {
  const mapQuest = quest({ category: "map_materials", mapId: "m7" });
  assert.equal(
    questTestHelpers.matchesEvent(mapQuest, ["map_materials"], "m1"),
    false,
  );
  assert.equal(
    questTestHelpers.matchesEvent(mapQuest, ["map_materials"], "dungeon"),
    false,
  );
  assert.equal(
    questTestHelpers.matchesEvent(quest({ category: "all_materials" }), ["all_materials"], "dungeon"),
    true,
  );
});

test("map exploration quests keep their specific map inside a dungeon", () => {
  let generated: Quest | undefined;
  withRandom([0.81, 0, 0], () => {
    generated = questTestHelpers.createQuest(0, 987, "m3");
  });
  assert.equal(generated?.category, "map_explores");
  assert.equal(generated?.mapId, "m3");
  assert.equal(generated?.title, "Explorer of Blood Moor");
  assert.equal(generated?.description, "Explore Blood Moor 65 times.");

  const repaired = questTestHelpers.normalize(
    {
      quests: [
        quest({
          category: "map_explores",
          title: "World Explorer",
          description: "Explore 65 times.",
        }),
      ],
      points: 3,
      pointCap: 3,
      slots: 4,
      nextPointAt: 0,
      nextSlotAt: 0,
    },
    Date.now(),
    987,
    "m3",
  );
  assert.equal(repaired.quests[0].mapId, "m3");
  assert.equal(repaired.quests[0].title, "Explorer of Blood Moor");
});

test("map explore quests never render an incomplete title without a map", () => {
  assert.deepEqual(
    questTestHelpers.questText("map_explores", undefined, 185),
    {
      title: "World Explorer",
      description: "Explore 185 times.",
    },
  );
  assert.deepEqual(
    questTestHelpers.questText("map_explores", "m1", 65),
    {
      title: "Explorer of Verdant Summit",
      description: "Explore Verdant Summit 65 times.",
    },
  );
});

test("every rarity, tier, and category produces the documented reward shape", () => {
  let generated = 0;
  for (let rarityIndex = 0; rarityIndex < 8; rarityIndex++) {
    for (let tierIndex = 0; tierIndex < 4; tierIndex++) {
      for (let categoryIndex = 0; categoryIndex < 10; categoryIndex++) {
        const randomValues = [
          (categoryIndex + 0.01) / 10,
          weightedPick(rarityWeights, rarityIndex),
          weightedPick(tierWeights, tierIndex),
          0.01,
        ];
        withRandom(randomValues, () => {
          const created = questTestHelpers.createQuest(1_000, 2_000);
          const expectedCount =
            rarityIndex === 6 ? 3 : rarityIndex === 7 ? (tierIndex === 3 ? 6 : 4) : 1;
          const expectedCurrency = expectedCurrencies[rarityIndex][tierIndex];
          assert.equal(created.category, expectedCategories[categoryIndex]);
          assert.equal(created.rarity, expectedRarities[rarityIndex]);
          assert.equal(created.tier, tierIndex);
          assert.equal(
            created.requirement,
            expectedRequirements[rarityIndex][tierIndex][categoryIndex],
          );
          assert.equal(created.reward.chests.length, expectedCount);
          assert.equal(created.reward.chests.every((chest) => chest.count === 1), true);
          assert.equal(
            created.reward.chests.every(
              (chest) => chest.rarity === expectedChestRarities[rarityIndex * 4 + tierIndex],
            ),
            true,
          );
          assert.equal(
            created.reward.chests.every(
              (chest) =>
                chest.tier ===
                (rarityIndex === 7 ? Math.min(3, tierIndex + 1) : tierIndex),
            ),
            true,
          );
          assert.equal(
            created.reward.xp,
            Math.floor(2_000 * expectedMultipliers[rarityIndex][tierIndex]),
          );
          assert.equal(created.reward.rubyShards, rarityIndex < 6 ? expectedCurrency : 0);
          assert.equal(created.reward.rubies, rarityIndex >= 6 ? expectedCurrency : 0);
          generated++;
        });
      }
    }
  }
  assert.equal(generated, 8 * 4 * 10);
});

test("fake clock catches up quest points sequentially and caps them", () => {
  const start = 1_700_000_000_000;
  mock.timers.enable({ apis: ["Date"], now: new Date(start) });
  try {
    const initial = {
      quests: [],
      points: 0,
      pointCap: 4,
      slots: 3,
      nextPointAt: start + POINT_MS,
      nextSlotAt: 0,
    };
    assert.equal(questTestHelpers.normalize(initial, Date.now()).points, 0);
    const repaired = questTestHelpers.normalize(
      { ...initial, points: 1, nextPointAt: 0 },
      Date.now(),
    );
    assert.equal(repaired.nextPointAt, start + POINT_MS);
    mock.timers.setTime(start + POINT_MS * 2);
    const caughtUp = questTestHelpers.normalize(initial, Date.now());
    assert.equal(caughtUp.points, 2);
    assert.equal(caughtUp.nextPointAt, start + POINT_MS * 3);

    mock.timers.setTime(start + POINT_MS * 10);
    const capped = questTestHelpers.normalize(
      { ...initial, points: 3, nextPointAt: start + POINT_MS },
      Date.now(),
    );
    assert.equal(capped.points, 4);
    assert.equal(capped.nextPointAt, 0);
  } finally {
    mock.timers.reset();
  }
});

test("fake clock refills exactly one slot at each universal hour boundary", () => {
  const start = Math.floor(1_700_000_000_000 / HOUR_MS) * HOUR_MS;
  const boundary = start + HOUR_MS;
  const active = [quest(), quest(), quest()];
  mock.timers.enable({ apis: ["Date"], now: new Date(start) });
  try {
    const stateAtBoundary = questTestHelpers.normalize(
      {
        quests: active,
        points: 3,
        pointCap: 3,
        slots: 5,
        nextPointAt: 0,
        nextSlotAt: boundary,
      },
      boundary,
      2_000,
    );
    assert.equal(stateAtBoundary.quests.length, 4);
    assert.equal(stateAtBoundary.nextSlotAt, boundary + HOUR_MS);

    const stateAfterTwoHours = questTestHelpers.normalize(
      { ...stateAtBoundary, quests: [quest(), quest(), quest()] },
      boundary + HOUR_MS,
      2_000,
    );
    assert.equal(stateAfterTwoHours.quests.length, 4);
    assert.equal(stateAfterTwoHours.nextSlotAt, boundary + HOUR_MS * 2);
  } finally {
    mock.timers.reset();
  }
});

test("newly purchased slots wait for the boundary, while completed slots do not refill", () => {
  const start = 1_700_000_000_000;
  const boundary = start + HOUR_MS;
  const active = [quest(), quest(), quest()];
  const completed = quest({ completed: true, progress: 10 });

  const purchased = questTestHelpers.normalize(
    {
      quests: active,
      points: 3,
      pointCap: 3,
      slots: 4,
      nextPointAt: 0,
      nextSlotAt: boundary,
    },
    start,
    2_000,
  );
  assert.equal(purchased.quests.length, 3);
  assert.equal(purchased.nextSlotAt, boundary);

  const completedState = questTestHelpers.normalize(
    {
      quests: [...active, completed],
      points: 3,
      pointCap: 3,
      slots: 4,
      nextPointAt: 0,
      nextSlotAt: boundary,
    },
    boundary,
    2_000,
  );
  assert.equal(completedState.quests.length, 4);
  assert.equal(completedState.nextSlotAt, 0);

  const claimedSlot = questTestHelpers.normalize(
    {
      quests: active.slice(0, 2),
      points: 3,
      pointCap: 3,
        slots: 4,
      nextPointAt: 0,
      nextSlotAt: boundary,
    },
    boundary,
    2_000,
  );
  assert.equal(claimedSlot.quests.length, 3);
    assert.equal(claimedSlot.nextSlotAt, boundary + HOUR_MS);
});

test("quest rewards level up, grant currencies, and create tradable unopened chests", () => {
  const gameState = {
    character: {
      level: 1,
      xp: 900,
      xpToNext: 1_000,
      pendingStatPoints: 0,
      stats: { health: 10, strength: 20, speed: 30 },
      rubies: 2,
      materials: [
        { key: "RubyShard|Epic|0", material: { type: "RubyShard" }, count: 3 },
      ],
      chestBag: [],
    },
  };
  const rewarded = questTestHelpers.applyReward(gameState, {
    xp: 2_500,
    rubyShards: 7,
    rubies: 5,
    chests: [{ rarity: "Epic", tier: 3, count: 2 }],
  });

  assert.equal(rewarded.character.level, 3);
  assert.equal(rewarded.character.xp, 967);
  assert.equal(rewarded.character.xpToNext, 1_656);
  assert.equal(rewarded.character.pendingStatPoints, 2);
  assert.ok(Math.abs(rewarded.character.stats.health - 10.2) < Number.EPSILON * 100);
  assert.ok(Math.abs(rewarded.character.stats.strength - 20.5) < Number.EPSILON * 100);
  assert.ok(Math.abs(rewarded.character.stats.speed - 30.2) < Number.EPSILON * 100);
  assert.equal(rewarded.character.rubies, 7);
  assert.equal(rewarded.character.materials[0].count, 10);
  assert.equal(rewarded.character.chestBag.length, 2);
  assert.equal(rewarded.character.chestBag.every((chest) => chest.tradable), true);
  assert.equal(rewarded.character.chestBag.every((chest) => chest.rarity === "Epic"), true);
  assert.equal(rewarded.character.chestBag.every((chest) => chest.tier === 3), true);
  assert.notEqual(rewarded.character.chestBag[0].id, rewarded.character.chestBag[1].id);
  assert.equal(gameState.character.xp, 900);
  assert.equal(gameState.character.materials[0].count, 3);
});