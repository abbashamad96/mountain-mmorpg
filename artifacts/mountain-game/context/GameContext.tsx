import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  GameItem, ItemSlot, ItemStatBlock, ItemChest, ItemTier, ItemRarity,
  Potion, ChestDrop,
  sumItemStats, sumPercentStats,
  rollItemDropFromMonster, rollChestFromMonster, rollExplorationChest, rollPotionDrop, rollEnergyStoneDrop,
} from "@/lib/items";
import { GatheringTool, ToolType, rollToolDrop } from "@/lib/tools";
import {
  BestiaryEntry,
  CodexState,
  createDefaultCodexState,
  normalizeCodexState,
} from "@/lib/codex";
import {
  CraftingSkill, CraftResult, rollCraftResult,
  CRAFTING_MATERIALS_NEEDED, CRAFTING_XP_REWARDS, getCraftingXpReward, applyXpToCraftingSkill,
  CRAFTING_ENERGY_COST, CRAFTING_DURATION_MS, CRAFTING_MAX_ENERGY, CRAFTING_ENERGY_REGEN_MS,
  CraftingJob, PendingCraftBatch,
} from "@/lib/crafting";
import {
  SalvagingSkill, SalvageResult, rollSalvageYield,
  SALVAGE_XP_REWARDS, SALVAGE_NPC_PRICES, applySalvagingXp,
} from "@/lib/salvaging";
import { applyUpgradeStone, stoneSlot, StoneType } from "@/lib/upgrade";

export type { GameItem, ItemSlot, ItemStatBlock, ItemChest, Potion, ChestDrop };

// ─── Types ───────────────────────────────────────────────────────────────────

export type GatherType = "Ore" | "Wood" | "Herb" | "Leather" | "RubyShard";
export type MaterialType = GatherType | StoneType;
export type RarityName =
  | "Common" | "Uncommon" | "Rare" | "Epic"
  | "Elite" | "Legendary" | "Superior" | "Cosmic";
export type VersionNum = 0 | 1 | 2 | 3;
export type SceneType =
  | "default" | "storm" | "treasure" | "combat"
  | "ruins" | "forest" | "snow" | "dungeon" | "volcanic" | "night";

export const RARITIES: RarityName[] = [
  "Common", "Uncommon", "Rare", "Epic",
  "Elite", "Legendary", "Superior", "Cosmic",
];

export const RARITY_COLORS: Record<RarityName, string> = {
  Common: "#9CA3AF",
  Uncommon: "#22C55E",
  Rare: "#3B82F6",
  Epic: "#A855F7",
  Elite: "#EF4444",
  Legendary: "#F59E0B",
  Superior: "#06B6D4",
  Cosmic: "#06B6D4",
};

export const VERSION_PARTICLE_COLORS: Record<VersionNum, string> = {
  0: "transparent",
  1: "#22C55E",
  2: "#3B82F6",
  3: "#A855F7",
};

export interface CharacterStats {
  strength: number;
  health: number;
  defence: number;
  speed: number;
}

export interface Material {
  type: MaterialType;
  rarity: RarityName;
  version: VersionNum;
}

export interface MaterialEntry {
  key: string;
  material: Material;
  count: number;
}

export interface NpcBattleStats {
  mapId: MapId;
  rarity: RarityName;
  version: VersionNum;
  name: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  goldReward: number;
  xpReward: number;
}

export type EventType = "gold_xp" | "gather" | "battle" | "item_chest" | "system";

export interface EventRoll {
  id: string;
  type: EventType;
  timestamp: number;
  sceneType: SceneType;
  // gold_xp fields
  goldGained: number;
  xpGained: number;
  levelsBefore: number;
  levelsAfter: number;
  statPointsGained: number;
  // gather fields
  material: Material | null;
  gatherAttempts: number;
  // battle fields
  npc: NpcBattleStats | null;
  // chest / item drop fields
  chest: ItemChest | null;
  itemDrop: GameItem | null;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  type: EventType;
  summary: string;
  goldGained: number;
  xpGained: number;
  goldBonus?: number;
  xpBonus?: number;
  material: Material | null;
  dropCount?: number;
  victory?: boolean;
  npcRarity?: RarityName;
  npcVersion?: VersionNum;
  chest?: ItemChest;
  itemDrop?: GameItem;
  potionDrop?: Potion;
}

export interface ActiveBuff {
  type: "Gold" | "XP" | "Exploration";
  multiplier: number;
  expiresAt: number;
}

export interface Character {
  level: number;
  xp: number;
  xpToNext: number;
  stats: CharacterStats;
  gold: number;
  pendingStatPoints: number;
  materials: MaterialEntry[];
  equippedItems: Partial<Record<ItemSlot, GameItem>>;
  itemBag: GameItem[];
  chestBag: ItemChest[];
  potionBag: Potion[];
  activeBuffs: ActiveBuff[];
  equippedTools: Partial<Record<ToolType, GatheringTool>>;
  toolBag: GatheringTool[];
  craftingSkill: CraftingSkill;
  salvagingSkill: SalvagingSkill;
  craftingEnergy: number;
  energyLastRegen: number;
  craftingJobs: CraftingJob[];
  pendingCraftBatches: PendingCraftBatch[];
  rubies: number;
  energyLimitExtender: number;
  sweepCharges: number;
  sweepChargesLastRegen: number;
  // ── Infinite Dungeon ──
  inDungeon: boolean;
  lastMapBeforeEntry: MapId;
  dungeonLevel: number;
  dungeonExploreCount: number;
  dungeonCurrentHp: number;
  dungeonGold: number;
  dungeonMaterials: MaterialEntry[];
  dungeonItemBag: GameItem[];
  dungeonChestBag: ItemChest[];
  dungeonPotionBag: Potion[];
  dungeonToolBag: GatheringTool[];
  bestDungeonDepth: number;
  codex: CodexState;
  pvpHealingExploresRemaining?: number;
  pendingPvpMortem?: {
    winner: string;
    battleId: string;
    lostGold: number;
    lostMaterials: MaterialEntry[];
    lostItems: number;
    lostChests: number;
    lostPotions: number;
    lostTools: number;
    timestamp: number;
  } | null;
}

export function getEffectiveStats(char: Character): CharacterStats {
  const flat = sumItemStats(char.equippedItems);
  const pct  = sumPercentStats(char.equippedItems);
  const base: CharacterStats = {
    strength: char.stats.strength + flat.strength,
    health:   char.stats.health   + flat.health,
    defence:  char.stats.defence  + flat.defence,
    speed:    char.stats.speed    + flat.speed,
  };
  return {
    strength: base.strength * (1 + pct.strength),
    health:   base.health   * (1 + pct.health),
    defence:  base.defence  * (1 + pct.defence),
    speed:    base.speed    * (1 + pct.speed),
  };
}

export interface GameState {
  character: Character;
  currentScene: SceneType;
  currentMap: MapId;
  eventLog: LogEntry[];
  totalEvents: number;
  enemiesDefeated: number;
}

export const SWEEP_MAX_CHARGES = 5;
export const SWEEP_REGEN_MS = 30 * 60 * 1000;

// ─── XP Formula ──────────────────────────────────────────────────────────────

export function calcXpToNext(level: number): number {
  return 987 + level * 223;
}

// ─── Rarity Rolls ────────────────────────────────────────────────────────────

const RARITY_WEIGHTS = [55, 25, 10, 5.9, 2.9, 0.98, 0.2, 0.02];
const RARITY_TOTAL = RARITY_WEIGHTS.reduce((a, b) => a + b, 0);

