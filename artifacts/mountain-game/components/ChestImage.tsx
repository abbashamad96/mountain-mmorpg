import React from "react";
import { FramedIcon } from "@/components/FramedIcon";
import { Image, StyleSheet, View } from "react-native";
import { ITEM_RARITY_COLORS, ItemRarity, ItemTier } from "@/lib/items";
import { VERSION_PARTICLE_COLORS } from "@/context/GameContext";

// ─── Static require map ───────────────────────────────────────────────────────

const CHEST_SPLASH: Record<ItemRarity, any> = {
  Common:    require("../assets/splash/chest_Common.png"),
  Uncommon:  require("../assets/splash/chest_Uncommon.png"),
  Rare:      require("../assets/splash/chest_Rare.png"),
  Epic:      require("../assets/splash/chest_Epic.png"),
  Elite:     require("../assets/splash/chest_Legendary.png"),
  Legendary: require("../assets/splash/chest_Mythic.png"),
  Superior:  require("../assets/splash/chest_Divine.png"),
  Cosmic:    require("../assets/splash/chest_Cosmic.png"),
};

export function getChestImageSource(rarity: ItemRarity) {
  return CHEST_SPLASH[rarity];
}

// ─── Rarity glow rings ────────────────────────────────────────────────────────

const RARITY_GLOW_RINGS: Record<ItemRarity, number> = {
  Common: 0, Uncommon: 0, Rare: 1, Epic: 1,
  Elite: 2, Legendary: 2, Superior: 3, Cosmic: 3,
};

const RARITY_GLOW_OPACITY: Record<ItemRarity, number> = {
  Common: 0.10, Uncommon: 0.18, Rare: 0.28, Epic: 0.38,
  Elite: 0.45, Legendary: 0.55, Superior: 0.65, Cosmic: 0.80,
};

// ─── Component ────────────────────────────────────────────────────────────────

interface ChestImageProps {
  rarity: ItemRarity;
  tier?: ItemTier;
  size?: number;
  compact?: boolean;
}

export function ChestImage({ rarity, tier = 0, size = 80 }: ChestImageProps) {
  return (
    <FramedIcon rarity={rarity} tier={tier} size={size}>
      <Image source={CHEST_SPLASH[rarity]} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
    </FramedIcon>
  );
}

