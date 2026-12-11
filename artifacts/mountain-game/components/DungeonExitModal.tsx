import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { OrnatePanel, FantasyButton } from "@/components/ui";
import { MaterialEntry, GameItem, ItemChest, Potion, RARITY_COLORS } from "@/context/GameContext";
import { formatItemName, ItemRarity, ItemTier } from "@/lib/items";
import { GatheringTool, TOOL_ICONS, TOOL_RARITY_COLORS, formatToolName } from "@/lib/tools";
import { MaterialImage } from "@/components/MaterialImage";
import { ItemImage } from "@/components/ItemImage";
import { PotionImage } from "@/components/PotionImage";
import { ChestImage } from "@/components/ChestImage";
import { ToolImage } from "@/components/ToolImage";

// ─── Rarity color helper ──────────────────────────────────────────────────────

function rc(rarity: string): string {
  return (RARITY_COLORS as Record<string, string>)[rarity] ?? "#9CA3AF";
}

// ─── Grid cells ───────────────────────────────────────────────────────────────

const CELL_SIZE = 60;
const RARITY_ORDER = ["Common", "Uncommon", "Rare", "Epic", "Elite", "Legendary", "Superior", "Cosmic"];

function rarityRank(rarity: string): number {
  return RARITY_ORDER.indexOf(rarity);
}

function MaterialCell({ entry }: { entry: MaterialEntry }) {
  const color = rc(entry.material.rarity);
  return (
    <View style={[gs.cell, { borderColor: color + "55", backgroundColor: color + "14" }]}>
      <MaterialImage
        type={entry.material.type}
        rarity={entry.material.rarity}
        version={entry.material.version}
        size={CELL_SIZE}
        compact
        animateParticles={false}
      />
      <Text style={[gs.cellName, { color }]} numberOfLines={1}>{entry.material.type}</Text>
      <Text style={gs.cellSub}>T{entry.material.version} ×{entry.count}</Text>
    </View>
  );
}

function ItemCell({ item }: { item: GameItem }) {
  const color = rc(item.rarity);
  return (
    <View style={[gs.cell, { borderColor: color + "55", backgroundColor: color + "14" }]}>
      <ItemImage
        slot={item.slot}
        rarity={item.rarity}
        quality={item.quality}
        tier={item.tier}
        size={CELL_SIZE}
        compact
      />
      <Text style={[gs.cellName, { color }]} numberOfLines={1}>{item.name}</Text>
      <Text style={gs.cellSub} numberOfLines={1}>{item.rarity}</Text>
    </View>
  );
}

function ChestCell({ chest }: { chest: ItemChest }) {
  const color = rc(chest.rarity);
  return (
    <View style={[gs.cell, { borderColor: color + "55", backgroundColor: color + "14" }]}>
      <ChestImage
        rarity={chest.rarity as ItemRarity}
        tier={chest.tier as ItemTier}
        size={CELL_SIZE}
        compact
      />
      <Text style={[gs.cellName, { color }]} numberOfLines={1}>{chest.rarity}</Text>
      <Text style={gs.cellSub}>T{chest.tier}</Text>
    </View>
  );
}

function PotionCell({ potion }: { potion: Potion }) {
  const color = rc(potion.rarity);
  return (
    <View style={[gs.cell, { borderColor: color + "55", backgroundColor: color + "14" }]}>
      <PotionImage
        type={potion.type as any}
        rarity={potion.rarity as any}
        size={CELL_SIZE}
        compact
      />
      <Text style={[gs.cellName, { color }]} numberOfLines={1}>{potion.type}</Text>
      <Text style={gs.cellSub}>{potion.rarity}</Text>
    </View>
  );
}

export function LootGrid({
  materials, items, chests, potions, tools, label,
}: {
  materials: MaterialEntry[];
  items: GameItem[];
  chests: ItemChest[];
  potions: Potion[];
  tools: GatheringTool[];
  label: string;
}) {
  const sortedMaterials = [...materials].sort((a, b) =>
    rarityRank(a.material.rarity) - rarityRank(b.material.rarity)
    || a.material.type.localeCompare(b.material.type)
    || b.material.version - a.material.version,
  );
  const sortedItems = [...items].sort((a, b) =>
    rarityRank(a.rarity) - rarityRank(b.rarity)
    || b.tier - a.tier
    || a.name.localeCompare(b.name),
  );
  const sortedChests = [...chests].sort((a, b) =>
    rarityRank(a.rarity) - rarityRank(b.rarity)
    || b.tier - a.tier,
  );
  const sortedPotions = [...potions].sort((a, b) =>
    rarityRank(a.rarity) - rarityRank(b.rarity)
    || b.tier - a.tier
    || a.type.localeCompare(b.type),
  );
  const sortedTools = [...tools].sort((a, b) =>
    rarityRank(a.rarity) - rarityRank(b.rarity)
    || a.type.localeCompare(b.type),
  );
  const total = sortedMaterials.length + sortedItems.length + sortedChests.length + sortedPotions.length + sortedTools.length;
  if (total === 0) return null;
  return (
    <View style={gs.lootSection}>
      <Text style={ss.sectionTitle}>{label}</Text>
      {sortedMaterials.length > 0 && (
        <>
          <Text style={gs.typeLabel}>MATERIALS</Text>
          <View style={gs.grid}>
            {sortedMaterials.map((e, i) => <MaterialCell key={i} entry={e} />)}
          </View>
        </>
      )}
      {sortedItems.length > 0 && (
        <>
          <Text style={gs.typeLabel}>EQUIPMENT</Text>
          <View style={gs.grid}>
            {sortedItems.map((item) => <ItemCell key={item.id} item={item} />)}
          </View>
        </>
      )}
      {sortedChests.length > 0 && (
        <>
          <Text style={gs.typeLabel}>CHESTS</Text>
          <View style={gs.grid}>
            {sortedChests.map((c) => <ChestCell key={c.id} chest={c} />)}
          </View>
        </>
      )}
      {sortedPotions.length > 0 && (
        <>
          <Text style={gs.typeLabel}>POTIONS</Text>
          <View style={gs.grid}>
            {sortedPotions.map((p) => <PotionCell key={p.id} potion={p} />)}
          </View>
        </>
      )}
      {sortedTools.length > 0 && (
        <>
          <Text style={gs.typeLabel}>TOOLS</Text>
          <View style={gs.grid}>
            {sortedTools.map((tool) => <ToolCell key={tool.id} tool={tool} />)}
          </View>
        </>
      )}
    </View>
  );
}

