import React, { useState } from "react";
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
  const [confirmingTravel, setConfirmingTravel] = useState(false);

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
                {!confirmingTravel ? (
                  <FantasyButton
                    label={isLocked && !canAfford ? "NOT ENOUGH GOLD" : "TRAVEL"}
                    variant={isLocked && !canAfford ? "dark" : "gold"}
                    onPress={() => {
                      if (isLocked && !canAfford) return;
                      setConfirmingTravel(true);
                    }}
                    disabled={isLocked && !canAfford}
                    fullWidth
                  />
                ) : (
                  <View style={styles.confirmBox}>
                    <Text style={styles.confirmText}>
                      Travel to {map.name}?
                    </Text>
                    {isLocked && (
                      <Text style={styles.confirmCost}>
                        Cost: {map.cost.toLocaleString()} G
                      </Text>
                    )}
                    <View style={styles.confirmRow}>
                      <Pressable
                        style={[styles.confirmBtn, styles.confirmYes]}
                        onPress={() => {
                          setConfirmingTravel(false);
                          onTravel(map.id, map.cost);
                        }}
                      >
                        <Text style={styles.confirmYesTxt}>YES</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.confirmBtn, styles.confirmNo]}
                        onPress={() => setConfirmingTravel(false)}
                      >
                        <Text style={styles.confirmNoTxt}>NO</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            )}
            {isCurrent && (
              <View style={styles.currentBadge}>
                <Text style={styles.currentBadgeText}>CURRENT REGION</Text>
              </View>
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
    flex: 1, backgroundColor: "rgba(5,4,3,0.85)",
    justifyContent: "center", alignItems: "center", padding: 20,
  },
  cardWrap: { width: "100%", maxWidth: 340 },
  header: { alignItems: "center", gap: 2 },
  mapName: { fontSize: 18, fontFamily: "Cinzel_700Bold", color: Colors.game.gold },
  theme: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  section: { gap: 4 },
  sectionTitle: {
    fontSize: 10, fontFamily: "Cinzel_700Bold", color: Colors.game.textMuted,
    letterSpacing: 1.5, marginBottom: 2,
  },
  rateRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rateKey: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  rateVal: { fontSize: 11, fontFamily: "Cinzel_700Bold", color: Colors.game.text },
  travelSection: { gap: 8, paddingTop: 4 },
  costRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  costKey: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  costVal: { fontSize: 13, fontFamily: "Cinzel_700Bold", color: Colors.game.gold },
  cannotAfford: { color: Colors.game.red },
  currentBadge: {
    alignSelf: "center",
    backgroundColor: Colors.game.green + "22",
    borderRadius: 8, borderWidth: 1, borderColor: Colors.game.green + "55",
    paddingHorizontal: 14, paddingVertical: 6,
  },
  currentBadgeText: {
    fontSize: 11, fontFamily: "Cinzel_700Bold", color: Colors.game.green,
    letterSpacing: 0.5,
  },
  confirmBox: {
    alignItems: "center", gap: 8,
    padding: 12,
    backgroundColor: Colors.game.surfaceAlt,
    borderRadius: 10, borderWidth: 1, borderColor: Colors.game.border,
  },
  confirmText: {
    fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.game.text,
  },
  confirmCost: {
    fontSize: 12, fontFamily: "Cinzel_700Bold", color: Colors.game.gold,
  },
  confirmRow: {
    flexDirection: "row", gap: 10, width: "100%",
  },
  confirmBtn: {
    flex: 1, alignItems: "center",
    paddingVertical: 10, borderRadius: 8, borderWidth: 1,
  },
  confirmYes: {
    backgroundColor: Colors.game.green + "22",
    borderColor: Colors.game.green + "66",
  },
  confirmYesTxt: {
    fontSize: 13, fontFamily: "Cinzel_700Bold", color: Colors.game.green,
  },
  confirmNo: {
    backgroundColor: Colors.game.red + "18",
    borderColor: Colors.game.red + "55",
  },
  confirmNoTxt: {
    fontSize: 13, fontFamily: "Cinzel_700Bold", color: Colors.game.redLight,
  },
});
