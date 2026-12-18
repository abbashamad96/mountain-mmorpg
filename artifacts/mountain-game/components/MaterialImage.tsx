import React from "react";
import { FramedIcon } from "@/components/FramedIcon";
import { Image, ImageSourcePropType, StyleSheet, Text, View } from "react-native";
import {
  RARITY_COLORS,
  MaterialType,
  RarityName,
  VersionNum,
  VERSION_PARTICLE_COLORS,
} from "@/context/GameContext";

const SPLASH: Record<MaterialType, Record<RarityName, ImageSourcePropType>> = {
  Ore: {
    Common:    require("@/assets/images/materials/ore_common.png"),
    Uncommon:  require("@/assets/images/materials/ore_uncommon.png"),
    Rare:      require("@/assets/images/materials/ore_rare.png"),
    Epic:      require("@/assets/images/materials/ore_epic.png"),
    Elite:     require("@/assets/images/materials/ore_elite.png"),
    Legendary: require("@/assets/images/materials/ore_legendary.png"),
    Superior:  require("@/assets/images/materials/ore_superior.png"),
    Cosmic:    require("@/assets/images/materials/ore_cosmic.png"),
  },
  Wood: {
    Common:    require("@/assets/images/materials/wood_common.png"),
    Uncommon:  require("@/assets/images/materials/wood_uncommon.png"),
    Rare:      require("@/assets/images/materials/wood_rare.png"),
    Epic:      require("@/assets/images/materials/wood_epic.png"),
    Elite:     require("@/assets/images/materials/wood_elite.png"),
    Legendary: require("@/assets/images/materials/wood_legendary.png"),
    Superior:  require("@/assets/images/materials/wood_superior.png"),
    Cosmic:    require("@/assets/images/materials/wood_cosmic.png"),
  },
  Herb: {
    Common:    require("@/assets/images/materials/herb_common.png"),
    Uncommon:  require("@/assets/images/materials/herb_uncommon.png"),
    Rare:      require("@/assets/images/materials/herb_rare.png"),
    Epic:      require("@/assets/images/materials/herb_epic.png"),
    Elite:     require("@/assets/images/materials/herb_elite.png"),
    Legendary: require("@/assets/images/materials/herb_legendary.png"),
    Superior:  require("@/assets/images/materials/herb_superior.png"),
    Cosmic:    require("@/assets/images/materials/herb_cosmic.png"),
  },
  Leather: {
    Common:    require("@/assets/images/materials/leather_common.png"),
    Uncommon:  require("@/assets/images/materials/leather_uncommon.png"),
    Rare:      require("@/assets/images/materials/leather_rare.png"),
    Epic:      require("@/assets/images/materials/leather_epic.png"),
    Elite:     require("@/assets/images/materials/leather_elite.png"),
    Legendary: require("@/assets/images/materials/leather_legendary.png"),
    Superior:  require("@/assets/images/materials/leather_superior.png"),
    Cosmic:    require("@/assets/images/materials/leather_cosmic.png"),
  },
  "Weapon Stone": {
    Common: require("@/assets/images/stones/weapon_common.png"),
    Uncommon: require("@/assets/images/stones/weapon_uncommon.png"),
    Rare: require("@/assets/images/stones/weapon_rare.png"),
    Epic: require("@/assets/images/stones/weapon_epic.png"),
    Elite: require("@/assets/images/stones/weapon_elite.png"),
    Legendary: require("@/assets/images/stones/weapon_legendary.png"),
    Superior: require("@/assets/images/stones/weapon_superior.png"),
    Cosmic: require("@/assets/images/stones/weapon_cosmic.png"),
  },
  "Armor Stone": {
    Common: require("@/assets/images/stones/armor_common.png"),
    Uncommon: require("@/assets/images/stones/armor_uncommon.png"),
    Rare: require("@/assets/images/stones/armor_rare.png"),
    Epic: require("@/assets/images/stones/armor_epic.png"),
    Elite: require("@/assets/images/stones/armor_elite.png"),
    Legendary: require("@/assets/images/stones/armor_legendary.png"),
    Superior: require("@/assets/images/stones/armor_superior.png"),
    Cosmic: require("@/assets/images/stones/armor_cosmic.png"),
  },
  "Boots Stone": {
    Common: require("@/assets/images/stones/boots_common.png"),
    Uncommon: require("@/assets/images/stones/boots_uncommon.png"),
    Rare: require("@/assets/images/stones/boots_rare.png"),
    Epic: require("@/assets/images/stones/boots_epic.png"),
    Elite: require("@/assets/images/stones/boots_elite.png"),
    Legendary: require("@/assets/images/stones/boots_legendary.png"),
    Superior: require("@/assets/images/stones/boots_superior.png"),
    Cosmic: require("@/assets/images/stones/boots_cosmic.png"),
  },
  "Helmet Stone": {
    Common: require("@/assets/images/stones/helmet_common.png"),
    Uncommon: require("@/assets/images/stones/helmet_uncommon.png"),
    Rare: require("@/assets/images/stones/helmet_rare.png"),
    Epic: require("@/assets/images/stones/helmet_epic.png"),
    Elite: require("@/assets/images/stones/helmet_elite.png"),
    Legendary: require("@/assets/images/stones/helmet_legendary.png"),
    Superior: require("@/assets/images/stones/helmet_superior.png"),
    Cosmic: require("@/assets/images/stones/helmet_cosmic.png"),
  },
  "Amulet Stone": {
    Common: require("@/assets/images/stones/amulet_common.png"),
    Uncommon: require("@/assets/images/stones/amulet_uncommon.png"),
    Rare: require("@/assets/images/stones/amulet_rare.png"),
    Epic: require("@/assets/images/stones/amulet_epic.png"),
    Elite: require("@/assets/images/stones/amulet_elite.png"),
    Legendary: require("@/assets/images/stones/amulet_legendary.png"),
    Superior: require("@/assets/images/stones/amulet_superior.png"),
    Cosmic: require("@/assets/images/stones/amulet_cosmic.png"),
  },
  "Ring Stone": {
    Common: require("@/assets/images/stones/ring_common.png"),
    Uncommon: require("@/assets/images/stones/ring_uncommon.png"),
    Rare: require("@/assets/images/stones/ring_rare.png"),
    Epic: require("@/assets/images/stones/ring_epic.png"),
    Elite: require("@/assets/images/stones/ring_elite.png"),
    Legendary: require("@/assets/images/stones/ring_legendary.png"),
    Superior: require("@/assets/images/stones/ring_superior.png"),
    Cosmic: require("@/assets/images/stones/ring_cosmic.png"),
  },
  RubyShard: {
    Common:    require("@/assets/images/materials/ruby_legendary.png"),
    Uncommon:  require("@/assets/images/materials/ruby_legendary.png"),
    Rare:      require("@/assets/images/materials/ruby_legendary.png"),
    Epic:      require("@/assets/images/materials/ruby_legendary.png"),
    Elite:     require("@/assets/images/materials/ruby_legendary.png"),
    Legendary: require("@/assets/images/materials/ruby_legendary.png"),
    Superior:  require("@/assets/images/materials/ruby_legendary.png"),
    Cosmic:    require("@/assets/images/materials/ruby_legendary.png"),
  },
};