function ToolCell({ tool }: { tool: GatheringTool }) {
  const color = TOOL_RARITY_COLORS[tool.rarity] ?? "#9CA3AF";
  return (
    <View style={gs.cell}>
      <ToolImage type={tool.type} rarity={tool.rarity} size={42} compact />
      <Text style={[gs.cellName, { color }]} numberOfLines={2}>
        {TOOL_ICONS[tool.type]} {formatToolName(tool)}
      </Text>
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
  survivingTools: GatheringTool[];
  lostMaterials: MaterialEntry[];
  lostItems: GameItem[];
  lostChests: ItemChest[];
  lostPotions: Potion[];
  lostTools: GatheringTool[];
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
  survivingTools,
  lostMaterials,
  lostItems,
  lostChests,
  lostPotions,
  lostTools,
  onClose,
}: DungeonDeathModalProps) {
  const [tab, setTab] = React.useState<"kept" | "lost">("kept");

  const totalKept = survivingItems.length + survivingChests.length + survivingPotions.length + survivingMaterials.length + survivingTools.length;
  const totalLost = lostItems.length + lostChests.length + lostPotions.length + lostMaterials.length + lostTools.length;
  const hasAnyLoot = totalKept > 0 || totalLost > 0;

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

            {hasAnyLoot && (
              <>
                <View style={ss.tabRow}>
                  <Pressable
                    style={[ss.tabBtn, tab === "kept" && ss.tabBtnActive]}
                    onPress={() => setTab("kept")}
                  >
                    <Text style={[ss.tabBtnTxt, tab === "kept" && { color: Colors.game.green }]}>
                      ✅ Kept ({totalKept})
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[ss.tabBtn, tab === "lost" && ss.tabBtnActiveLost]}
                    onPress={() => setTab("lost")}
                  >
                    <Text style={[ss.tabBtnTxt, tab === "lost" && { color: "#EF4444" }]}>
                      💀 Lost ({totalLost})
                    </Text>
                  </Pressable>
                </View>

                <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={false}>
                  {tab === "kept" ? (
                    totalKept > 0 ? (
                      <LootGrid
                        materials={survivingMaterials}
                        items={survivingItems}
                        chests={survivingChests}
                        potions={survivingPotions}
                        tools={survivingTools}
                        label="RECOVERED"
                      />
                    ) : (
                      <Text style={ss.hint}>Nothing was recovered.</Text>
                    )
                  ) : (
                    totalLost > 0 ? (
                      <LootGrid
                        materials={lostMaterials}
                        items={lostItems}
                        chests={lostChests}
                        potions={lostPotions}
                        tools={lostTools}
                        label="LOST"
                      />
                    ) : (
                      <Text style={ss.hint}>Nothing was lost from your bag.</Text>
                    )
                  )}
                </ScrollView>
              </>
            )}

            {!hasAnyLoot && (
              <Text style={ss.hint}>You had no loot in your dungeon bag.</Text>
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
  tools: GatheringTool[];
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
  tools,
  onClose,
}: DungeonExitSummaryProps) {
  const totalItems = items.length + chests.length + potions.length + materials.length + tools.length;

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
              <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                <LootGrid
                  materials={materials}
                  items={items}
                  chests={chests}
                  potions={potions}
                  tools={tools}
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
    backgroundColor: "rgba(5,4,3,0.90)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  wrap: { width: "100%", maxWidth: 360 },
  title: {
    fontSize: 20,
    fontFamily: "Cinzel_700Bold",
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
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  sectionTitle: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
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
  tabRow: {
    flexDirection: "row",
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.game.border,
    alignItems: "center",
    backgroundColor: Colors.game.surface,
  },
  tabBtnActive: {
    borderColor: Colors.game.green,
    backgroundColor: Colors.game.green + "18",
  },
  tabBtnActiveLost: {
    borderColor: "#EF4444",
    backgroundColor: "#EF444418",
  },
  tabBtnTxt: {
    fontSize: 11,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textDim,
    letterSpacing: 0.5,
  },
});

const gs = StyleSheet.create({
  lootSection: { gap: 4 },
  typeLabel: {
    fontSize: 9,
    fontFamily: "Cinzel_700Bold",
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
    width: 76,
    paddingTop: 6,
    paddingBottom: 8,
    paddingHorizontal: 2,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    gap: 4,
    overflow: "hidden",
  },
  cellName: {
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
    lineHeight: 12,
  },
  cellSub: {
    fontSize: 8,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
  },
});
