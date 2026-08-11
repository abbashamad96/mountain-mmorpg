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
  return `T${chest.tier} ${chest.rarity} Chest`;
}

// ─── Item Chest ───────────────────────────────────────────────────────────────

export interface ItemChest {
  id: string;
  rarity: ItemRarity;
  tier: ItemTier;
  tradable: boolean;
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
  Common:    [[65.9817,21.0095,10.0045,2.00091,1.00045,0.002027,0.000675,0.000163],[62.3764,22.0120,12.0066,2.40131,1.20066,0.002149,0.000722,0.000176],[58.7703,23.0148,14.0090,2.80180,1.40090,0.002270,0.000769,0.000189],[55.1636,24.0177,16.0118,3.20236,1.60118,0.002392,0.000817,0.000202]],
  Uncommon:  [[45.4004,28.0487,16.0278,7.01217,3.50609,0.003142,0.001282,0.000423],[38.0655,30.0628,19.2402,8.41759,4.20879,0.003331,0.001372,0.000457],[30.7253,32.0784,22.4549,9.82400,4.91200,0.003519,0.001462,0.000491],[23.3799,34.0954,25.6718,11.2314,5.61571,0.003708,0.001551,0.000525]],
  Rare:      [[25.5171,30.1110,23.2858,14.0518,7.02590,0.004870,0.002436,0.001101],[20.1369,29.1292,25.4127,16.8748,8.43742,0.005162,0.002607,0.001189],[15.1507,28.1459,27.1407,19.7021,9.85106,0.005455,0.002777,0.001277],[9.85526,27.1611,29.1731,22.5337,11.2668,0.005747,0.002948,0.001365]],
  Epic:      [[7.24014,28.2267,28.2267,20.1619,16.1295,0.007549,0.004629,0.002861],[7.12435,21.1962,31.2896,23.2149,17.1588,0.008002,0.004953,0.003090],[6.50297,14.6536,34.3602,26.2755,18.1907,0.008455,0.005277,0.003319],[5.88005,8.09479,37.4384,29.3436,19.2251,0.008908,0.005601,0.003548]],
  Elite:     [[5.61838,12.7505,35.7014,27.5411,18.3607,0.011701,0.008794,0.007440],[5.48485,8.68243,34.7297,30.6439,20.4293,0.012403,0.009410,0.008035],[5.35094,3.58011,33.7554,34.7783,22.5036,0.013105,0.010026,0.008630],[1.63154,3.07296,32.7783,37.8999,24.5837,0.013807,0.010641,0.009225]],
  Legendary: [[1.71105,3.11856,32.1212,36.9030,26.0920,0.018136,0.016709,0.019343],[1.58579,2.50058,27.0896,39.5925,29.1735,0.019224,0.017879,0.020890],[1.45994,1.87975,20.8862,43.3388,32.3736,0.020313,0.019049,0.022438],[0.99878,1.04694,15.1806,46.0653,36.6428,0.021401,0.020218,0.023985]],
  Superior:  [[0,0.80908,21.2849,44.6029,33.1929,0.028111,0.031748,0.050291],[0,0.71690,21.2410,41.5595,36.3645,0.029798,0.033970,0.054314],[0,0.62442,21.1970,38.5059,39.5466,0.031484,0.036192,0.058338],[0,0.53164,13.8559,41.6969,43.7817,0.033171,0.038415,0.062361]],
  Cosmic:    [[0,0,18.9384,39.3772,41.4497,0.043572,0.060320,0.130757],[0,0,19.6584,33.2840,46.8057,0.046186,0.064543,0.141217],[0,0,18.2923,29.2343,52.2041,0.048801,0.068765,0.151678],[0,0,14.8197,27.2498,57.6439,0.051415,0.072988,0.162138]],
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
