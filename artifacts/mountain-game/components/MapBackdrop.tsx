import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MAP_BG_IMAGES } from "@/components/SceneView";
import { useGame } from "@/context/GameContext";
import { backdropState, getMapTheme } from "@/lib/mapTheme";

interface Props {
  /** "screen" = main game screen, "sheet" = inside Inventory / Profile sheets. */
  variant?: "screen" | "sheet";
  /** Current art index of the scene card. Sheets read the shared value. */
  artIndex?: number;
}

/**
 * Full-bleed background that follows the current map: the same art as the
 * scene card (dimmed), a map-coloured tint, and a dark gradient so all UI on
 * top stays readable. Purely visual; never intercepts touches.
 */
export function MapBackdrop({ variant = "screen", artIndex }: Props) {
  const { gameState } = useGame();
  const mapId = gameState.currentMap;
  const inDungeon = !!gameState.character?.inDungeon;
  const theme = getMapTheme(mapId, inDungeon);

  const pool = MAP_BG_IMAGES[mapId] ?? MAP_BG_IMAGES.m1;
  const idx = (artIndex ?? backdropState.artIndex) % pool.length;
  const source = pool[idx];

  const dim = variant === "sheet" ? 0.88 : 0.66;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {!inDungeon && <Image source={source} style={styles.img} resizeMode="cover" />}
      {/* map tint */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.deep, opacity: inDungeon ? 1 : variant === "sheet" ? 0.42 : 0.1 }]} />
      {/* readability gradient */}
      <LinearGradient
        colors={
          variant === "sheet"
            ? [`rgba(5,4,3,${dim})`, `rgba(5,4,3,${Math.min(dim + 0.08, 0.97)})`, `rgba(5,4,3,${Math.min(dim + 0.16, 0.98)})`]
            : ["rgba(5,4,3,0.88)", "rgba(5,4,3,0.18)", "rgba(5,4,3,0.2)", "rgba(5,4,3,0.94)"]
        }
        locations={variant === "sheet" ? undefined : [0, 0.28, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* accent glow rising from the ground */}
      <LinearGradient
        colors={[`rgba(${theme.glowRgb},0)`, `rgba(${theme.glowRgb},${variant === "sheet" ? 0.16 : 0.24})`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.ground}
      />
      {/* top accent hairline */}
      <LinearGradient
        colors={["transparent", theme.accent, "transparent"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.hairline}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  img: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%", opacity: 1 },
  ground: { position: "absolute", left: 0, right: 0, bottom: 0, height: "45%" },
  hairline: { position: "absolute", left: 0, right: 0, top: 0, height: 1.5, opacity: 0.7 },
});
