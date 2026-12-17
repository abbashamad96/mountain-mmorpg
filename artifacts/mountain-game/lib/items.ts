// ─── Types ────────────────────────────────────────────────────────────────────

export type ItemSlot = "Weapon" | "Armor" | "Boots" | "Helmet" | "Amulet" | "Ring";
export type ItemQuality = "Basic" | "Good" | "Excellent";
export type ItemTier = 0 | 1 | 2 | 3;
export type ItemRarity =
  | "Common" | "Uncommon" | "Rare" | "Epic"
  | "Elite" | "Legendary" | "Superior" | "Cosmic";

export type PotionType = "Gold" | "XP" | "Exploration" | "Energy" | "Heal";
export type PotionRarity = "Common" | "Uncommon" | "Rare" | "Epic" | "Elite" | "Legendary";
export type EnergyStoneRarity = "Uncommon" | "Rare" | "Epic" | "Elite";

export interface ItemStatBlock {
  strength: number;
  health: number;
  defence: number;
  speed: number;
}

export interface GameItem {
  id: string;
  name: string;
  slot: ItemSlot;
  rarity: ItemRarity;
  tier: ItemTier;
  quality: ItemQuality;
  levelRequirement: number;
  tradable: boolean;
  stats: ItemStatBlock;
  percentStats: ItemStatBlock;
  upgradeProgress?: number; // 0–99.99, % toward the next stat point
  upgradePoints?: Partial<ItemStatBlock>; // points gained from upgrades (already included in stats)
  noSalvage?: boolean; // dropped in the Infinite Dungeon
}

export interface Potion {
  id: string;
  type: PotionType;
  rarity: PotionRarity;
  tier: ItemTier;
  effectPercent: number;
  durationSeconds: number;
  tradable: boolean;
}

export type ChestDrop = GameItem | Potion;

// ─── Constants ────────────────────────────────────────────────────────────────

export const ITEM_SLOTS: ItemSlot[] = ["Weapon", "Armor", "Boots", "Helmet", "Amulet", "Ring"];

export const ITEM_SLOT_ICONS: Record<ItemSlot, string> = {
  Weapon: "⚔",
  Armor: "🛡",
  Boots: "👢",
  Helmet: "⛑",
  Amulet: "📿",
  Ring: "💍",
};

export const ITEM_RARITIES: ItemRarity[] = [
  "Common", "Uncommon", "Rare", "Epic", "Elite", "Legendary", "Superior", "Cosmic",
];

export const ITEM_QUALITIES: ItemQuality[] = ["Basic", "Good", "Excellent"];

export const ITEM_QUALITY_COLORS: Record<ItemQuality, string> = {
  Basic: "#9CA3AF",
  Good: "#3B82F6",
  Excellent: "#F59E0B",
};

export const ITEM_RARITY_COLORS: Record<ItemRarity, string> = {
  Common: "#9CA3AF",
  Uncommon: "#22C55E",
  Rare: "#3B82F6",
  Epic: "#A855F7",
  Elite: "#EF4444",
  Legendary: "#F59E0B",
  Superior: "#06B6D4",
  Cosmic: "#EC4899",
};

export const ITEM_NAMES: Record<ItemRarity, Record<ItemSlot, string>> = {
  Common: {
    Weapon: "Iron Blade", Armor: "Iron Vest", Boots: "Iron Boots",
    Helmet: "Iron Cap", Amulet: "Iron Pendant", Ring: "Iron Band",
  },
  Uncommon: {
    Weapon: "Heavy Sword", Armor: "Heavy Coat", Boots: "Heavy Threads",
    Helmet: "Heavy Hood", Amulet: "Heavy Chain", Ring: "Heavy Ring",
  },
  Rare: {
    Weapon: "Duskfall Warblade", Armor: "Duskfall Hauberk", Boots: "Duskfall Greaves",
    Helmet: "Duskfall Visor", Amulet: "Duskfall Talisman", Ring: "Duskfall Seal",
  },
  Epic: {
    Weapon: "Crimson Fang", Armor: "Crimson Plate", Boots: "Crimson Striders",
    Helmet: "Crimson Helm", Amulet: "Crimson Relic", Ring: "Crimson Sigil",
  },
  Elite: {
    Weapon: "Ashen Edge", Armor: "Ashen Warplate", Boots: "Ashen Sabatons",
    Helmet: "Ashen Crest", Amulet: "Ashen Emblem", Ring: "Ashen Crest Ring",
  },
  Legendary: {
    Weapon: "Ember Ruinblade", Armor: "Ember Aegis", Boots: "Ember Ironstriders",
    Helmet: "Ember Crown", Amulet: "Ember Soulmark", Ring: "Ember Oath Ring",
  },
  Superior: {
    Weapon: "Abyssal Dreadblade", Armor: "Abyssal Dreadplate", Boots: "Abyssal Voidstriders",
    Helmet: "Abyssal Warhelm", Amulet: "Abyssal Voidmark", Ring: "Abyssal Dread Ring",
  },
  Cosmic: {
    Weapon: "Starborn Eternity", Armor: "Starborn Celestial Plate", Boots: "Starborn Starwalkers",
    Helmet: "Starborn Astral Crown", Amulet: "Starborn Cosmosmark", Ring: "Starborn Eternity Ring",
  },
};

