import { statText } from "@/lib/items";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { RARITY_COLORS, useGame } from "@/context/GameContext";
import { ItemSlot } from "@/lib/items";
import { getStonePercent, STONE_SLOTS, stoneType } from "@/lib/upgrade";
import { ItemImage } from "./ItemImage";
import { MaterialImage } from "./MaterialImage";

export function UpgradeTab() {
  const { gameState, upgradeEquipped } = useGame();
  const { equippedItems, materials } = gameState.character;
  const [open, setOpen] = useState<ItemSlot | null>(null);
  const equipped = STONE_SLOTS.filter((slot) => equippedItems[slot]);

  if (equipped.length === 0) return <Text style={s.empty}>Equip an item to upgrade it.</Text>;

  return (
    <View style={{ gap: 8 }}>
      {equipped.map((slot) => {
        const item = equippedItems[slot]!;
        const progress = item.upgradeProgress ?? 0;
        const stones = materials.filter((e) => e.material.type === stoneType(slot));
        const color = RARITY_COLORS[item.rarity];
        return (
          <View key={slot} style={[s.card, { borderColor: Colors.game.goldDark }]}>
            <Pressable style={s.row} onPress={() => setOpen(open === slot ? null : slot)}>
              <ItemImage slot={item.slot} rarity={item.rarity} quality={item.quality} tier={item.tier} size={56} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[s.name, { color }]}>{item.name} T{item.tier}</Text>
                <Text style={s.dim}>STR {statText(item, "strength")} · HP {statText(item, "health")} · DEF {statText(item, "defence")} · SPD {statText(item, "speed")}</Text>
                <View style={s.bar}>
                  <View style={[s.fill, { width: `${progress}%`, backgroundColor: "#E0902F" }]} />
                </View>
                <Text style={s.dim}>{progress.toFixed(2)}%</Text>
              </View>
            </Pressable>
            {open === slot && (stones.length === 0
              ? <Text style={s.dim}>No {slot} stones. Salvage items to find them.</Text>
              : stones.map((entry) => {
                const { rarity, version } = entry.material;
                const pct = getStonePercent({ slot, rarity, tier: version }, item.rarity);
                return (
                  <View key={entry.key} style={s.row}>
                    <MaterialImage type={entry.material.type} rarity={rarity} version={version} size={40} compact />
                    <View style={{ flex: 1 }}>
                      <Text style={[s.name, { color: RARITY_COLORS[rarity] }]}>{rarity} T{version} ×{entry.count}</Text>
                      <Text style={s.dim}>+{pct.toFixed(2)}% each</Text>
                    </View>
                    {[1, 10, entry.count].map((n, i) => (
                      <Pressable key={i} style={s.btn} onPress={() => upgradeEquipped(entry.key, n)}>
                        <Text style={s.btnText}>{i === 2 ? "ALL" : `×${n}`}</Text>
                      </Pressable>
                    ))}
                  </View>
                );
              }))}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 12, fontFamily: "Cinzel_700Bold" },
  dim: { fontSize: 11, color: Colors.game.textDim, fontFamily: "Inter_500Medium" },
  bar: { height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: Colors.game.border },
  fill: { height: "100%" },
  btn: { borderWidth: 1, borderColor: Colors.game.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6 },
  btnText: { fontSize: 11, color: Colors.game.text, fontFamily: "Cinzel_700Bold" },
  empty: { textAlign: "center", color: Colors.game.textDim, paddingVertical: 24 },
});
