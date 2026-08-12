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
}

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
  };
}