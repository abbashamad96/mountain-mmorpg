export type CodexCategory = "Hunter" | "Explorer" | "Collector" | "Dungeon" | "Merchant";

export interface BestiaryEntry {
  mapId: string;
  name: string;
  rarity: string;
  kills: number;
  highestTier: number;
  highestDungeonLevel: number;
}

export interface CodexDiscoveries {
  materials: string[];
  chests: string[];
  tools: string[];
  equipment: string[];
}

export interface CodexState {
  bestiary: Record<string, BestiaryEntry>;
  visitedMaps: string[];
  discoveries: CodexDiscoveries;
  bestDungeonDepth: number;
  completedTrades: number;
  completedTradeIds: string[];
  claimedAchievements: string[];
  unlockedTitles: string[];
}

export type AchievementProgressKey =
  | "enemiesDefeated"
  | "rareNpcKills"
  | "visitedMaps"
  | "bestDungeonDepth"
  | "materialsDiscovered"
  | "chestsDiscovered"
  | "toolsDiscovered"
  | "equipmentDiscovered"
  | "completedTrades";

export type AchievementReward =
  | { type: "gold"; amount: number }
  | { type: "xp"; amount: number }
  | { type: "title"; title: string };

export interface AchievementDefinition {
  id: string;
  category: CodexCategory;
  title: string;
  description: string;
  progressKey: AchievementProgressKey;
  target: number;
  reward: AchievementReward;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: "hunter-10",
    category: "Hunter",
    title: "Seasoned Hunter",
    description: "Defeat 10 NPCs.",
    progressKey: "enemiesDefeated",
    target: 10,
    reward: { type: "gold", amount: 10_000 },
  },
  {
    id: "hunter-50",
    category: "Hunter",
    title: "Relentless Hunter",
    description: "Defeat 50 NPCs.",
    progressKey: "enemiesDefeated",
    target: 50,
    reward: { type: "gold", amount: 50_000 },
  },
  {
    id: "hunter-rare",
    category: "Hunter",
    title: "Rare Game",
    description: "Defeat 10 Rare-or-higher NPCs.",
    progressKey: "rareNpcKills",
    target: 10,
    reward: { type: "title", title: "Rare Hunter" },
  },
  {
    id: "explorer-maps",
    category: "Explorer",
    title: "Trailblazer",
    description: "Visit 3 different maps.",
    progressKey: "visitedMaps",
    target: 3,
    reward: { type: "title", title: "Trailblazer" },
  },
  {
    id: "dungeon-10",
    category: "Dungeon",
    title: "Into the Abyss",
    description: "Reach dungeon level 10.",
    progressKey: "bestDungeonDepth",
    target: 10,
    reward: { type: "gold", amount: 25_000 },
  },
  {
    id: "dungeon-25",
    category: "Dungeon",
    title: "Abyss Walker",
    description: "Reach dungeon level 25.",
    progressKey: "bestDungeonDepth",
    target: 25,
    reward: { type: "title", title: "Abyss Walker" },
  },
  {
    id: "materials-4",
    category: "Collector",
    title: "Material Gatherer",
    description: "Discover 4 material variants.",
    progressKey: "materialsDiscovered",
    target: 4,
    reward: { type: "gold", amount: 15_000 },
  },
  {
    id: "chests-8",
    category: "Collector",
    title: "Chest Seeker",
    description: "Discover 8 chest variants.",
    progressKey: "chestsDiscovered",
    target: 8,
    reward: { type: "title", title: "Chest Seeker" },
  },
  {
    id: "tools-4",
    category: "Collector",
    title: "Toolmaster",
    description: "Discover 4 gathering tool variants.",
    progressKey: "toolsDiscovered",
    target: 4,
    reward: { type: "title", title: "Toolmaster" },
  },
  {
    id: "equipment-12",
    category: "Collector",
    title: "Armory Curator",
    description: "Discover 12 equipment variants.",
    progressKey: "equipmentDiscovered",
    target: 12,
    reward: { type: "title", title: "Armory Curator" },
  },
  {
    id: "trades-1",
    category: "Merchant",
    title: "Fair Exchange",
    description: "Complete 1 player trade.",
    progressKey: "completedTrades",
    target: 1,
    reward: { type: "gold", amount: 10_000 },
  },
  {
    id: "trades-10",
    category: "Merchant",
    title: "Trusted Trader",
    description: "Complete 10 player trades.",
    progressKey: "completedTrades",
    target: 10,
    reward: { type: "title", title: "Trusted Trader" },
  },
];

export function createDefaultCodexState(): CodexState {
  return {
    bestiary: {},
    visitedMaps: ["m1"],
    discoveries: {
      materials: [],
      chests: [],
      tools: [],
      equipment: [],
    },
    bestDungeonDepth: 0,
    completedTrades: 0,
    completedTradeIds: [],
    claimedAchievements: [],
    unlockedTitles: [],
  };
}

export function normalizeCodexState(raw?: Partial<CodexState> | null): CodexState {
  const defaults = createDefaultCodexState();
  return {
    bestiary: raw?.bestiary ?? defaults.bestiary,
    visitedMaps: Array.from(new Set([...(raw?.visitedMaps ?? []), ...defaults.visitedMaps])),
    discoveries: {
      materials: raw?.discoveries?.materials ?? defaults.discoveries.materials,
      chests: raw?.discoveries?.chests ?? defaults.discoveries.chests,
      tools: raw?.discoveries?.tools ?? defaults.discoveries.tools,
      equipment: raw?.discoveries?.equipment ?? defaults.discoveries.equipment,
    },
    bestDungeonDepth: raw?.bestDungeonDepth ?? defaults.bestDungeonDepth,
    completedTrades: raw?.completedTrades ?? defaults.completedTrades,
    completedTradeIds: raw?.completedTradeIds ?? defaults.completedTradeIds,
    claimedAchievements: raw?.claimedAchievements ?? defaults.claimedAchievements,
    unlockedTitles: raw?.unlockedTitles ?? defaults.unlockedTitles,
  };
}

export function getAchievementProgress(
  achievement: AchievementDefinition,
  codex: CodexState,
  enemiesDefeated: number,
): number {
  switch (achievement.progressKey) {
    case "enemiesDefeated":
      return enemiesDefeated;
    case "rareNpcKills":
      return Object.values(codex.bestiary)
        .filter((entry) => ["Rare", "Epic", "Elite", "Legendary", "Superior", "Cosmic"].includes(entry.rarity))
        .reduce((sum, entry) => sum + entry.kills, 0);
    case "visitedMaps":
      return codex.visitedMaps.length;
    case "bestDungeonDepth":
      return codex.bestDungeonDepth;
    case "materialsDiscovered":
      return codex.discoveries.materials.length;
    case "chestsDiscovered":
      return codex.discoveries.chests.length;
    case "toolsDiscovered":
      return codex.discoveries.tools.length;
    case "equipmentDiscovered":
      return codex.discoveries.equipment.length;
    case "completedTrades":
      return codex.completedTrades;
  }
}

export function getAchievementRewardLabel(reward: AchievementReward): string {
  if (reward.type === "gold") return `${reward.amount.toLocaleString()} gold`;
  if (reward.type === "xp") return `${reward.amount.toLocaleString()} XP`;
  return `Title: ${reward.title}`;
}