import React, { useEffect, useRef } from "react";
import {
  Animated as RNAnimated,
  Image,
  ImageSourcePropType,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@/components/ui/Icons";
import Colors from "@/constants/colors";
import { getMapTheme } from "@/lib/mapTheme";
import { MapId, SceneType } from "@/context/GameContext";

// ── Per-map background image pools (10 images per map) ─────────────────────────
export const MAP_BG_IMAGES: Record<MapId, ImageSourcePropType[]> = {
  m1: [
    require("@/assets/images/maps/m1_bg1.png"),
    require("@/assets/images/maps/m1_bg2.png"),
    require("@/assets/images/maps/m1_bg3.png"),
    require("@/assets/images/maps/m1_bg4.png"),
    require("@/assets/images/maps/m1_bg5.png"),
    require("@/assets/images/maps/m1_bg6.png"),
    require("@/assets/images/maps/m1_bg7.png"),
    require("@/assets/images/maps/m1_bg8.png"),
    require("@/assets/images/maps/m1_bg9.png"),
    require("@/assets/images/maps/m1_bg10.png"),
  ],
  m2: [
    require("@/assets/images/maps/m2_bg1.png"),
    require("@/assets/images/maps/m2_bg2.png"),
    require("@/assets/images/maps/m2_bg3.png"),
    require("@/assets/images/maps/m2_bg4.png"),
    require("@/assets/images/maps/m2_bg5.png"),
    require("@/assets/images/maps/m2_bg6.png"),
    require("@/assets/images/maps/m2_bg7.png"),
    require("@/assets/images/maps/m2_bg8.png"),
    require("@/assets/images/maps/m2_bg9.png"),
    require("@/assets/images/maps/m2_bg10.png"),
  ],
  m3: [
    require("@/assets/images/maps/m3_bg1.png"),
    require("@/assets/images/maps/m3_bg2.png"),
    require("@/assets/images/maps/m3_bg3.png"),
    require("@/assets/images/maps/m3_bg4.png"),
    require("@/assets/images/maps/m3_bg5.png"),
    require("@/assets/images/maps/m3_bg6.png"),
    require("@/assets/images/maps/m3_bg7.png"),
    require("@/assets/images/maps/m3_bg8.png"),
    require("@/assets/images/maps/m3_bg9.png"),
    require("@/assets/images/maps/m3_bg10.png"),
  ],
  m4: [
    require("@/assets/images/maps/m4_bg1.png"),
    require("@/assets/images/maps/m4_bg2.png"),
    require("@/assets/images/maps/m4_bg3.png"),
    require("@/assets/images/maps/m4_bg4.png"),
    require("@/assets/images/maps/m4_bg5.png"),
    require("@/assets/images/maps/m4_bg6.png"),
    require("@/assets/images/maps/m4_bg7.png"),
    require("@/assets/images/maps/m4_bg8.png"),
    require("@/assets/images/maps/m4_bg9.png"),
    require("@/assets/images/maps/m4_bg10.png"),
  ],
  m5: [
    require("@/assets/images/maps/m5_bg1.png"),
    require("@/assets/images/maps/m5_bg2.png"),
    require("@/assets/images/maps/m5_bg3.png"),
    require("@/assets/images/maps/m5_bg4.png"),
    require("@/assets/images/maps/m5_bg5.png"),
    require("@/assets/images/maps/m5_bg6.png"),
    require("@/assets/images/maps/m5_bg7.png"),
    require("@/assets/images/maps/m5_bg8.png"),
    require("@/assets/images/maps/m5_bg9.png"),
    require("@/assets/images/maps/m5_bg10.png"),
  ],
  m6: [
    require("@/assets/images/maps/m6_bg1.png"),
    require("@/assets/images/maps/m6_bg2.png"),
    require("@/assets/images/maps/m6_bg3.png"),
    require("@/assets/images/maps/m6_bg4.png"),
    require("@/assets/images/maps/m6_bg5.png"),
    require("@/assets/images/maps/m6_bg6.png"),
    require("@/assets/images/maps/m6_bg7.png"),
    require("@/assets/images/maps/m6_bg8.png"),
    require("@/assets/images/maps/m6_bg9.png"),
    require("@/assets/images/maps/m6_bg10.png"),
  ],
  m7: [
    require("@/assets/images/maps/m7_bg1.png"),
    require("@/assets/images/maps/m7_bg2.png"),
    require("@/assets/images/maps/m7_bg3.png"),
    require("@/assets/images/maps/m7_bg4.png"),
    require("@/assets/images/maps/m7_bg5.png"),
    require("@/assets/images/maps/m7_bg6.png"),
    require("@/assets/images/maps/m7_bg7.png"),
    require("@/assets/images/maps/m7_bg8.png"),
    require("@/assets/images/maps/m7_bg9.png"),
    require("@/assets/images/maps/m7_bg10.png"),
  ],
  m8: [
    require("@/assets/images/maps/m8_bg1.png"),
    require("@/assets/images/maps/m8_bg2.png"),
    require("@/assets/images/maps/m8_bg3.png"),
    require("@/assets/images/maps/m8_bg4.png"),
    require("@/assets/images/maps/m8_bg5.png"),
    require("@/assets/images/maps/m8_bg6.png"),
    require("@/assets/images/maps/m8_bg7.png"),
    require("@/assets/images/maps/m8_bg8.png"),
    require("@/assets/images/maps/m8_bg9.png"),
    require("@/assets/images/maps/m8_bg10.png"),
  ],
};

export const BG_IMAGES_COUNT = 10;

const SCENE_TINT: Record<SceneType, string> = {
  default: "transparent",
  storm: "rgba(30,60,140,0.3)",
  treasure: "rgba(160,120,0,0.2)",
  combat: "rgba(160,20,20,0.35)",
  ruins: "rgba(80,60,30,0.3)",
  forest: "rgba(10,80,20,0.35)",
  snow: "rgba(180,210,255,0.3)",
  dungeon: "rgba(60,10,100,0.45)",
  volcanic: "rgba(200,60,10,0.35)",
  night: "rgba(5,5,40,0.55)",
};

const MAP_LOCATION: Record<MapId, { label: string; subtitle: string }> = {
  m1: {
    label: "Verdant Summit",
    subtitle: "Mountain forest trails wind past ancient pines and moss-covered stone.",
  },
  m2: {
    label: "Iron Peak",
    subtitle: "Windswept mining tunnels cut deep into the ore-rich mountain top.",
  },
  m3: {
    label: "Blood Moor",
    subtitle: "Fetid swamps stretch beneath a blood-red sky, thick with danger.",
  },
  m4: {
    label: "Whispering Isle",
    subtitle: "Salt winds carry whispers across the tide pools of this lonely island.",
  },
  m5: {
    label: "Scorched Dunes",
    subtitle: "Endless dunes shimmer under a merciless desert sun.",
  },
  m6: {
    label: "Crimson Ruins",
    subtitle: "Crumbling castle ruins hold the secrets of a fallen ancient empire.",
  },
  m7: {
    label: "Aether City",
    subtitle: "Floating spires and arcane light define this ancient city in the sky.",
  },
  m8: {
    label: "Golden Fields",
    subtitle: "Golden wheat sways beneath open skies across peaceful farmland.",
  },
};

const DUNGEON_SUBTITLES = [
  "Twisting corridors echo with the screams of those who came before.",
  "Ancient runes pulse with malevolent energy in the suffocating dark.",
  "Something breathes in the shadows — it knows you are here.",
  "The deeper you go, the heavier the silence becomes.",
  "Bones litter the floor. Wealth beyond measure lies just ahead.",
];

interface SceneViewProps {
  scene: SceneType;
  artIndex: number;
  mapId: MapId;
  isDungeon?: boolean;
  dungeonLevel?: number;
}

export function SceneView({ scene, artIndex, mapId, isDungeon = false, dungeonLevel = 0 }: SceneViewProps) {
  const fadeAnim = useRef(new RNAnimated.Value(1)).current;
  const prevArtIndex = useRef(artIndex);

  // Crossfade when the background image cycles
  useEffect(() => {
    if (prevArtIndex.current !== artIndex) {
      prevArtIndex.current = artIndex;
      RNAnimated.sequence([
        RNAnimated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
        RNAnimated.timing(fadeAnim, { toValue: 1, duration: 450, useNativeDriver: true }),
      ]).start();
    }
  }, [artIndex]);

  const bgPool = MAP_BG_IMAGES[mapId];
  const bgIndex = artIndex % bgPool.length;
  const bgImage = bgPool[bgIndex];
  const location = MAP_LOCATION[mapId];

  // Warm the current and next scene image while the current one is visible.
  // Loading the whole map pool up front makes the first screen heavier and
  // wastes work for maps the player may never visit.
  useEffect(() => {
    const nextImage = bgPool[(bgIndex + 1) % bgPool.length];
    const sources = [bgImage, nextImage].filter(
      (source): source is number => typeof source === "number",
    );
    if (sources.length === 0) return;
    Promise.all(
      sources.map((source) =>
        Image.prefetch(Image.resolveAssetSource(source).uri),
      ),
    ).catch((error: unknown) => {
      console.warn("[SceneView] Could not preload scene art", error);
    });
  }, [artIndex, bgIndex, bgImage, bgPool]);

  const dungeonSubtitle = DUNGEON_SUBTITLES[dungeonLevel % DUNGEON_SUBTITLES.length];

  const theme = getMapTheme(mapId, isDungeon);
  const frameColors: [string, string] = isDungeon
    ? ["#5a0080", "#1a0030"]
    : [Colors.game.goldBright, Colors.game.goldDark];

  return (
    <View style={[styles.wrapper, isDungeon ? styles.wrapperDungeon : { shadowColor: "#FF9A3C" }]}>
      <LinearGradient
        colors={frameColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.frame}
      >
        <RNAnimated.View style={[styles.sceneContainer, { opacity: fadeAnim }]}>
          <View style={styles.pressable}>
            <Image source={bgImage} style={styles.img} resizeMode="cover" />

            {/* Mood tint */}
            {SCENE_TINT[scene] !== "transparent" && (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: SCENE_TINT[scene] }]} />
            )}

            {/* Extra dungeon darkness overlay */}
            {isDungeon && (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(20,0,40,0.35)" }]} />
            )}

            {/* Cinematic vignette */}
            <LinearGradient
              colors={["rgba(6,5,4,0.55)", "rgba(6,5,4,0)", "rgba(6,5,4,0.85)"]}
              locations={[0, 0.4, 1]}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />

            {/* Scene label — top-left banner */}
            <View style={styles.labelArea} pointerEvents="none">
              {isDungeon ? (
                <>
                  <View style={[styles.labelBadge, styles.labelBadgeDungeon]}>
                    <Ionicons name="skull" size={11} color="#d080ff" />
                    <Text style={[styles.labelText, styles.labelTextDungeon]}>
                      Infinite Dungeon — Depth {dungeonLevel}
                    </Text>
                  </View>
                  <Text style={styles.subtitleText}>{dungeonSubtitle}</Text>
                </>
              ) : (
                <>
                  <View style={[styles.labelBadge, { borderColor: Colors.game.goldDark }]}>
                    <Ionicons name="location" size={11} color={theme.accentLight} />
                    <Text style={styles.labelText}>{location.label}</Text>
                  </View>
                  <Text style={styles.subtitleText}>{location.subtitle}</Text>
                </>
              )}
            </View>
          </View>
        </RNAnimated.View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 20,
    shadowColor: Colors.game.gold,
    shadowOpacity: 0.2,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    width: "100%",
    height: 200,
  },
  wrapperDungeon: {
    shadowColor: "#9000cc",
    shadowOpacity: 0.5,
    shadowRadius: 18,
  },
  frame: {
    borderRadius: 20,
    padding: 2,
    width: "100%",
    height: 200,
  },
  sceneContainer: { width: "100%", height: 196, borderRadius: 18, overflow: "hidden" },
  pressable: {
    width: "100%",
    height: 196,
    position: "relative",
    overflow: "hidden",
  },
  img: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    width: "100%",
    height: "100%",
  },
  labelArea: {
    position: "absolute",
    top: 12, left: 12, right: 12,
  },
  labelBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(10,8,7,0.78)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.game.gold,
    marginBottom: 5,
  },
  labelBadgeDungeon: {
    borderColor: "#9000cc",
    backgroundColor: "rgba(20,0,40,0.85)",
  },
  labelText: {
    fontSize: 11, fontFamily: "Cinzel_700Bold",
    color: Colors.game.goldLight, letterSpacing: 1.2, textTransform: "uppercase",
  },
  labelTextDungeon: {
    color: "#d080ff",
  },
  subtitleText: {
    fontSize: 12, fontFamily: "Inter_400Regular",
    color: Colors.game.text, opacity: 0.9,
    textShadowColor: "rgba(0,0,0,0.9)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
