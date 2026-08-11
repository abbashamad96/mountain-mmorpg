import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { ITEM_RARITY_COLORS } from "@/lib/items";
import { ChestImage } from "./ChestImage";
import { ItemImage } from "./ItemImage";
import { MaterialImage } from "./MaterialImage";
import { PotionImage } from "./PotionImage";
import { ToolImage } from "./ToolImage";

interface TradeEntryCardProps {
  entry: any;
  compact?: boolean;
}

function statText(item: any): string {
  const stats = ["strength", "health", "defence", "speed"]
    .filter((key) => Number(item?.stats?.[key] ?? 0) !== 0)
    .map((key) => `${key.slice(0, 3)} +${item.stats[key]}`);
  const percentStats = ["strength", "health", "defence", "speed"]
    .filter((key) => Number(item?.percentStats?.[key] ?? 0) !== 0)
    .map((key) => `${key.slice(0, 3)} +${(item.percentStats[key] * 100).toFixed(0)}%`);
  return [...stats, ...percentStats].join(" · ");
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

  if (kind === "material" && material) {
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
  } else if (kind === "chest") {
    image = <ChestImage rarity={item.rarity} tier={item.tier} size={imageSize} compact />;
    title = `T${item.tier} ${item.rarity} Chest`;
    subtitle = `Tier ${item.tier} · ${item.rarity}`;
    details = item.tradable === false ? "Account bound" : "Tradable";
  } else if (kind === "potion") {
    image = <PotionImage type={item.type} rarity={item.rarity} tier={item.tier} size={imageSize} compact />;
    title = `${item.rarity} ${item.type} Potion`;
    subtitle = `Tier ${item.tier} · ${item.rarity}`;
    details = item.type === "Energy" || item.type === "Heal"
      ? `${item.effectPercent}% effect`
      : `${item.effectPercent}% for ${item.durationSeconds}s`;
  } else if (kind === "tool") {
    image = <ToolImage type={item.type} rarity={item.rarity} size={imageSize} compact />;
    title = `${item.rarity} ${item.type}`;
    subtitle = `Gathering tool · ${item.rarity}`;
    details = `${item.effectMinBonus}–${item.effectMaxBonus} nodes · ${item.effectChance}% extra · ${item.passiveChance}% sweep`;
  } else {
    image = <ItemImage slot={item.slot} rarity={item.rarity} quality={item.quality} tier={item.tier} size={imageSize} compact />;
    title = item.name ?? "Equipment";
    subtitle = `T${item.tier} · ${item.rarity} · ${item.quality} · ${item.slot}`;
    details = statText(item) || "No stat bonuses";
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
  title: { fontSize: 11, fontFamily: "Inter_700Bold" },
  subtitle: { fontSize: 9, fontFamily: "Inter_600SemiBold", color: Colors.game.textDim },
  details: { fontSize: 9, lineHeight: 12, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
});