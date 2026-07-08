import {
  RARITIES, RarityName, VersionNum, NpcBattleStats, Material,
  MaterialEntry, MaterialType, MapId, MAPS, GameMap, Character,
  getEffectiveStats,
} from "@/context/GameContext";
import {
  GameItem, ItemChest, Potion, ItemTier, ITEM_RARITIES,
  rollItemDropFromMonster, rollChestFromMonster, rollPotionDrop, rollEnergyStoneDrop,
} from "@/lib/items";
import { GatheringTool, rollToolDrop } from "@/lib/tools";

// ─── Constants ────────────────────────────────────────────────────────────────

export const DUNGEON_ENTRY_COST = 50_000;
export const DUNGEON_EXPLORES_PER_LEVEL = 10;
export const DUNGEON_HP_REGEN_PCT = 0.005; // 0.5% per explore

// ─── Rarity Rolling with dungeon-level scaling ────────────────────────────────
// Common stays fixed; all higher rarities scale up by (1 + 0.01*level)
// making rarer encounters proportionally more common deeper in.

const BASE_RARITY_WEIGHTS = [60, 25, 10, 5.9, 2.9, 0.98, 0.2, 0.02];

export function rollDungeonRarity(dungeonLevel: number): RarityName {
  const weights = BASE_RARITY_WEIGHTS.map((w, i) =>
    i === 0 ? w : w * (1 + 0.01 * dungeonLevel),
  );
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
  const playerLevel = char.level;
  const level = Math.max(1, playerLevel + 1);

  const baseMultiplier = 1.5 + idx * 0.1;
  const tierMultiplier = [1.0, 1.1, 1.2, 1.35][version];
  const basePool = Math.max(3, baseMultiplier * tierMultiplier * level);

  // Dungeon level scaling: each level adds max(round(basePool * 0.5%), flat) per level
  let dungeonBonus = 0;
  if (dungeonLevel > 0) {
    const flatPerLevel = dungeonLevel <= 10 ? 3 : 5;
    const pctPerLevel = Math.round(basePool * 0.005);
    const perLevel = Math.max(pctPerLevel, flatPerLevel);
    dungeonBonus = dungeonLevel * perLevel;
  }

  const totalPool = basePool + dungeonBonus;

  const minHP  = 5;
  const minStr = 5;
  const minSpd = 2;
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
      Math.max(1, level * 0.1) *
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
// 65% material, 35% chest (with 1% upgrade, 10% collectible flag)

export type DungeonDropResult =
  | { type: "material"; material: Material; count: number }
  | { type: "chest"; chest: ItemChest; collectible: boolean }
  | null;

export function rollDungeonNpcDrop(
  npc: NpcBattleStats,
  dungeonLevel: number,
): DungeonDropResult {
  const r = Math.random() * 100;

  if (r < 65) {
    // Material drop
    const matType = DUNGEON_MATERIAL_TYPES[Math.floor(Math.random() * DUNGEON_MATERIAL_TYPES.length)];
    const rarity = rollDungeonRarity(dungeonLevel);
    let version = npc.version as VersionNum;
    if (version < 3 && Math.random() * 100 < 4) version = (version + 1) as VersionNum;
    return { type: "material", material: { type: matType, rarity, version }, count: 1 };
  }

  // 35% chest drop
  let rarity = npc.rarity;
  let tier   = npc.version as ItemTier;

  // 1% chance: upgrade chest
  if (Math.random() < 0.01) {
    const idx = ITEM_RARITIES.indexOf(rarity as any);
    if (idx >= 0 && idx < ITEM_RARITIES.length - 1) {
      rarity = ITEM_RARITIES[idx + 1] as any;
      if (tier === 3) tier = 0;
    }
  }

  const chest: ItemChest = {
    id: `d-chest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity: rarity as any,
    tier,
    tradable: true,
  };

  // 10% of time: collectible (don't auto-open)
  const collectible = Math.random() < 0.1;
  return { type: "chest", chest, collectible };
}

// ─── Dungeon Explore Drop (chest/material event, no NPC required) ─────────────
// Same 65/35 split + 1% upgrade + 10% collectible as NPC drops, but uses
// dungeon-level rarity roll instead of an NPC's rarity/version.

export function rollDungeonExploreDrop(dungeonLevel: number): DungeonDropResult {
  const r = Math.random() * 100;

  if (r < 65) {
    const matType = DUNGEON_MATERIAL_TYPES[Math.floor(Math.random() * DUNGEON_MATERIAL_TYPES.length)];
    const rarity = rollDungeonRarity(dungeonLevel);
    const version = rollVersion();
    return { type: "material", material: { type: matType, rarity, version }, count: 1 };
  }

  // 35% chest
  let rarity = rollDungeonRarity(dungeonLevel);
  let tier = rollVersion() as ItemTier;

  // 1% upgrade
  if (Math.random() < 0.01) {
    const idx = ITEM_RARITIES.indexOf(rarity as any);
    if (idx >= 0 && idx < ITEM_RARITIES.length - 1) {
      rarity = ITEM_RARITIES[idx + 1] as any;
      if (tier === 3) tier = 0;
    }
  }

  const chest: ItemChest = {
    id: `d-explore-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity: rarity as any,
    tier,
    tradable: true,
  };

  const collectible = Math.random() < 0.1;
  return { type: "chest", chest, collectible };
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
