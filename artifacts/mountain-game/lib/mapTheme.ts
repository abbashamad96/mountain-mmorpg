import type { MapId } from "@/context/GameContext";

export type EmberStyle = "rise" | "drift" | "fall";

export interface MapTheme {
  /** Main accent for rims, glows and highlights on this map. */
  accent: string;
  /** Bright version of the accent (text glow, active states). */
  accentLight: string;
  /** Deep, dark version used to tint backdrops and sheets. */
  deep: string;
  /** r,g,b of the ground glow at the bottom of the screen. */
  glowRgb: string;
  /** Particle colours for the atmosphere layer. */
  embers: string[];
  emberStyle: EmberStyle;
}

export const MAP_THEMES: Record<MapId, MapTheme> = {
  // Verdant Summit — mossy forest, drifting spores
  m1: {
    accent: "#6FBF73",
    accentLight: "#B6F0A8",
    deep: "#0B1A10",
    glowRgb: "40,120,60",
    embers: ["#9BE59A", "#CFF5B0", "#6FBF73"],
    emberStyle: "drift",
  },
  // Iron Peak — cold steel, rising sparks
  m2: {
    accent: "#8FB4D6",
    accentLight: "#D5E8F8",
    deep: "#0C1219",
    glowRgb: "70,110,150",
    embers: ["#BFD9F2", "#FFB45A", "#E8F1FA"],
    emberStyle: "rise",
  },
  // Blood Moor — blood-red swamp mist
  m3: {
    accent: "#C0392B",
    accentLight: "#FF7A66",
    deep: "#1A0807",
    glowRgb: "150,28,24",
    embers: ["#E5503F", "#8E1B1B", "#FF8A70"],
    emberStyle: "drift",
  },
  // Whispering Isle — sea fog and tide light
  m4: {
    accent: "#3FB8C4",
    accentLight: "#9FEFF5",
    deep: "#07181B",
    glowRgb: "30,130,145",
    embers: ["#8FE8F0", "#CFF9FF", "#4FC3D0"],
    emberStyle: "drift",
  },
  // Scorched Dunes — heat haze, fast sparks
  m5: {
    accent: "#E8A33D",
    accentLight: "#FFD27A",
    deep: "#1A1006",
    glowRgb: "190,110,20",
    embers: ["#FFD27A", "#FFB347", "#FF8A2E"],
    emberStyle: "rise",
  },
  // Crimson Ruins — burning castle embers
  m6: {
    accent: "#D1453B",
    accentLight: "#FF9A82",
    deep: "#190909",
    glowRgb: "170,50,30",
    embers: ["#FF6A4D", "#FFB09A", "#C0392B"],
    emberStyle: "rise",
  },
  // Aether City — arcane motes
  m7: {
    accent: "#9B8CFF",
    accentLight: "#D6CEFF",
    deep: "#100C1E",
    glowRgb: "100,80,200",
    embers: ["#CBBFFF", "#8CE6FF", "#E8E0FF"],
    emberStyle: "drift",
  },
  // Golden Fields — pollen on the wind
  m8: {
    accent: "#E8C547",
    accentLight: "#FFF0A8",
    deep: "#171205",
    glowRgb: "190,150,30",
    embers: ["#FFE9A0", "#FFF3C4", "#F5D060"],
    emberStyle: "drift",
  },
};

export const DUNGEON_THEME: MapTheme = {
  accent: "#A64DFF",
  accentLight: "#D9B3FF",
  deep: "#120720",
  glowRgb: "110,30,190",
  embers: ["#C79BFF", "#7A2CE0", "#E0C4FF"],
  emberStyle: "fall",
};

export const DEFAULT_THEME: MapTheme = MAP_THEMES.m1;

export function getMapTheme(mapId: MapId | undefined, inDungeon?: boolean): MapTheme {
  if (inDungeon) return DUNGEON_THEME;
  return (mapId && MAP_THEMES[mapId]) || DEFAULT_THEME;
}

/**
 * Shared with the main screen so sheets (Inventory, Profile) show the exact
 * same background art as the scene card the player is looking at.
 */
export const backdropState = { artIndex: 0 };
