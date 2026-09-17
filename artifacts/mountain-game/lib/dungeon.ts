import {
  RARITIES, RarityName, VersionNum, NpcBattleStats, Material,
  MaterialEntry, MaterialType, MapId, MAPS, GameMap, Character,
  getEffectiveStats,
} from "@/context/GameContext";
import {
  GameItem, ItemChest, Potion, ItemTier, ITEM_RARITIES,
  rollItemDropFromMonster, rollChestCollectability, rollPotionDrop, rollEnergyStoneDrop,
} from "@/lib/items";
import { GatheringTool, rollToolDrop } from "@/lib/tools";

// ─── Constants ────────────────────────────────────────────────────────────────

export const DUNGEON_ENTRY_COST = 50_000;
export const DUNGEON_EXPLORES_PER_LEVEL = 10;
export const DUNGEON_HP_REGEN_PCT = 0.005; // 0.5% per explore

// Tuning constant for dungeon mob difficulty — increase to make all mobs harder,
// decrease to soften them. Touch only this value, not the formula itself.
export const DUNGEON_K = 20;

// ─── Rarity Rolling with dungeon-level scaling ────────────────────────────────
// Higher rarities scale up by (1 + 0.02*level). The extra weight is taken from
// Common, Uncommon, and Rare in a 60/30/10 split. If a source reaches zero,
// its remaining deduction cascades to the next source.

const BASE_RARITY_WEIGHTS = [55, 25, 10, 5.9, 2.9, 0.98, 0.2, 0.02];
const RARITY_REDUCTION_SHARES = [0.6, 0.3, 0.1];

export function rollDungeonRarity(dungeonLevel: number): RarityName {
  const scaledWeights = BASE_RARITY_WEIGHTS.map((w, i) =>
    i === 0 ? w : w * (1 + 0.02 * dungeonLevel),
  );
  const extraWeight = scaledWeights
    .slice(1)
    .reduce((sum, weight, i) => sum + weight - BASE_RARITY_WEIGHTS[i + 1], 0);

  let overflow = 0;
  const sourceWeights = scaledWeights.slice(0, 3).map((weight, i) => {
    const requestedReduction = extraWeight * RARITY_REDUCTION_SHARES[i] + overflow;
    const reduction = Math.min(weight, requestedReduction);
    overflow = requestedReduction - reduction;
    return weight - reduction;
  });
  const weights = [...sourceWeights, ...scaledWeights.slice(3)];
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < RARITIES.length; i++) {
    r -= weights[i];
    if (r <= 0) return RARITIES[i];
  }
  return "Common";
}

export function rollVersion(): VersionNum {
  const r = Math.random() * 100;
  if (r < 1) return 3;
  if (r < 6) return 2;
  if (r < 16) return 1;
  return 0;
}

// ─── NPC Generation ───────────────────────────────────────────────────────────

const NPC_GOLD_BASE = [3, 8, 20, 50, 120, 300, 650, 1500];
const NPC_GOLD_RANGE = [5, 12, 30, 70, 180, 420, 950, 2000];
const NPC_XP_PCT = [1.2, 2.8, 5, 8, 13, 20, 30, 45];

const DUNGEON_NPC_NAMES: Record<RarityName, string> = {
  Common:    "Dungeon Rat",
  Uncommon:  "Stone Crawler",
  Rare:      "Void Serpent",
  Epic:      "Shadow Warden",
  Elite:     "Abyss Titan",
  Legendary: "Dungeon Leviathan",
  Superior:  "Infernal Sovereign",
  Cosmic:    "Primordial Abyss-God",
};

function randomSplit3(total: number): [number, number, number] {
  const a = Math.random() * total;
  const b = Math.random() * (total - a);
  const c = total - a - b;
  return [a, b, c];
}

