import React, { useEffect, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { OrnatePanel, FantasyButton } from "@/components/ui";
import { MaterialEntry, GameItem, ItemChest, Potion, RARITY_COLORS } from "@/context/GameContext";
import { formatItemName } from "@/lib/items";

// ─── Rarity helpers ───────────────────────────────────────────────────────────

function rc(rarity: string): string {
  return (RARITY_COLORS as Record<string, string>)[rarity] ?? "#9CA3AF";
}

function materialEmoji(type: string): string {
  const t = type.toLowerCase();
  if (t.includes("ore") || t.includes("metal") || t.includes("ingot") || t.includes("crystal") || t.includes("shard")) return "💎";
  if (t.includes("wood") || t.includes("timber") || t.includes("log") || t.includes("bark")) return "🪵";
  if (t.includes("herb") || t.includes("plant") || t.includes("leaf") || t.includes("flower")) return "🌿";
  if (t.includes("leather") || t.includes("hide") || t.includes("fiber") || t.includes("cloth") || t.includes("silk")) return "🧵";
  if (t.includes("stone") || t.includes("rock") || t.includes("coal")) return "🪨";
  return "🔹";
}

function itemEmoji(slot: string): string {
  const s = (slot ?? "").toLowerCase();
  if (s.includes("sword") || s.includes("dagger") || s.includes("axe") || s.includes("staff") || s.includes("weapon") || s.includes("wand")) return "⚔️";
  if (s.includes("shield")) return "🛡️";
  if (s.includes("helm") || s.includes("head") || s.includes("hat") || s.includes("cap")) return "⛑️";
  if (s.includes("chest") || s.includes("armor") || s.includes("body") || s.includes("robe")) return "🥋";
  if (s.includes("glove") || s.includes("hand") || s.includes("gauntlet")) return "🧤";
  if (s.includes("boot") || s.includes("shoe") || s.includes("foot") || s.includes("leg") || s.includes("greave")) return "👢";
  if (s.includes("ring")) return "💍";
  if (s.includes("neck") || s.includes("amulet") || s.includes("pendant")) return "📿";
  return "⚔️";
}

function potionEmoji(type: string): string {
  const t = (type ?? "").toLowerCase();
  if (t.includes("heal") || t.includes("health") || t.includes("hp")) return "❤️";
  if (t.includes("mana") || t.includes("mp")) return "💙";
  if (t.includes("speed") || t.includes("haste")) return "⚡";
  if (t.includes("strength") || t.includes("power") || t.includes("attack")) return "💪";
  if (t.includes("shield") || t.includes("defense") || t.includes("protection")) return "🛡️";
  return "🧪";
}

// ─── Grid cells ───────────────────────────────────────────────────────────────

function MaterialCell({ entry }: { entry: MaterialEntry }) {
  const color = rc(entry.material.rarity);
  return (
    <View style={[gs.cell, { borderColor: color + "55", backgroundColor: color + "18" }]}>
      <Text style={gs.cellIcon}>{materialEmoji(entry.material.type)}</Text>
      <Text style={[gs.cellName, { color }]} numberOfLines={1}>{entry.material.type}</Text>
      <Text style={gs.cellSub} numberOfLines={1}>T{entry.material.version} ×{entry.count}</Text>
    </View>
  );
}

function ItemCell({ item }: { item: GameItem }) {
  const color = rc(item.rarity);
  const label = formatItemName(item);
  return (
    <View style={[gs.cell, { borderColor: color + "55", backgroundColor: color + "18" }]}>
      <Text style={gs.cellIcon}>{itemEmoji(item.slot)}</Text>
      <Text style={[gs.cellName, { color }]} numberOfLines={1}>{item.name.split(" ").slice(-1)[0]}</Text>
      <Text style={gs.cellSub} numberOfLines={1}>{item.rarity}</Text>
    </View>
  );
}

function ChestCell({ chest }: { chest: ItemChest }) {
  const color = rc(chest.rarity);
  return (
    <View style={[gs.cell, { borderColor: color + "55", backgroundColor: color + "18" }]}>
      <Text style={gs.cellIcon}>📦</Text>
      <Text style={[gs.cellName, { color }]} numberOfLines={1}>{chest.rarity}</Text>
      <Text style={gs.cellSub}>T{chest.tier}</Text>
    </View>
  );
}

function PotionCell({ potion }: { potion: Potion }) {
  const color = rc(potion.rarity);
  return (
    <View style={[gs.cell, { borderColor: color + "55", backgroundColor: color + "18" }]}>
      <Text style={gs.cellIcon}>{potionEmoji(potion.type)}</Text>
      <Text style={[gs.cellName, { color }]} numberOfLines={1}>{potion.type}</Text>
      <Text style={gs.cellSub}>{potion.rarity}</Text>
    </View>
  );
}

function LootGrid({
  materials, items, chests, potions, label,
}: {
  materials: MaterialEntry[];
  items: GameItem[];
  chests: ItemChest[];
  potions: Potion[];
  label: string;
}) {
  const total = materials.length + items.length + chests.length + potions.length;
  if (total === 0) return null;
  return (
    <View style={gs.lootSection}>
      <Text style={ss.sectionTitle}>{label}</Text>
      {materials.length > 0 && (
        <>
          <Text style={gs.typeLabel}>MATERIALS</Text>
          <View style={gs.grid}>
            {materials.map((e, i) => <MaterialCell key={i} entry={e} />)}
          </View>
        </>
      )}
      {items.length > 0 && (
        <>
          <Text style={gs.typeLabel}>EQUIPMENT</Text>
          <View style={gs.grid}>
            {items.map((item) => <ItemCell key={item.id} item={item} />)}
          </View>
        </>
      )}
      {chests.length > 0 && (
        <>
          <Text style={gs.typeLabel}>CHESTS</Text>
          <View style={gs.grid}>
            {chests.map((c) => <ChestCell key={c.id} chest={c} />)}
          </View>
        </>
      )}
      {potions.length > 0 && (
        <>
          <Text style={gs.typeLabel}>POTIONS</Text>
          <View style={gs.grid}>
            {potions.map((p) => <PotionCell key={p.id} potion={p} />)}
          </View>
        </>
      )}
    </View>
  );
}

// ─── Exit-offer modal ─────────────────────────────────────────────────────────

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
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!visible) setConfirming(false);
  }, [visible]);

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={ss.overlay}>
        <View style={ss.wrap}>
          <OrnatePanel padding={20} glow contentStyle={{ gap: 14 }}>
            {!confirming ? (
              <>
                <Text style={ss.title}>⛩ Exit Portal</Text>
                <Text style={ss.body}>
                  A glowing portal shimmers ahead. You can leave the dungeon now and keep everything you've collected.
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
                  <FantasyButton label="Exit Dungeon" variant="gold" size="md" onPress={() => setConfirming(true)} />
                </View>
              </>
            ) : (
              <>
                <Text style={[ss.title, { color: "#F59E0B" }]}>⚠️ Confirm Exit</Text>
                <Text style={ss.body}>
                  Are you sure you want to leave the Infinite Dungeon? All collected loot will be transferred to your main inventory.
                </Text>
                <View style={ss.warnCard}>
                  <Text style={ss.warnText}>You cannot re-enter this dungeon run.</Text>
                </View>
                <View style={ss.btnRow}>
                  <FantasyButton label="Go Back" variant="amethyst" size="md" onPress={() => setConfirming(false)} />
                  <FantasyButton label="Confirm Exit" variant="ruby" size="md" onPress={onExit} />
                </View>
              </>
            )}
          </OrnatePanel>
        </View>
      </View>
    </Modal>
  );
}