export const ITEM_LEVEL_REQ: Record<ItemRarity, number> = {
  Common: 0, Uncommon: 15, Rare: 45, Epic: 90,
  Elite: 150, Legendary: 300, Superior: 500, Cosmic: 600,
};

// [tier 0..3][quality 0=Basic 1=Good 2=Excellent] → total flat stat points
const STAT_TABLE: Record<ItemRarity, [number, number, number][]> = {
  Common:    [[2,3,4],[3,4,6],[4,6,8],[6,8,10]],
  Uncommon:  [[8,11,14],[11,14,18],[14,18,22],[18,22,28]],
  Rare:      [[24,30,38],[30,38,48],[38,48,60],[48,60,75]],
  Epic:      [[60,75,92],[75,92,112],[92,112,135],[112,135,162]],
  Elite:     [[140,168,200],[168,200,238],[200,238,282],[238,282,335]],
  Legendary: [[300,360,430],[360,430,510],[430,510,605],[510,605,720]],
  Superior:  [[650,780,935],[780,935,1120],[935,1120,1340],[1120,1340,1600]],
  Cosmic:    [[1450,1740,2090],[1740,2090,2510],[2090,2510,3010],[2510,3010,3600]],
};

// [tier 0..3][quality 0=Basic 1=Good 2=Excellent] → extra % as decimal (0 = none)
const PERCENT_TABLE: Record<ItemRarity, [number, number, number][]> = {
  Common:    [[0,0,0],[0,0,0],[0,0,0],[0,0,0]],
  Uncommon:  [[0,0,0],[0,0,0],[0,0,0],[0,0,0]],
  Rare:      [[0,0,0],[0,0,0],[0,0,0],[0,0,0]],
  Epic:      [[0,0,0],[0,0,0],[0,0,0],[0,0,0]],
  Elite:     [[0,0,0],[0,0,0],[0,0,0],[0,0,0]],
  Legendary: [[0.01,0.02,0.03],[0.02,0.03,0.04],[0.03,0.05,0.06],[0.05,0.06,0.08]],
  Superior:  [[0.07,0.08,0.10],[0.08,0.09,0.10],[0.09,0.10,0.11],[0.10,0.12,0.16]],
  Cosmic:    [[0.14,0.16,0.18],[0.16,0.18,0.20],[0.18,0.22,0.24],[0.30,0.35,0.40]],
};

const QUALITY_IDX: Record<ItemQuality, number> = { Basic: 0, Good: 1, Excellent: 2 };

// ─── Stat Generation ──────────────────────────────────────────────────────────

function randomSplit4(total: number): [number, number, number, number] {
  if (total === 0) return [0, 0, 0, 0];
  // Pick 3 random cut points in [0, total], sort them, derive 4 bucket sizes
  const cuts = [
    Math.floor(Math.random() * (total + 1)),
    Math.floor(Math.random() * (total + 1)),
    Math.floor(Math.random() * (total + 1)),
  ].sort((a, b) => a - b);
  return [
    cuts[0],
    cuts[1] - cuts[0],
    cuts[2] - cuts[1],
    total - cuts[2],
  ];
}

