import React, { ReactNode } from "react";
import { Image, View } from "react-native";
import { ItemRarity } from "@/lib/items";

// Static PNG overlays: no animation, decoded once and shared by every icon.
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
const TIER_PIPS: Record<number, any> = {
  1: require("../assets/images/frames/tier_1.png"),
  2: require("../assets/images/frames/tier_2.png"),
  3: require("../assets/images/frames/tier_3.png"),
};
const QUALITY_SASH: Record<string, any> = {
  Good: require("../assets/images/frames/quality_good.png"),
  Excellent: require("../assets/images/frames/quality_excellent.png"),
};

interface FramedIconProps {
  rarity: ItemRarity;
  size: number;
  tier?: number;
  quality?: string;
  /** The art, drawn inside the frame window. */
  children: ReactNode;
}

export function FramedIcon({ rarity, size, tier = 0, quality, children }: FramedIconProps) {
  const full = { position: "absolute" as const, width: size, height: size };
  const inset = size * 0.16;
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ position: "absolute", top: inset, left: inset, width: size - inset * 2, height: size - inset * 2 }}>
        {children}
      </View>
      <Image source={FRAMES[rarity]} style={full} />
      {tier > 0 && <Image source={TIER_PIPS[tier]} style={full} />}
      {quality && QUALITY_SASH[quality] ? <Image source={QUALITY_SASH[quality]} style={full} /> : null}
    </View>
  );
}
