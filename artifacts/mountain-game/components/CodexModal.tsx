import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import { MAPS, useGame } from "@/context/GameContext";
import {
  ACHIEVEMENTS,
  CodexCategory,
  getAchievementProgress,
  getAchievementRewardLabel,
} from "@/lib/codex";
import { FantasyButton } from "@/components/ui";

interface CodexModalProps {
  visible: boolean;
  onClose: () => void;
}

const CATEGORY_ORDER: CodexCategory[] = ["Hunter", "Explorer", "Dungeon", "Collector", "Merchant"];

function categoryColor(category: CodexCategory): string {
  if (category === "Hunter") return Colors.game.redLight;
  if (category === "Explorer") return Colors.game.green;
  if (category === "Dungeon") return Colors.game.purple;
  if (category === "Collector") return Colors.game.ember;
  return Colors.game.gold;
}

export function CodexModal({ visible, onClose }: CodexModalProps) {
  const { gameState, claimAchievement } = useGame();
  const [tab, setTab] = useState<"bestiary" | "achievements">("bestiary");
  const [notice, setNotice] = useState<string | null>(null);
  const char = gameState.character;
  const codex = char.codex;

  const bestiaryEntries = useMemo(
    () => Object.values(codex.bestiary).sort((a, b) =>
      a.name.localeCompare(b.name) || b.kills - a.kills,
    ),
    [codex.bestiary],
  );

  const totalKills = bestiaryEntries.reduce((sum, entry) => sum + entry.kills, 0);
  const completedAchievements = ACHIEVEMENTS.filter((achievement) =>
    codex.claimedAchievements.includes(achievement.id),
  ).length;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <LinearGradient
          colors={Colors.grad.panel}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.sheet}
        >
          <View style={styles.handle} />
          <Text style={styles.title}>CODEX</Text>
          <Text style={styles.subtitle}>Record your progress across the mountain.</Text>

          <View style={styles.tabs}>
            <Pressable
              style={[styles.tab, tab === "bestiary" && styles.tabActive]}
              onPress={() => {
                setTab("bestiary");
                setNotice(null);
              }}
            >
              <Text style={[styles.tabText, tab === "bestiary" && styles.tabTextActive]}>BESTIARY</Text>
            </Pressable>
            <Pressable
              style={[styles.tab, tab === "achievements" && styles.tabActive]}
              onPress={() => {
                setTab("achievements");
                setNotice(null);
              }}
            >
              <Text style={[styles.tabText, tab === "achievements" && styles.tabTextActive]}>ACHIEVEMENTS</Text>
              {completedAchievements > 0 && (
                <Text style={styles.tabCount}>{completedAchievements}</Text>
              )}
            </Pressable>
          </View>

          {notice && <Text style={styles.notice}>{notice}</Text>}

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {tab === "bestiary" ? (
              <>
                <View style={styles.summaryRow}>
                  <View style={styles.summaryCard}>
                    <Text style={styles.summaryValue}>{bestiaryEntries.length}</Text>
                    <Text style={styles.summaryLabel}>NPC TYPES</Text>
                  </View>
                  <View style={styles.summaryCard}>
                    <Text style={styles.summaryValue}>{totalKills.toLocaleString()}</Text>
                    <Text style={styles.summaryLabel}>VICTORIES</Text>
                  </View>
                  <View style={styles.summaryCard}>
                    <Text style={styles.summaryValue}>{char.bestDungeonDepth ?? 0}</Text>
                    <Text style={styles.summaryLabel}>BEST DEPTH</Text>
                  </View>
                </View>

                {bestiaryEntries.length === 0 ? (
                  <View style={styles.emptyState}>
                    <Text style={styles.emptyIcon}>◈</Text>
                    <Text style={styles.emptyTitle}>NO ENTRIES YET</Text>
                    <Text style={styles.emptyText}>Defeat NPCs to record them in your bestiary.</Text>
                  </View>
                ) : (
                  bestiaryEntries.map((entry) => (
                    <View key={`${entry.mapId}|${entry.name}|${entry.rarity}`} style={styles.bestiaryCard}>
                      <View style={styles.bestiaryIcon}>
                        <Text style={styles.bestiaryIconText}>⚔</Text>
                      </View>
                      <View style={styles.bestiaryCopy}>
                        <Text style={styles.bestiaryName}>{entry.name}</Text>
                        <Text style={styles.bestiaryRarity}>
                          {entry.rarity} · T{entry.highestTier} · {MAPS[entry.mapId as keyof typeof MAPS]?.name ?? entry.mapId}
                        </Text>
                        <Text style={styles.bestiaryStats}>
                          {entry.kills.toLocaleString()} victories
                          {entry.highestDungeonLevel > 0
                            ? ` · Depth ${entry.highestDungeonLevel}`
                            : ""}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </>
            ) : (
              CATEGORY_ORDER.map((category) => {
                const categoryAchievements = ACHIEVEMENTS.filter((achievement) => achievement.category === category);
                if (categoryAchievements.length === 0) return null;
                const color = categoryColor(category);
                return (
                  <View key={category} style={styles.achievementGroup}>
                    <Text style={[styles.groupTitle, { color }]}>{category.toUpperCase()}</Text>
                    {categoryAchievements.map((achievement) => {
                      const progress = getAchievementProgress(achievement, codex, gameState.enemiesDefeated ?? 0);
                      const complete = progress >= achievement.target;
                      const claimed = codex.claimedAchievements.includes(achievement.id);
                      const progressText = `${Math.min(progress, achievement.target).toLocaleString()} / ${achievement.target.toLocaleString()}`;
                      return (
                        <View key={achievement.id} style={[styles.achievementCard, claimed && styles.achievementClaimed]}>
                          <View style={styles.achievementTop}>
                            <View style={styles.achievementCopy}>
                              <Text style={[styles.achievementTitle, { color: claimed ? Colors.game.green : Colors.game.text }]}>
                                {claimed ? "✓ " : ""}{achievement.title}
                              </Text>
                              <Text style={styles.achievementDescription}>{achievement.description}</Text>
                            </View>
                            {!claimed && complete && (
                              <Pressable
                                style={[styles.claimButton, { borderColor: color }]}
                                onPress={() => {
                                  const result = claimAchievement(achievement.id);
                                  setNotice(result.ok ? `${achievement.title} reward claimed.` : (result.reason ?? "Unable to claim reward."));
                                }}
                              >
                                <Text style={[styles.claimButtonText, { color }]}>CLAIM</Text>
                              </Pressable>
                            )}
                          </View>
                          <View style={styles.progressTrack}>
                            <View
                              style={[
                                styles.progressFill,
                                { width: `${Math.min(1, progress / achievement.target) * 100}%`, backgroundColor: color },
                              ]}
                            />
                          </View>
                          <View style={styles.achievementBottom}>
                            <Text style={styles.progressText}>{progressText}</Text>
                            <Text style={styles.rewardText}>Reward: {getAchievementRewardLabel(achievement.reward)}</Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                );
              })
            )}
            {tab === "achievements" && codex.unlockedTitles.length > 0 && (
              <View style={styles.titlesCard}>
                <Text style={styles.groupTitle}>UNLOCKED TITLES</Text>
                <Text style={styles.titlesText}>{codex.unlockedTitles.join("  ·  ")}</Text>
              </View>
            )}
          </ScrollView>

          <FantasyButton
            style={styles.closeButton}
            size="md"
            fullWidth
            variant="dark"
            icon="close"
            label="CLOSE"
            onPress={onClose}
          />
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(7,4,9,0.82)", justifyContent: "flex-end" },
  sheet: {
    maxHeight: "92%",
    minHeight: 420,
    padding: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.game.gold + "55",
  },
  handle: { width: 44, height: 4, borderRadius: 2, alignSelf: "center", backgroundColor: Colors.game.gold + "66", marginBottom: 12 },
  title: { color: Colors.game.gold, fontSize: 17, fontFamily: "Inter_700Bold", textAlign: "center", letterSpacing: 2 },
  subtitle: { color: Colors.game.textMuted, fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center", marginTop: 4, marginBottom: 12 },
  tabs: { flexDirection: "row", gap: 8, marginBottom: 10 },
  tab: { flex: 1, minHeight: 36, borderRadius: 8, borderWidth: 1, borderColor: Colors.game.border, backgroundColor: Colors.game.background, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 5 },
  tabActive: { borderColor: Colors.game.gold, backgroundColor: Colors.game.gold + "18" },
  tabText: { color: Colors.game.textMuted, fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 0.8 },
  tabTextActive: { color: Colors.game.gold },
  tabCount: { color: Colors.game.green, fontSize: 10, fontFamily: "Inter_700Bold" },
  notice: { color: Colors.game.greenLight, fontSize: 11, fontFamily: "Inter_600SemiBold", textAlign: "center", marginBottom: 8 },
  scroll: { flexGrow: 0 },
  scrollContent: { gap: 9, paddingBottom: 8 },
  summaryRow: { flexDirection: "row", gap: 8, marginBottom: 2 },
  summaryCard: { flex: 1, backgroundColor: Colors.game.background, borderRadius: 9, borderWidth: 1, borderColor: Colors.game.border, alignItems: "center", paddingVertical: 9 },
  summaryValue: { color: Colors.game.goldLight, fontSize: 16, fontFamily: "Inter_700Bold" },
  summaryLabel: { color: Colors.game.textMuted, fontSize: 8, fontFamily: "Inter_700Bold", letterSpacing: 0.5, marginTop: 3 },
  bestiaryCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: Colors.game.border, backgroundColor: Colors.game.background },
  bestiaryIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: Colors.game.red + "22" },
  bestiaryIconText: { color: Colors.game.redLight, fontSize: 17 },
  bestiaryCopy: { flex: 1, minWidth: 0 },
  bestiaryName: { color: Colors.game.text, fontSize: 13, fontFamily: "Inter_700Bold" },
  bestiaryRarity: { color: Colors.game.goldLight, fontSize: 10, fontFamily: "Inter_600SemiBold", marginTop: 2 },
  bestiaryStats: { color: Colors.game.textMuted, fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 2 },
  achievementGroup: { gap: 7 },
  groupTitle: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1.1, marginTop: 4 },
  achievementCard: { padding: 10, borderRadius: 10, borderWidth: 1, borderColor: Colors.game.border, backgroundColor: Colors.game.background, gap: 8 },
  achievementClaimed: { borderColor: Colors.game.green + "66", backgroundColor: Colors.game.green + "0D" },
  achievementTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  achievementCopy: { flex: 1, minWidth: 0 },
  achievementTitle: { fontSize: 12, fontFamily: "Inter_700Bold" },
  achievementDescription: { color: Colors.game.textMuted, fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 2 },
  claimButton: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6 },
  claimButtonText: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 0.6 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: Colors.game.surfaceHi, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  achievementBottom: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  progressText: { color: Colors.game.textDim, fontSize: 9, fontFamily: "Inter_600SemiBold" },
  rewardText: { flex: 1, color: Colors.game.textMuted, fontSize: 9, fontFamily: "Inter_400Regular", textAlign: "right" },
  titlesCard: { padding: 10, borderRadius: 10, borderWidth: 1, borderColor: Colors.game.gold + "55", backgroundColor: Colors.game.gold + "0D" },
  titlesText: { color: Colors.game.goldLight, fontSize: 11, fontFamily: "Inter_600SemiBold", lineHeight: 17, marginTop: 3 },
  emptyState: { alignItems: "center", paddingVertical: 50, gap: 7 },
  emptyIcon: { color: Colors.game.gold, fontSize: 28 },
  emptyTitle: { color: Colors.game.goldLight, fontSize: 12, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  emptyText: { color: Colors.game.textMuted, fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
  closeButton: { marginTop: 10 },
});