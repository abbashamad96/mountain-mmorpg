import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { OrnatePanel, FantasyButton } from "@/components/ui";

interface DungeonEntryModalProps {
  visible: boolean;
  gold: number;
  playerLevel: number;
  onConfirm: () => void;
  onClose: () => void;
}

const ENTRY_COST = 50_000;
const ENTRY_LEVEL = 200;

export function DungeonEntryModal({ visible, gold, playerLevel, onConfirm, onClose }: DungeonEntryModalProps) {
  const canAfford = gold >= ENTRY_COST;
  const meetsLevel = playerLevel >= ENTRY_LEVEL;
  const canEnter = canAfford && meetsLevel;

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={ss.overlay}>
        <View style={ss.wrap}>
          <OrnatePanel padding={20} glow contentStyle={{ gap: 14 }}>
            <Text style={ss.title}>⚔ Infinite Dungeon</Text>
            <Text style={ss.subtitle}>Enter at your own risk</Text>

            <View style={ss.section}>
              <Text style={ss.rule}>• Requires level 200 to enter</Text>
              <Text style={ss.rule}>• Entry fee: 50,000 🪙 gold</Text>
              <Text style={ss.rule}>• Separate HP bar — fights carry over damage</Text>
              <Text style={ss.rule}>• Separate inventory — items returned on exit</Text>
              <Text style={ss.rule}>• Escape to collect your loot anytime</Text>
              <Text style={ss.rule}>• Death loses 50% of everything you gathered</Text>
            </View>

            <View style={ss.reqRow}>
              <View style={ss.reqItem}>
                <Text style={ss.reqLabel}>Level</Text>
                <Text style={[ss.reqVal, !meetsLevel && { color: Colors.game.red }]}>
                  {playerLevel} / {ENTRY_LEVEL}
                </Text>
              </View>
              <View style={ss.reqDivider} />
              <View style={ss.reqItem}>
                <Text style={ss.reqLabel}>Gold</Text>
                <Text style={[ss.reqVal, !canAfford && { color: Colors.game.red }]}>
                  {gold.toLocaleString()} 🪙
                </Text>
              </View>
            </View>

            {!meetsLevel && (
              <Text style={ss.insufficient}>
                Need level {ENTRY_LEVEL} — you are level {playerLevel}
              </Text>
            )}
            {meetsLevel && !canAfford && (
              <Text style={ss.insufficient}>
                Need {(ENTRY_COST - gold).toLocaleString()} more gold
              </Text>
            )}

            <View style={ss.btnRow}>
              <FantasyButton
                label="Cancel"
                variant="ruby"
                size="md"
                onPress={onClose}
              />
              <FantasyButton
                label="Enter Dungeon"
                variant="gold"
                size="md"
                disabled={!canEnter}
                onPress={() => {
                  if (canEnter) { onConfirm(); onClose(); }
                }}
              />
            </View>
          </OrnatePanel>
        </View>
      </View>
    </Modal>
  );
}

const ss = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(5,4,3,0.88)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  wrap: { width: "100%", maxWidth: 360 },
  title: {
    fontSize: 22,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
    marginTop: -6,
  },
  section: { gap: 5 },
  rule: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.game.text,
    lineHeight: 18,
  },
  reqRow: {
    flexDirection: "row",
    backgroundColor: Colors.game.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.game.gold + "44",
    overflow: "hidden",
  },
  reqItem: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    gap: 3,
  },
  reqDivider: {
    width: 1,
    backgroundColor: Colors.game.gold + "33",
  },
  reqLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    color: Colors.game.textDim,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  reqVal: {
    fontSize: 14,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
  },
  insufficient: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: Colors.game.red,
    textAlign: "center",
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
    marginTop: 4,
  },
});