export function getMaterialImageSource(type: MaterialType, rarity: RarityName) {
  return SPLASH[type][rarity];
}

const RARITY_BORDER_W: Record<RarityName, number> = {
  Common:    1,
  Uncommon:  1.5,
  Rare:      2,
  Epic:      2.5,
  Elite:     3,
  Legendary: 3,
  Superior:  3.5,
  Cosmic:    4,
};

const RARITY_RINGS: Record<RarityName, number> = {
  Common:    0,
  Uncommon:  0,
  Rare:      1,
  Epic:      2,
  Elite:     2,
  Legendary: 3,
  Superior:  3,
  Cosmic:    4,
};

const RARITY_DARKEN: Record<RarityName, number> = {
  Common:    0.45,
  Uncommon:  0.30,
  Rare:      0.18,
  Epic:      0.12,
  Elite:     0.08,
  Legendary: 0.05,
  Superior:  0.02,
  Cosmic:    0,
};

const RARITY_GLOW: Record<RarityName, number> = {
  Common:    0,
  Uncommon:  0,
  Rare:      0.15,
  Epic:      0.28,
  Elite:     0.42,
  Legendary: 0.58,
  Superior:  0.75,
  Cosmic:    0.95,
};

const RARITY_CORNER: Record<RarityName, string | null> = {
  Common:    null,
  Uncommon:  null,
  Rare:      null,
  Epic:      "✦",
  Elite:     "✦",
  Legendary: "✸",
  Superior:  "✸",
  Cosmic:    "✺",
};

const RARITY_TOP_BADGE: Record<RarityName, string | null> = {
  Common:    null,
  Uncommon:  null,
  Rare:      null,
  Epic:      null,
  Elite:     null,
  Legendary: "♛",
  Superior:  "✶",
  Cosmic:    "∞",
};

function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, "0");
  return hex + a;
}

interface MaterialImageProps {
  type: MaterialType;
  rarity: RarityName;
  version: VersionNum;
  size?: number;
  compact?: boolean;
  animateParticles?: boolean;
}

export function MaterialImage({ type, rarity, version, size = 140 }: MaterialImageProps) {
  return (
    <FramedIcon rarity={rarity} tier={version} size={size}>
      <Image source={SPLASH[type][rarity]} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
    </FramedIcon>
  );
}

