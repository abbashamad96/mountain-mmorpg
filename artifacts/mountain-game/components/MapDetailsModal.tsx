import React from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Colors from "@/constants/colors";
import { FantasyButton, OrnatePanel } from "@/components/ui";
import { GameMap, MapId } from "@/context/GameContext";

interface MapDetailsModalProps {
  visible: boolean;
  map: GameMap | null;
  currentMapId: string;
  gold: number;
  onClose: () => void;
  onTravel: (mapId: MapId, cost: number) => void;
}

export function MapDetailsModal({
  visible,
  map,
  currentMapId,
  gold,
  onClose,
  onTravel,
}: MapDetailsModalProps) {
  if (!map) return null;

  const isCurrent = currentMapId === map.id;
  const isLocked = map.cost > 0 && !isCurrent;
  const canAfford = gold >= map.cost;
  const ew = map.eventWeights;
  const totalEw = ew.gold_xp + ew.gather + ew.battle + ew.item_chest + ew.system || 1;

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.cardWrap}>
          <OrnatePanel padding={18} glow contentStyle={{ gap: 12 }}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.mapName}>{map.name}</Text>
              <Text style={styles.theme}>{map.theme}</Text>
            </View>

            {/* Encounter rates */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>ENCOUNTER RATES</Text>
              <View style={styles.rateRow}>
                <Text style={styles.rateKey}>Gold / XP</Text>
                <Text style={styles.rateVal}>{Math.round((ew.gold_xp / totalEw) * 100)}%</Text>
              </View>
              <View style={styles.rateRow}>
                <Text style={styles.rateKey}>Gather</Text>
                <Text style={styles.rateVal}>{Math.round((ew.gather / totalEw) * 100)}%</Text>
              </View>
              <View style={styles.rateRow}>
                <Text style={styles.rateKey}>Battle</Text>
                <Text style={styles.rateVal}>{Math.round((ew.battle / totalEw) * 100)}%</Text>
              </View>
              <View style={styles.rateRow}>
                <Text style={styles.rateKey}>Chest</Text>
                <Text style={styles.rateVal}>{Math.round((ew.item_chest / totalEw) * 100)}%</Text>
              </View>
            </View>

            {/* Material distribution */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>GATHER MATERIALS</Text>
              {Object.entries(map.gatherWeights)
                .filter(([, w]) => w > 0)
                .map(([mat, w]) => (
                  <View key={mat} style={styles.rateRow}>
                    <Text style={styles.rateKey}>{mat}</Text>
                    <Text style={styles.rateVal}>{w}%</Text>
                  </View>
                ))}
            </View>

            {/* Cost & travel */}
            {!isCurrent && (
              <View style={styles.travelSection}>
                {isLocked && (
                  <View style={styles.costRow}>
                    <Text style={styles.costKey}>Travel Cost</Text>
                    <Text style={[styles.costVal, !canAfford && styles.cannotAfford]}>
                      {map.cost.toLocaleString()} G
                    </Text>
                  </View>
                )}
                <FantasyButton
                  label={isCurrent ? "CURRENT REGION" : isLocked && !canAfford ? "NOT ENOUGH GOLD" : "TRAVEL"}
                  variant={isCurrent ? "dark" : isLocked && !canAfford ? "dark" : "gold"}
                  onPress={() => {
                    if (isCurrent || (isLocked && !canAfford)) return;
                    onTravel(map.id, map.cost);
                  }}
                  disabled={isCurrent || (isLocked && !canAfford)}
                  fullWidth
                />
              </View>
            )}
            {isCurrent && (
              <Text style={styles.currentNote}>You are currently in this region.</Text>
            )}

            <Pressable onPress={onClose} style={{ alignItems: "center", paddingTop: 4 }}>
              <Text style={{ fontSize: 12, color: Colors.game.textMuted, fontFamily: "Inter_500Medium" }}>
                Close
              </Text>
            </Pressable>
          </OrnatePanel>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: "rgba(7,4,9,0.85)",
    justifyContent: "center", alignItems: "center", padding: 20,
  },
  cardWrap: { width: "100%", maxWidth: 340 },
  header: { alignItems: "center", gap: 2 },
  mapName: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  theme: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  section: { gap: 4 },
  sectionTitle: {
    fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.game.textMuted,
    letterSpacing: 1.5, marginBottom: 2,
  },
  rateRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rateKey: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  rateVal: { fontSize: 11, fontFamily: "Inter_700Bold", color: Colors.game.text },
  travelSection: { gap: 8, paddingTop: 4 },
  costRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  costKey: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  costVal: { fontSize: 13, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  cannotAfford: { color: Colors.game.red },
  currentNote: {
    fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.game.green,
    textAlign: "center", paddingVertical: 4,
  },
});
