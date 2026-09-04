import React from "react";
import { Image, ImageStyle, StyleProp } from "react-native";

const rubyShardSplash = require("@/assets/images/materials/ruby_legendary.png");

interface RubyShardSplashProps {
  style?: StyleProp<ImageStyle>;
}

export function RubyShardSplash({ style }: RubyShardSplashProps) {
  return (
    <Image
      accessibilityLabel="Ruby shards"
      source={rubyShardSplash}
      resizeMode="contain"
      style={style}
    />
  );
}