// ─── Death modal ──────────────────────────────────────────────────────────────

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
  const totalSurvivedItems =
    survivingItems.length + survivingChests.length + survivingPotions.length + survivingMaterials.length;

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={ss.overlay}>
        <View style={ss.wrap}>
          <OrnatePanel padding={20} glow contentStyle={{ gap: 12 }}>
            <Text style={[ss.title, { color: "#EF4444" }]}>💀 Defeated</Text>
            <Text style={ss.body}>
              You were slain in the Infinite Dungeon at Level {dungeonLevel}. Half your gathered loot was lost.
            </Text>

            <View style={ss.row}>
              <Text style={ss.statLabel}>Gold kept</Text>
              <Text style={[ss.statVal, { color: Colors.game.gold }]}>{goldKept.toLocaleString()} 🪙</Text>
            </View>
            <View style={ss.row}>
              <Text style={ss.statLabel}>Gold lost</Text>
              <Text style={[ss.statVal, { color: "#EF4444" }]}>−{goldLost.toLocaleString()} 🪙</Text>
            </View>

            {totalSurvivedItems > 0 ? (
              <ScrollView style={{ maxHeight: 240 }} showsVerticalScrollIndicator={false}>
                <LootGrid
                  materials={survivingMaterials}
                  items={survivingItems}
                  chests={survivingChests}
                  potions={survivingPotions}
                  label="ITEMS RECOVERED"
                />
              </ScrollView>
            ) : (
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
            <Text style={ss.body}>
              You escaped Level {dungeonLevel} of the Infinite Dungeon. All loot transferred to your inventory.
            </Text>

            <View style={ss.row}>
              <Text style={ss.statLabel}>Gold earned</Text>
              <Text style={[ss.statVal, { color: Colors.game.gold }]}>{dungeonGold.toLocaleString()} 🪙</Text>
            </View>

            {totalItems > 0 ? (
              <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
                <LootGrid
                  materials={materials}
                  items={items}
                  chests={chests}
                  potions={potions}
                  label="ITEMS TRANSFERRED"
                />
              </ScrollView>
            ) : (
              dungeonGold === 0 && <Text style={ss.hint}>Nothing was gathered this run.</Text>
            )}

            <FantasyButton label="Continue" variant="gold" size="md" onPress={onClose} />
          </OrnatePanel>
        </View>
      </View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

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
  warnCard: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#F59E0B" + "18",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#F59E0B" + "55",
  },
  warnText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: "#F59E0B",
    textAlign: "center",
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
  sectionTitle: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 0.8,
    marginBottom: 6,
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

const gs = StyleSheet.create({
  lootSection: { gap: 4 },
  typeLabel: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 0.8,
    marginTop: 8,
    marginBottom: 4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  cell: {
    width: 72,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    gap: 3,
  },
  cellIcon: {
    fontSize: 18,
  },
  cellName: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
    lineHeight: 13,
  },
  cellSub: {
    fontSize: 9,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
  },
});
