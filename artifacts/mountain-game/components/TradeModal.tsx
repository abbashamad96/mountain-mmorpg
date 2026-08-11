import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import { FantasyButton } from "@/components/ui";
import { useMultiplayer, Trade, TradeOffer } from "@/context/MultiplayerContext";
import { useGame, GameItem } from "@/context/GameContext";

interface TradeModalProps {
  visible: boolean;
  onClose: () => void;
}

export function TradeModal({ visible, onClose }: TradeModalProps) {
  const {
    activeTrades,
    incomingTradeRequest,
    clearIncomingTradeRequest,
    respondTrade,
    updateTradeOffer,
    confirmTrade,
    cancelTrade,
    refreshTrades,
    authUsername,
    tradeError,
    clearTradeError,
    onlineByUsername,
  } = useMultiplayer();
  const { gameState } = useGame();

  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);
  const [goldInput, setGoldInput] = useState("0");
  const [myItems, setMyItems] = useState<GameItem[]>([]);

  const myUsername = authUsername?.toLowerCase() ?? "";
  const allTrades = activeTrades;

  const selectedTrade = selectedTradeId
    ? allTrades.find((t) => t.id === selectedTradeId) ?? null
    : incomingTradeRequest?.trade ?? allTrades[0] ?? null;

  useEffect(() => {
    if (visible) {
      refreshTrades();
      if (incomingTradeRequest) {
        setSelectedTradeId(incomingTradeRequest.trade.id);
      }
    }
  }, [visible]);

  useEffect(() => {
    if (selectedTrade) {
      const isInitiator = selectedTrade.initiator === myUsername;
      const myOffer = isInitiator ? selectedTrade.initiatorOffer : selectedTrade.recipientOffer;
      setGoldInput(String(myOffer.gold ?? 0));
      setMyItems((myOffer.items ?? []) as GameItem[]);
    }
  }, [selectedTrade?.id, selectedTrade?.updatedAt]);

  if (!authUsername) return null;

  const isInitiator = selectedTrade ? selectedTrade.initiator === myUsername : false;
  const myOffer: TradeOffer = selectedTrade
    ? (isInitiator ? selectedTrade.initiatorOffer : selectedTrade.recipientOffer) as TradeOffer
    : { items: [], gold: 0 };
  const theirOffer: TradeOffer = selectedTrade
    ? (isInitiator ? selectedTrade.recipientOffer : selectedTrade.initiatorOffer) as TradeOffer
    : { items: [], gold: 0 };
  const otherUsername = selectedTrade
    ? (isInitiator ? selectedTrade.recipient : selectedTrade.initiator)
    : null;

  const myConfirmed = selectedTrade
    ? (isInitiator ? selectedTrade.initiatorConfirmed : selectedTrade.recipientConfirmed)
    : false;
  const theirConfirmed = selectedTrade
    ? (isInitiator ? selectedTrade.recipientConfirmed : selectedTrade.initiatorConfirmed)
    : false;

  const char = gameState.character;
  const bagItems = char.itemBag ?? [];

  function handleAddItem(item: GameItem) {
    if (myItems.find((i) => i.id === item.id)) return;
    const next = [...myItems, item];
    setMyItems(next);
  }

  function handleRemoveItem(id: string) {
    setMyItems((prev) => prev.filter((i) => i.id !== id));
  }

  function handleSaveOffer() {
    if (!selectedTrade) return;
    const gold = Math.max(0, parseInt(goldInput) || 0);
    const offer: TradeOffer = { items: myItems, gold };
    updateTradeOffer(selectedTrade.id, offer);
  }

  function handleConfirm() {
    if (!selectedTrade) return;
    const gold = Math.max(0, parseInt(goldInput) || 0);
    const offer: TradeOffer = { items: myItems, gold };
    updateTradeOffer(selectedTrade.id, offer);
    setTimeout(() => confirmTrade(selectedTrade.id), 120);
  }

  function handleCancel() {
    if (!selectedTrade) return;
    cancelTrade(selectedTrade.id);
    if (allTrades.length <= 1) onClose();
    else setSelectedTradeId(null);
  }

  function handleAccept() {
    if (!selectedTrade) return;
    clearIncomingTradeRequest();
    respondTrade(selectedTrade.id, true);
  }

  function handleDecline() {
    if (!selectedTrade) return;
    clearIncomingTradeRequest();
    respondTrade(selectedTrade.id, false);
    if (allTrades.length <= 1) onClose();
    else setSelectedTradeId(null);
  }

  const isPending = selectedTrade?.status === "pending";
  const isActive = selectedTrade?.status === "active";
  const amRecipient = selectedTrade?.recipient === myUsername;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <LinearGradient
          colors={Colors.grad.panel}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.sheet}
        >
          <View style={styles.handle} />
          <Text style={styles.title}>🔁 TRADE</Text>

          {/* ── Trade selector (if multiple) ─── */}
          {allTrades.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tradeSelector}>
              {allTrades.map((t) => {
                const partner = t.initiator === myUsername ? t.recipient : t.initiator;
                const isSelected = selectedTradeId === t.id;
                return (
                  <Pressable
                    key={t.id}
                    style={[styles.tradeSelectorBtn, isSelected && styles.tradeSelectorBtnActive]}
                    onPress={() => setSelectedTradeId(t.id)}
                  >
                    <View style={styles.tradePartnerRow}>
                      <View style={[styles.presenceDot, { backgroundColor: onlineByUsername[partner.toLowerCase()] ? Colors.game.green : Colors.game.textMuted }]} />
                      <Text style={[styles.tradeSelectorText, isSelected && styles.tradeSelectorTextActive]}>
                        {partner}
                      </Text>
                    </View>
                    <Text style={styles.tradeSelectorStatus}>{t.status}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {allTrades.length === 0 && !incomingTradeRequest && (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>No active trades.</Text>
              <Text style={styles.emptySubText}>Send a trade request from a player's profile.</Text>
            </View>
          )}

          {/* ── Error banner ─── */}
          {tradeError && (
            <View style={styles.errorRow}>
              <Text style={styles.errorText} numberOfLines={2}>{tradeError}</Text>
              <Pressable onPress={clearTradeError} hitSlop={8}>
                <Text style={styles.errorDismiss}>✕</Text>
              </Pressable>
            </View>
          )}

          {selectedTrade && (
            <>
              {/* ── Header ─── */}
              <View style={styles.tradeHeader}>
                <View style={styles.tradeWithRow}>
                  <Text style={styles.tradeWith}>Trading with</Text>
                  <View style={styles.inlinePresence}>
                    <View style={[styles.presenceDot, { backgroundColor: otherUsername && onlineByUsername[otherUsername.toLowerCase()] ? Colors.game.green : Colors.game.textMuted }]} />
                    <Text style={styles.tradeWithName}>{otherUsername}</Text>
                  </View>
                </View>
                <View style={[styles.statusBadge, isPending && styles.statusPending, isActive && styles.statusActive]}>
                  <Text style={styles.statusText}>{selectedTrade.status.toUpperCase()}</Text>
                </View>
              </View>

              {/* ── PENDING: respond ─── */}
              {isPending && amRecipient && (
                <View style={styles.pendingBox}>
                  <Text style={styles.pendingText}><Text style={{ color: Colors.game.gold, fontFamily: "Inter_700Bold" }}>{otherUsername}</Text> wants to trade with you!</Text>
                  <View style={styles.pendingBtns}>
                    <FantasyButton size="sm" variant="gold" label="ACCEPT" onPress={handleAccept} style={{ flex: 1 }} />
                    <FantasyButton size="sm" variant="dark" label="DECLINE" onPress={handleDecline} style={{ flex: 1 }} />
                  </View>
                </View>
              )}

              {isPending && !amRecipient && (
                <View style={styles.pendingBox}>
                  <Text style={styles.pendingText}>Waiting for <Text style={{ color: Colors.game.gold, fontFamily: "Inter_700Bold" }}>{otherUsername}</Text> to accept...</Text>
                  <FantasyButton size="sm" variant="dark" label="CANCEL REQUEST" onPress={handleCancel} style={{ marginTop: 8 }} />
                </View>
              )}

              {/* ── ACTIVE: offer editor ─── */}
              {isActive && (
                <ScrollView style={styles.activeArea} showsVerticalScrollIndicator={false}>
                  {/* ── Their offer ─── */}
                  <Text style={styles.offerLabel}>⬇ {otherUsername?.toUpperCase()}'S OFFER</Text>
                  <View style={styles.offerBox}>
                    {(theirOffer.gold ?? 0) > 0 && (
                      <Text style={styles.goldOfferText}>💰 {(theirOffer.gold ?? 0).toLocaleString()} gold</Text>
                    )}
                    {((theirOffer.items ?? []) as any[]).length === 0 && (theirOffer.gold ?? 0) === 0 && (
                      <Text style={styles.emptyOfferText}>Nothing offered yet</Text>
                    )}
                    {((theirOffer.items ?? []) as any[]).map((item: any, idx: number) => (
                      <View key={item.id ?? idx} style={styles.offerItem}>
                        <Text style={styles.offerItemName} numberOfLines={1}>{item.name ?? "Item"}</Text>
                        <Text style={styles.offerItemRarity}>{item.rarity}</Text>
                      </View>
                    ))}
                    {theirConfirmed && (
                      <View style={styles.confirmedBadge}>
                        <Text style={styles.confirmedText}>✓ CONFIRMED</Text>
                      </View>
                    )}
                  </View>

                  {/* ── My offer ─── */}
                  <Text style={[styles.offerLabel, { marginTop: 12 }]}>⬆ YOUR OFFER</Text>
                  <View style={styles.offerBox}>
                    <View style={styles.goldRow}>
                      <Text style={styles.goldLabel}>💰 Gold:</Text>
                      <TextInput
                        style={styles.goldInput}
                        value={goldInput}
                        onChangeText={(v) => setGoldInput(v.replace(/[^0-9]/g, ""))}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor={Colors.game.textMuted}
                        maxLength={10}
                      />
                    </View>

                    {myItems.length > 0 && (
                      <View style={styles.myItemsList}>
                        {myItems.map((item) => (
                          <Pressable
                            key={item.id}
                            style={styles.myOfferItem}
                            onPress={() => handleRemoveItem(item.id)}
                          >
                            <Text style={styles.offerItemName} numberOfLines={1}>{item.name ?? "Item"}</Text>
                            <Text style={styles.offerItemRarity}>{item.rarity}</Text>
                            <Text style={styles.removeItemText}>✕</Text>
                          </Pressable>
                        ))}
                      </View>
                    )}

                    {myConfirmed && (
                      <View style={styles.confirmedBadge}>
                        <Text style={styles.confirmedText}>✓ CONFIRMED</Text>
                      </View>
                    )}
                  </View>

                  {/* ── Add items from bag ─── */}
                  <Text style={[styles.offerLabel, { marginTop: 12 }]}>ADD FROM BAG</Text>
                  {bagItems.length === 0 && (
                    <Text style={styles.emptyOfferText}>Your item bag is empty.</Text>
                  )}
                  <View style={styles.bagGrid}>
                    {bagItems.filter((item) => !myItems.find((m) => m.id === item.id)).map((item) => (
                      <Pressable
                        key={item.id}
                        style={styles.bagItem}
                        onPress={() => handleAddItem(item)}
                      >
                        <Text style={styles.bagItemName} numberOfLines={1}>{item.name ?? "Item"}</Text>
                        <Text style={styles.bagItemRarity}>{item.rarity}</Text>
                        <Text style={styles.addItemText}>+ Add</Text>
                      </Pressable>
                    ))}
                  </View>

                  {/* ── Action buttons ─── */}
                  <View style={styles.actionRow}>
                    <FantasyButton
                      size="sm"
                      variant="dark"
                      label="UPDATE OFFER"
                      onPress={handleSaveOffer}
                      style={{ flex: 1 }}
                    />
                    <FantasyButton
                      size="sm"
                      variant={myConfirmed ? "dark" : "gold"}
                      label={myConfirmed ? "CONFIRMED ✓" : "CONFIRM TRADE"}
                      onPress={handleConfirm}
                      disabled={myConfirmed}
                      style={{ flex: 1 }}
                    />
                  </View>
                  <FantasyButton
                    size="sm"
                    variant="dark"
                    label="CANCEL TRADE"
                    onPress={handleCancel}
                    fullWidth
                    style={{ marginTop: 6 }}
                  />
                  <View style={{ height: 12 }} />
                </ScrollView>
              )}
            </>
          )}

          <FantasyButton
            style={styles.closeBtn}
            size="md"
            fullWidth
            variant="dark"
            icon="close"
            label="CLOSE"
            onPress={onClose}
          />
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(7,4,9,0.85)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "90%",
    minHeight: 300,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.game.gold + "55",
  },
  handle: {
    width: 44, height: 4,
    backgroundColor: Colors.game.gold + "66",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.game.gold,
    textAlign: "center",
    letterSpacing: 2,
    marginBottom: 12,
  },
  tradeSelector: { flexGrow: 0, marginBottom: 10 },
  tradeSelectorBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.game.border,
    backgroundColor: Colors.game.background,
    marginRight: 8,
    alignItems: "center",
  },
  tradeSelectorBtnActive: {
    borderColor: Colors.game.gold,
    backgroundColor: Colors.game.gold + "18",
  },
  tradeSelectorText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.game.textMuted },
  tradeSelectorTextActive: { color: Colors.game.gold },
  tradePartnerRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  tradeSelectorStatus: { fontSize: 9, fontFamily: "Inter_400Regular", color: Colors.game.textMuted, marginTop: 2 },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 30, gap: 8 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.game.textMuted },
  emptySubText: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.game.textMuted, textAlign: "center" },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.game.red + "22",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.game.red + "55",
    padding: 10,
    gap: 8,
    marginBottom: 10,
  },
  errorText: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.game.red },
  errorDismiss: { fontSize: 14, color: Colors.game.textMuted },
  tradeHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  tradeWithRow: { flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 },
  tradeWith: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  inlinePresence: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  presenceDot: { width: 7, height: 7, borderRadius: 4 },
  tradeWithName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.game.gold, flexShrink: 1 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: Colors.game.surface, borderWidth: 1, borderColor: Colors.game.border },
  statusPending: { borderColor: Colors.game.textMuted + "88" },
  statusActive: { borderColor: Colors.game.gold + "88", backgroundColor: Colors.game.gold + "15" },
  statusText: { fontSize: 9, fontFamily: "Inter_700Bold", color: Colors.game.textMuted, letterSpacing: 1 },
  pendingBox: { backgroundColor: Colors.game.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: Colors.game.border, gap: 12 },
  pendingText: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.game.textDim, textAlign: "center" },
  pendingBtns: { flexDirection: "row", gap: 8 },
  activeArea: { flex: 1 },
  offerLabel: { fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.game.textMuted, letterSpacing: 2, marginBottom: 6 },
  offerBox: {
    backgroundColor: Colors.game.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.game.border,
    gap: 8,
    minHeight: 56,
  },
  goldOfferText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.game.gold },
  emptyOfferText: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  offerItem: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: Colors.game.background, borderRadius: 8, padding: 8 },
  offerItemName: { flex: 1, fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.game.text },
  offerItemRarity: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  confirmedBadge: { alignSelf: "flex-start", backgroundColor: Colors.game.green + "33", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: Colors.game.green + "66" },
  confirmedText: { fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.game.green, letterSpacing: 1 },
  goldRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  goldLabel: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  goldInput: {
    flex: 1,
    backgroundColor: Colors.game.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.game.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.game.text,
  },
  myItemsList: { gap: 6 },
  myOfferItem: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: Colors.game.background, borderRadius: 8, padding: 8 },
  removeItemText: { fontSize: 12, color: Colors.game.red, fontFamily: "Inter_600SemiBold" },
  bagGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  bagItem: {
    backgroundColor: Colors.game.surface,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.game.border,
    width: "48%",
    gap: 2,
  },
  bagItemName: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: Colors.game.text },
  bagItemRarity: { fontSize: 9, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  addItemText: { fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.game.gold, marginTop: 2 },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  closeBtn: { marginTop: 10 },
});
