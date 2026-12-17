import React from "react";
import { Image, View } from "react-native";
import { ItemQuality, ItemRarity, ItemSlot, ItemTier } from "@/lib/items";

// ─── Static require map (Metro bundler needs literal require calls) ────────────
// 6 slots × 8 rarities = 48 images

const EQUIPMENT_SPLASH: Record<ItemSlot, Record<ItemRarity, any>> = {
  Weapon: {
    Common:    require("../assets/splash/Weapon_Common.png"),
    Uncommon:  require("../assets/splash/Weapon_Uncommon.png"),
    Rare:      require("../assets/splash/Weapon_Rare.png"),
    Epic:      require("../assets/splash/Weapon_Epic.png"),
    Elite:     require("../assets/splash/Weapon_Elite.png"),
    Legendary: require("../assets/splash/Weapon_Legendary.png"),
    Superior:  require("../assets/splash/Weapon_Superior.png"),
    Cosmic:    require("../assets/splash/Weapon_Cosmic.png"),
  },
  Armor: {
    Common:    require("../assets/splash/Armor_Common.png"),
    Uncommon:  require("../assets/splash/Armor_Uncommon.png"),
    Rare:      require("../assets/splash/Armor_Rare.png"),
    Epic:      require("../assets/splash/Armor_Epic.png"),
    Elite:     require("../assets/splash/Armor_Elite.png"),
    Legendary: require("../assets/splash/Armor_Legendary.png"),
    Superior:  require("../assets/splash/Armor_Superior.png"),
    Cosmic:    require("../assets/splash/Armor_Cosmic.png"),
  },
  Boots: {
    Common:    require("../assets/splash/Boots_Common.png"),
    Uncommon:  require("../assets/splash/Boots_Uncommon.png"),
    Rare:      require("../assets/splash/Boots_Rare.png"),
    Epic:      require("../assets/splash/Boots_Epic.png"),
    Elite:     require("../assets/splash/Boots_Elite.png"),
    Legendary: require("../assets/splash/Boots_Legendary.png"),
    Superior:  require("../assets/splash/Boots_Superior.png"),
    Cosmic:    require("../assets/splash/Boots_Cosmic.png"),
  },
  Helmet: {
    Common:    require("../assets/splash/Helmet_Common.png"),
    Uncommon:  require("../assets/splash/Helmet_Uncommon.png"),
    Rare:      require("../assets/splash/Helmet_Rare.png"),
    Epic:      require("../assets/splash/Helmet_Epic.png"),
    Elite:     require("../assets/splash/Helmet_Elite.png"),
    Legendary: require("../assets/splash/Helmet_Legendary.png"),
    Superior:  require("../assets/splash/Helmet_Superior.png"),
    Cosmic:    require("../assets/splash/Helmet_Cosmic.png"),
  },
  Amulet: {
    Common:    require("../assets/splash/Amulet_Common.png"),
    Uncommon:  require("../assets/splash/Amulet_Uncommon.png"),
    Rare:      require("../assets/splash/Amulet_Rare.png"),
    Epic:      require("../assets/splash/Amulet_Epic.png"),
    Elite:     require("../assets/splash/Amulet_Elite.png"),
    Legendary: require("../assets/splash/Amulet_Legendary.png"),
    Superior:  require("../assets/splash/Amulet_Superior.png"),
    Cosmic:    require("../assets/splash/Amulet_Cosmic.png"),
  },
  Ring: {
    Common:    require("../assets/splash/Ring_Common.png"),
    Uncommon:  require("../assets/splash/Ring_Uncommon.png"),
    Rare:      require("../assets/splash/Ring_Rare.png"),
    Epic:      require("../assets/splash/Ring_Epic.png"),
    Elite:     require("../assets/splash/Ring_Elite.png"),
    Legendary: require("../assets/splash/Ring_Legendary.png"),
    Superior:  require("../assets/splash/Ring_Superior.png"),
    Cosmic:    require("../assets/splash/Ring_Cosmic.png"),
  },
};

export function getItemImageSource(slot: ItemSlot, rarity: ItemRarity) {
  return EQUIPMENT_SPLASH[slot][rarity];
}

// ─── Frame art (static PNGs: no animation, decoded once, shared by every tile) ─

const FRAMES: Record<ItemRarity, any> = {
  Common: require("../assets/images/frames/frame_common.png"),
  Uncommon: require("../assets/images/frames/frame_uncommon.png"),
  Rare: require("../assets/images/frames/frame_rare.png"),
  Epic: require("../assets/images/frames/frame_epic.png"),
  Elite: require("../assets/images/frames/frame_elite.png"),
  Legendary: require("../assets/images/frames/frame_legendary.png"),
  Superior: require("../assets/images/frames/frame_superior.png"),
  Cosmic: require("../assets/images/frames/frame_cosmic.png"),
};
const TIER_PIPS = {
  1: require("../assets/images/frames/tier_1.png"),
  2: require("../assets/images/frames/tier_2.png"),
  3: require("../assets/images/frames/tier_3.png"),
};
const QUALITY_SASH = {
  Good: require("../assets/images/frames/quality_good.png"),
  Excellent: require("../assets/images/frames/quality_excellent.png"),
};

// ─── Component ────────────────────────────────────────────────────────────────

interface ItemImageProps {
  slot: ItemSlot;
  rarity: ItemRarity;
  quality?: ItemQuality;
  tier?: ItemTier;
  size?: number;
  compact?: boolean;
}

export function ItemImage({ slot, rarity, quality = "Basic", tier = 0, size = 80 }: ItemImageProps) {
  const full = { position: "absolute" as const, width: size, height: size };
  const inset = size * 0.16;

  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={EQUIPMENT_SPLASH[slot][rarity]}
        style={{ position: "absolute", top: inset, left: inset, width: size - inset * 2, height: size - inset * 2 }}
        resizeMode="cover"
      />
      <Image source={FRAMES[rarity]} style={full} />
      {tier > 0 && <Image source={TIER_PIPS[tier as 1 | 2 | 3]} style={full} />}
      {quality !== "Basic" && <Image source={QUALITY_SASH[quality]} style={full} />}
    </View>
  );
}
