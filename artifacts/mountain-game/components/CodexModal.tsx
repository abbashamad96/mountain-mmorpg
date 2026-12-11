import React, { useMemo } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import { MAPS, useGame } from "@/context/GameContext";
import { FantasyButton } from "@/components/ui";

interface CodexModalProps {
  visible: boolean;
  onClose: () => void;
}

export function CodexModal({ visible, onClose }: CodexModalProps) {
  const { gameState } = useGame();
  const char = gameState.character;
  const codex = char.codex;

  const bestiaryEntries = useMemo(
    () => Object.values(codex.bestiary).sort((a, b) =>
      a.name.localeCompare(b.name) || b.kills - a.kills,
    ),
    [codex.bestiary],
  );

  const totalKills = bestiaryEntries.reduce((sum, entry) => sum + entry.kills, 0);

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
          <Text style={styles.subtitle}>Record the creatures you defeat across the mountain.</Text>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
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
  overlay: { flex: 1, backgroundColor: "rgba(5,4,3,0.82)", justifyContent: "flex-end" },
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
  title: { color: Colors.game.gold, fontSize: 17, fontFamily: "Cinzel_700Bold", textAlign: "center", letterSpacing: 2 },
  subtitle: { color: Colors.game.textMuted, fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center", marginTop: 4, marginBottom: 12 },
  scroll: { flexGrow: 0 },
  scrollContent: { gap: 9, paddingBottom: 8 },
  summaryRow: { flexDirection: "row", gap: 8, marginBottom: 2 },
  summaryCard: { flex: 1, backgroundColor: Colors.game.background, borderRadius: 9, borderWidth: 1, borderColor: Colors.game.border, alignItems: "center", paddingVertical: 9 },
  summaryValue: { color: Colors.game.goldLight, fontSize: 16, fontFamily: "Cinzel_700Bold" },
  summaryLabel: { color: Colors.game.textMuted, fontSize: 8, fontFamily: "Cinzel_700Bold", letterSpacing: 0.5, marginTop: 3 },
  bestiaryCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: Colors.game.border, backgroundColor: Colors.game.background },
  bestiaryIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: Colors.game.red + "22" },
  bestiaryIconText: { color: Colors.game.redLight, fontSize: 17 },
  bestiaryCopy: { flex: 1, minWidth: 0 },
  bestiaryName: { color: Colors.game.text, fontSize: 13, fontFamily: "Cinzel_700Bold" },
  bestiaryRarity: { color: Colors.game.goldLight, fontSize: 10, fontFamily: "Inter_600SemiBold", marginTop: 2 },
  bestiaryStats: { color: Colors.game.textMuted, fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 2 },
  emptyState: { alignItems: "center", paddingVertical: 50, gap: 7 },
  emptyIcon: { color: Colors.game.gold, fontSize: 28 },
  emptyTitle: { color: Colors.game.goldLight, fontSize: 12, fontFamily: "Cinzel_700Bold", letterSpacing: 1 },
  emptyText: { color: Colors.game.textMuted, fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },
  closeButton: { marginTop: 10 },
});