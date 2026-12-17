import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

// Tier sparkles: T1 = 2, T2 = 3, T3 = 4 four-point stars along the tile edge.
// Positions are fractions of the tile; top-left and bottom-right stay free for badges.
const SPOTS: Record<1 | 2 | 3, [number, number, number][]> = {
  1: [[0.9, 0.1, 1], [0.1, 0.9, 0.75]],
  2: [[0.9, 0.1, 1], [0.1, 0.9, 0.85], [0.5, 0.02, 0.7]],
  3: [[0.9, 0.1, 1.1], [0.1, 0.9, 0.95], [0.5, 0.02, 0.8], [0.02, 0.5, 0.7]],
};

interface AmbientParticlesProps {
  color: string;
  version: 1 | 2 | 3;
  size: number;
  animated?: boolean;
}

export function AmbientParticles({ color, version, size, animated = false }: AmbientParticlesProps) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!animated) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.35, duration: 900, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [animated, pulse]);

  const base = Math.max(8, size * 0.18);
  return (
    <View style={[styles.root, { width: size, height: size }]}>
      {SPOTS[version].map(([x, y, scale], i) => {
        const s = base * scale;
        return (
          <Animated.Text
            key={i}
            style={{
              position: "absolute", left: x * size - s / 2, top: y * size - s / 2,
              width: s, fontSize: s, lineHeight: s, textAlign: "center", color,
              textShadowColor: "#FFFFFF", textShadowRadius: 4, opacity: pulse,
            }}
          >
            ✦
          </Animated.Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", top: 0, left: 0, pointerEvents: "none" },
});
