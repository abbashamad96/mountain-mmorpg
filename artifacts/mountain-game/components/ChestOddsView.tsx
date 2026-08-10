import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { MAPS, RARITIES } from "@/context/GameContext";
import {
  CHEST_CATEGORY_WEIGHTS,
  CHEST_COLLECTABLE_CHANCE,
  CHEST_TOOL_CHANCE,
  getItemRarityDropPercentages,
  ITEM_RARITY_COLORS,
  ItemRarity,
  ItemTier,
} from "@/lib/items";

const CHEST_RARITY_GROUPS: { label: string; rarities: ItemRarity[]; accent: string }[] = [
  {
    label: "COMMON–LEGENDARY CHESTS",
    rarities: ["Common", "Uncommon", "Rare", "Epic", "Elite", "Legendary"],
    accent: Colors.game.gold,
  },
  {
    label: "SUPERIOR–COSMIC CHESTS",
    rarities: ["Superior", "Cosmic"],
    accent: Colors.game.purpleLight,
  },
];

function Percent({ value, color = Colors.game.goldLight }: { value: number; color?: string }) {
  const formatted = value >= 1 ? value.toFixed(2) : value.toFixed(3);
  return <Text style={[styles.percent, { color }]}>{formatted}%</Text>;
}

function OddsRow({
  label,
  detail,
  value,
  valueColor,
}: {
  label: string;
  detail?: string;
  value: number;
  valueColor?: string;
}) {
  return (
    <View style={styles.oddsRow}>
      <View style={styles.oddsRowInfo}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail && <Text style={styles.rowDetail}>{detail}</Text>}
      </View>
      <Percent value={value} color={valueColor} />
    </View>
  );
}

