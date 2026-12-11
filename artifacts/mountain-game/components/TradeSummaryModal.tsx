import { Feather } from "@/components/ui/Icons";
import React from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import { CompletedTradeSummary } from "@/context/MultiplayerContext";
import { TradeEntryCard } from "./TradeEntryCard";

interface TradeSummaryModalProps {
  summary: CompletedTradeSummary | null;
  onClose: () => void;
}

function offerGold(gold: number | undefined): string {
  return `${Math.max(0, Number(gold ?? 0)).toLocaleString()}G`;
}

export function TradeSummaryModal({ summary, onClose }: TradeSummaryModalProps) {
  if (!summary) return null;

  const receivedItems = summary.receiveOffer.items ?? [];
  const givenItems = summary.giveOffer.items ?? [];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <LinearGradient
          colors={Colors.grad.panel}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[styles.sheet, { paddingBottom: Platform.OS === "web" ? 18 : 18 }]}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>TRADE COMPLETE</Text>
              <Text style={styles.title}>Trade Summary</Text>
              <Text style={styles.partner}>with {summary.partnerUsername}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={styles.closeButton}>
              <Feather name="x" size={20} color={Colors.game.textMuted} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <View style={styles.columns}>
              <View style={styles.column}>
                <Text style={styles.columnLabel}>YOU GAVE</Text>
                <View style={styles.goldCard}>
                  <Feather name="circle" size={13} color={Colors.game.gold} />
                  <Text style={styles.goldText}>{offerGold(summary.giveOffer.gold)}</Text>
                </View>
                {givenItems.length === 0 ? (
                  <Text style={styles.emptyText}>No items</Text>
                ) : (
                  givenItems.map((entry: any, index: number) => (
                    <TradeEntryCard key={`given-${index}`} entry={entry} compact />
                  ))
                )}
              </View>

              <View style={styles.arrowCircle}>
                <Feather name="arrow-right" size={17} color={Colors.game.gold} />
              </View>

              <View style={styles.column}>
                <Text style={styles.columnLabel}>YOU RECEIVED</Text>
                <View style={[styles.goldCard, styles.receivedCard]}>
                  <Feather name="circle" size={13} color={Colors.game.green} />
                  <Text style={[styles.goldText, styles.receivedText]}>
                    {offerGold(summary.receiveOffer.gold)}
                  </Text>
                </View>
                {receivedItems.length === 0 ? (
                  <Text style={styles.emptyText}>No items</Text>
                ) : (
                  receivedItems.map((entry: any, index: number) => (
                    <TradeEntryCard key={`received-${index}`} entry={entry} compact />
                  ))
                )}
              </View>
            </View>

            <Text style={styles.date}>
              {new Date(summary.trade.updatedAt).toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>

            <Pressable style={styles.doneButton} onPress={onClose}>
              <Text style={styles.doneText}>DONE</Text>
            </Pressable>
          </ScrollView>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(5,4,3,0.82)",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  sheet: {
    maxHeight: "86%",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.game.gold + "66",
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    backgroundColor: Colors.game.gold + "66",
    marginBottom: 14,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    letterSpacing: 2,
    color: Colors.game.green,
  },
  title: {
    fontSize: 23,
    lineHeight: 28,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  partner: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.game.textMuted,
    marginTop: 2,
  },
  closeButton: { padding: 4 },
  content: { gap: 14, paddingBottom: 2 },
  columns: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
  },
  column: { flex: 1, gap: 7, minWidth: 0 },
  columnLabel: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 1,
  },
  goldCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 30,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: Colors.game.gold + "12",
    borderWidth: 1,
    borderColor: Colors.game.gold + "44",
  },
  receivedCard: {
    backgroundColor: Colors.game.green + "12",
    borderColor: Colors.game.green + "44",
  },
  goldText: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
  },
  receivedText: { color: Colors.game.green },
  arrowCircle: {
    width: 27,
    height: 27,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.game.gold + "16",
    marginTop: 19,
  },
  emptyText: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
    paddingVertical: 5,
  },
  date: {
    textAlign: "center",
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
  },
  doneButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 42,
    borderRadius: 11,
    backgroundColor: Colors.game.gold,
  },
  doneText: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
    letterSpacing: 1,
    color: "#2a1e00",
  },
});