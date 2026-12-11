import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { MaterialImage } from "./MaterialImage";
import { RarityName, VersionNum } from "@/context/GameContext";
import { SalvageResult } from "@/lib/salvaging";

interface Props {
  result: SalvageResult;
  xp?: number;
}

export function SalvageResultView({ result, xp }: Props) {
  return (
    <View style={ss.root}>
      <Text style={ss.title}>🔨 SALVAGED</Text>
      <View style={ss.matRow}>
        {result.materials.map((m, i) => (
          <View key={i} style={ss.matCell}>
            <MaterialImage
              type={m.type as any}
              rarity={m.rarity as RarityName}
              version={m.tier as VersionNum}
              size={56}
            />
            <Text style={ss.matCount}>×{m.count}</Text>
          </View>
        ))}
      </View>
      {xp !== undefined && <Text style={ss.xp}>+{xp} Salvaging XP</Text>}
    </View>
  );
}

const ss = StyleSheet.create({
  root: { alignItems: "center", gap: 10, paddingVertical: 8 },
  title: {
    fontSize: 13, fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold, letterSpacing: 1,
  },
  matRow: {
    flexDirection: "row", flexWrap: "wrap",
    justifyContent: "center", gap: 10,
  },
  matCell: { alignItems: "center", gap: 4 },
  matCount: {
    fontSize: 11, fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  xp: {
    fontSize: 11, fontFamily: "Inter_500Medium",
    color: Colors.game.purpleLight,
  },
});