export function rollRarity(): RarityName {
  let r = Math.random() * RARITY_TOTAL;
  for (let i = 0; i < RARITIES.length; i++) {
    r -= RARITY_WEIGHTS[i];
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

// ─── NPC Data ────────────────────────────────────────────────────────────────

// Monster stat total = base * tier * level * weakness
// Base: T0 Common = 0.7, +0.1 per rarity step
// Tier: T0=1.0, T1=1.1, T2=1.2, T3=1.35
// HP stat counts as 5 HP per point
const NPC_GOLD_BASE = [3, 8, 20, 50, 120, 300, 650, 1500];
const NPC_GOLD_RANGE = [5, 12, 30, 70, 180, 420, 950, 2000];
const NPC_XP_PCT = [1.2, 2.8, 5, 8, 13, 20, 30, 45];

function randomSplit3(total: number): [number, number, number] {
  const a = Math.random() * total;
  const b = Math.random() * (total - a);
  const c = total - a - b;
  return [a, b, c];
}

// ─── Battle Material Drop ─────────────────────────────────────────────────────

const MATERIAL_TYPES_DROP: MaterialType[] = ["Ore", "Wood", "Herb", "Leather"];

// How many items drop per rarity [min, max]
const DROP_COUNT_RANGE: Record<RarityName, [number, number]> = {
  Common:    [1, 1],
  Uncommon:  [1, 1],
  Rare:      [1, 1],
  Epic:      [1, 1],
  Elite:     [1, 1],
  Legendary: [1, 1],
  Superior:  [1, 1],
  Cosmic:    [1, 1],
};

export type NpcDropResult =
  | null
  | { type: "material"; material: Material; count: number }
  | { type: "item";    item: GameItem }
  | { type: "potion"; potion: Potion }
  | { type: "chest";  chest: ItemChest; collectable: boolean }
  | { type: "tool";   tool: GatheringTool };

export function rollNpcDrop(npc: NpcBattleStats): NpcDropResult {
  const r = Math.random() * 100;

  if (r < 20) {
    // 20% chest drop — only the 5% collectible result is tradable.
    const chest = rollChestFromMonster(npc.rarity, npc.version as ItemTier);
    return { type: "chest", chest, collectable: chest.tradable };
  }

  if (r < 60) {
    // 40% material drop
    const matType = MATERIAL_TYPES_DROP[Math.floor(Math.random() * MATERIAL_TYPES_DROP.length)];
    const rarity = npc.rarity;
    let version = npc.version as VersionNum;
    if (version < 3 && Math.random() * 100 < 4) version = (version + 1) as VersionNum;
    const [min, max] = DROP_COUNT_RANGE[rarity] ?? [1, 1];
    const count = min + Math.floor(Math.random() * (max - min + 1));
    return { type: "material", material: { type: matType, rarity, version }, count };
  }

  // 40% no drop
  return null;
}

// ─── Material Helpers ────────────────────────────────────────────────────────

function materialKey(m: Material): string {
  return `${m.type}|${m.rarity}|${m.version}`;
}

function addCodexDiscovery(
  codex: CodexState,
  category: keyof CodexState["discoveries"],
  value: string,
): CodexState {
  const current = codex.discoveries[category];
  if (current.includes(value)) return codex;
  return {
    ...codex,
    discoveries: {
      ...codex.discoveries,
      [category]: [...current, value],
    },
  };
}

function hydrateCodexFromCharacter(char: Character, rawCodex?: Partial<CodexState> | null): CodexState {
  let codex = normalizeCodexState(rawCodex);
  codex = {
    ...codex,
    bestDungeonDepth: Math.max(codex.bestDungeonDepth, char.bestDungeonDepth ?? 0),
  };
  for (const entry of char.materials ?? []) {
    codex = addCodexDiscovery(codex, "materials", entry.key || materialKey(entry.material));
  }
  for (const item of [
    ...Object.values(char.equippedItems ?? {}),
    ...(char.itemBag ?? []),
    ...(char.dungeonItemBag ?? []),
  ]) {
    if (!item) continue;
    codex = addCodexDiscovery(codex, "equipment", `${item.slot}|${item.rarity}|${item.tier}|${item.quality}`);
  }
  for (const chest of [
    ...(char.chestBag ?? []),
    ...(char.dungeonChestBag ?? []),
  ]) {
    codex = addCodexDiscovery(codex, "chests", `${chest.rarity}|${chest.tier}`);
  }
  for (const tool of [
    ...Object.values(char.equippedTools ?? {}),
    ...(char.toolBag ?? []),
    ...(char.dungeonToolBag ?? []),
  ]) {
    if (!tool) continue;
    codex = addCodexDiscovery(codex, "tools", `${tool.type}|${tool.rarity}`);
  }
  return codex;
}

export function addMaterialToList(materials: MaterialEntry[], mat: Material): MaterialEntry[] {
  const key = materialKey(mat);
  const idx = materials.findIndex((e) => e.key === key);
  if (idx >= 0) {
    const next = [...materials];
    next[idx] = { ...next[idx], count: next[idx].count + 1 };
    return next;
  }
  return [...materials, { key, material: mat, count: 1 }];
}

// ─── XP / Level Apply ────────────────────────────────────────────────────────

interface ApplyResult {
  updatedChar: Character;
  levelsGained: number;
  statPointsGained: number;
  actualGold: number;
  actualXp: number;
  goldBonus: number;
  xpBonus: number;
}

export function applyXpGold(
  char: Character,
  xp: number,
  gold: number
): ApplyResult {
  // Apply buff multipliers
  const now = Date.now();
  const goldMultiplier = char.activeBuffs.find((b) => b.type === "Gold" && b.expiresAt > now)?.multiplier ?? 1;
  const xpMultiplier = char.activeBuffs.find((b) => b.type === "XP" && b.expiresAt > now)?.multiplier ?? 1;
  const actualGold = Math.floor(gold * goldMultiplier);
  const actualXp = Math.floor(xp * xpMultiplier);

  let newXp = char.xp + actualXp;
  let newLevel = char.level;
  let newXpToNext = char.xpToNext;
  const newStats = { ...char.stats };
  let newPending = char.pendingStatPoints;
  const levelsBefore = char.level;

  while (newXp >= newXpToNext) {
    newXp -= newXpToNext;
    newLevel++;
    newXpToNext = calcXpToNext(newLevel);
    newPending++;
    newStats.health += 0.1;
    newStats.strength += 0.25;
    newStats.speed += 0.1;
  }

  return {
    updatedChar: {
      ...char,
      level: newLevel,
      xp: newXp,
      xpToNext: newXpToNext,
      stats: newStats,
      gold: char.gold + actualGold,
      pendingStatPoints: newPending,
    },
    levelsGained: newLevel - levelsBefore,
    statPointsGained: newPending - char.pendingStatPoints,
    actualGold,
    actualXp,
    goldBonus: actualGold - gold,
    xpBonus: actualXp - xp,
  };
}

// ─── Event Roll ───────────────────────────────────────────────────────────────

const GOLD_XP_SCENES: SceneType[] = ["default", "treasure", "ruins", "night"];
const GATHER_SCENES: SceneType[] = ["forest", "snow", "default"];
const BATTLE_SCENES: SceneType[] = ["combat", "dungeon", "volcanic"];
const MATERIAL_TYPES: GatherType[] = ["Ore", "Wood", "Herb", "Leather", "RubyShard"];

// ─── Maps System ─────────────────────────────────────────────────────────────

export type MapId =
  | "m1" | "m2" | "m3" | "m4" | "m5" | "m6" | "m7" | "m8";

export interface GameMap {
  id: MapId;
  name: string;
  theme: string;
  cost: number;
  eventWeights: Record<EventType, number>;
  gatherWeights: Record<GatherType, number>;
  npcNames: Record<RarityName, string>;
  scenes: { goldXp: SceneType[]; gather: SceneType[]; battle: SceneType[] };
}

export const MAPS: Record<MapId, GameMap> = {
  m1: {
    id: "m1", name: "Verdant Summit", theme: "Mountain forests", cost: 0,
    eventWeights: { gold_xp: 60, gather: 25, battle: 10, item_chest: 5, system: 0 },
    gatherWeights: { Ore: 25, Wood: 25, Herb: 25, Leather: 25, RubyShard: 0 },
    npcNames: {
      Common: "Moss Rat",
      Uncommon: "Bark Golem",
      Rare: "Viper Stalker",
      Epic: "Emerald Knight",
      Elite: "Ironwood Colossus",
      Legendary: "Verdant Leviathan",
      Superior: "Forest Sovereign",
      Cosmic: "Sylvan World-Tree Avatar",
    },
    scenes: { goldXp: ["default", "treasure", "ruins"], gather: ["forest", "snow"], battle: ["combat", "dungeon"] },
  },
  m2: {
    id: "m2", name: "Iron Peak", theme: "Mountain top mining", cost: 10000,
    eventWeights: { gold_xp: 65, gather: 20, battle: 5, item_chest: 10, system: 0 },
    gatherWeights: { Ore: 70, Wood: 0, Herb: 0, Leather: 30, RubyShard: 0 },
    npcNames: {
      Common: "Cave Rat",
      Uncommon: "Stone Golem",
      Rare: "Iron Serpent",
      Epic: "Shadow Knight",
      Elite: "Bone Titan",
      Legendary: "Chaos Leviathan",
      Superior: "Abyss Sovereign",
      Cosmic: "Primordial Forge-God",
    },
    scenes: { goldXp: ["default", "treasure"], gather: ["forest", "snow"], battle: ["combat", "dungeon"] },
  },
  m3: {
    id: "m3", name: "Blood Moor", theme: "Swamps", cost: 10000,
    eventWeights: { gold_xp: 70, gather: 5, battle: 20, item_chest: 5, system: 0 },
    gatherWeights: { Ore: 25, Wood: 25, Herb: 25, Leather: 25, RubyShard: 0 },
    npcNames: {
      Common: "Swamp Rat",
      Uncommon: "Bog Golem",
      Rare: "Venom Snake",
      Epic: "Rot Knight",
      Elite: "Slime Titan",
      Legendary: "Miasma Leviathan",
      Superior: "Plague Sovereign",
      Cosmic: "Rotmire Deathlord",
    },
    scenes: { goldXp: ["default", "ruins"], gather: ["forest", "snow"], battle: ["combat", "volcanic"] },
  },
  m4: {
    id: "m4", name: "Whispering Isle", theme: "Island", cost: 10000,
    eventWeights: { gold_xp: 60, gather: 20, battle: 5, item_chest: 5, system: 0 },
    gatherWeights: { Ore: 15, Wood: 15, Herb: 60, Leather: 10, RubyShard: 0 },
    npcNames: {
      Common: "Beach Crab",
      Uncommon: "Coral Golem",
      Rare: "Reef Serpent",
      Epic: "Tide Knight",
      Elite: "Coral Titan",
      Legendary: "Tidal Leviathan",
      Superior: "Ocean Sovereign",
      Cosmic: "Abyssal Tide-God",
    },
    scenes: { goldXp: ["default", "treasure"], gather: ["forest", "snow"], battle: ["combat", "dungeon"] },
  },
  m5: {
    id: "m5", name: "Scorched Dunes", theme: "Desert", cost: 10000,
    eventWeights: { gold_xp: 60, gather: 15, battle: 10, item_chest: 15, system: 0 },
    gatherWeights: { Ore: 0, Wood: 50, Herb: 0, Leather: 50, RubyShard: 0 },
    npcNames: {
      Common: "Dune Rat",
      Uncommon: "Sand Golem",
      Rare: "Dune Serpent",
      Epic: "Sun Knight",
      Elite: "Sand Titan",
      Legendary: "Mirage Leviathan",
      Superior: "Desert Sovereign",
      Cosmic: "Sunscorched Djinn-Lord",
    },
    scenes: { goldXp: ["default", "treasure", "ruins"], gather: ["forest", "snow"], battle: ["combat", "volcanic"] },
  },
  m6: {
    id: "m6", name: "Crimson Ruins", theme: "Ruins castle / ancient", cost: 10000,
    eventWeights: { gold_xp: 65, gather: 20, battle: 10, item_chest: 0, system: 0 },
    gatherWeights: { Ore: 0, Wood: 60, Herb: 40, Leather: 0, RubyShard: 0 },
    npcNames: {
      Common: "Ruin Rat",
      Uncommon: "Rubble Golem",
      Rare: "Crypt Serpent",
      Epic: "Wraith Knight",
      Elite: "Gargoyle Titan",
      Legendary: "Ruinous Leviathan",
      Superior: "Castle Sovereign",
      Cosmic: "Crimson Ancient-King",
    },
    scenes: { goldXp: ["ruins", "night"], gather: ["forest", "snow"], battle: ["combat", "dungeon"] },
  },
  m7: {
    id: "m7", name: "Aether City", theme: "Ancient city", cost: 10000,
    eventWeights: { gold_xp: 70, gather: 5, battle: 5, item_chest: 20, system: 0 },
    gatherWeights: { Ore: 100, Wood: 0, Herb: 0, Leather: 0, RubyShard: 0 },
    npcNames: {
      Common: "Street Rat",
      Uncommon: "Statue Golem",
      Rare: "Rooftop Serpent",
      Epic: "Arcane Knight",
      Elite: "Aether Titan",
      Legendary: "Skybound Leviathan",
      Superior: "City Sovereign",
      Cosmic: "Aetherborn Archon",
    },
    scenes: { goldXp: ["default", "treasure", "ruins"], gather: ["forest", "snow"], battle: ["combat", "dungeon"] },
  },
  m8: {
    id: "m8", name: "Golden Fields", theme: "Fields", cost: 10000,
    eventWeights: { gold_xp: 60, gather: 5, battle: 15, item_chest: 10, system: 0 },
    gatherWeights: { Ore: 15, Wood: 10, Herb: 15, Leather: 60, RubyShard: 0 },
    npcNames: {
      Common: "Field Mouse",
      Uncommon: "Hay Golem",
      Rare: "Wheat Serpent",
      Epic: "Harvest Knight",
      Elite: "Scarecrow Titan",
      Legendary: "Golden Leviathan",
      Superior: "Harvest Sovereign",
      Cosmic: "Golden Reaper-God",
    },
    scenes: { goldXp: ["default", "treasure"], gather: ["forest", "snow"], battle: ["combat", "volcanic"] },
  },
};

function rollEventType(weights: Record<EventType, number>): EventType {
  const r = Math.random() * 100;
  let cum = 0;
  const entries: [EventType, number][] = [
    ["gold_xp", weights.gold_xp],
    ["gather", weights.gather],
    ["battle", weights.battle],
    ["item_chest", weights.item_chest],
  ];
  for (const [type, w] of entries) {
    cum += w;
    if (r < cum) return type;
  }
  return "gold_xp";
}

function rollGatherMaterial(weights: Record<GatherType, number>): GatherType {
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  const r = Math.random() * total;
  let cum = 0;
  for (const type of MATERIAL_TYPES) {
    cum += weights[type];
    if (r < cum) return type;
  }
  return "Ore";
}

function buildNpcBattleForMap(xpToNextVal: number, playerLevel: number, map: GameMap): NpcBattleStats {
  const rarity = rollRarity();
  const version = rollVersion();
  const idx = RARITIES.indexOf(rarity);
  const level = Math.max(1, playerLevel + 1);

  const baseMultiplier = 0.7 + idx * 0.1;
  const tierMultiplier = [1.0, 1.1, 1.2, 1.35][version];
  const totalPool = Math.max(3, baseMultiplier * tierMultiplier * level);

  const minHP  = 5;
  const minStr = 5;
  const minSpd = 2;
  const [randHP, randStr, randSpd] = randomSplit3(totalPool);

  const hpStat = Math.floor(minHP + randHP);
  const atk   = Math.floor(minStr + randStr);
  const spd   = Math.floor(minSpd + randSpd);
  const def   = 0;

  const maxHp = hpStat * 5;

  const vm = version === 3 ? 2 : version === 2 ? 1.5 : version === 1 ? 1.2 : 1;
  const name = map.npcNames[rarity];
  const goldReward = Math.floor((NPC_GOLD_BASE[idx] + Math.random() * NPC_GOLD_RANGE[idx]) * vm * Math.max(1, level * 0.1));
  const xpPct = NPC_XP_PCT[idx] * (0.8 + Math.random() * 0.4) * vm;
  const xpReward = Math.max(1, Math.floor((xpToNextVal * xpPct) / 100));

  return { mapId: map.id, rarity, version, name, hp: maxHp, maxHp, atk, def, spd, goldReward, xpReward };
}

export function rollEvent(char: Character, mapId?: MapId): EventRoll {
  const map = mapId && MAPS[mapId] ? MAPS[mapId] : MAPS.m1;
  const type = rollEventType(map.eventWeights);

  const id = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const ts = Date.now();
  const levelsBefore = char.level;

  if (type === "gold_xp") {
    let gold = 0, xp = 0;
    if (Math.random() < 0.6) {
      const minG = Math.floor(Math.random() * 100);
      const lvlG = Math.floor(char.level * 0.25 + Math.random() * Math.max(0, char.level * 0.25));
      gold = Math.max(minG, lvlG);
    }
    if (Math.random() < 0.6) {
      const pct = 3.5 + Math.random() * 2.5;
      xp = Math.max(1, Math.floor((char.xpToNext * pct) / 100));
    }
    const scenes = map.scenes.goldXp;
    const scene = scenes[Math.floor(Math.random() * scenes.length)];
    return {
      id, type, timestamp: ts, sceneType: scene,
      goldGained: gold, xpGained: xp,
      levelsBefore, levelsAfter: levelsBefore, statPointsGained: 0,
      material: null, gatherAttempts: 0, npc: null, chest: null, itemDrop: null,
    };
  }

  if (type === "gather") {
    const gatherType = rollGatherMaterial(map.gatherWeights);
    // 7% chance for Ruby Shard event during Ore gathering (only ore, map-independent)
    const isRubyEvent = gatherType === "Ore" && Math.random() < 0.07;
    const mat: Material = isRubyEvent
      ? { type: "RubyShard", rarity: "Epic", version: 0 }
      : {
          type: gatherType,
          rarity: rollRarity(),
          version: rollVersion(),
        };
    const attempts = 1 + Math.floor(Math.random() * 3);
    const scenes = map.scenes.gather;
    const scene = scenes[Math.floor(Math.random() * scenes.length)];
    return {
      id, type, timestamp: ts, sceneType: scene,
      goldGained: 0, xpGained: 0,
      levelsBefore, levelsAfter: levelsBefore, statPointsGained: 0,
      material: mat, gatherAttempts: attempts, npc: null, chest: null, itemDrop: null,
    };
  }

  if (type === "item_chest") {
    const chest = rollExplorationChest(rollRarity(), rollVersion());
    const scenes = map.scenes.goldXp;
    const scene = scenes[Math.floor(Math.random() * scenes.length)];
    return {
      id, type, timestamp: ts, sceneType: scene,
      goldGained: 0, xpGained: 0,
      levelsBefore, levelsAfter: levelsBefore, statPointsGained: 0,
      material: null, gatherAttempts: 0, npc: null, chest, itemDrop: null,
    };
  }

  // battle
  const npc = buildNpcBattleForMap(char.xpToNext, char.level, map);
  const scenes = map.scenes.battle;
  const scene = scenes[Math.floor(Math.random() * scenes.length)];
  return {
    id, type, timestamp: ts, sceneType: scene,
    goldGained: 0, xpGained: 0,
    levelsBefore, levelsAfter: levelsBefore, statPointsGained: 0,
    material: null, gatherAttempts: 0, npc, chest: null, itemDrop: null,
  };
}

// ─── Default State ────────────────────────────────────────────────────────────

const defaultCharacter: Character = {
  level: 0,
  xp: 0,
  xpToNext: 987,
  stats: { strength: 5, health: 1, defence: 1, speed: 5 },
  gold: 0,
  pendingStatPoints: 0,
  materials: [],
  equippedItems: {},
  itemBag: [],
  chestBag: [],
  potionBag: [],
  activeBuffs: [],
  equippedTools: {},
  toolBag: [],
  craftingSkill: { level: 1, xp: 0 },
  salvagingSkill: { level: 1, xp: 0 },
  craftingEnergy: CRAFTING_MAX_ENERGY,
  energyLastRegen: 0,
  craftingJobs: [],
  pendingCraftBatches: [],
  rubies: 0,
  energyLimitExtender: 0,
  sweepCharges: SWEEP_MAX_CHARGES,
  sweepChargesLastRegen: 0,
  inDungeon: false,
  lastMapBeforeEntry: "m1" as MapId,
  dungeonLevel: 0,
  dungeonExploreCount: 0,
  dungeonCurrentHp: 0,
  dungeonGold: 0,
  dungeonMaterials: [],
  dungeonItemBag: [],
  dungeonChestBag: [],
  dungeonPotionBag: [],
  dungeonToolBag: [],
  bestDungeonDepth: 0,
  codex: createDefaultCodexState(),
};

const defaultGameState: GameState = {
  character: defaultCharacter,
  currentScene: "default",
  currentMap: "m1",
  eventLog: [],
  totalEvents: 0,
  enemiesDefeated: 0,
};

// ─── Context ─────────────────────────────────────────────────────────────────

const STORAGE_KEY = "@mountain_game_v3";

interface GameContextType {
  gameState: GameState;
  setScene: (scene: SceneType) => void;
  setCurrentMap: (mapId: MapId) => { ok: boolean; reason?: string };
  applyGoldXp: (gold: number, xp: number) => ApplyResult;
  addMaterials: (mats: Material[]) => void;
  addMaterialCount: (material: Material, count: number) => void;
  removeMaterial: (key: string, count: number) => void;
  allocateStat: (stat: keyof CharacterStats) => void;
  addLogEntry: (entry: LogEntry) => void;
  incrementEvents: () => void;
  loadState: (state: Partial<GameState>) => void;
  resetGameState: () => void;
  equipItem: (item: GameItem) => void;
  unequipItem: (slot: ItemSlot) => void;
  addItemToBag: (item: GameItem) => void;
  removeItemFromBag: (id: string) => void;
  addChestToBag: (chest: ItemChest) => void;
  removeChestFromBag: (id: string) => void;
  addPotionToBag: (potion: Potion) => void;
  removePotionFromBag: (id: string) => void;
  consumePotion: (potion: Potion) => void;
  getActiveBuffMultiplier: (type: "Gold" | "XP" | "Exploration") => number;
  addToolToBag: (tool: GatheringTool) => void;
  removeToolFromBag: (id: string) => void;
  equipGatheringTool: (tool: GatheringTool) => void;
  unequipGatheringTool: (type: ToolType) => void;
  craftItem: (rarity: RarityName, tier: VersionNum) => CraftResult | null;
  salvageItem: (itemId: string, directItem?: GameItem) => SalvageResult | null;
  upgradeEquipped: (stoneKey: string, count: number) => number;
  salvageItems: (itemIds: Iterable<string>) => { item: GameItem; result: SalvageResult; xp: number }[];
  sellItemToNpc: (itemId: string, directItem?: GameItem) => number | null;
  sellItemsToNpc: (itemIds: Iterable<string>) => { item: GameItem; gold: number }[];
  startCraftingJob: (rarity: RarityName, tier: VersionNum, allocation: Record<string, number>, quantity?: number) => { ok: boolean; reason?: string };
  collectCraftBatch: (batchId: string) => CraftResult[];
  regenCraftingEnergy: () => void;
  checkCraftingJobs: () => void;
  useSweepCharge: () => boolean;
  incrementEnemiesDefeated: () => void;
  recordNpcVictory: (npc: Pick<NpcBattleStats, "mapId" | "name" | "rarity" | "version">, dungeonLevel?: number) => void;
  purchaseEnergyWithRubies: () => boolean;
  purchaseEnergyLimitExtender: () => boolean;
  convertRubyShards: () => { success: boolean; rubiesGained: number; shardsConsumed: number };
  // ── Infinite Dungeon ──
  enterDungeon: () => { ok: boolean; reason?: string };
  exitDungeon: (died: boolean, pre?: { goldKept: number; survivingMaterials: MaterialEntry[]; survivingItems: GameItem[]; survivingChests: ItemChest[]; survivingPotions: Potion[]; survivingTools: GatheringTool[] }) => void;
  setDungeonHp: (hp: number) => void;
  addDungeonGold: (amount: number) => void;
  applyDungeonXp: (xp: number) => { actualXp: number; xpBonus: number };
  addDungeonMaterial: (material: Material, count: number) => void;
  addDungeonItem: (item: GameItem) => void;
  addDungeonChest: (chest: ItemChest) => void;
  addDungeonPotion: (potion: Potion) => void;
  addDungeonTool: (tool: GatheringTool) => void;
  consumeDungeonPotion: (potion: Potion) => void;
  incrementDungeonExplore: () => { leveledUp: boolean; newLevel: number };
  setDungeonHpAndRegen: (hp: number) => { leveledUp: boolean; newLevel: number };
  /** Synchronous HP read — bypasses React batching by reading stateRef directly. */
  getDungeonHp: () => number;
}

const GameContext = createContext<GameContextType | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [gameState, setGameState] = useState<GameState>(defaultGameState);
  const stateRef = useRef(gameState);
  const didLoadRef = useRef(false);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      didLoadRef.current = true;
      if (!raw) return;
      try {
        const saved = JSON.parse(raw) as GameState;
        const char: Character = {
          ...defaultCharacter,
          ...saved.character,
          stats: { ...defaultCharacter.stats, ...saved.character?.stats },
          materials: saved.character?.materials ?? [],
          equippedItems: saved.character?.equippedItems ?? {},
          itemBag: saved.character?.itemBag ?? [],
          chestBag: saved.character?.chestBag ?? [],
          potionBag: saved.character?.potionBag ?? [],
          activeBuffs: saved.character?.activeBuffs ?? [],
          equippedTools: saved.character?.equippedTools ?? {},
          toolBag: saved.character?.toolBag ?? [],
          craftingSkill: saved.character?.craftingSkill ?? { level: 1, xp: 0 },
          salvagingSkill: saved.character?.salvagingSkill ?? { level: 1, xp: 0 },
          craftingEnergy: saved.character?.craftingEnergy ?? CRAFTING_MAX_ENERGY,
          energyLastRegen: saved.character?.energyLastRegen ?? 0,
          craftingJobs: saved.character?.craftingJobs ?? [],
          pendingCraftBatches: saved.character?.pendingCraftBatches ?? [],
          rubies: saved.character?.rubies ?? 0,
          energyLimitExtender: saved.character?.energyLimitExtender ?? 0,
          sweepCharges: saved.character?.sweepCharges ?? SWEEP_MAX_CHARGES,
          sweepChargesLastRegen: saved.character?.sweepChargesLastRegen ?? 0,
          inDungeon: saved.character?.inDungeon ?? false,
          lastMapBeforeEntry: saved.character?.lastMapBeforeEntry ?? "m1",
          dungeonLevel: saved.character?.dungeonLevel ?? 0,
          dungeonExploreCount: saved.character?.dungeonExploreCount ?? 0,
          dungeonCurrentHp: saved.character?.dungeonCurrentHp ?? 0,
          dungeonGold: saved.character?.dungeonGold ?? 0,
          dungeonMaterials: saved.character?.dungeonMaterials ?? [],
          dungeonItemBag: saved.character?.dungeonItemBag ?? [],
          dungeonChestBag: saved.character?.dungeonChestBag ?? [],
          dungeonPotionBag: saved.character?.dungeonPotionBag ?? [],
          dungeonToolBag: saved.character?.dungeonToolBag ?? [],
          codex: normalizeCodexState(saved.character?.codex),
        };
        const hydratedCodex = hydrateCodexFromCharacter(char, char.codex);
        char.codex = {
          ...hydratedCodex,
          visitedMaps: Array.from(new Set([
            ...hydratedCodex.visitedMaps,
            saved.currentMap ?? "m1",
          ])),
        };
        // Apply offline energy regen
        const now = Date.now();
        // Sweep charges offline regen
        if (char.sweepCharges < SWEEP_MAX_CHARGES && char.sweepChargesLastRegen > 0) {
          const steps = Math.floor((now - char.sweepChargesLastRegen) / SWEEP_REGEN_MS);
          if (steps > 0) {
            char.sweepCharges = Math.min(SWEEP_MAX_CHARGES, char.sweepCharges + steps);
            char.sweepChargesLastRegen = char.sweepChargesLastRegen + steps * SWEEP_REGEN_MS;
          }
        }
        if (char.sweepChargesLastRegen === 0) char.sweepChargesLastRegen = now;
        const maxEnergy = CRAFTING_MAX_ENERGY + char.energyLimitExtender;
        if (char.craftingEnergy < maxEnergy && char.energyLastRegen > 0) {
          const steps = Math.floor((now - char.energyLastRegen) / CRAFTING_ENERGY_REGEN_MS);
          if (steps > 0) {
            char.craftingEnergy = Math.min(maxEnergy, char.craftingEnergy + steps);
            char.energyLastRegen = char.energyLastRegen + steps * CRAFTING_ENERGY_REGEN_MS;
          }
        }
        if (char.energyLastRegen === 0) char.energyLastRegen = now;
        // Move completed jobs to pending
        const doneJobs = char.craftingJobs.filter(j => j.completesAt <= now);
        char.craftingJobs = char.craftingJobs.filter(j => j.completesAt > now);
        char.pendingCraftBatches = [
          ...char.pendingCraftBatches,
          ...doneJobs.map(j => ({ id: j.id, rarity: j.rarity, tier: j.tier, count: j.count })),
        ];
        setGameState({ ...defaultGameState, ...saved, character: char });
      } catch {
        // Corrupt data — still mark as loaded so saves proceed
      }
    });
  }, []);

  useEffect(() => {
    if (!didLoadRef.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
  }, [gameState]);

  const setScene = useCallback((scene: SceneType) => {
    setGameState((prev) => ({ ...prev, currentScene: scene }));
  }, []);

  const setCurrentMap = useCallback((mapId: MapId): { ok: boolean; reason?: string } => {
    const map = MAPS[mapId];
    if (!map) return { ok: false, reason: "Map not found" };
    const char = stateRef.current.character;
    if (char.gold < map.cost) return { ok: false, reason: `Need ${map.cost.toLocaleString()} gold` };
    setGameState((prev) => {
      const next = {
        ...prev,
        currentMap: mapId,
        character: {
          ...prev.character,
          gold: prev.character.gold - map.cost,
          codex: {
            ...normalizeCodexState(prev.character.codex),
            visitedMaps: Array.from(new Set([
              ...normalizeCodexState(prev.character.codex).visitedMaps,
              mapId,
            ])),
          },
        },
      };
      stateRef.current = next;
      return next;
    });
    return { ok: true };
  }, []);

  const applyGoldXp = useCallback((gold: number, xp: number): ApplyResult => {
    const result = applyXpGold(stateRef.current.character, xp, gold);
    setGameState((prev) => {
      const next = { ...prev, character: result.updatedChar };
      stateRef.current = next;
      return next;
    });
    return result;
  }, []);

  const addMaterials = useCallback((mats: Material[]) => {
    setGameState((prev) => {
      let materials = prev.character.materials;
      let codex = normalizeCodexState(prev.character.codex);
      for (const m of mats) {
        materials = addMaterialToList(materials, m);
        codex = addCodexDiscovery(codex, "materials", materialKey(m));
      }
      const next = { ...prev, character: { ...prev.character, materials, codex } };
      stateRef.current = next;
      return next;
    });
  }, []);

  const addMaterialCount = useCallback((material: Material, count: number) => {
    if (count <= 0) return;
    setGameState((prev) => {
      const key = materialKey(material);
      const materials = [...prev.character.materials];
      const idx = materials.findIndex((e) => e.key === key);
      if (idx >= 0) {
        materials[idx] = { ...materials[idx], count: materials[idx].count + count };
      } else {
        materials.push({ key, material, count });
      }
      const codex = addCodexDiscovery(normalizeCodexState(prev.character.codex), "materials", key);
      const next = { ...prev, character: { ...prev.character, materials, codex } };
      stateRef.current = next;
      return next;
    });
  }, []);

  const removeMaterial = useCallback((key: string, count: number) => {
    setGameState((prev) => {
      const materials = prev.character.materials
        .map((e) => e.key === key ? { ...e, count: e.count - count } : e)
        .filter((e) => e.count > 0);
      const next = { ...prev, character: { ...prev.character, materials } };
      stateRef.current = next;
      return next;
    });
  }, []);

  const allocateStat = useCallback((stat: keyof CharacterStats) => {
    setGameState((prev) => {
      if (prev.character.pendingStatPoints <= 0) return prev;
      const newStats = { ...prev.character.stats };
      newStats[stat] += 1;
      return {
        ...prev,
        character: { ...prev.character, stats: newStats, pendingStatPoints: prev.character.pendingStatPoints - 1 },
      };
    });
  }, []);

  const equipItem = useCallback((item: GameItem) => {
    setGameState((prev) => {
      const oldEquipped = prev.character.equippedItems[item.slot];
      const newEquipped = { ...prev.character.equippedItems, [item.slot]: item };
      // If something was already in the slot, move it to bag
      let newBag = prev.character.itemBag.filter((i) => i.id !== item.id);
      if (oldEquipped) newBag = [...newBag, oldEquipped];
      return { ...prev, character: { ...prev.character, equippedItems: newEquipped, itemBag: newBag } };
    });
  }, []);

  const unequipItem = useCallback((slot: ItemSlot) => {
    setGameState((prev) => {
      const item = prev.character.equippedItems[slot];
      if (!item) return prev;
      const newEquipped = { ...prev.character.equippedItems };
      delete newEquipped[slot];
      return {
        ...prev,
        character: { ...prev.character, equippedItems: newEquipped, itemBag: [...prev.character.itemBag, item] },
      };
    });
  }, []);

  const addItemToBag = useCallback((item: GameItem) => {
    setGameState((prev) => {
      const codex = addCodexDiscovery(
        normalizeCodexState(prev.character.codex),
        "equipment",
        `${item.slot}|${item.rarity}|${item.tier}|${item.quality}`,
      );
      const next = {
        ...prev,
        character: { ...prev.character, itemBag: [...prev.character.itemBag, item], codex },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const removeItemFromBag = useCallback((id: string) => {
    setGameState((prev) => ({
      ...prev,
      character: { ...prev.character, itemBag: prev.character.itemBag.filter((i) => i.id !== id) },
    }));
  }, []);

  const addChestToBag = useCallback((chest: ItemChest) => {
    setGameState((prev) => {
      const codex = addCodexDiscovery(
        normalizeCodexState(prev.character.codex),
        "chests",
        `${chest.rarity}|${chest.tier}`,
      );
      const next = {
        ...prev,
        character: { ...prev.character, chestBag: [...prev.character.chestBag, chest], codex },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const removeChestFromBag = useCallback((id: string) => {
    setGameState((prev) => ({
      ...prev,
      character: { ...prev.character, chestBag: prev.character.chestBag.filter((c) => c.id !== id) },
    }));
  }, []);

  const addPotionToBag = useCallback((potion: Potion) => {
    setGameState((prev) => ({
      ...prev,
      character: { ...prev.character, potionBag: [...prev.character.potionBag, potion] },
    }));
  }, []);

  const removePotionFromBag = useCallback((id: string) => {
    setGameState((prev) => ({
      ...prev,
      character: { ...prev.character, potionBag: prev.character.potionBag.filter((p) => p.id !== id) },
    }));
  }, []);

  const addToolToBag = useCallback((tool: GatheringTool) => {
    setGameState((prev) => {
      const codex = addCodexDiscovery(
        normalizeCodexState(prev.character.codex),
        "tools",
        `${tool.type}|${tool.rarity}`,
      );
      const next = {
        ...prev,
        character: { ...prev.character, toolBag: [...prev.character.toolBag, tool], codex },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const removeToolFromBag = useCallback((id: string) => {
    setGameState((prev) => ({
      ...prev,
      character: { ...prev.character, toolBag: prev.character.toolBag.filter((t) => t.id !== id) },
    }));
  }, []);

  const equipGatheringTool = useCallback((tool: GatheringTool) => {
    setGameState((prev) => {
      if (prev.character.inDungeon) return prev;
      const oldEquipped = prev.character.equippedTools[tool.type];
      const newEquipped = { ...prev.character.equippedTools, [tool.type]: tool };
      let newBag = prev.character.toolBag.filter((t) => t.id !== tool.id);
      if (oldEquipped) newBag = [...newBag, oldEquipped];
      return { ...prev, character: { ...prev.character, equippedTools: newEquipped, toolBag: newBag } };
    });
  }, []);

  const craftItem = useCallback((rarity: RarityName, tier: VersionNum): CraftResult | null => {
    const char = stateRef.current.character;
    const needed = CRAFTING_MATERIALS_NEEDED[rarity];
    const available = char.materials
      .filter((e) => e.material.rarity === rarity && e.material.version === tier)
      .reduce((sum, e) => sum + e.count, 0);
    if (available < needed) return null;

    const result = rollCraftResult(rarity as any, tier as any, char.craftingSkill.level);
    const xpGained = CRAFTING_XP_REWARDS[rarity];

    setGameState((prev) => {
      let remaining = needed;
      const materials = prev.character.materials
        .map((e) => {
          if (e.material.rarity !== rarity || e.material.version !== tier || remaining <= 0) return e;
          const consume = Math.min(e.count, remaining);
          remaining -= consume;
          return { ...e, count: e.count - consume };
        })
        .filter((e) => e.count > 0);

      const newSkill = applyXpToCraftingSkill(prev.character.craftingSkill, xpGained);
      let c = { ...prev.character, materials, craftingSkill: newSkill };
      let codex = normalizeCodexState(c.codex);
      if (result.kind === "equipment" && result.item)   c = { ...c, itemBag: [...c.itemBag, result.item] };
      if (result.kind === "potion"    && result.potion) c = { ...c, potionBag: [...c.potionBag, result.potion] };
      if (result.kind === "energyStone" && result.potion) c = { ...c, potionBag: [...c.potionBag, result.potion] };
      if (result.kind === "tool"      && result.tool)   c = { ...c, toolBag: [...c.toolBag, result.tool] };
      if (result.kind === "equipment" && result.item) {
        codex = addCodexDiscovery(codex, "equipment", `${result.item.slot}|${result.item.rarity}|${result.item.tier}|${result.item.quality}`);
      }
      if (result.kind === "tool" && result.tool) {
        codex = addCodexDiscovery(codex, "tools", `${result.tool.type}|${result.tool.rarity}`);
      }
      c = { ...c, codex };
      return { ...prev, character: c };
    });

    return result;
  }, []);

  const salvageItem = useCallback((itemId: string, directItem?: GameItem): SalvageResult | null => {
    const char = stateRef.current.character;
    const item = directItem ?? char.itemBag.find((i) => i.id === itemId);
    if (!item || item.noSalvage) return null;

    const result = rollSalvageYield(item.rarity as any, item.tier as any, char.salvagingSkill.level, item);
    const xpGained = SALVAGE_XP_REWARDS[item.rarity as keyof typeof SALVAGE_XP_REWARDS] ?? 5;

    setGameState((prev) => {
      const itemBag = prev.character.itemBag.filter((i) => i.id !== itemId);
      const newSkill = applySalvagingXp(prev.character.salvagingSkill, xpGained);

      // Merge salvaged materials into existing stack
      let materials = [...prev.character.materials];
      for (const mat of result.materials) {
        const existing = materials.findIndex(
          (e) => e.material.type === mat.type && e.material.rarity === mat.rarity && e.material.version === mat.tier,
        );
        if (existing >= 0) {
          materials = materials.map((e, i) => i === existing ? { ...e, count: e.count + mat.count } : e);
        } else {
          const key = `${mat.type}-${mat.rarity}-${mat.tier}`;
          materials = [...materials, { key, material: { type: mat.type, rarity: mat.rarity, version: mat.tier }, count: mat.count }];
        }
      }

      let codex = normalizeCodexState(prev.character.codex);
      for (const mat of result.materials) {
        codex = addCodexDiscovery(codex, "materials", `${mat.type}|${mat.rarity}|${mat.tier}`);
      }
      return { ...prev, character: { ...prev.character, itemBag, materials, salvagingSkill: newSkill, codex } };
    });

    return result;
  }, []);

  const salvageItems = useCallback((itemIds: Iterable<string>) => {
    const selectedIds = new Set(itemIds);
    if (selectedIds.size === 0) return [];

    const char = stateRef.current.character;
    const salvaged = char.itemBag
      .filter((item) => selectedIds.has(item.id) && !item.noSalvage)
      .map((item) => {
        const result = rollSalvageYield(item.rarity as any, item.tier as any, char.salvagingSkill.level, item);
        const xp = SALVAGE_XP_REWARDS[item.rarity as keyof typeof SALVAGE_XP_REWARDS] ?? 5;
        return { item, result, xp };
      });
    if (salvaged.length === 0) return [];

    setGameState((prev) => {
      const removedIds = new Set(salvaged.map(({ item }) => item.id));
      const itemBag = prev.character.itemBag.filter((item) => !removedIds.has(item.id));
      const materials = [...prev.character.materials];
      const materialIndexes = new Map<string, number>();
      materials.forEach((entry, index) => {
        materialIndexes.set(`${entry.material.type}:${entry.material.rarity}:${entry.material.version}`, index);
      });

      let salvagingSkill = prev.character.salvagingSkill;
      let codex = normalizeCodexState(prev.character.codex);
      for (const { result, xp } of salvaged) {
        salvagingSkill = applySalvagingXp(salvagingSkill, xp);
        for (const mat of result.materials) {
          const key = `${mat.type}:${mat.rarity}:${mat.tier}`;
          const existingIndex = materialIndexes.get(key);
          if (existingIndex !== undefined) {
            const existing = materials[existingIndex];
            materials[existingIndex] = { ...existing, count: existing.count + mat.count };
          } else {
            materialIndexes.set(key, materials.length);
            materials.push({
              key: `${mat.type}-${mat.rarity}-${mat.tier}`,
              material: { type: mat.type, rarity: mat.rarity, version: mat.tier },
              count: mat.count,
            });
          }
          codex = addCodexDiscovery(codex, "materials", key);
        }
      }

      return {
        ...prev,
        character: { ...prev.character, itemBag, materials, salvagingSkill, codex },
      };
    });

    return salvaged;
  }, []);

  /** Spend up to `count` stones on the item equipped in the stone's slot. */
  const upgradeEquipped = useCallback((stoneKey: string, count: number): number => {
    const char = stateRef.current.character;
    const entry = char.materials.find((e) => e.key === stoneKey);
    if (!entry) return 0;
    const type = entry.material.type as StoneType;
    const slot = stoneSlot(type);
    let item = char.equippedItems[slot];
    if (!item) return 0;
    const stone = { slot, rarity: entry.material.rarity, tier: entry.material.version };
    const use = Math.min(count, entry.count);
    for (let i = 0; i < use; i++) {
      const next = applyUpgradeStone(item, stone);
      if (!next) return 0;
      item = next;
    }
    const materials = char.materials
      .map((e) => (e.key === stoneKey ? { ...e, count: e.count - use } : e))
      .filter((e) => e.count > 0);
    const next = {
      ...stateRef.current,
      character: { ...char, materials, equippedItems: { ...char.equippedItems, [slot]: item } },
    };
    stateRef.current = next;
    setGameState(next);
    return use;
  }, []);

  const regenCraftingEnergy = useCallback(() => {
    const now = Date.now();
    setGameState((prev) => {
      const char = prev.character;
      const maxEnergy = CRAFTING_MAX_ENERGY + char.energyLimitExtender;
      const lastRegen = char.energyLastRegen > 0 ? char.energyLastRegen : now;
      const steps = Math.floor((now - lastRegen) / CRAFTING_ENERGY_REGEN_MS);
      if (steps <= 0) return prev;
      const newEnergy = Math.min(maxEnergy, char.craftingEnergy + steps);
      const newLastRegen = lastRegen + steps * CRAFTING_ENERGY_REGEN_MS;
      const next = { ...prev, character: { ...char, craftingEnergy: newEnergy, energyLastRegen: newLastRegen } };
      stateRef.current = next;
      return next;
    });
  }, []);

  const checkCraftingJobs = useCallback(() => {
    const now = Date.now();
    setGameState((prev) => {
      const char = prev.character;
      const done = char.craftingJobs.filter(j => j.completesAt <= now);
      if (done.length === 0) return prev;
      const remaining = char.craftingJobs.filter(j => j.completesAt > now);
      const newBatches: PendingCraftBatch[] = done.map(j => ({
        id: j.id, rarity: j.rarity, tier: j.tier, count: j.count,
      }));
      const next = {
        ...prev,
        character: {
          ...char,
          craftingJobs: remaining,
          pendingCraftBatches: [...char.pendingCraftBatches, ...newBatches],
        },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const startCraftingJob = useCallback((rarity: RarityName, tier: VersionNum, allocation: Record<string, number>, quantity = 1): { ok: boolean; reason?: string } => {
    const qty = Math.max(1, Math.min(10, quantity));
    // The button can become enabled on the same render that receives a
    // refreshed character state. Read that render's state here instead of a
    // ref that may not have been synchronized by its effect yet.
    const char = gameState.character;
    if (char.craftingJobs.length >= 1) return { ok: false, reason: "A crafting job is already in progress" };
    if ((char.pendingCraftBatches ?? []).length >= 1) return { ok: false, reason: "Collect your finished crafts before starting a new one" };
    const needed = CRAFTING_MATERIALS_NEEDED[rarity as RarityName];
    if (needed === undefined) return { ok: false, reason: `Unknown rarity: ${rarity}` };
    const totalAllocated = Object.values(allocation).reduce((a, b) => a + b, 0);
    if (totalAllocated !== needed) return { ok: false, reason: `Allocate exactly ${needed} materials (currently ${totalAllocated})` };
    const energyCost = CRAFTING_ENERGY_COST[rarity as RarityName] * qty;
    if (char.craftingEnergy < energyCost) return { ok: false, reason: `Need ${energyCost} energy (have ${char.craftingEnergy})` };
    for (const [matType, count] of Object.entries(allocation)) {
      if (count <= 0) continue;
      const available = char.materials
        .filter(
          e => e.material.rarity === rarity && e.material.version === tier && e.material.type === matType,
        )
        .reduce((sum, e) => sum + e.count, 0);
      if (available < count * qty) return { ok: false, reason: `Not enough ${matType} materials` };
    }
    const now = Date.now();
    const typeLabel = Object.entries(allocation).filter(([, v]) => v > 0).map(([k]) => k).join("+");
    const job: CraftingJob = {
      id: `cj-${now}-${Math.random().toString(36).slice(2, 6)}`,
      rarity: rarity as RarityName, tier: tier as VersionNum,
      materialType: typeLabel, count: qty, energyCost,
      startedAt: now,
      completesAt: now + CRAFTING_DURATION_MS[rarity as RarityName] * qty,
    };
    setGameState((prev) => {
      const remainingByType: Record<string, number> = {};
      for (const [matType, count] of Object.entries(allocation)) {
        if (count > 0) remainingByType[matType] = count * qty;
      }
      const materials = prev.character.materials
        .map(e => {
          const matType = e.material.type;
          const remaining = remainingByType[matType] ?? 0;
          if (
            remaining <= 0 ||
            e.material.rarity !== rarity ||
            e.material.version !== tier
          ) {
            return e;
          }
          const consumed = Math.min(e.count, remaining);
          remainingByType[matType] = remaining - consumed;
          return { ...e, count: e.count - consumed };
        })
        .filter(e => e.count > 0);
      const next = {
        ...prev,
        character: {
          ...prev.character,
          materials,
          craftingEnergy: prev.character.craftingEnergy - energyCost,
          craftingJobs: [...prev.character.craftingJobs, job],
        },
      };
      stateRef.current = next;
      return next;
    });
    return { ok: true };
  }, [gameState]);

  const collectCraftBatch = useCallback((batchId: string): CraftResult[] => {
    const char = stateRef.current.character;
    const batch = char.pendingCraftBatches.find(b => b.id === batchId);
    if (!batch) return [];
    const results: CraftResult[] = [];
    for (let i = 0; i < batch.count; i++) {
      results.push(rollCraftResult(batch.rarity, batch.tier, char.craftingSkill.level));
    }
    const xpGained = getCraftingXpReward(batch.rarity, batch.tier, batch.count);
    setGameState((prev) => {
      const pendingCraftBatches = prev.character.pendingCraftBatches.filter(b => b.id !== batchId);
      const newSkill = applyXpToCraftingSkill(prev.character.craftingSkill, xpGained);
      let c = { ...prev.character, pendingCraftBatches, craftingSkill: newSkill };
      let codex = normalizeCodexState(c.codex);
      for (const r of results) {
        if (r.kind === "equipment" && r.item)   c = { ...c, itemBag:   [...c.itemBag,   r.item]   };
        if (r.kind === "potion"    && r.potion) c = { ...c, potionBag: [...c.potionBag, r.potion] };
        if (r.kind === "energyStone" && r.potion) c = { ...c, potionBag: [...c.potionBag, r.potion] };
        if (r.kind === "tool"      && r.tool)   c = { ...c, toolBag:   [...c.toolBag,   r.tool]   };
        if (r.kind === "equipment" && r.item) {
          codex = addCodexDiscovery(codex, "equipment", `${r.item.slot}|${r.item.rarity}|${r.item.tier}|${r.item.quality}`);
        }
        if (r.kind === "tool" && r.tool) {
          codex = addCodexDiscovery(codex, "tools", `${r.tool.type}|${r.tool.rarity}`);
        }
      }
      const next = { ...prev, character: { ...c, codex } };
      stateRef.current = next;
      return next;
    });
    return results;
  }, []);

  const sellItemToNpc = useCallback((itemId: string, directItem?: GameItem): number | null => {
    const char = stateRef.current.character;
    const item = directItem ?? char.itemBag.find((i) => i.id === itemId);
    if (!item) return null;

    const gold = SALVAGE_NPC_PRICES[item.rarity as keyof typeof SALVAGE_NPC_PRICES] ?? 1000;

    setGameState((prev) => {
      const itemBag = prev.character.itemBag.filter((i) => i.id !== itemId);
      return { ...prev, character: { ...prev.character, itemBag, gold: prev.character.gold + gold } };
    });

    return gold;
  }, []);

  const sellItemsToNpc = useCallback((itemIds: Iterable<string>) => {
    const selectedIds = new Set(itemIds);
    if (selectedIds.size === 0) return [];

    const char = stateRef.current.character;
    const sold = char.itemBag
      .filter((item) => selectedIds.has(item.id))
      .map((item) => ({
        item,
        gold: SALVAGE_NPC_PRICES[item.rarity as keyof typeof SALVAGE_NPC_PRICES] ?? 1000,
      }));
    if (sold.length === 0) return [];

    const removedIds = new Set(sold.map(({ item }) => item.id));
    const totalGold = sold.reduce((sum, entry) => sum + entry.gold, 0);
    setGameState((prev) => {
      const next = {
        ...prev,
        character: {
          ...prev.character,
          itemBag: prev.character.itemBag.filter((item) => !removedIds.has(item.id)),
          gold: prev.character.gold + totalGold,
        },
      };
      stateRef.current = next;
      return next;
    });

    return sold;
  }, []);

  const unequipGatheringTool = useCallback((type: ToolType) => {
    setGameState((prev) => {
      if (prev.character.inDungeon) return prev;
      const tool = prev.character.equippedTools[type];
      if (!tool) return prev;
      const newEquipped = { ...prev.character.equippedTools };
      delete newEquipped[type];
      return {
        ...prev,
        character: { ...prev.character, equippedTools: newEquipped, toolBag: [...prev.character.toolBag, tool] },
      };
    });
  }, []);

  const consumePotion = useCallback((potion: Potion) => {
    const now = Date.now();
    setGameState((prev) => {
      const newPotionBag = prev.character.potionBag.filter((p) => p.id !== potion.id);
      if (potion.type === "Energy") {
        const maxEnergy = CRAFTING_MAX_ENERGY + prev.character.energyLimitExtender;
        const newEnergy = Math.min(maxEnergy, prev.character.craftingEnergy + potion.effectPercent);
        return {
          ...prev,
          character: {
            ...prev.character,
            potionBag: newPotionBag,
            craftingEnergy: newEnergy,
          },
        };
      }
      // Heal potions are consumed directly in battle (handled externally)
      if (potion.type === "Heal") {
        return { ...prev, character: { ...prev.character, potionBag: newPotionBag } };
      }
      const expiresAt = now + potion.durationSeconds * 1000;
      const multiplier = 1 + potion.effectPercent / 100;
      const existing = prev.character.activeBuffs.find((b) => b.type === potion.type);
      let buffs = prev.character.activeBuffs.filter((b) => b.type !== potion.type);
      if (existing && existing.expiresAt > now) {
        buffs = [...buffs, { ...existing, expiresAt: Math.max(existing.expiresAt, expiresAt) }];
      } else {
        buffs = [...buffs, { type: potion.type, multiplier, expiresAt }];
      }
      return {
        ...prev,
        character: {
          ...prev.character,
          potionBag: newPotionBag,
          activeBuffs: buffs,
        },
      };
    });
  }, []);

  const getActiveBuffMultiplier = useCallback((type: "Gold" | "XP" | "Exploration" | "Heal"): number => {
    const now = Date.now();
    const buff = stateRef.current.character.activeBuffs.find((b) => b.type === type && b.expiresAt > now);
    return buff ? buff.multiplier : 1;
  }, []);

  const addLogEntry = useCallback((entry: LogEntry) => {
    setGameState((prev) => ({
      ...prev,
      eventLog: [entry, ...prev.eventLog].slice(0, 40),
    }));
  }, []);

  const incrementEvents = useCallback(() => {
    setGameState((prev) => ({ ...prev, totalEvents: prev.totalEvents + 1 }));
  }, []);

  const incrementEnemiesDefeated = useCallback(() => {
    setGameState((prev) => ({ ...prev, enemiesDefeated: (prev.enemiesDefeated ?? 0) + 1 }));
  }, []);

  const recordNpcVictory = useCallback((
    npc: Pick<NpcBattleStats, "mapId" | "name" | "rarity" | "version">,
    dungeonLevel = 0,
  ) => {
    setGameState((prev) => {
      const codex = normalizeCodexState(prev.character.codex);
      const key = `${npc.mapId}|${npc.name}|${npc.rarity}`;
      const existing = codex.bestiary[key];
      const entry: BestiaryEntry = {
        mapId: npc.mapId,
        name: npc.name,
        rarity: npc.rarity,
        kills: (existing?.kills ?? 0) + 1,
        highestTier: Math.max(existing?.highestTier ?? 0, npc.version),
        highestDungeonLevel: Math.max(existing?.highestDungeonLevel ?? 0, dungeonLevel),
      };
      const next = {
        ...prev,
        character: {
          ...prev.character,
          codex: {
            ...codex,
            bestiary: { ...codex.bestiary, [key]: entry },
          },
        },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const useSweepCharge = useCallback((): boolean => {
    let success = false;
    setGameState((prev) => {
      const char = prev.character;
      // Sweep costs 1 craftingEnergy (shared energy pool)
      if (char.craftingEnergy <= 0) return prev;
      success = true;
      const next = { ...prev, character: { ...char, craftingEnergy: char.craftingEnergy - 1 } };
      stateRef.current = next; // keep stateRef in sync so XP callbacks don't overwrite the deduction
      return next;
    });
    return success;
  }, []);

  const purchaseEnergyWithRubies = useCallback((): boolean => {
    let success = false;
    setGameState((prev) => {
      const char = prev.character;
      const ENERGY_COST = 6;
      const maxEnergy = CRAFTING_MAX_ENERGY + char.energyLimitExtender;
      if (char.rubies < ENERGY_COST) return prev;
      if (char.craftingEnergy >= maxEnergy) return prev;
      success = true;
      const next = {
        ...prev,
        character: {
          ...char,
          rubies: char.rubies - ENERGY_COST,
          craftingEnergy: char.craftingEnergy + 1,
        },
      };
      stateRef.current = next;
      return next;
    });
    return success;
  }, []);

  const purchaseEnergyLimitExtender = useCallback((): boolean => {
    let success = false;
    setGameState((prev) => {
      const char = prev.character;
      const EXTENDER_COST = 8;
      if (char.rubies < EXTENDER_COST) return prev;
      success = true;
      const next = {
        ...prev,
        character: {
          ...char,
          rubies: char.rubies - EXTENDER_COST,
          energyLimitExtender: char.energyLimitExtender + 1,
        },
      };
      stateRef.current = next;
      return next;
    });
    return success;
  }, []);

  const convertRubyShards = useCallback((): { success: boolean; rubiesGained: number; shardsConsumed: number } => {
    const SHARDS_PER_RUBY = 30;
    const char = stateRef.current.character;
    const shardEntry = char.materials.find((e) => e.material.type === "RubyShard");
    const available = shardEntry?.count ?? 0;
    const rubiesGained = Math.floor(available / SHARDS_PER_RUBY);
    if (rubiesGained <= 0) return { success: false, rubiesGained: 0, shardsConsumed: 0 };
    const shardsConsumed = rubiesGained * SHARDS_PER_RUBY;
    setGameState((prev) => {
      const materials = prev.character.materials
        .map((e) => e.material.type === "RubyShard" ? { ...e, count: e.count - shardsConsumed } : e)
        .filter((e) => e.count > 0);
      return {
        ...prev,
        character: {
          ...prev.character,
          materials,
          rubies: prev.character.rubies + rubiesGained,
        },
      };
    });
    return { success: true, rubiesGained, shardsConsumed };
  }, []);

  // ── Infinite Dungeon Actions ──────────────────────────────────────────────

  const enterDungeon = useCallback((): { ok: boolean; reason?: string } => {
    const char = stateRef.current.character;
    if (char.inDungeon) return { ok: false, reason: "Already in dungeon" };
    if (char.level < 200) return { ok: false, reason: "Need level 200 to enter the dungeon" };
    if (char.gold < 50000) return { ok: false, reason: "Need 50,000 gold to enter" };
    const maxHp = Math.max(1, Math.floor(getEffectiveStats(char).health * 10));
    setGameState((prev) => {
      const next = {
        ...prev,
        character: {
          ...prev.character,
          gold: prev.character.gold - 50000,
          inDungeon: true,
          lastMapBeforeEntry: prev.currentMap as MapId,
          dungeonLevel: 0,
          dungeonExploreCount: 0,
          dungeonCurrentHp: maxHp,
          dungeonGold: 0,
          dungeonMaterials: [],
          dungeonItemBag: [],
          dungeonChestBag: [],
          dungeonPotionBag: [],
          dungeonToolBag: [],
        },
      };
      stateRef.current = next;
      return next;
    });
    return { ok: true };
  }, []);

  const exitDungeon = useCallback((died: boolean, pre?: {
    goldKept: number;
    survivingMaterials: MaterialEntry[];
    survivingItems: GameItem[];
    survivingChests: ItemChest[];
    survivingPotions: Potion[];
    survivingTools: GatheringTool[];
  }): void => {
    setGameState((prev) => {
      const char = prev.character;
      let newGold = char.gold;
      let newMaterials = [...char.materials];
      let newItemBag = [...char.itemBag];
      let newChestBag = [...char.chestBag];
      let newPotionBag = [...char.potionBag];
      let newToolBag = [...char.toolBag];

      if (died) {
        if (pre) {
          // Use pre-computed survival results from handleDungeonExit
          newGold += pre.goldKept;
          for (const entry of pre.survivingMaterials) {
            const key = entry.key;
            const idx = newMaterials.findIndex(e => e.key === key);
            if (idx >= 0) {
              newMaterials[idx] = { ...newMaterials[idx], count: newMaterials[idx].count + entry.count };
            } else {
              newMaterials.push({ ...entry });
            }
          }
          newItemBag = [...newItemBag, ...pre.survivingItems];
          newChestBag = [...newChestBag, ...pre.survivingChests];
          newPotionBag = [...newPotionBag, ...pre.survivingPotions];
          newToolBag = [...newToolBag, ...pre.survivingTools];
        } else {
          // Fallback: compute internally (crash-recovery path)
          newGold += Math.floor((char.dungeonGold ?? 0) * 0.5);
          for (const entry of (char.dungeonMaterials ?? [])) {
            const loseBase = Math.floor(entry.count / 2);
            const oddUnit = entry.count % 2;
            const loseExtra = oddUnit > 0 && Math.random() < 0.5 ? 1 : 0;
            const survived = entry.count - loseBase - loseExtra;
            if (survived > 0) {
              const key = entry.key;
              const idx = newMaterials.findIndex(e => e.key === key);
              if (idx >= 0) {
                newMaterials[idx] = { ...newMaterials[idx], count: newMaterials[idx].count + survived };
              } else {
                newMaterials.push({ ...entry, count: survived });
              }
            }
          }
          for (const item of (char.dungeonItemBag ?? [])) {
            if (Math.random() >= 0.5) newItemBag.push(item);
          }
          for (const chest of (char.dungeonChestBag ?? [])) {
            if (Math.random() >= 0.5) newChestBag.push(chest);
          }
          for (const potion of (char.dungeonPotionBag ?? [])) {
            if (Math.random() >= 0.5) newPotionBag.push(potion);
          }
          for (const tool of (char.dungeonToolBag ?? [])) {
            if (Math.random() >= 0.5) newToolBag.push(tool);
          }
        }
      } else {
        // Normal exit: transfer all dungeon items to main
        newGold += char.dungeonGold ?? 0;
        for (const entry of (char.dungeonMaterials ?? [])) {
          const key = entry.key;
          const idx = newMaterials.findIndex(e => e.key === key);
          if (idx >= 0) {
            newMaterials[idx] = { ...newMaterials[idx], count: newMaterials[idx].count + entry.count };
          } else {
            newMaterials.push(entry);
          }
        }
        newItemBag = [...newItemBag, ...(char.dungeonItemBag ?? [])];
        newChestBag = [...newChestBag, ...(char.dungeonChestBag ?? [])];
        newPotionBag = [...newPotionBag, ...(char.dungeonPotionBag ?? [])];
        newToolBag = [...newToolBag, ...(char.dungeonToolBag ?? [])];
      }

      const next = {
        ...prev,
        currentMap: char.lastMapBeforeEntry ?? prev.currentMap,
        character: {
          ...char,
          gold: newGold,
          materials: newMaterials,
          itemBag: newItemBag,
          chestBag: newChestBag,
          potionBag: newPotionBag,
          toolBag: newToolBag,
          inDungeon: false,
          dungeonLevel: 0,
          dungeonExploreCount: 0,
          dungeonCurrentHp: 0,
          dungeonGold: 0,
          dungeonMaterials: [],
          dungeonItemBag: [],
          dungeonChestBag: [],
          dungeonPotionBag: [],
          dungeonToolBag: [],
        },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const setDungeonHp = useCallback((hp: number): void => {
    setGameState((prev) => {
      const next = {
        ...prev,
        character: { ...prev.character, dungeonCurrentHp: Math.max(0, hp) },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  // Atomic: sets post-battle HP and ticks the explore counter (for level-up) in ONE state update.
  // Does NOT add regen — regen only happens from incrementDungeonExplore (non-battle explore events).
  // This replaces the old setDungeonHp + incrementDungeonExplore pair that was vulnerable to
  // batching races when multiple state updaters ran in the same synchronous block.
  const setDungeonHpAndRegen = useCallback((hp: number): { leveledUp: boolean; newLevel: number } => {
    let leveledUp = false;
    let newLevel = 0;
    setGameState((prev) => {
      const char = prev.character;
      const newCount = (char.dungeonExploreCount ?? 0) + 1;
      const curLevel = char.dungeonLevel ?? 0;
      const didLevel = newCount % 10 === 0 && newCount > 0;
      const nextLevel = didLevel ? curLevel + 1 : curLevel;
      leveledUp = didLevel;
      newLevel = nextLevel;
      // HP is set exactly to post-battle value — no regen here
      const newHp = Math.max(0, hp);
      const nextBestDepth = Math.max(char.bestDungeonDepth ?? 0, nextLevel);
      const codex = normalizeCodexState(char.codex);
      const next = {
        ...prev,
        character: {
          ...char,
          dungeonCurrentHp: newHp,
          dungeonExploreCount: newCount,
          dungeonLevel: nextLevel,
          bestDungeonDepth: nextBestDepth,
          codex: { ...codex, bestDungeonDepth: Math.max(codex.bestDungeonDepth, nextLevel) },
        },
      };
      stateRef.current = next;
      return next;
    });
    return { leveledUp, newLevel };
  }, []);

  const getDungeonHp = useCallback((): number => {
    return stateRef.current.character.dungeonCurrentHp ?? 0;
  }, []);

  const addDungeonGold = useCallback((amount: number): void => {
    if (amount <= 0) return;
    setGameState((prev) => {
      const next = {
        ...prev,
        character: { ...prev.character, dungeonGold: (prev.character.dungeonGold ?? 0) + amount },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const applyDungeonXp = useCallback((xp: number): { actualXp: number; xpBonus: number } => {
    let actualXp = 0;
    let xpBonus = 0;
    setGameState((prev) => {
      // Must read from prev, not stateRef, so we don't clobber batched HP/gold updates
      const result = applyXpGold(prev.character, xp, 0);
      actualXp = result.actualXp;
      xpBonus = result.xpBonus;
      const next = { ...prev, character: result.updatedChar };
      stateRef.current = next;
      return next;
    });
    return { actualXp, xpBonus };
  }, []);

  const addDungeonMaterial = useCallback((material: Material, count: number): void => {
    if (count <= 0) return;
    setGameState((prev) => {
      const key = `${material.type}|${material.rarity}|${material.version}`;
      const existing = [...(prev.character.dungeonMaterials ?? [])];
      const idx = existing.findIndex(e => e.key === key);
      if (idx >= 0) {
        existing[idx] = { ...existing[idx], count: existing[idx].count + count };
      } else {
        existing.push({ key, material, count });
      }
      const codex = addCodexDiscovery(normalizeCodexState(prev.character.codex), "materials", key);
      const next = { ...prev, character: { ...prev.character, dungeonMaterials: existing, codex } };
      stateRef.current = next;
      return next;
    });
  }, []);

  const addDungeonItem = useCallback((item: GameItem): void => {
    setGameState((prev) => {
      const codex = addCodexDiscovery(
        normalizeCodexState(prev.character.codex),
        "equipment",
        `${item.slot}|${item.rarity}|${item.tier}|${item.quality}`,
      );
      const next = {
        ...prev,
        character: { ...prev.character, dungeonItemBag: [...(prev.character.dungeonItemBag ?? []), { ...item, noSalvage: true }], codex },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const addDungeonChest = useCallback((chest: ItemChest): void => {
    setGameState((prev) => {
      const codex = addCodexDiscovery(
        normalizeCodexState(prev.character.codex),
        "chests",
        `${chest.rarity}|${chest.tier}`,
      );
      const next = {
        ...prev,
        character: { ...prev.character, dungeonChestBag: [...(prev.character.dungeonChestBag ?? []), chest], codex },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const addDungeonPotion = useCallback((potion: Potion): void => {
    setGameState((prev) => ({
      ...prev,
      character: { ...prev.character, dungeonPotionBag: [...(prev.character.dungeonPotionBag ?? []), potion] },
    }));
  }, []);

  const addDungeonTool = useCallback((tool: GatheringTool): void => {
    setGameState((prev) => {
      const codex = addCodexDiscovery(
        normalizeCodexState(prev.character.codex),
        "tools",
        `${tool.type}|${tool.rarity}`,
      );
      const next = {
        ...prev,
        character: { ...prev.character, dungeonToolBag: [...(prev.character.dungeonToolBag ?? []), tool], codex },
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const consumeDungeonPotion = useCallback((potion: Potion): void => {
    setGameState((prev) => {
      const char = prev.character;
      const newDungeonPotionBag = (char.dungeonPotionBag ?? []).filter(p => p.id !== potion.id);
      if (potion.type === "Heal") {
        return { ...prev, character: { ...char, dungeonPotionBag: newDungeonPotionBag } };
      }
      if (potion.type === "Energy") {
        const maxEnergy = CRAFTING_MAX_ENERGY + char.energyLimitExtender;
        const newEnergy = Math.min(maxEnergy, char.craftingEnergy + potion.effectPercent);
        return { ...prev, character: { ...char, dungeonPotionBag: newDungeonPotionBag, craftingEnergy: newEnergy } };
      }
      // Gold, XP, Exploration — timed buff
      const buffType = potion.type as "Gold" | "XP" | "Exploration";
      const now = Date.now();
      const expiresAt = now + potion.durationSeconds * 1000;
      const multiplier = 1 + potion.effectPercent / 100;
      const existing = char.activeBuffs.find((b) => b.type === buffType);
      let buffs = char.activeBuffs.filter((b) => b.type !== buffType);
      if (existing && existing.expiresAt > now) {
        buffs = [...buffs, { ...existing, expiresAt: Math.max(existing.expiresAt, expiresAt) }];
      } else {
        buffs = [...buffs, { type: buffType, multiplier, expiresAt }];
      }
      return { ...prev, character: { ...char, dungeonPotionBag: newDungeonPotionBag, activeBuffs: buffs } };
    });
  }, []);

  const incrementDungeonExplore = useCallback((): { leveledUp: boolean; newLevel: number } => {
    let leveledUp = false;
    let newLevel = 0;
    setGameState((prev) => {
      const char = prev.character;
      const newCount = (char.dungeonExploreCount ?? 0) + 1;
      const curLevel = char.dungeonLevel ?? 0;
      const didLevel = newCount % 10 === 0 && newCount > 0;
      const nextLevel = didLevel ? curLevel + 1 : curLevel;
      leveledUp = didLevel;
      newLevel = nextLevel;
      // PvP winners receive 2% healing for their next ten explores.
      const maxHp = Math.max(1, Math.floor(getEffectiveStats(char).health * 10));
      const boostedHealing = Number(char.pvpHealingExploresRemaining ?? 0) > 0;
      const regenAmt = Math.max(1, Math.round(maxHp * (boostedHealing ? 0.02 : 0.005)));
      const newHp = Math.min(maxHp, (char.dungeonCurrentHp ?? 0) + regenAmt);
      const codex = normalizeCodexState(char.codex);
      const next = {
        ...prev,
        character: {
          ...char,
          dungeonExploreCount: newCount,
          dungeonLevel: nextLevel,
          dungeonCurrentHp: newHp,
          pvpHealingExploresRemaining: boostedHealing
            ? Math.max(0, Number(char.pvpHealingExploresRemaining ?? 0) - 1)
            : 0,
          codex: { ...codex, bestDungeonDepth: Math.max(codex.bestDungeonDepth, nextLevel) },
        },
      };
      stateRef.current = next;
      return next;
    });
    return { leveledUp, newLevel };
  }, []);

  const loadState = useCallback((state: Partial<GameState>) => {
    if (!state) return;
    const saved = state as GameState;
    const char: Character = {
      ...defaultCharacter,
      ...saved.character,
      stats: { ...defaultCharacter.stats, ...saved.character?.stats },
      materials: Array.isArray(saved.character?.materials) ? saved.character.materials : [],
      equippedItems: saved.character?.equippedItems ?? {},
      itemBag: Array.isArray(saved.character?.itemBag) ? saved.character.itemBag : [],
      chestBag: Array.isArray(saved.character?.chestBag) ? saved.character.chestBag : [],
      potionBag: Array.isArray(saved.character?.potionBag) ? saved.character.potionBag : [],
      toolBag: Array.isArray(saved.character?.toolBag) ? saved.character.toolBag : [],
      activeBuffs: Array.isArray(saved.character?.activeBuffs) ? saved.character.activeBuffs : [],
      craftingSkill: saved.character?.craftingSkill ?? { level: 1, xp: 0 },
      salvagingSkill: saved.character?.salvagingSkill ?? { level: 1, xp: 0 },
      craftingEnergy: saved.character?.craftingEnergy ?? CRAFTING_MAX_ENERGY,
      energyLastRegen: saved.character?.energyLastRegen ?? Date.now(),
      craftingJobs: saved.character?.craftingJobs ?? [],
      pendingCraftBatches: saved.character?.pendingCraftBatches ?? [],
      rubies: saved.character?.rubies ?? 0,
      energyLimitExtender: saved.character?.energyLimitExtender ?? 0,
      sweepCharges: saved.character?.sweepCharges ?? SWEEP_MAX_CHARGES,
      sweepChargesLastRegen: saved.character?.sweepChargesLastRegen ?? 0,
      inDungeon: saved.character?.inDungeon ?? false,
      lastMapBeforeEntry: saved.character?.lastMapBeforeEntry ?? "m1",
      dungeonLevel: saved.character?.dungeonLevel ?? 0,
      dungeonExploreCount: saved.character?.dungeonExploreCount ?? 0,
      dungeonCurrentHp: saved.character?.dungeonCurrentHp ?? 0,
      dungeonGold: saved.character?.dungeonGold ?? 0,
      dungeonMaterials: Array.isArray(saved.character?.dungeonMaterials) ? saved.character.dungeonMaterials : [],
      dungeonItemBag: Array.isArray(saved.character?.dungeonItemBag) ? saved.character.dungeonItemBag : [],
      dungeonChestBag: Array.isArray(saved.character?.dungeonChestBag) ? saved.character.dungeonChestBag : [],
      dungeonPotionBag: Array.isArray(saved.character?.dungeonPotionBag) ? saved.character.dungeonPotionBag : [],
      dungeonToolBag: Array.isArray(saved.character?.dungeonToolBag) ? saved.character.dungeonToolBag : [],
      bestDungeonDepth: saved.character?.bestDungeonDepth ?? 0,
      codex: normalizeCodexState(saved.character?.codex),
    };
    const hydratedCodex = hydrateCodexFromCharacter(char, char.codex);
    char.codex = {
      ...hydratedCodex,
      visitedMaps: Array.from(new Set([
        ...hydratedCodex.visitedMaps,
        saved.currentMap ?? "m1",
      ])),
    };
    didLoadRef.current = true;
    const newState = { ...defaultGameState, ...saved, character: char };
    stateRef.current = newState;
    setGameState(newState);
  }, []);

  const resetGameState = useCallback(() => {
    didLoadRef.current = true;
    stateRef.current = defaultGameState;
    setGameState(defaultGameState);
    AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  return (
    <GameContext.Provider
      value={{ gameState, setScene, setCurrentMap, applyGoldXp, addMaterials, addMaterialCount, removeMaterial, allocateStat, addLogEntry, incrementEvents, incrementEnemiesDefeated, recordNpcVictory, loadState, resetGameState, equipItem, unequipItem, addItemToBag, removeItemFromBag, addChestToBag, removeChestFromBag, addPotionToBag, removePotionFromBag, consumePotion, getActiveBuffMultiplier, addToolToBag, removeToolFromBag, equipGatheringTool, unequipGatheringTool, craftItem, salvageItem, salvageItems, upgradeEquipped, sellItemToNpc, sellItemsToNpc, startCraftingJob, collectCraftBatch, regenCraftingEnergy, checkCraftingJobs, useSweepCharge, purchaseEnergyWithRubies, purchaseEnergyLimitExtender, convertRubyShards, enterDungeon, exitDungeon, setDungeonHp, addDungeonGold, applyDungeonXp, addDungeonMaterial, addDungeonItem, addDungeonChest, addDungeonPotion, addDungeonTool, consumeDungeonPotion, incrementDungeonExplore, setDungeonHpAndRegen, getDungeonHp }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextType {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used within GameProvider");
  return ctx;
}