export function ChestOddsView() {
  const [selectedRarity, setSelectedRarity] = useState<ItemRarity>("Common");
  const [selectedTier, setSelectedTier] = useState<ItemTier>(0);
  const [showRarityTable, setShowRarityTable] = useState(false);

  const rarityPercentages = useMemo(
    () => getItemRarityDropPercentages(selectedRarity, selectedTier),
    [selectedRarity, selectedTier],
  );

  const mapRows = Object.values(MAPS);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>TREASURE LEDGER</Text>
        <Text style={styles.title}>CHEST ODDS</Text>
          <Text style={styles.subtitle}>
          Drop chances are shown per event. Only collectible chests can be traded.
        </Text>
      </View>

      <View style={styles.guaranteeCard}>
        <View style={styles.guaranteeIcon}>
          <Ionicons name="swap-horizontal" size={18} color={Colors.game.greenLight} />
        </View>
        <View style={styles.guaranteeInfo}>
          <Text style={styles.guaranteeTitle}>COLLECTABLE / TRADABLE</Text>
          <Text style={styles.guaranteeText}>Chance for any obtained chest</Text>
        </View>
        <Text style={styles.guaranteeValue}>5%</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>OVERWORLD SOURCES</Text>
        <Text style={styles.cardHint}>Exploration odds vary by map. Battle odds apply after a victory.</Text>
        <View style={styles.tableHeader}>
          <Text style={styles.tableHeaderLabel}>SOURCE</Text>
          <Text style={styles.tableHeaderLabel}>CHEST</Text>
          <Text style={styles.tableHeaderLabel}>COLLECTABLE</Text>
        </View>
        {mapRows.map((map) => {
          const chance = map.eventWeights.item_chest;
          return (
            <View key={map.id} style={styles.mapRow}>
              <View style={styles.mapNameWrap}>
                <Text style={styles.mapName}>{map.name}</Text>
                <Text style={styles.mapTheme}>{map.theme}</Text>
              </View>
              <Percent value={chance} />
              <Percent value={chance * CHEST_COLLECTABLE_CHANCE / 100} color={Colors.game.greenLight} />
            </View>
          );
        })}
        <View style={styles.divider} />
        <OddsRow
          label="Standard battle victory"
          detail="20% chest roll after defeating an NPC"
          value={20}
        />
        <OddsRow
          label="Standard battle → collectable chest"
          detail="20% chest roll × 5% collectable"
          value={20 * CHEST_COLLECTABLE_CHANCE / 100}
          valueColor={Colors.game.greenLight}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>DUNGEON SOURCES</Text>
        <Text style={styles.cardHint}>The total is per dungeon explore, including the chance to enter battle.</Text>
        <OddsRow
          label="Dungeon chest event"
          detail="Guaranteed chest when the 10% event fires"
          value={10}
        />
        <OddsRow
          label="Dungeon battle victory"
          detail="35% chest roll after a dungeon victory"
          value={35}
        />
        <OddsRow
          label="Dungeon battle → chest per explore"
          detail="10% battle event × 35% chest roll"
          value={3.5}
        />
        <View style={styles.totalRow}>
          <View>
            <Text style={styles.totalLabel}>TOTAL COLLECTABLE CHEST / EXPLORE</Text>
            <Text style={styles.rowDetail}>13.5% chest paths × 5% collectable</Text>
          </View>
          <Text style={styles.totalValue}>0.675%</Text>
        </View>
        <Text style={styles.footnote}>Collectable chests are tradable. The other 95% auto-open and cannot be traded.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>LOOT INSIDE A CHEST</Text>
        <Text style={styles.cardHint}>These contents apply when a chest auto-opens or when you open a collectable chest.</Text>
        {CHEST_RARITY_GROUPS.map((group) => {
          const isGuaranteedEquipment = group.rarities.includes("Superior");
          const equipment = isGuaranteedEquipment
            ? 100 - CHEST_TOOL_CHANCE
            : ((100 - CHEST_TOOL_CHANCE) * CHEST_CATEGORY_WEIGHTS.equipment) / 100;
          const potion = isGuaranteedEquipment
            ? 0
            : ((100 - CHEST_TOOL_CHANCE) * CHEST_CATEGORY_WEIGHTS.potion) / 100;
          const energyStone = isGuaranteedEquipment
            ? 0
            : ((100 - CHEST_TOOL_CHANCE) * CHEST_CATEGORY_WEIGHTS.energyStone) / 100;

          return (
            <View key={group.label} style={styles.lootGroup}>
              <Text style={[styles.groupTitle, { color: group.accent }]}>{group.label}</Text>
              <OddsRow label="Equipment" detail={isGuaranteedEquipment ? "No potion or energy-stone roll" : "Gear item"} value={equipment} valueColor={group.accent} />
              <OddsRow label="Gathering tool" detail="Tool type and rarity are rolled separately" value={CHEST_TOOL_CHANCE} valueColor={Colors.game.emberLight} />
              {!isGuaranteedEquipment && (
                <>
                  <OddsRow label="Potion" detail="Gold, XP, Exploration, or Heal" value={potion} valueColor={Colors.game.purpleLight} />
                  <OddsRow label="Energy stone" detail="Uncommon through Elite" value={energyStone} valueColor={Colors.game.blueLight} />
                </>
              )}
            </View>
          );
        })}
      </View>

      <Pressable style={styles.collapseButton} onPress={() => setShowRarityTable((open) => !open)}>
        <Text style={styles.collapseText}>EQUIPMENT RARITY TABLE</Text>
        <Ionicons name={showRarityTable ? "chevron-up" : "chevron-down"} size={16} color={Colors.game.gold} />
      </Pressable>

      {showRarityTable && (
        <View style={styles.card}>
          <Text style={styles.cardHint}>
            Select the chest rarity and tier to see the equipment rarity roll. This applies to equipment results only.
          </Text>
          <Text style={styles.selectorLabel}>CHEST RARITY</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectorRow}>
            {RARITIES.map((rarity) => (
              <Pressable
                key={rarity}
                style={[
                  styles.selector,
                  { borderColor: ITEM_RARITY_COLORS[rarity] },
                  selectedRarity === rarity && { backgroundColor: ITEM_RARITY_COLORS[rarity] + "2A" },
                ]}
                onPress={() => setSelectedRarity(rarity)}
              >
                <Text style={[styles.selectorText, { color: ITEM_RARITY_COLORS[rarity] }]}>{rarity}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={styles.selectorLabel}>CHEST TIER</Text>
          <View style={styles.tierRow}>
            {[0, 1, 2, 3].map((tier) => (
              <Pressable
                key={tier}
                style={[styles.tierButton, selectedTier === tier && styles.tierButtonActive]}
                onPress={() => setSelectedTier(tier as ItemTier)}
              >
                <Text style={[styles.tierText, selectedTier === tier && styles.tierTextActive]}>T{tier}</Text>
              </Pressable>
            ))}
          </View>
          {RARITIES.map((rarity) => (
            <OddsRow
              key={rarity}
              label={rarity}
              value={rarityPercentages[rarity]}
              valueColor={ITEM_RARITY_COLORS[rarity]}
            />
          ))}
        </View>
      )}

      <Text style={styles.footerNote}>
        Chest contents are rolled when the chest opens. Only the 5% collectable result can be listed or traded before opening.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: 20, gap: 12 },
  heading: { alignItems: "center", gap: 4, paddingVertical: 4 },
  eyebrow: { fontSize: 9, fontFamily: "Inter_700Bold", color: Colors.game.textMuted, letterSpacing: 3 },
  title: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.game.goldLight, letterSpacing: 1.5 },
  subtitle: { maxWidth: 340, fontSize: 11, lineHeight: 16, fontFamily: "Inter_400Regular", color: Colors.game.textDim, textAlign: "center" },
  guaranteeCard: {
    flexDirection: "row", alignItems: "center", gap: 10, padding: 12,
    borderWidth: 1, borderColor: Colors.game.green + "77", borderRadius: 12,
    backgroundColor: Colors.game.green + "14",
  },
  guaranteeIcon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: Colors.game.green + "30" },
  guaranteeInfo: { flex: 1, gap: 2 },
  guaranteeTitle: { fontSize: 11, fontFamily: "Inter_700Bold", color: Colors.game.greenLight, letterSpacing: 0.8 },
  guaranteeText: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.game.textDim },
  guaranteeValue: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.game.greenLight },
  card: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: Colors.game.border, backgroundColor: Colors.game.surface + "CC", gap: 7 },
  cardTitle: { fontSize: 12, fontFamily: "Inter_700Bold", color: Colors.game.gold, letterSpacing: 1 },
  cardHint: { fontSize: 10, lineHeight: 15, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  tableHeader: { flexDirection: "row", justifyContent: "space-between", paddingTop: 4, paddingBottom: 2 },
  tableHeaderLabel: { fontSize: 8, fontFamily: "Inter_700Bold", color: Colors.game.textMuted, letterSpacing: 0.7 },
  mapRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: Colors.game.border + "66" },
  mapNameWrap: { flex: 1, gap: 1 },
  mapName: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: Colors.game.text },
  mapTheme: { fontSize: 9, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  divider: { height: 1, backgroundColor: Colors.game.gold + "33", marginVertical: 3 },
  oddsRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 29 },
  oddsRowInfo: { flex: 1, gap: 1 },
  rowLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: Colors.game.text },
  rowDetail: { fontSize: 9, lineHeight: 13, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  percent: { minWidth: 58, fontSize: 12, fontFamily: "Inter_700Bold", textAlign: "right" },
  totalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 5, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.game.gold + "55" },
  totalLabel: { fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.game.goldLight, letterSpacing: 0.5 },
  totalValue: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.game.greenLight },
  footnote: { fontSize: 9, lineHeight: 13, fontFamily: "Inter_400Regular", color: Colors.game.textMuted, fontStyle: "italic", marginTop: 3 },
  lootGroup: { gap: 4, paddingTop: 3 },
  groupTitle: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 0.8, marginBottom: 2 },
  collapseButton: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 13, borderRadius: 12, borderWidth: 1, borderColor: Colors.game.gold + "55", backgroundColor: Colors.game.surface },
  collapseText: { fontSize: 11, fontFamily: "Inter_700Bold", color: Colors.game.gold, letterSpacing: 0.8 },
  selectorLabel: { fontSize: 9, fontFamily: "Inter_700Bold", color: Colors.game.textMuted, letterSpacing: 0.8, marginTop: 4 },
  selectorRow: { gap: 6, paddingVertical: 2 },
  selector: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 8, borderWidth: 1, backgroundColor: Colors.game.background },
  selectorText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  tierRow: { flexDirection: "row", gap: 7 },
  tierButton: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: Colors.game.border, backgroundColor: Colors.game.background },
  tierButtonActive: { borderColor: Colors.game.gold, backgroundColor: Colors.game.gold + "22" },
  tierText: { fontSize: 11, fontFamily: "Inter_700Bold", color: Colors.game.textMuted },
  tierTextActive: { color: Colors.game.goldLight },
  footerNote: { paddingHorizontal: 8, fontSize: 9, lineHeight: 14, fontFamily: "Inter_400Regular", color: Colors.game.textMuted, textAlign: "center" },
});