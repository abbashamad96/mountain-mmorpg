import { statText } from "@/lib/items";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { ITEM_RARITIES, ITEM_RARITY_COLORS } from "@/lib/items";
import { TOOL_TYPES } from "@/lib/tools";
import { ChestImage } from "./ChestImage";
import { ItemImage } from "./ItemImage";
import { STONE_TYPES } from "@/lib/upgrade";
import { MaterialImage } from "./MaterialImage";
import { PotionImage } from "./PotionImage";
import { ToolImage } from "./ToolImage";

interface TradeEntryCardProps {
  entry: any;
  compact?: boolean;
}

function statSummary(item: any): string {
  const stats = ["strength", "health", "defence", "speed"]
    .filter((key) => Number(item?.stats?.[key] ?? 0) !== 0)
    .map((key) => `${key.slice(0, 3)} +${statText(item, key as any)}`);
  const percentStats = ["strength", "health", "defence", "speed"]
    .filter((key) => Number(item?.percentStats?.[key] ?? 0) !== 0)
    .map((key) => `${key.slice(0, 3)} +${(item.percentStats[key] * 100).toFixed(0)}%`);
  return [...stats, ...percentStats].join(" · ");
}

const ITEM_SLOTS = ["Weapon", "Armor", "Boots", "Helmet", "Amulet", "Ring"];
const ITEM_QUALITIES = ["Basic", "Good", "Excellent"];
const POTION_TYPES = ["Gold", "XP", "Exploration", "Energy", "Heal"];
const POTION_RARITIES = ["Common", "Uncommon", "Rare", "Epic", "Elite", "Legendary"];
const MATERIAL_TYPES = ["Ore", "Wood", "Herb", "Leather", "RubyShard", ...STONE_TYPES];

function isRarity(value: unknown): boolean {
  return typeof value === "string" && ITEM_RARITIES.includes(value as typeof ITEM_RARITIES[number]);
}

function isTier(value: unknown): boolean {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 3;
}

export function TradeEntryCard({ entry, compact = false }: TradeEntryCardProps) {
  const kind = entry?.kind ?? "item";
  const item = entry?.item ?? entry;
  const material = entry?.material;
  const rarity = material?.rarity ?? item?.rarity;
  const rarityColor = ITEM_RARITY_COLORS[rarity as keyof typeof ITEM_RARITY_COLORS] ?? Colors.game.gold;
  const imageSize = compact ? 36 : 44;

  let image: React.ReactNode;
  let title = "Item";
  let subtitle = "";
  let details = "";

  const validMaterial =
    kind === "material" &&
    material &&
    MATERIAL_TYPES.includes(material.type) &&
    isRarity(material.rarity) &&
    isTier(material.version);
  const validChest =
    kind === "chest" &&
    item &&
    isRarity(item.rarity) &&
    isTier(item.tier);
  const validPotion =
    kind === "potion" &&
    item &&
    POTION_TYPES.includes(item.type) &&
    POTION_RARITIES.includes(item.rarity) &&
    isTier(item.tier) &&
    typeof item.effectPercent === "number";
  const validTool =
    kind === "tool" &&
    item &&
    TOOL_TYPES.includes(item.type) &&
    isRarity(item.rarity);
  const validEquipment =
    kind === "item" &&
    item &&
    typeof item.name === "string" &&
    ITEM_SLOTS.includes(item.slot) &&
    isRarity(item.rarity) &&
    isTier(item.tier) &&
    ITEM_QUALITIES.includes(item.quality);

  if (validMaterial) {
    image = (
      <MaterialImage
        type={material.type}
        rarity={material.rarity}
        version={material.version}
        size={imageSize}
        compact
        animateParticles={false}
      />
    );
    title = `${material.rarity} ${material.type}`;
    subtitle = `Tier ${material.version} · ×${entry.count ?? 0}`;
    details = "Gathering material";
  } else if (validChest) {
    image = <ChestImage rarity={item.rarity} tier={item.tier} size={imageSize} compact />;
    title = `T${item.tier} ${item.rarity} Chest`;
    subtitle = `Tier ${item.tier} · ${item.rarity}`;
    details = item.tradable === false ? "Account bound" : "Tradable";
  } else if (validPotion) {
    image = <PotionImage type={item.type} rarity={item.rarity} tier={item.tier} size={imageSize} compact />;
    title = `${item.rarity} ${item.type} Potion`;
    subtitle = `Tier ${item.tier} · ${item.rarity}`;
    details = item.type === "Energy" || item.type === "Heal"
      ? `${item.effectPercent}% effect`
      : `${item.effectPercent}% for ${item.durationSeconds}s`;
  } else if (validTool) {
    image = <ToolImage type={item.type} rarity={item.rarity} size={imageSize} compact />;
    title = `${item.rarity} ${item.type}`;
    subtitle = `Gathering tool · ${item.rarity}`;
    details = `${item.effectMinBonus}–${item.effectMaxBonus} nodes · ${item.effectChance}% extra · ${item.passiveChance}% sweep`;
  } else if (validEquipment) {
    image = <ItemImage slot={item.slot} rarity={item.rarity} quality={item.quality} tier={item.tier} size={imageSize} compact />;
    title = item.name ?? "Equipment";
    subtitle = `T${item.tier} · ${item.rarity} · ${item.quality} · ${item.slot}`;
    details = statSummary(item) || "No stat bonuses";
  } else {
    image = <View style={[styles.invalidIcon, { borderColor: `${rarityColor}88` }]}><Text style={{ color: rarityColor }}>?</Text></View>;
    title = "Unavailable item";
    subtitle = "Invalid inventory data";
    details = "This entry cannot be offered";
  }

  return (
    <View style={[styles.root, compact && styles.rootCompact, { borderColor: `${rarityColor}55` }]}>
      <View style={styles.image}>{image}</View>
      <View style={styles.copy}>
        <Text style={[styles.title, { color: rarityColor }]} numberOfLines={1}>{title}</Text>
        <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
        <Text style={styles.details} numberOfLines={compact ? 1 : 2}>{details}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 6,
    borderRadius: 9,
    borderWidth: 1,
    backgroundColor: Colors.game.background,
  },
  rootCompact: { minHeight: 50, padding: 4 },
  image: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 11, fontFamily: "Cinzel_700Bold" },
  subtitle: { fontSize: 9, fontFamily: "Inter_600SemiBold", color: Colors.game.textDim },
  details: { fontSize: 9, lineHeight: 12, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  invalidIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});