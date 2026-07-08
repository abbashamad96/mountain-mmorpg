import React from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { OrnatePanel, FantasyButton } from "@/components/ui";
import { MaterialEntry, GameItem, ItemChest, Potion } from "@/context/GameContext";
import { formatItemName } from "@/lib/items";

// ─── Exit-offer (5% on gold/xp event) ────────────────────────────────────────

interface DungeonExitOfferProps {
  visible: boolean;
  dungeonLevel: number;
  dungeonGold: number;
  onStay: () => void;
  onExit: () => void;
}

export function DungeonExitOfferModal({
  visible,
  dungeonLevel,
  dungeonGold,
  onStay,
  onExit,
}: DungeonExitOfferProps) {
  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={ss.overlay}>
        <View style={ss.wrap}>
          <OrnatePanel padding={20} glow contentStyle={{ gap: 14 }}>
            <Text style={ss.title}>⛩ Exit Portal</Text>
            <Text style={ss.body}>
              A glowing portal shimmers ahead. You can leave the dungeon now and
              keep everything you've collected.
            </Text>

            <View style={ss.statCard}>
              <Text style={ss.statLabel}>Dungeon Level</Text>
              <Text style={ss.statVal}>{dungeonLevel}</Text>
            </View>
            <View style={ss.statCard}>
              <Text style={ss.statLabel}>Dungeon Gold</Text>
              <Text style={[ss.statVal, { color: Colors.game.gold }]}>
                {dungeonGold.toLocaleString()} 🪙
              </Text>
            </View>

            <Text style={ss.hint}>All your dungeon items and gold will be moved to your main inventory.</Text>

            <View style={ss.btnRow}>
              <FantasyButton label="Keep Going" variant="amethyst" size="md" onPress={onStay} />
              <FantasyButton label="Exit Dungeon" variant="gold" size="md" onPress={onExit} />
            </View>
          </OrnatePanel>
        </View>
      </View>
    </Modal>
  );
}

// ─── Death modal ─────────────────────────────────────────────────────────────

interface DungeonDeathModalProps {
  visible: boolean;
  dungeonLevel: number;
  goldKept: number;
  goldLost: number;
  survivingMaterials: MaterialEntry[];
  survivingItems: GameItem[];
  survivingChests: ItemChest[];
  survivingPotions: Potion[];
  onClose: () => void;
}

export function DungeonDeathModal({
  visible,
  dungeonLevel,
  goldKept,
  goldLost,
  survivingMaterials,
  survivingItems,
  survivingChests,
  survivingPotions,
  onClose,
}: DungeonDeathModalProps) {
  const totalSurvivedItems = survivingItems.length + survivingChests.length + survivingPotions.length + survivingMaterials.length;

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={ss.overlay}>
        <View style={ss.wrap}>
          <OrnatePanel padding={20} glow contentStyle={{ gap: 12 }}>
            <Text style={[ss.title, { color: "#EF4444" }]}>💀 Defeated</Text>
            <Text style={ss.body}>
              You were slain in the Infinite Dungeon at Level {dungeonLevel}.
              Half your gathered loot was lost.
            </Text>

            <View style={ss.row}>
              <Text style={ss.statLabel}>Gold kept</Text>
              <Text style={[ss.statVal, { color: Colors.game.gold }]}>{goldKept.toLocaleString()} 🪙</Text>
            </View>
            <View style={ss.row}>
              <Text style={ss.statLabel}>Gold lost</Text>
              <Text style={[ss.statVal, { color: "#EF4444" }]}>-{goldLost.toLocaleString()} 🪙</Text>
            </View>

            {totalSurvivedItems > 0 && (
              <View style={ss.section}>
                <Text style={ss.sectionTitle}>ITEMS RECOVERED</Text>
                <ScrollView style={{ maxHeight: 150 }} showsVerticalScrollIndicator={false}>
                  {survivingMaterials.map((e, i) => (
                    <Text key={i} style={ss.item}>
                      • {e.material.rarity} {e.material.type} T{e.material.version} ×{e.count}
                    </Text>
                  ))}
                  {survivingItems.map((item) => (
                    <Text key={item.id} style={ss.item}>• {formatItemName(item)}</Text>
                  ))}
                  {survivingChests.map((c) => (
                    <Text key={c.id} style={ss.item}>• {c.rarity} Chest T{c.tier}</Text>
                  ))}
                  {survivingPotions.map((p) => (
                    <Text key={p.id} style={ss.item}>• {p.rarity} {p.type} Potion</Text>
                  ))}
                </ScrollView>
              </View>
            )}

            {totalSurvivedItems === 0 && (
              <Text style={ss.hint}>Nothing was recovered from the dungeon.</Text>
            )}

            <FantasyButton label="Return to World" variant="ruby" size="md" onPress={onClose} />
          </OrnatePanel>
        </View>
      </View>
    </Modal>
  );
}