function randomPercentSplit(totalPct: number): ItemStatBlock {
  const chunks = Math.round(totalPct / 0.01);
  const buckets = [0, 0, 0, 0];
  for (let i = 0; i < chunks; i++) {
    buckets[Math.floor(Math.random() * 4)]++;
  }
  return {
    strength: Math.round(buckets[0] * 0.01 * 100) / 100,
    health:   Math.round(buckets[1] * 0.01 * 100) / 100,
    defence:  Math.round(buckets[2] * 0.01 * 100) / 100,
    speed:    Math.round(buckets[3] * 0.01 * 100) / 100,
  };
}

export function generateItem(
  slot: ItemSlot,
  rarity: ItemRarity,
  tier: ItemTier,
  quality: ItemQuality,
): GameItem {
  const qIdx = QUALITY_IDX[quality];
  const totalFlat = STAT_TABLE[rarity][tier][qIdx];
  const totalPct  = PERCENT_TABLE[rarity][tier][qIdx];

  const [str, hp, def, spd] = randomSplit4(totalFlat);
  const stats: ItemStatBlock = { strength: str, health: hp, defence: def, speed: spd };
  const percentStats = totalPct > 0 ? randomPercentSplit(totalPct) : { strength: 0, health: 0, defence: 0, speed: 0 };

  return {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: ITEM_NAMES[rarity][slot],
    slot,
    rarity,
    tier,
    quality,
    levelRequirement: ITEM_LEVEL_REQ[rarity],
    tradable: true,
    stats,
    percentStats,
  };
}

// ─── Stat Computation ─────────────────────────────────────────────────────────

export function sumItemStats(equipped: Partial<Record<ItemSlot, GameItem>>): ItemStatBlock {
  const out: ItemStatBlock = { strength: 0, health: 0, defence: 0, speed: 0 };
  for (const item of Object.values(equipped)) {
    if (!item) continue;
    out.strength += item.stats.strength;
    out.health   += item.stats.health;
    out.defence  += item.stats.defence;
    out.speed    += item.stats.speed;
  }
  return out;
}

export function sumPercentStats(equipped: Partial<Record<ItemSlot, GameItem>>): ItemStatBlock {
  const out: ItemStatBlock = { strength: 0, health: 0, defence: 0, speed: 0 };
  for (const item of Object.values(equipped)) {
    if (!item) continue;
    out.strength += item.percentStats.strength;
    out.health   += item.percentStats.health;
    out.defence  += item.percentStats.defence;
    out.speed    += item.percentStats.speed;
  }
  return out;
}

export function formatPercent(val: number): string {
  return `${(val * 100).toFixed(1)}%`;
}

export function getTotalStatPoints(rarity: ItemRarity, tier: ItemTier, quality: ItemQuality): number {
  return STAT_TABLE[rarity][tier][QUALITY_IDX[quality]];
}

export function getTotalPercent(rarity: ItemRarity, tier: ItemTier, quality: ItemQuality): number {
  return PERCENT_TABLE[rarity][tier][QUALITY_IDX[quality]];
}

export function formatItemName(item: GameItem): string {
  const qualPart = item.quality !== "Basic" ? ` [${item.quality}]` : "";
  return `T${item.tier} ${item.rarity} ${item.name}${qualPart}`;
}

export function formatChestName(chest: ItemChest): string {
  if (chest.rewardType) {
    return `${chest.rewardType.charAt(0).toUpperCase()}${chest.rewardType.slice(1)} Chest`;
  }
  return `T${chest.tier} ${chest.rarity} Chest`;
}

// ─── Item Chest ───────────────────────────────────────────────────────────────

export interface ItemChest {
  id: string;
  rarity: ItemRarity;
  tier: ItemTier;
  tradable: boolean;
  rewardType?: "daily" | "weekly" | "monthly";
}

export const CHEST_RARITY_ICONS: Record<ItemRarity, string> = {
  Common: "📦", Uncommon: "📦", Rare: "📦", Epic: "📦",
  Elite: "📦", Legendary: "📦", Superior: "📦", Cosmic: "📦",
};

// Shared loot category odds. Tools are rolled first; the other categories are
// weighted within the remaining 99% so their overall rates stay exact.
export const LOOT_CATEGORY_CHANCES = {
  potion: 3,
  energyStone: 3,
  tool: 1,
  equipment: 93,
} as const;

