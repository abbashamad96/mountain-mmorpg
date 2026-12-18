import React from "react";
import { Image, ImageStyle, StyleProp, StyleSheet, View } from "react-native";
import { FramedIcon } from "@/components/FramedIcon";

const rubyShardSplash = require("@/assets/images/materials/ruby_legendary.png");

interface RubyShardSplashProps {
  style?: StyleProp<ImageStyle>;
}

export function RubyShardSplash({ style }: RubyShardSplashProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  const size = typeof flat.width === "number" ? flat.width : 40;
  return (
    <View accessibilityLabel="Ruby shards" style={flat as object}>
      <FramedIcon rarity="Legendary" size={size}>
        <Image source={rubyShardSplash} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
      </FramedIcon>
    </View>
  );
}
