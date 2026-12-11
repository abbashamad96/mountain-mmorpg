import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { FantasyButton } from "@/components/ui";
import { BuyOrder, useMultiplayer } from "@/context/MultiplayerContext";
import { getBestBuyOrder, QuickSellCriteria } from "@/lib/quicksell";

interface QuickSellControlProps {
  criteria: QuickSellCriteria;
  maxQty?: number;
  onSell: (qty: number, order: BuyOrder) => void;
}

export function QuickSellControl({ criteria, maxQty = 1, onSell }: QuickSellControlProps) {
  const { buyOrders, yourId } = useMultiplayer();
  const [qty, setQty] = useState(1);

  const bestOrder = getBestBuyOrder(buyOrders, yourId, criteria);
  const remaining = bestOrder ? bestOrder.count - bestOrder.filled : 0;
  const cap = Math.max(1, Math.min(maxQty, remaining || maxQty));

  useEffect(() => {
    setQty((q) => Math.min(Math.max(1, q), cap));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [criteria.type, criteria.rarity, criteria.version, maxQty]);

  if (!bestOrder) return null;

  const fillCount = Math.min(qty, remaining);
  if (fillCount <= 0) return null;
  const goldEarned = fillCount * bestOrder.pricePerUnit;

  return (
    <View style={ss.wrap}>
      {maxQty > 1 && (
        <View style={ss.qtyRow}>
          <Pressable
            style={[ss.qtyBtn, qty <= 1 && ss.qtyBtnDisabled]}
            onPress={() => setQty((q) => Math.max(1, q - 1))}
            disabled={qty <= 1}
          >
            <Text style={ss.qtyBtnTxt}>−</Text>
          </Pressable>
          <Text style={ss.qtyValue}>×{qty}</Text>
          <Pressable
            style={[ss.qtyBtn, qty >= cap && ss.qtyBtnDisabled]}
            onPress={() => setQty((q) => Math.min(cap, q + 1))}
            disabled={qty >= cap}
          >
            <Text style={ss.qtyBtnTxt}>+</Text>
          </Pressable>
        </View>
      )}
      <FantasyButton variant="emerald" fullWidth onPress={() => onSell(fillCount, bestOrder)}>
        <View style={ss.btnStack}>
          <Text style={ss.quickSellTxt}>
            ⚡ QUICK SELL ×{fillCount} · {goldEarned.toLocaleString()}G
          </Text>
          <Text style={ss.quickSellSub}>
            Best buy order — {bestOrder.pricePerUnit.toLocaleString()}G each · by {bestOrder.buyerName}
          </Text>
        </View>
      </FantasyButton>
    </View>
  );
}

const ss = StyleSheet.create({
  wrap: { gap: 8, width: "100%" },
  qtyRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  qtyBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: Colors.game.surfaceAlt,
    borderWidth: 1, borderColor: Colors.game.border,
    alignItems: "center", justifyContent: "center",
  },
  qtyBtnDisabled: { opacity: 0.35 },
  qtyBtnTxt: { fontSize: 16, fontFamily: "Cinzel_700Bold", color: Colors.game.text },
  qtyValue: { fontSize: 15, fontFamily: "Cinzel_700Bold", color: Colors.game.text, minWidth: 36, textAlign: "center" },
  btnStack: { alignItems: "center", gap: 3 },
  quickSellTxt: {
    fontSize: 12, fontFamily: "Cinzel_700Bold",
    color: "#E6FFEE", letterSpacing: 1, textAlign: "center",
  },
  quickSellSub: {
    fontSize: 10, fontFamily: "Inter_400Regular",
    color: "#C8E8D2", textAlign: "center",
  },
});