export function buildDungeonNpc(
  char: Character,
  dungeonLevel: number,
): NpcBattleStats {
  const rarity = rollDungeonRarity(dungeonLevel);
  const version = rollVersion();
  const idx = RARITIES.indexOf(rarity);

  const baseMultiplier = 0.7 + idx * 0.1;       // rarity = mob "specialness" multiplier
  const tierMultiplier = [1.0, 1.1, 1.2, 1.25][version]; // tier = mob "specialness" multiplier
  // k    = tunable difficulty dial (DUNGEON_K constant above)
  // sqrt(playerStat) = ties mob power to actual gear+level power, not raw player level,
  //   so equipping better gear or levelling always keeps mobs relevant
  // 1.005^D = per-floor compounding difficulty within a single dungeon run
  const eff = getEffectiveStats(char);
  const playerTotalStat = eff.strength + eff.health + eff.defence + eff.speed;
  const totalPool =
    Math.max(3, baseMultiplier * tierMultiplier * DUNGEON_K * Math.sqrt(playerTotalStat))
     * Math.pow(1.005, dungeonLevel)
     * (char.level >= 1 && char.level <= 5 ? 0.2 : 1);

  // New players still need a valid opponent, but levels 1–5 should face NPCs
  // with 80% fewer stat points. Keep the requested 1 HP / 1 STR / 1 SPD floor.
  const minHP  = char.level >= 1 && char.level <= 5 ? 1 : 5;
  const minStr = char.level >= 1 && char.level <= 5 ? 1 : 5;
  const minSpd = char.level >= 1 && char.level <= 5 ? 1 : 2;
  const [randHP, randStr, randSpd] = randomSplit3(totalPool);

  const hpStat = Math.floor(minHP + randHP);
  const atk    = Math.floor(minStr + randStr);
  const spd    = Math.floor(minSpd + randSpd);
  const def    = 0;
  const maxHp  = hpStat * 5;

  const vm = version === 3 ? 2 : version === 2 ? 1.5 : version === 1 ? 1.2 : 1;
  const name = DUNGEON_NPC_NAMES[rarity];
  const goldReward = Math.floor(
    (NPC_GOLD_BASE[idx] + Math.random() * NPC_GOLD_RANGE[idx]) *
      vm *
      Math.max(1, (char.level + 1) * 0.1) *
      (1 + 0.01 * dungeonLevel),
  );
  const xpPct = NPC_XP_PCT[idx] * (0.8 + Math.random() * 0.4) * vm;
  const xpReward = Math.max(
    1,
    Math.floor(((char.xpToNext * xpPct) / 100) * (1 + 0.01 * dungeonLevel)),
  );

  return {
    mapId: "m1" as MapId,
    rarity,
    version,
    name,
    hp: maxHp,
    maxHp,
    atk,
    def,
    spd,
    goldReward,
    xpReward,
  };
}

// ─── Dungeon Gather Event ─────────────────────────────────────────────────────

const DUNGEON_MATERIAL_TYPES: MaterialType[] = ["Ore", "Wood", "Herb", "Leather"];

export function rollDungeonGatherMaterial(dungeonLevel: number): Material {
  // Gather in dungeon: rarity scaled by dungeon level, random material type
  const matType = DUNGEON_MATERIAL_TYPES[Math.floor(Math.random() * DUNGEON_MATERIAL_TYPES.length)];
  const rarity = rollDungeonRarity(dungeonLevel);
  const versionRaw = Math.random() * 100;
  let version: VersionNum = 0;
  if (versionRaw < 1) version = 3;
  else if (versionRaw < 6) version = 2;
  else if (versionRaw < 16) version = 1;
  return { type: matType, rarity, version };
}

// ─── Dungeon Gold / XP Event ──────────────────────────────────────────────────

export function rollDungeonGoldXp(
  char: Character,
  dungeonLevel: number,
): { gold: number; xp: number } {
  const multiplier = 1 + 0.01 * dungeonLevel;
  let gold = 0;
  let xp = 0;

  if (Math.random() < 0.6) {
    const minG = Math.floor(Math.random() * 100);
    const lvlG = Math.floor(
      char.level * 0.25 + Math.random() * Math.max(0, char.level * 0.25),
    );
    gold = Math.max(minG, lvlG);
    gold = Math.round(gold * multiplier);
  }
  if (Math.random() < 0.6) {
    const pct = 3.5 + Math.random() * 2.5;
    xp = Math.max(1, Math.floor((char.xpToNext * pct) / 100));
    xp = Math.round(xp * multiplier);
  }

  return { gold, xp };
}

// ─── Dungeon NPC Drop ─────────────────────────────────────────────────────────
// Every NPC always drops something: 65% material, 35% chest.
// Materials and chests inherit the NPC rarity/tier, with a 1% chance to
// upgrade rarity. A tier-3 upgrade rolls back to tier 0 of the new rarity.

export type DungeonDropResult =
  | { type: "material"; material: Material; count: number }
  | { type: "chest"; chest: ItemChest; collectible: boolean }
  | { type: "tool"; tool: GatheringTool };

function rollNpcLootRarityAndTier(npc: NpcBattleStats): {
  rarity: RarityName;
  tier: ItemTier;
} {
  let rarity = npc.rarity;
  let tier = npc.version as ItemTier;

  // Keep material and chest upgrades on the same rule.
  if (Math.random() < 0.01) {
    const idx = ITEM_RARITIES.indexOf(rarity as any);
    if (idx >= 0 && idx < ITEM_RARITIES.length - 1) {
      rarity = ITEM_RARITIES[idx + 1] as RarityName;
      if (tier === 3) tier = 0;
    }
  }

  return { rarity, tier };
}

