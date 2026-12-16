import React, { useEffect, useState } from "react";
import { isStoneType, STONE_TYPES } from "@/lib/upgrade";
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
import { useGame, MaterialEntry } from "@/context/GameContext";
import { TradeEntryCard } from "./TradeEntryCard";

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
  const [myItems, setMyItems] = useState<any[]>([]);
  const [inventoryVisible, setInventoryVisible] = useState(false);
  const [quantityEntry, setQuantityEntry] = useState<MaterialEntry | null>(null);
  const [quantityInput, setQuantityInput] = useState("1");
  const [expandedInventorySections, setExpandedInventorySections] = useState<Set<string>>(
    new Set(["equipment", "chests", "potions", "tools", "materials"]),
  );
  const [collapsedInventorySubgroups, setCollapsedInventorySubgroups] = useState<Set<string>>(new Set());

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
       setMyItems((myOffer.items ?? []) as any[]);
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
  const itemBag = Array.isArray(char.itemBag) ? char.itemBag : [];
  const chestBag = Array.isArray(char.chestBag) ? char.chestBag : [];
  const potionBag = Array.isArray(char.potionBag) ? char.potionBag : [];
  const toolBag = Array.isArray(char.toolBag) ? char.toolBag : [];
  const materials = Array.isArray(char.materials) ? char.materials : [];
  const inventoryEntries = [
    ...itemBag
      .filter((item) => item && typeof item === "object" && item.tradable !== false)
      .map((value) => ({ kind: "item", value })),
    ...chestBag
      .filter((item) => item && typeof item === "object" && item.tradable !== false)
      .map((value) => ({ kind: "chest", value })),
    ...potionBag
      .filter((item) => item && typeof item === "object" && item.tradable !== false)
      .map((value) => ({ kind: "potion", value })),
    ...toolBag
      .filter((item) => item && typeof item === "object" && item.tradable !== false)
      .map((value) => ({ kind: "tool", value })),
    ...materials
      .filter((value) => value && typeof value === "object" && value.material && typeof value.material === "object")
      .map((value) => ({ kind: "material", value })),
  ];

  function offerEntryKey(entry: any): string {
    if (entry.kind === "material") {
      return `material:${entry.material?.type}|${entry.material?.rarity}|${entry.material?.version}`;
    }
    const item = entry.item ?? entry;
    return `${entry.kind ?? "item"}:${item?.id}`;
  }

  function entryName(entry: any): string {
    if (entry.kind === "material") return `${entry.material.rarity} ${entry.material.type}`;
    const item = entry.item ?? entry;
    if (entry.kind === "chest") return `T${item.tier} ${item.rarity} Chest`;
    if (entry.kind === "potion") return `${item.rarity} ${item.type} Potion`;
    if (entry.kind === "tool") return `${item.rarity} ${item.type}`;
    return item.name ?? "Item";
  }

  function entryRarity(entry: any): string {
    if (entry.kind === "material") return `×${entry.count}`;
    const item = entry.item ?? entry;
    return item.rarity ?? "";
  }

  const inventorySections = [
    {
      id: "equipment",
      label: "EQUIPMENT",
      icon: "⚔",
      color: Colors.game.gold,
      entries: inventoryEntries.filter((entry) => entry.kind === "item"),
      subgroup: (entry: any) => {
        const item = entry.value;
        return item?.slot ?? "Other";
      },
      subgroupOrder: ["Weapon", "Armor", "Boots", "Helmet", "Amulet", "Ring"],
    },
    {
      id: "chests",
      label: "CHESTS",
      icon: "▣",
      color: Colors.game.purple,
      entries: inventoryEntries.filter((entry) => entry.kind === "chest"),
      subgroup: (entry: any) => {
        const item = entry.value;
        return `T${item?.tier ?? "?"} ${item?.rarity ?? "Unknown"}`;
      },
    },
    {
      id: "potions",
      label: "POTIONS",
      icon: "⚗",
      color: Colors.game.blue,
      entries: inventoryEntries.filter((entry) => entry.kind === "potion"),
      subgroup: (entry: any) => entry.value?.type ?? "Other",
      subgroupOrder: ["Heal", "Energy", "Gold", "XP", "Exploration"],
    },
    {
      id: "tools",
      label: "GATHERING TOOLS",
      icon: "⚒",
      color: Colors.game.green,
      entries: inventoryEntries.filter((entry) => entry.kind === "tool"),
      subgroup: (entry: any) => entry.value?.type ?? "Other",
    },
    {
      id: "materials",
      label: "MATERIALS",
      icon: "◆",
      color: Colors.game.ember,
      entries: inventoryEntries.filter((entry) => entry.kind === "material" && !isStoneType((entry.value as any)?.material?.type ?? "")),
      subgroup: (entry: any) => entry.value?.material?.type ?? "Other",
      subgroupOrder: ["Ore", "Wood", "Herb", "Leather", "RubyShard"],
    },
    {
      id: "stones",
      label: "UPGRADE STONES",
      icon: "🔷",
      color: "#38BDF8",
      entries: inventoryEntries.filter((entry) => entry.kind === "material" && isStoneType((entry.value as any)?.material?.type ?? "")),
      subgroup: (entry: any) => entry.value?.material?.type ?? "Other",
      subgroupOrder: STONE_TYPES,
    },
  ].filter((section) => section.entries.length > 0);

  function toggleInventorySection(sectionId: string) {
    setExpandedInventorySections((previous) => {
      const next = new Set(previous);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  }

  function toggleInventorySubgroup(subgroupId: string) {
    setCollapsedInventorySubgroups((previous) => {
      const next = new Set(previous);
      if (next.has(subgroupId)) next.delete(subgroupId);
      else next.add(subgroupId);
      return next;
    });
  }

  function renderInventoryEntry(entry: { kind: string; value: any }, index: number) {
    const value = entry.value as any;
    const key = entry.kind === "material"
      ? `material-${value.key}`
      : `${entry.kind}-${value.id}`;
    const offeredEntry = entry.kind === "material"
      ? { kind: "material", material: value.material, count: 1 }
      : { kind: entry.kind, item: value };
    const alreadyOffered = myItems.some((item) => offerEntryKey(item) === offerEntryKey(offeredEntry));

    return (
      <Pressable
        key={key || String(index)}
        style={[styles.bagItem, alreadyOffered && styles.bagItemOffered]}
        disabled={alreadyOffered}
        onPress={() => handleAddInventoryEntry(entry)}
      >
        <TradeEntryCard
          entry={entry.kind === "material"
            ? { kind: "material", material: value.material, count: value.count }
            : { kind: entry.kind, item: value }}
          compact
        />
        <Text style={styles.addItemText}>{alreadyOffered ? "Added" : "+ Add"}</Text>
      </Pressable>
    );
  }

  function sendOffer(items: any[], gold = Math.max(0, parseInt(goldInput, 10) || 0)) {
    if (selectedTrade) updateTradeOffer(selectedTrade.id, { items, gold });
  }

  function handleAddInventoryEntry(entry: { kind: string; value: any }) {
    if (entry.kind === "material") {
      setQuantityEntry(entry.value as MaterialEntry);
      setQuantityInput("1");
      return;
    }
    const wrapped = { kind: entry.kind, item: entry.value };
    if (myItems.some((existing) => offerEntryKey(existing) === offerEntryKey(wrapped))) return;
    const next = [...myItems, wrapped];
    setMyItems(next);
    sendOffer(next);
    setInventoryVisible(false);
  }

  function handleAddMaterialQuantity() {
    if (!quantityEntry) return;
    const quantity = Math.max(1, Math.min(quantityEntry.count, parseInt(quantityInput, 10) || 1));
    const materialEntry = { kind: "material", material: quantityEntry.material, count: quantity };
    const existingIndex = myItems.findIndex((entry) => offerEntryKey(entry) === offerEntryKey(materialEntry));
    const next = [...myItems];
    if (existingIndex >= 0) {
      next[existingIndex] = {
        ...next[existingIndex],
        count: Math.min(quantityEntry.count, Number(next[existingIndex].count ?? 0) + quantity),
      };
    } else {
      next.push(materialEntry);
    }
    setMyItems(next);
    sendOffer(next);
    setQuantityEntry(null);
    setInventoryVisible(false);
  }

  function handleRemoveItem(entry: any) {
    const next = myItems.filter((item) => offerEntryKey(item) !== offerEntryKey(entry));
    setMyItems(next);
    sendOffer(next);
  }

  function handleGoldChange(value: string) {
    const nextGold = Math.max(0, parseInt(value, 10) || 0);
    setGoldInput(value);
    sendOffer(myItems, nextGold);
  }

  function handleConfirm() {
    if (!selectedTrade) return;
    confirmTrade(selectedTrade.id);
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
                  <Text style={styles.pendingText}><Text style={{ color: Colors.game.gold, fontFamily: "Cinzel_700Bold" }}>{otherUsername}</Text> wants to trade with you!</Text>
                  <View style={styles.pendingBtns}>
                    <FantasyButton size="sm" variant="gold" label="ACCEPT" onPress={handleAccept} style={{ flex: 1 }} />
                    <FantasyButton size="sm" variant="dark" label="DECLINE" onPress={handleDecline} style={{ flex: 1 }} />
                  </View>
                </View>
              )}

              {isPending && !amRecipient && (
                <View style={styles.pendingBox}>
                  <Text style={styles.pendingText}>Waiting for <Text style={{ color: Colors.game.gold, fontFamily: "Cinzel_700Bold" }}>{otherUsername}</Text> to accept...</Text>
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
                      <TradeEntryCard key={offerEntryKey(item) || idx} entry={item} compact />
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
                        onChangeText={handleGoldChange}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor={Colors.game.textMuted}
                        maxLength={10}
                      />
                    </View>

                    {myItems.length > 0 && (
                      <View style={styles.myItemsList}>
                        {myItems.map((item, idx) => (
                          <Pressable
                            key={offerEntryKey(item) || idx}
                            style={styles.myOfferItem}
                            onPress={() => handleRemoveItem(item)}
                          >
                            <View style={styles.myOfferCardContent}>
                              <TradeEntryCard entry={item} compact />
                            </View>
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

                  {/* Inventory stays behind a picker instead of filling the trade view. */}
                  <FantasyButton
                    size="sm"
                    variant="dark"
                    label="OPEN INVENTORY"
                    onPress={() => setInventoryVisible(true)}
                    fullWidth
                    style={{ marginTop: 12 }}
                  />

                  {/* ── Action buttons ─── */}
                  <FantasyButton
                    size="sm"
                    variant={myConfirmed ? "dark" : "gold"}
                    label={myConfirmed ? "CONFIRMED ✓" : "CONFIRM TRADE"}
                    onPress={handleConfirm}
                    disabled={myConfirmed}
                    fullWidth
                    style={{ marginTop: 12 }}
                  />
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

          {inventoryVisible && (
            <View style={styles.inventoryOverlay}>
              <View style={styles.inventoryPanel}>
                <Text style={styles.inventoryTitle}>SELECT FROM INVENTORY</Text>
                <Text style={styles.inventoryHint}>
                  Pick a category below to quickly find something to add.
                </Text>
                <ScrollView style={styles.inventoryScroll} showsVerticalScrollIndicator={false}>
                  {inventoryEntries.length === 0 && (
                    <Text style={styles.emptyOfferText}>No tradable inventory available.</Text>
                  )}
                  {inventorySections.map((section) => {
                    const isExpanded = expandedInventorySections.has(section.id);
                    const subgroups = new Map<string, typeof section.entries>();
                    section.entries.forEach((entry) => {
                      const key = section.subgroup(entry);
                      const entries = subgroups.get(key) ?? [];
                      entries.push(entry);
                      subgroups.set(key, entries);
                    });
                    const subgroupKeys = Array.from(subgroups.keys()).sort((a, b) => {
                      const order = section.subgroupOrder ?? [];
                      const aIndex = order.indexOf(a);
                      const bIndex = order.indexOf(b);
                      if (aIndex !== -1 || bIndex !== -1) {
                        return (aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex) -
                          (bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex);
                      }
                      return a.localeCompare(b);
                    });

                    return (
                      <View key={section.id} style={styles.inventoryCategory}>
                        <Pressable
                          style={[styles.inventoryCategoryHeader, { borderColor: `${section.color}66` }]}
                          onPress={() => toggleInventorySection(section.id)}
                        >
                          <View style={[styles.inventoryCategoryIcon, { backgroundColor: `${section.color}22` }]}>
                            <Text style={[styles.inventoryCategoryIconText, { color: section.color }]}>{section.icon}</Text>
                          </View>
                          <View style={styles.inventoryCategoryCopy}>
                            <Text style={[styles.inventoryCategoryTitle, { color: section.color }]}>{section.label}</Text>
                            <Text style={styles.inventoryCategoryCount}>
                              {section.entries.length} {section.entries.length === 1 ? "entry" : "entries"}
                            </Text>
                          </View>
                          <Text style={styles.inventoryChevron}>{isExpanded ? "⌄" : "›"}</Text>
                        </Pressable>
                        {isExpanded && (
                          <View style={styles.inventoryCategoryBody}>
                            {subgroupKeys.map((subgroupKey) => (
                              <View key={`${section.id}-${subgroupKey}`} style={styles.inventorySubgroup}>
                                <Pressable
                                  style={styles.inventorySubgroupHeader}
                                  onPress={() => toggleInventorySubgroup(`${section.id}:${subgroupKey}`)}
                                >
                                  <Text style={styles.inventorySubgroupTitle}>{subgroupKey.toUpperCase()}</Text>
                                  <View style={styles.inventorySubgroupMeta}>
                                    <Text style={styles.inventorySubgroupCount}>{subgroups.get(subgroupKey)?.length ?? 0}</Text>
                                    <Text style={styles.inventorySubgroupChevron}>
                                      {collapsedInventorySubgroups.has(`${section.id}:${subgroupKey}`) ? "›" : "⌄"}
                                    </Text>
                                  </View>
                                </Pressable>
                                {!collapsedInventorySubgroups.has(`${section.id}:${subgroupKey}`) && (
                                  <View style={styles.bagGrid}>
                                    {subgroups.get(subgroupKey)?.map(renderInventoryEntry)}
                                  </View>
                                )}
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </ScrollView>
                <FantasyButton size="sm" variant="dark" label="BACK TO TRADE" onPress={() => setInventoryVisible(false)} fullWidth />
              </View>
            </View>
          )}

          {quantityEntry && (
            <View style={styles.inventoryOverlay}>
              <View style={styles.quantityPanel}>
                <Text style={styles.inventoryTitle}>HOW MANY TO OFFER?</Text>
                <Text style={styles.inventoryHint}>
                  {quantityEntry.material.rarity} {quantityEntry.material.type} available: {quantityEntry.count}
                </Text>
                <TextInput
                  style={styles.quantityInput}
                  value={quantityInput}
                  onChangeText={(value) => setQuantityInput(value.replace(/[^0-9]/g, ""))}
                  keyboardType="numeric"
                  selectTextOnFocus
                  autoFocus
                />
                <View style={styles.pendingBtns}>
                  <FantasyButton size="sm" variant="dark" label="CANCEL" onPress={() => setQuantityEntry(null)} style={{ flex: 1 }} />
                  <FantasyButton size="sm" variant="gold" label="ADD TO TRADE" onPress={handleAddMaterialQuantity} style={{ flex: 1 }} />
                </View>
              </View>
            </View>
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
    backgroundColor: "rgba(5,4,3,0.85)",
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
    fontFamily: "Cinzel_700Bold",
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
  statusText: { fontSize: 9, fontFamily: "Cinzel_700Bold", color: Colors.game.textMuted, letterSpacing: 1 },
  pendingBox: { backgroundColor: Colors.game.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: Colors.game.border, gap: 12 },
  pendingText: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.game.textDim, textAlign: "center" },
  pendingBtns: { flexDirection: "row", gap: 8 },
  activeArea: { flex: 1 },
  offerLabel: { fontSize: 10, fontFamily: "Cinzel_700Bold", color: Colors.game.textMuted, letterSpacing: 2, marginBottom: 6 },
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
  confirmedText: { fontSize: 10, fontFamily: "Cinzel_700Bold", color: Colors.game.green, letterSpacing: 1 },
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
  myOfferCardContent: { flex: 1, minWidth: 0 },
  removeItemText: { fontSize: 12, color: Colors.game.red, fontFamily: "Inter_600SemiBold" },
  inventoryCategory: {
    marginBottom: 8,
    borderRadius: 10,
    backgroundColor: Colors.game.background,
    overflow: "hidden",
  },
  inventoryCategoryHeader: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 10,
  },
  inventoryCategoryIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  inventoryCategoryIconText: { fontSize: 17, fontFamily: "Cinzel_700Bold" },
  inventoryCategoryCopy: { flex: 1 },
  inventoryCategoryTitle: {
    fontSize: 11,
    fontFamily: "Cinzel_700Bold",
    letterSpacing: 1,
  },
  inventoryCategoryCount: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
    marginTop: 2,
  },
  inventoryChevron: {
    width: 24,
    textAlign: "center",
    fontSize: 22,
    lineHeight: 22,
    color: Colors.game.textMuted,
  },
  inventoryCategoryBody: { padding: 8, paddingTop: 2 },
  inventorySubgroup: { marginTop: 7 },
  inventorySubgroupHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 3,
    marginBottom: 4,
  },
  inventorySubgroupMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  inventorySubgroupTitle: {
    fontSize: 9,
    fontFamily: "Cinzel_700Bold",
    letterSpacing: 0.8,
    color: Colors.game.textDim,
  },
  inventorySubgroupCount: {
    minWidth: 18,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8,
    backgroundColor: Colors.game.surface,
    color: Colors.game.textMuted,
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  inventorySubgroupChevron: {
    width: 16,
    textAlign: "center",
    fontSize: 17,
    lineHeight: 17,
    color: Colors.game.textMuted,
  },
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
  bagItemOffered: {
    opacity: 0.5,
    borderColor: Colors.game.gold + "66",
  },
  bagItemName: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: Colors.game.text },
  bagItemRarity: { fontSize: 9, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  addItemText: { fontSize: 10, fontFamily: "Cinzel_700Bold", color: Colors.game.gold, marginTop: 2 },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  inventoryOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 5,
    justifyContent: "center",
    padding: 12,
    backgroundColor: "rgba(5,4,3,0.92)",
  },
  inventoryPanel: {
    maxHeight: "88%",
    backgroundColor: Colors.game.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.game.gold + "66",
    padding: 14,
  },
  inventoryTitle: {
    fontSize: 13,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
    letterSpacing: 1.2,
    textAlign: "center",
  },
  inventoryHint: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
    textAlign: "center",
    marginTop: 5,
    marginBottom: 10,
  },
  inventoryScroll: { maxHeight: 420 },
  quantityPanel: {
    backgroundColor: Colors.game.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.game.gold + "66",
    padding: 16,
  },
  quantityInput: {
    backgroundColor: Colors.game.background,
    color: Colors.game.text,
    borderColor: Colors.game.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: "Inter_500Medium",
    marginBottom: 12,
    textAlign: "center",
  },
  closeBtn: { marginTop: 10 },
});