export const CHEST_TOOL_CHANCE = 1;
export const CHEST_COLLECTABLE_CHANCE = 5;
export const CHEST_CATEGORY_WEIGHTS = {
  potion: LOOT_CATEGORY_CHANCES.potion,
  energyStone: LOOT_CATEGORY_CHANCES.energyStone,
  equipment: LOOT_CATEGORY_CHANCES.equipment,
} as const;

// ─── Potion Effect Tables ─────────────────────────────────────────────────

// [rarity][tier] → { effectPercent, durationSeconds }
const GOLD_XP_POTION_EFFECTS: Record<PotionRarity, { effectPercent: number; durationSeconds: number }[]> = {
  Common:    [{ effectPercent: 10, durationSeconds: 300 }, { effectPercent: 10, durationSeconds: 360 }, { effectPercent: 10, durationSeconds: 420 }, { effectPercent: 10, durationSeconds: 480 }],
  Uncommon:  [{ effectPercent: 15, durationSeconds: 420 }, { effectPercent: 15, durationSeconds: 480 }, { effectPercent: 15, durationSeconds: 540 }, { effectPercent: 15, durationSeconds: 600 }],
  Rare:      [{ effectPercent: 20, durationSeconds: 540 }, { effectPercent: 20, durationSeconds: 660 }, { effectPercent: 20, durationSeconds: 780 }, { effectPercent: 20, durationSeconds: 900 }],
  Epic:      [{ effectPercent: 25, durationSeconds: 780 }, { effectPercent: 25, durationSeconds: 960 }, { effectPercent: 25, durationSeconds: 1140 }, { effectPercent: 25, durationSeconds: 1320 }],
  Elite:     [{ effectPercent: 30, durationSeconds: 1140 }, { effectPercent: 30, durationSeconds: 1440 }, { effectPercent: 30, durationSeconds: 1740 }, { effectPercent: 30, durationSeconds: 2040 }],
  Legendary: [{ effectPercent: 35, durationSeconds: 1800 }, { effectPercent: 45, durationSeconds: 2100 }, { effectPercent: 50, durationSeconds: 2400 }, { effectPercent: 60, durationSeconds: 2700 }],
};

const EXPLORATION_POTION_EFFECTS: Record<PotionRarity, { effectPercent: number; durationSeconds: number }[]> = {
  Common:    [{ effectPercent: 10, durationSeconds: 300 }, { effectPercent: 10, durationSeconds: 360 }, { effectPercent: 10, durationSeconds: 420 }, { effectPercent: 10, durationSeconds: 480 }],
  Uncommon:  [{ effectPercent: 10, durationSeconds: 420 }, { effectPercent: 10, durationSeconds: 480 }, { effectPercent: 10, durationSeconds: 540 }, { effectPercent: 10, durationSeconds: 600 }],
  Rare:      [{ effectPercent: 10, durationSeconds: 540 }, { effectPercent: 10, durationSeconds: 660 }, { effectPercent: 10, durationSeconds: 780 }, { effectPercent: 10, durationSeconds: 900 }],
  Epic:      [{ effectPercent: 20, durationSeconds: 780 }, { effectPercent: 20, durationSeconds: 960 }, { effectPercent: 20, durationSeconds: 1140 }, { effectPercent: 20, durationSeconds: 1320 }],
  Elite:     [{ effectPercent: 20, durationSeconds: 1140 }, { effectPercent: 20, durationSeconds: 1440 }, { effectPercent: 20, durationSeconds: 1740 }, { effectPercent: 20, durationSeconds: 2040 }],
  Legendary: [{ effectPercent: 25, durationSeconds: 1800 }, { effectPercent: 25, durationSeconds: 2100 }, { effectPercent: 25, durationSeconds: 2400 }, { effectPercent: 25, durationSeconds: 2700 }],
};

const POTION_RARITIES: PotionRarity[] = ["Common", "Uncommon", "Rare", "Epic", "Elite", "Legendary"];

export const POTION_NAMES: Record<PotionType, string> = {
  Gold: "Gold Elixir",
  XP: "Experience Elixir",
  Exploration: "Swiftstep Tonic",
  Energy: "Energy Stone",
  Heal: "Healing Tonic",
};

export const POTION_ICONS: Record<PotionType, string> = {
  Gold: "💰",
  XP: "⭐",
  Exploration: "⚡",
  Energy: "🔋",
  Heal: "❤️",
};