export function rollDungeonNpcDrop(
  npc: NpcBattleStats,
  dungeonLevel: number,
): DungeonDropResult {
  const r = Math.random() * 100;

  // Dungeon tools are rare, read-only loot. Keep their drop generation shared
  // with chest rewards so the same tool shape and rarity scaling are used.
  if (r < 1) {
    return { type: "tool", tool: rollToolDrop(npc.rarity, npc.version as ItemTier) };
  }

  if (r < 65) {
    // 65% — material drop
    const matType = DUNGEON_MATERIAL_TYPES[Math.floor(Math.random() * DUNGEON_MATERIAL_TYPES.length)];
    const { rarity, tier } = rollNpcLootRarityAndTier(npc);
    return { type: "material", material: { type: matType, rarity, version: tier as VersionNum }, count: 1 };
  }

  // 35% — chest drop
  const { rarity, tier } = rollNpcLootRarityAndTier(npc);

  const chest: ItemChest = {
    id: `d-chest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity: rarity as any,
    tier,
    tradable: false,
  };

  return { type: "chest", ...rollChestCollectability(chest) };
}

// ─── Dungeon Chest Event (pure chest, 10% encounter slot) ────────────────────
// Always produces a chest. Rarity and tier use the same dungeon-level-scaled
// rolls as NPC drops. 5% of chests are "collectible" (kept in dungeon bag);
// the remaining 95% auto-open immediately when the event fires.

export function rollDungeonChestEvent(dungeonLevel: number): { chest: ItemChest; collectible: boolean } {
  let rarity = rollDungeonRarity(dungeonLevel);
  let tier = rollVersion() as ItemTier;

  // Same 1% upgrade roll as NPC drops
  if (Math.random() < 0.01) {
    const idx = ITEM_RARITIES.indexOf(rarity as any);
    if (idx >= 0 && idx < ITEM_RARITIES.length - 1) {
      rarity = ITEM_RARITIES[idx + 1] as any;
      if (tier === 3) tier = 0;
    }
  }

  const chest: ItemChest = {
    id: `d-chest-evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity: rarity as any,
    tier,
    tradable: false,
  };

  return rollChestCollectability(chest);
}

// ─── Player Max HP ────────────────────────────────────────────────────────────

export function getDungeonMaxHp(char: Character): number {
  return Math.max(1, Math.floor(getEffectiveStats(char).health * 10));
}

// ─── Death Penalty ────────────────────────────────────────────────────────────

export interface DeathResult {
  goldLost: number;
  goldKept: number;
  survivingMaterials: MaterialEntry[];
  survivingItems: GameItem[];
  survivingChests: ItemChest[];
  survivingPotions: Potion[];
  lostMaterials: { label: string; count: number }[];
  lostItems: string[];
  lostChests: string[];
  lostPotions: number;
}

export function applyDeathPenalty(
  dungeonGold: number,
  dungeonMaterials: MaterialEntry[],
  dungeonItemBag: GameItem[],
  dungeonChestBag: ItemChest[],
  dungeonPotionBag: Potion[],
): DeathResult {
  // Gold: lose 50%
  const goldLost = Math.floor(dungeonGold * 0.5);
  const goldKept = dungeonGold - goldLost;

  // Materials: lose floor(count/2); odd unit gets 50% coin flip
  const survivingMaterials: MaterialEntry[] = [];
  const lostMaterials: { label: string; count: number }[] = [];
  for (const entry of dungeonMaterials) {
    const loseBase = Math.floor(entry.count / 2);
    const oddUnit = entry.count % 2;
    const loseExtra = oddUnit > 0 && Math.random() < 0.5 ? 1 : 0;
    const totalLost = loseBase + loseExtra;
    const survived = entry.count - totalLost;
    if (survived > 0) {
      survivingMaterials.push({ ...entry, count: survived });
    }
    if (totalLost > 0) {
      lostMaterials.push({
        label: `${entry.material.rarity} ${entry.material.type} T${entry.material.version}`,
        count: totalLost,
      });
    }
  }

  // Items (non-stackable): 50% chance each to be lost
  const survivingItems: GameItem[] = [];
  const lostItems: string[] = [];
  for (const item of dungeonItemBag) {
    if (Math.random() < 0.5) {
      lostItems.push(item.name);
    } else {
      survivingItems.push(item);
    }
  }

  // Chests (non-stackable): 50% chance each to be lost
  const survivingChests: ItemChest[] = [];
  const lostChests: string[] = [];
  for (const chest of dungeonChestBag) {
    if (Math.random() < 0.5) {
      lostChests.push(`${chest.rarity} Chest T${chest.tier}`);
    } else {
      survivingChests.push(chest);
    }
  }

  // Potions (each treated as individual non-stackable): 50% chance each lost
  const survivingPotions: Potion[] = [];
  let lostPotions = 0;
  for (const potion of dungeonPotionBag) {
    if (Math.random() < 0.5) {
      lostPotions++;
    } else {
      survivingPotions.push(potion);
    }
  }

  return {
    goldLost,
    goldKept,
    survivingMaterials,
    survivingItems,
    survivingChests,
    survivingPotions,
    lostMaterials,
    lostItems,
    lostChests,
    lostPotions,
  };
}
