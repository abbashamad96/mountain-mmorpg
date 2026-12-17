import { GameItem, ItemQuality, ItemRarity, ItemSlot, ItemStatBlock, ItemTier, ITEM_RARITIES } from "./items";

export type StoneType = `${ItemSlot} Stone`;
export const STONE_SLOTS: ItemSlot[] = ["Weapon", "Armor", "Boots", "Helmet", "Amulet", "Ring"];
export const STONE_TYPES = STONE_SLOTS.map((s) => `${s} Stone` as StoneType);
export const stoneType = (slot: ItemSlot) => `${slot} Stone` as StoneType;
export const isStoneType = (t: string): t is StoneType => (STONE_TYPES as string[]).includes(t);
export const stoneSlot = (t: StoneType) => t.slice(0, -6) as ItemSlot;

export interface UpgradeStone {
  slot: ItemSlot;
  rarity: ItemRarity;
  tier: ItemTier;
}

// Rows: stone rarity. Columns: equipment rarity (Common → Cosmic).
// Value 1 = 100% of the progress bar, for a T0 stone.
const UPGRADE_VALUES: Record<ItemRarity, number[]> = {
  Common:    [0.015, 0.0095, 0.0085, 0.0075, 0.0065, 0.0045, 0.0035, 0.002],
  Uncommon:  [0.03, 0.019, 0.017, 0.015, 0.013, 0.009, 0.007, 0.004],
  Rare:      [0.06, 0.038, 0.034, 0.03, 0.026, 0.018, 0.014, 0.008],
  Epic:      [0.1338, 0.08474, 0.07582, 0.0669, 0.05798, 0.04014, 0.03122, 0.01784],
  Elite:     [0.28098, 0.177954, 0.159222, 0.14049, 0.121758, 0.084294, 0.065562, 0.037464],
  Legendary: [5.6196, 3.55908, 3.18444, 2.8098, 2.43516, 1.68588, 1.31124, 0.74928],
  Superior:  [30.9078, 19.57494, 17.51442, 15.4539, 13.39338, 9.27234, 7.21182, 4.12104],
  Cosmic:    [834.5106, 724.27278, 648.03354, 556.3404, 468.7683, 370.8936, 288.4728, 164.8416],
};

const DROP_CHANCE: Record<ItemQuality, number> = { Basic: 20, Good: 30, Excellent: 50 };

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Progress (in %) one stone adds to an item of the given rarity. */
export function getStonePercent(stone: UpgradeStone, itemRarity: ItemRarity): number {
  const base = UPGRADE_VALUES[stone.rarity][ITEM_RARITIES.indexOf(itemRarity)];
  return round2(base * 100 * Math.pow(1.2, stone.tier));
}

export function getStoneDropChance(quality: ItemQuality, salvagingLevel: number): number {
  return DROP_CHANCE[quality] + salvagingLevel * 0.1;
}

export function rollUpgradeStone(
  item: Pick<GameItem, "slot" | "rarity" | "tier" | "quality">,
  salvagingLevel: number,
): UpgradeStone | null {
  if (Math.random() * 100 >= getStoneDropChance(item.quality, salvagingLevel)) return null;
  return { slot: item.slot, rarity: item.rarity, tier: item.tier };
}

/** Consume one stone on an item. Returns the updated item, or null if the types differ. */
export function applyUpgradeStone(item: GameItem, stone: UpgradeStone): GameItem | null {
  if (item.slot !== stone.slot) return null;
  const total = round2((item.upgradeProgress ?? 0) + getStonePercent(stone, item.rarity));
  const points = Math.floor(total / 100);
  const stats = { ...item.stats };
  const keys: (keyof ItemStatBlock)[] = ["strength", "health", "defence", "speed"];
  const upgradePoints = { ...item.upgradePoints };
  for (let i = 0; i < points; i++) {
    const key = keys[Math.floor(Math.random() * keys.length)];
    stats[key]++;
    upgradePoints[key] = (upgradePoints[key] ?? 0) + 1;
  }
  return { ...item, stats, upgradePoints, upgradeProgress: round2(total - points * 100) };
}