// Energy stone refill amounts by [rarity][tier]
export const ENERGY_STONE_REFILL: Record<EnergyStoneRarity, number[]> = {
  Uncommon: [1, 2, 3, 4],
  Rare:     [3, 4, 5, 6],
  Epic:     [5, 6, 7, 8],
  Elite:    [7, 8, 9, 10],
};

// Healing potion HP recovery % by [rarity][tier]
export const HEALING_POTION_VALUES: Record<PotionRarity, number[]> = {
  Common:    [5,  6,  7,  8],
  Uncommon:  [7,  8,  9,  10],
  Rare:      [9,  11, 13, 15],
  Epic:      [13, 15, 17, 19],
  Elite:     [17, 20, 25, 30],
  Legendary: [25, 32, 40, 50],
};

export function generatePotion(type: PotionType, rarity: PotionRarity, tier: ItemTier): Potion {
  if (type === "Energy") {
    const stoneRarity = rarity as EnergyStoneRarity;
    const refill = ENERGY_STONE_REFILL[stoneRarity]?.[tier] ?? 1;
    return {
      id: `potion-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      rarity,
      tier,
      effectPercent: refill,
      durationSeconds: 0,
      tradable: true,
    };
  }
  if (type === "Heal") {
    const healVal = HEALING_POTION_VALUES[rarity]?.[tier] ?? 5;
    return {
      id: `potion-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      rarity,
      tier,
      effectPercent: healVal,
      durationSeconds: 0,
      tradable: true,
    };
  }
  const effects = type === "Exploration" ? EXPLORATION_POTION_EFFECTS[rarity][tier] : GOLD_XP_POTION_EFFECTS[rarity][tier];
  return {
    id: `potion-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    rarity,
    tier,
    effectPercent: effects.effectPercent,
    durationSeconds: effects.durationSeconds,
    tradable: true,
  };
}

export function formatPotionName(potion: Potion): string {
  if (potion.type === "Energy") {
    return `T${potion.tier} ${potion.rarity} Energy Stone`;
  }
  return `T${potion.tier} ${potion.rarity} ${POTION_NAMES[potion.type]}`;
}

export function rollPotionType(): PotionType {
  const types: PotionType[] = ["Gold", "XP", "Exploration", "Heal"];
  return types[Math.floor(Math.random() * types.length)];
}

export function rollPotionRarity(chestRarity: ItemRarity, chestTier: ItemTier): PotionRarity {
  const itemRarity = rollItemRarityFromMonster(chestRarity, chestTier);
  // Healing potions have no Superior/Cosmic quality — cap at Legendary
  const capped = itemRarity === "Superior" || itemRarity === "Cosmic" ? "Legendary" : itemRarity;
  const idx = POTION_RARITIES.indexOf(capped as PotionRarity);
  if (idx >= 0) return POTION_RARITIES[idx];
  return "Legendary";
}

export function rollPotionDrop(chestRarity: ItemRarity, chestTier: ItemTier): Potion {
  const type = rollPotionType();
  const rarity = rollPotionRarity(chestRarity, chestTier);
  const tier = rollItemTier(chestTier);
  return generatePotion(type, rarity, tier);
}

export function rollEnergyStoneDrop(chestRarity: ItemRarity, chestTier: ItemTier): Potion {
  const rarities: EnergyStoneRarity[] = ["Uncommon", "Rare", "Epic", "Elite"];
  const rarity = rarities[Math.floor(Math.random() * rarities.length)];
  const tier = rollItemTier(chestTier);
  return generatePotion("Energy", rarity as PotionRarity, tier);
}

// ─── Drop Tables ──────────────────────────────────────────────────────────────

// [chest rarity][chest tier 0..3] → item rarity weights [Common..Cosmic]
const ITEM_DROP_TABLE: Record<ItemRarity, number[][]> = {
  Common: [
    [65.95186, 21, 10, 2, 1, 0.04, 0.008, 0.00014],
    [62.34222, 22, 12, 2.4, 1.2, 0.048, 0.0096, 0.00018],
    [58.73258, 23, 14, 2.8, 1.4, 0.056, 0.0112, 0.00022],
    [55.12294, 24, 16, 3.2, 1.6, 0.064, 0.0128, 0.00026],
  ],
  Uncommon: [
    [45.3216, 28, 16, 7, 3.5, 0.15, 0.028, 0.0004],
    [37.98592, 30, 19.2, 8.4, 4.2, 0.18, 0.0336, 0.00048],
    [30.65024, 32, 22.4, 9.8, 4.9, 0.21, 0.0392, 0.00056],
    [23.31456, 34, 25.6, 11.2, 5.6, 0.24, 0.0448, 0.00064],
  ],
  Rare: [
    [25.423, 30, 23.2, 14, 7, 0.3, 0.076, 0.001],
    [20.0476, 29, 25.3, 16.8, 8.4, 0.36, 0.0912, 0.0012],
    [15.0722, 28, 27, 19.6, 9.8, 0.42, 0.1064, 0.0014],
    [9.7968, 27, 29, 22.4, 11.2, 0.48, 0.1216, 0.0016],
  ],
  Epic: [
    [7.182, 28, 28, 20, 16, 0.7, 0.116, 0.002],
    [7.0584, 21, 31, 23, 17, 0.8, 0.1392, 0.0024],
    [6.4348, 14.5, 34, 26, 18, 0.9, 0.1624, 0.0028],
    [5.8112, 8, 37, 29, 19, 1, 0.1856, 0.0032],
  ],
  Elite: [
    [5.508, 12.5, 35, 27, 18, 1.8, 0.188, 0.004],
    [5.3696, 8.5, 34, 30, 20, 1.9, 0.2256, 0.0048],
    [5.2312, 3.5, 33, 34, 22, 2, 0.2632, 0.0056],
    [1.5928, 3, 32, 37, 24, 2.1, 0.3008, 0.0064],
  ],
  Legendary: [
    [1.646, 3, 30.9, 35.5, 25.1, 3.24, 0.6, 0.014],
    [1.522, 2.4, 26, 38, 28, 3.42, 0.64, 0.018],
    [1.398, 1.8, 20, 41.5, 31, 3.6, 0.68, 0.022],
    [0.954, 1, 14.5, 44, 35, 3.8, 0.72, 0.026],
  ],
  Superior: [
    [0, 0.78, 20.52, 43, 32, 2.8, 0.82, 0.08],
    [0, 0.69, 20.444, 40, 35, 2.9, 0.88, 0.086],
    [0, 0.6, 20.368, 37, 38, 3, 0.94, 0.092],
    [0, 0.51, 13.292, 40, 42, 3.1, 1, 0.098],
  ],
  Cosmic: [
    [0, 0, 14.276, 38, 40, 5, 1.64, 1.084],
    [0, 0, 14.1, 32, 45, 6, 1.76, 1.14],
    [0, 0, 11.92, 28, 50, 7, 1.88, 1.2],
    [0, 0, 7.74, 26, 55, 8, 2, 1.26],
  ],
};

// monster tier → item tier weights [T0, T1, T2, T3]
const ITEM_TIER_DROP_WEIGHTS: number[][] = [
  [90, 6, 3, 1],
  [50, 40, 6, 4],
  [30, 40, 21, 9],
  [15, 30, 40, 15],
];

const FIXED_TIER_WEIGHTS = [84, 10, 5, 1];

const ITEM_QUALITY_WEIGHTS = [65, 25, 10];

// ─── Roll Helpers ─────────────────────────────────────────────────────────────

function rollFromWeights<T>(items: readonly T[], weights: readonly number[]): T {
  const total = (weights as number[]).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function rollItemQuality(): ItemQuality {
  return rollFromWeights(ITEM_QUALITIES, ITEM_QUALITY_WEIGHTS);
}

export function rollItemTier(monsterTier: ItemTier): ItemTier {
  return rollFromWeights([0, 1, 2, 3] as const, ITEM_TIER_DROP_WEIGHTS[monsterTier]);
}

export function rollItemTierFixed(): ItemTier {
  return rollFromWeights([0, 1, 2, 3] as const, FIXED_TIER_WEIGHTS);
}

export function rollItemRarityFromMonster(monsterRarity: ItemRarity, monsterTier: ItemTier): ItemRarity {
  return rollFromWeights(ITEM_RARITIES, ITEM_DROP_TABLE[monsterRarity][monsterTier]);
}

export function getItemRarityDropPercentages(
  chestRarity: ItemRarity,
  chestTier: ItemTier,
): Record<ItemRarity, number> {
  const weights = ITEM_DROP_TABLE[chestRarity][chestTier];
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return Object.fromEntries(
    ITEM_RARITIES.map((rarity, index) => [rarity, (weights[index] / total) * 100]),
  ) as Record<ItemRarity, number>;
}

export function rollItemDropFromMonster(monsterRarity: ItemRarity, monsterTier: ItemTier): GameItem {
  const itemRarity = rollItemRarityFromMonster(monsterRarity, monsterTier);
  const itemTier   = rollItemTier(monsterTier);
  const quality    = rollItemQuality();
  const slot       = ITEM_SLOTS[Math.floor(Math.random() * ITEM_SLOTS.length)];
  return generateItem(slot, itemRarity, itemTier, quality);
}

export function rollChestFromMonster(monsterRarity: ItemRarity, monsterTier: ItemTier): ItemChest {
  let rarity = monsterRarity;
  let tier   = monsterTier;
  if (Math.random() < 0.01) {
    if (monsterTier < 3) {
      // T0/T1/T2: upgrade tier by 1
      tier = (monsterTier + 1) as ItemTier;
    } else {
      // T3: upgrade rarity by 1, reset tier to T0
      const idx = ITEM_RARITIES.indexOf(rarity);
      if (idx < ITEM_RARITIES.length - 1) rarity = ITEM_RARITIES[idx + 1];
      tier = 0;
    }
  }
  return rollChestCollectability({
    id: `chest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity,
    tier,
    tradable: false,
  }).chest;
}

