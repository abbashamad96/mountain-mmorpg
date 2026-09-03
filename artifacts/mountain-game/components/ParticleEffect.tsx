import React from "react";
import { StyleSheet, View } from "react-native";
import { VersionNum } from "@/context/GameContext";

const VERSION_CONFIG: Record<
  1 | 2 | 3,
  { size: number; count: number; dist: number; waves: number }
> = {
  1: { size: 8, count: 5, dist: 36, waves: 1 },
  2: { size: 11, count: 6, dist: 50, waves: 1 },
  3: { size: 14, count: 7, dist: 62, waves: 2 },
};

interface ParticleEffectProps {
  color: string;
  trigger: number;
  count?: number;
  version?: VersionNum;
}

/**
 * Static tier accents for notifications. These used to run a separate
 * animation for every gathered versioned material, which was costly on the
 * JS thread. The tier is still visible without moving particles.
 */
export function ParticleEffect({ color, count = 8, version }: ParticleEffectProps) {
  if (color === "transparent") return null;

  const cfg = version && version > 0
    ? VERSION_CONFIG[version as 1 | 2 | 3]
    : { size: 8, count, dist: 40, waves: 1 };
  const particleCount = cfg.count * cfg.waves;

  return (
    <View style={styles.root} pointerEvents="none">
      {Array.from({ length: particleCount }, (_, index) => {
        const wave = Math.floor(index / cfg.count);
        const position = index % cfg.count;
        const angle = (position / cfg.count) * 2 * Math.PI;
        const radius = cfg.dist + wave * 16;
        const dotSize = cfg.size * (1 - wave * 0.15);
        return (
          <View
            key={index}
            style={[
              styles.particle,
              {
                width: dotSize,
                height: dotSize,
                borderRadius: dotSize / 2,
                left: -dotSize / 2 + Math.cos(angle) * radius,
                top: -dotSize / 2 + Math.sin(angle) * radius,
                backgroundColor: color,
                shadowColor: color,
                shadowOpacity: 0.9,
                shadowRadius: 4,
                elevation: 3,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 0,
    height: 0,
    overflow: "visible",
  },
  particle: {
    position: "absolute",
    opacity: 0.75,
  },
});