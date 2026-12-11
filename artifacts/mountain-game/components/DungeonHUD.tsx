import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";

interface DungeonHUDProps {
  currentHp: number;
  maxHp: number;
  dungeonLevel: number;
  dungeonGold: number;
  exploreCount: number;
  lootCount: number;
  onBagPress: () => void;
  ominousActive?: boolean;
  ominousWaiting?: boolean;
  ominousFailedMatches?: number;
}

export function DungeonHUD({
  currentHp,
  maxHp,
  dungeonLevel,
  dungeonGold,
  exploreCount,
  lootCount,
  onBagPress,
  ominousActive = false,
  ominousWaiting = false,
  ominousFailedMatches = 0,
}: DungeonHUDProps) {
  const pct = maxHp > 0 ? Math.max(0, Math.min(1, currentHp / maxHp)) : 0;
  const hpColor =
    pct > 0.5 ? "#22C55E" : pct > 0.25 ? "#F59E0B" : "#EF4444";

  const exploresLeft = 10 - (exploreCount % 10);

  return (
    <View style={ss.container}>
      <LinearGradient
        colors={["#1a0a2e", "#0d0617"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={ss.card}
      >
        {/* Dungeon Level + explores to next level */}
        <View style={ss.topRow}>
          <View style={ss.levelBadge}>
            <Text style={ss.levelText}>DUNGEON LV {dungeonLevel}</Text>
          </View>
          <Text style={ss.nextLvl}>Next in {exploresLeft} explores</Text>
          {(ominousActive || ominousWaiting) && (
            <View style={ss.ominousBadge}>
              <Text style={ss.ominousText}>{ominousWaiting ? "⚔ WAITING" : "✦ OMINOUS"}</Text>
            </View>
          )}
        </View>

        {/* HP Bar */}
        <View style={ss.hpRow}>
          <Text style={ss.hpLabel}>HP</Text>
          <View style={ss.barTrack}>
            <View
              style={[
                ss.barFill,
                { width: `${pct * 100}%` as any, backgroundColor: hpColor },
              ]}
            />
          </View>
          <Text style={[ss.hpText, { color: hpColor }]}>
            {currentHp}/{maxHp}
          </Text>
        </View>

        {/* Dungeon Gold + Bag button */}
        <View style={ss.goldRow}>
          <Text style={ss.goldIcon}>🪙</Text>
          <Text style={ss.goldText}>{dungeonGold.toLocaleString()}</Text>
          <Text style={ss.goldLabel}> dungeon gold</Text>
          <Pressable style={ss.bagBtn} onPress={onBagPress} hitSlop={6}>
            <Text style={ss.bagIcon}>🎒</Text>
            {lootCount > 0 && (
              <View style={ss.bagBadge}>
                <Text style={ss.bagBadgeText}>{lootCount > 99 ? "99+" : lootCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
        {ominousFailedMatches > 0 && (
          <Text style={ss.failedText}>Matchmaking range +{ominousFailedMatches} failed attempt{ominousFailedMatches === 1 ? "" : "s"}</Text>
        )}
      </LinearGradient>
    </View>
  );
}

const ss = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 2,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#6D28D9" + "88",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  levelBadge: {
    backgroundColor: "#6D28D9" + "33",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "#6D28D9" + "88",
  },
  levelText: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: "#A78BFA",
    letterSpacing: 0.5,
  },
  nextLvl: {
    flex: 1,
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  exitBtn: {
    backgroundColor: "#EF4444" + "22",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "#EF4444" + "88",
  },
  exitText: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: "#EF4444",
    letterSpacing: 0.3,
  },
  hpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  hpLabel: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textDim,
    width: 18,
  },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.game.surface,
    borderRadius: 4,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 4,
  },
  hpText: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    minWidth: 60,
    textAlign: "right",
  },
  goldRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  goldIcon: { fontSize: 12 },
  goldText: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
    marginLeft: 3,
  },
  goldLabel: {
    flex: 1,
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  bagBtn: {
    position: "relative",
    backgroundColor: "#6D28D9" + "33",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#6D28D9" + "88",
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  bagIcon: {
    fontSize: 14,
  },
  bagBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    backgroundColor: "#EF4444",
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  bagBadgeText: {
    fontSize: 8,
    fontFamily: "Cinzel_700Bold",
    color: "#fff",
  },
  ominousBadge: {
    backgroundColor: "#7F1D1D",
    borderColor: "#F87171",
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  ominousText: {
    color: "#FCA5A5",
    fontSize: 9,
    fontFamily: "Cinzel_700Bold",
    letterSpacing: 0.5,
  },
  failedText: {
    color: "#FCA5A5",
    fontSize: 9,
    fontFamily: "Inter_500Medium",
  },
});