// ─── Exit summary modal ───────────────────────────────────────────────────────

interface DungeonExitSummaryProps {
  visible: boolean;
  dungeonLevel: number;
  dungeonGold: number;
  materials: MaterialEntry[];
  items: GameItem[];
  chests: ItemChest[];
  potions: Potion[];
  onClose: () => void;
}

export function DungeonExitSummaryModal({
  visible,
  dungeonLevel,
  dungeonGold,
  materials,
  items,
  chests,
  potions,
  onClose,
}: DungeonExitSummaryProps) {
  const totalItems = items.length + chests.length + potions.length + materials.length;

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={ss.overlay}>
        <View style={ss.wrap}>
          <OrnatePanel padding={20} glow contentStyle={{ gap: 12 }}>
            <Text style={ss.title}>🏆 Dungeon Cleared!</Text>
            <Text style={ss.body}>You escaped Level {dungeonLevel} of the Infinite Dungeon. All loot transferred to your inventory.</Text>

            <View style={ss.row}>
              <Text style={ss.statLabel}>Gold earned</Text>
              <Text style={[ss.statVal, { color: Colors.game.gold }]}>{dungeonGold.toLocaleString()} 🪙</Text>
            </View>

            {totalItems > 0 && (
              <View style={ss.section}>
                <Text style={ss.sectionTitle}>ITEMS TRANSFERRED</Text>
                <ScrollView style={{ maxHeight: 160 }} showsVerticalScrollIndicator={false}>
                  {materials.map((e, i) => (
                    <Text key={i} style={ss.item}>
                      • {e.material.rarity} {e.material.type} T{e.material.version} ×{e.count}
                    </Text>
                  ))}
                  {items.map((item) => (
                    <Text key={item.id} style={ss.item}>• {formatItemName(item)}</Text>
                  ))}
                  {chests.map((c) => (
                    <Text key={c.id} style={ss.item}>• {c.rarity} Chest T{c.tier}</Text>
                  ))}
                  {potions.map((p) => (
                    <Text key={p.id} style={ss.item}>• {p.rarity} {p.type} Potion</Text>
                  ))}
                </ScrollView>
              </View>
            )}

            {totalItems === 0 && dungeonGold === 0 && (
              <Text style={ss.hint}>Nothing was gathered this run.</Text>
            )}

            <FantasyButton label="Continue" variant="gold" size="md" onPress={onClose} />
          </OrnatePanel>
        </View>
      </View>
    </Modal>
  );
}

const ss = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(7,4,9,0.90)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  wrap: { width: "100%", maxWidth: 360 },
  title: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.game.gold,
    textAlign: "center",
  },
  body: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.game.text,
    textAlign: "center",
    lineHeight: 19,
  },
  statCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: Colors.game.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.game.gold + "33",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.game.textDim,
  },
  statVal: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: Colors.game.text,
  },
  section: { gap: 4 },
  sectionTitle: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 0.8,
  },
  item: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.game.text,
    lineHeight: 18,
  },
  hint: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
  },
});