export function rollExplorationChest(rarity: ItemRarity, tier: ItemTier): ItemChest {
  return rollChestCollectability({
    id: `chest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity,
    tier,
    tradable: false,
  }).chest;
}

export function rollChestCollectability(chest: ItemChest): {
  chest: ItemChest;
  collectible: boolean;
} {
  const collectible = Math.random() < CHEST_COLLECTABLE_CHANCE / 100;
  return {
    chest: { ...chest, tradable: collectible },
    collectible,
  };
}

export function openChest(chest: ItemChest): ChestDrop {
  const isSuperiorCosmic = chest.rarity === "Superior" || chest.rarity === "Cosmic";
  if (isSuperiorCosmic) {
    // Superior/Cosmic chests: 100% equipment (no potions)
    // Tools are handled separately by ChestOpenModal (1% chance)
    const itemRarity = rollItemRarityFromMonster(chest.rarity, chest.tier);
    const itemTier   = rollItemTier(chest.tier);
    const quality    = rollItemQuality();
    const slot       = ITEM_SLOTS[Math.floor(Math.random() * ITEM_SLOTS.length)];
    return generateItem(slot, itemRarity, itemTier, quality);
  }
  // Common–Legendary chests: exact overall rates are 3% potion,
  // 3% energy stone, 1% tool (rolled by ChestOpenModal), and 93% equipment.
  // This function is called only after the separate 1% tool roll, so use the
  // non-tool weights directly rather than renormalizing them to 100.
  const roll = Math.random() * (
    CHEST_CATEGORY_WEIGHTS.potion
    + CHEST_CATEGORY_WEIGHTS.energyStone
    + CHEST_CATEGORY_WEIGHTS.equipment
  );
  if (roll < CHEST_CATEGORY_WEIGHTS.potion) {
    return rollPotionDrop(chest.rarity, chest.tier);
  }
  if (roll < CHEST_CATEGORY_WEIGHTS.potion + CHEST_CATEGORY_WEIGHTS.energyStone) {
    return rollEnergyStoneDrop(chest.rarity, chest.tier);
  }
  // 93% equipment
  const itemRarity = rollItemRarityFromMonster(chest.rarity, chest.tier);
  const itemTier   = rollItemTier(chest.tier);
  const quality    = rollItemQuality();
  const slot       = ITEM_SLOTS[Math.floor(Math.random() * ITEM_SLOTS.length)];
  return generateItem(slot, itemRarity, itemTier, quality);
}

/** "200 (+30)": base stat, then points added by upgrades. */
export function statText(item: Pick<GameItem, "stats" | "upgradePoints">, key: keyof ItemStatBlock): string {
  const bonus = item.upgradePoints?.[key] ?? 0;
  const total = item.stats[key] ?? 0;
  return bonus > 0 ? `${total - bonus} (+${bonus})` : `${total}`;
}
