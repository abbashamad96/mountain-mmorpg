import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { ItemImage } from "@/components/ItemImage";
import { useMultiplayer, DmMessage } from "@/context/MultiplayerContext";
import type { ItemSlot } from "@/context/GameContext";

const SLOT_ORDER: ItemSlot[] = ["Weapon", "Armor", "Helmet", "Boots", "Amulet", "Ring"];
const TOOL_SLOTS = ["Pickaxe", "Axe", "Fishing Rod", "Herbalism Kit"];

type Tab = "profile" | "gear" | "trade" | "history" | "dm";

interface PlayerProfileModalProps {
  visible: boolean;
  username: string | null;
  onClose: () => void;
}

export function PlayerProfileModal({ visible, username, onClose }: PlayerProfileModalProps) {
  const {
    playerProfile, playerProfileLoading, playerProfileError,
    requestPlayerProfile, clearPlayerProfile,
    dmMessages, sendDm, authUsername, isAuthenticated,
    requestTrade, tradeError, clearTradeError, activeTrades,
    tradeHistoryByUser, getTradeHistory,
    sendFriendRequest, friendError, clearFriendError, friends, friendRequests,
  } = useMultiplayer();

  const [tab, setTab] = useState<Tab>("profile");
  const [draft, setDraft] = useState("");
  const flatListRef = useRef<FlatList<DmMessage>>(null);
  const [tradeRequested, setTradeRequested] = useState(false);
  const [friendRequested, setFriendRequested] = useState(false);

  useEffect(() => {
    if (visible && username) {
      requestPlayerProfile(username);
      getTradeHistory(username);
      setTab("profile");
      setDraft("");
      setTradeRequested(false);
      setFriendRequested(false);
    }
    if (!visible) {
      clearPlayerProfile();
      clearTradeError();
      clearFriendError();
    }
  }, [visible, username]);

  useEffect(() => {
    if (!isAuthenticated && visible) {
      onClose();
    }
  }, [isAuthenticated, visible]);

  useEffect(() => {
    if (tradeError) setTradeRequested(false);
    if (friendError) setFriendRequested(false);
  }, [tradeError, friendError]);

  const conversation: DmMessage[] = username
    ? (dmMessages[username.toLowerCase()] ?? [])
    : [];

  function handleSend() {
    const text = draft.trim();
    if (!text || !username) return;
    sendDm(username.toLowerCase(), text);
    setDraft("");
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
  }

  function handleRequestTrade() {
    if (!username) return;
    requestTrade(username.toLowerCase());
    setTradeRequested(true);
  }

  function handleSendFriendRequest() {
    if (!username) return;
    sendFriendRequest(username.toLowerCase());
    setFriendRequested(true);
  }

  const isAlreadyFriend = username
    ? friends.some((f) => f.status === "accepted" && (f.user1 === username.toLowerCase() || f.user2 === username.toLowerCase()))
    : false;
  const hasPendingRequest = username
    ? friendRequests.some((f) => f.status === "pending" && (f.user1 === username.toLowerCase() || f.user2 === username.toLowerCase()))
    : false;

  const equipped = (playerProfile?.equippedItems ?? {}) as Record<string, any>;
  const equippedTools = (playerProfile?.equippedTools ?? {}) as Record<string, any>;
  const equippedSlots = SLOT_ORDER.filter((s) => equipped[s]);
  const equippedToolSlots = TOOL_SLOTS.filter((s) => equippedTools[s]);

  const isOwnProfile = authUsername?.toLowerCase() === username?.toLowerCase();

  const activeTrade = activeTrades.find(
    (t) =>
      (t.initiator === authUsername?.toLowerCase() && t.recipient === username?.toLowerCase()) ||
      (t.recipient === authUsername?.toLowerCase() && t.initiator === username?.toLowerCase())
  );
  const tradeHistory = username
    ? (tradeHistoryByUser[username.toLowerCase()] ?? [])
    : [];

  function tradeItemSummary(items: unknown[]): string {
    if (!items.length) return "No items";
    return items.map((entry: any) => {
      const kind = entry?.kind ?? "item";
      const item = entry?.item ?? entry;
      if (kind === "material") return `×${entry.count ?? 0} ${entry.material?.rarity ?? ""} ${entry.material?.type ?? "Material"}`;
      if (kind === "chest") return `T${item?.tier ?? 0} ${item?.rarity ?? ""} Chest`;
      if (kind === "potion") return `${item?.rarity ?? ""} ${item?.type ?? ""} Potion`;
      if (kind === "tool") return `${item?.rarity ?? ""} ${item?.type ?? "Tool"}`;
      return `T${item?.tier ?? 0} ${item?.rarity ?? ""} ${item?.name ?? item?.slot ?? "Equipment"}`;
    }).join(" · ");
  }

  const rarityColor = (rarity: string) => {
    const r = rarity?.toLowerCase();
    if (r === "common") return "#aaa";
    if (r === "uncommon") return "#4ade80";
    if (r === "rare") return "#60a5fa";
    if (r === "epic") return "#c084fc";
    if (r === "legendary") return "#fb923c";
    if (r === "mythic") return "#f472b6";
    if (r === "artifact") return "#facc15";
    if (r === "celestial") return "#e0f2fe";
    return "#aaa";
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.kavWrap}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <View style={styles.overlay}>
          <LinearGradient
            colors={Colors.grad.panel}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.sheet}
          >
            <View style={styles.handle} />

            {/* ── Tab bar ───────────────────────────────────────────────── */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabRow}>
              {(["profile", "gear", "trade", "history", "dm"] as Tab[]).map((t) => {
                const labels: Record<Tab, string> = { profile: "👤 INFO", gear: "⚔️ GEAR", trade: "🔁 TRADE", history: "📜 HISTORY", dm: "💬 MSG" };
                return (
                  <Pressable
                    key={t}
                    style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
                    onPress={() => setTab(t)}
                    hitSlop={6}
                  >
                    <Text style={[styles.tabLabel, tab === t && styles.tabLabelActive]}>
                      {labels[t]}
                    </Text>
                    {t === "dm" && conversation.length > 0 && (
                      <View style={styles.tabBadge}>
                        <Text style={styles.tabBadgeText}>{conversation.length}</Text>
                      </View>
                    )}
                    {t === "history" && tradeHistory.length > 0 && (
                      <View style={styles.tabBadge}>
                        <Text style={styles.tabBadgeText}>{tradeHistory.length}</Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.divider} />

            {/* ── Profile tab ───────────────────────────────────────────── */}
            {tab === "profile" && (
              <>
                {playerProfileLoading && (
                  <View style={styles.centerBlock}>
                    <ActivityIndicator color={Colors.game.gold} />
                    <Text style={styles.loadingText}>Loading profile...</Text>
                  </View>
                )}
                {!playerProfileLoading && playerProfileError && (
                  <View style={styles.centerBlock}>
                    <Text style={styles.errorText}>{playerProfileError}</Text>
                  </View>
                )}
                {!playerProfileLoading && !playerProfileError && playerProfile && (
                  <ScrollView style={styles.profileScroll} showsVerticalScrollIndicator={false}>
                    <View style={styles.headerRow}>
                      <Text style={styles.nameText}>{playerProfile.username}</Text>
                      <View style={[styles.onlineDot, { backgroundColor: playerProfile.online ? Colors.game.green : Colors.game.textMuted }]} />
                      <Text style={styles.onlineLabel}>{playerProfile.online ? "Online" : "Offline"}</Text>
                    </View>

                    <View style={styles.levelRow}>
                      <Text style={styles.lvLabel}>LV </Text>
                      <Text style={styles.lvValue}>{playerProfile.level}</Text>
                    </View>

                    <View style={styles.statsRow}>
                      <View style={styles.statCard}>
                        <Text style={styles.statLabel}>Crafting</Text>
                        <Text style={styles.statValue}>Lv {playerProfile.craftingSkillLevel}</Text>
                      </View>
                      <View style={styles.statCard}>
                        <Text style={styles.statLabel}>Salvaging</Text>
                        <Text style={styles.statValue}>Lv {playerProfile.salvagingSkillLevel}</Text>
                      </View>
                      <View style={styles.statCard}>
                        <Text style={styles.statLabel}>Best Depth</Text>
                        <Text style={styles.statValue}>{playerProfile.bestDungeonDepth > 0 ? `F${playerProfile.bestDungeonDepth}` : "—"}</Text>
                      </View>
                    </View>
                  </ScrollView>
                )}
              </>
            )}

            {/* ── Gear tab ─────────────────────────────────────────────── */}
            {tab === "gear" && (
              <>
                {playerProfileLoading && (
                  <View style={styles.centerBlock}>
                    <ActivityIndicator color={Colors.game.gold} />
                    <Text style={styles.loadingText}>Loading profile...</Text>
                  </View>
                )}
                {!playerProfileLoading && !playerProfileError && playerProfile && (
                  <ScrollView style={styles.profileScroll} showsVerticalScrollIndicator={false}>
                    <Text style={styles.sectionLabel}>EQUIPMENT</Text>
                    {equippedSlots.length === 0 ? (
                      <Text style={styles.emptyText}>No equipment equipped.</Text>
                    ) : (
                      <View style={styles.gearList}>
                        {equippedSlots.map((slot) => {
                          const item = equipped[slot] as any;
                          const rc = rarityColor(item.rarity);
                          return (
                            <View key={slot} style={[styles.gearRow, { borderLeftColor: rc }]}>
                              <ItemImage slot={slot} rarity={item.rarity} quality={item.quality} tier={item.tier} size={44} compact />
                              <View style={styles.gearInfo}>
                                <Text style={styles.gearName} numberOfLines={1}>{item.name ?? slot}</Text>
                                <Text style={[styles.gearRarity, { color: rc }]}>{item.rarity} · {slot}</Text>
                                {item.quality && <Text style={styles.gearStat}>Quality: {item.quality}</Text>}
                                {item.statPref && <Text style={styles.gearStat}>Stat: {item.statPref}</Text>}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}

                    <Text style={[styles.sectionLabel, { marginTop: 16 }]}>GATHERING TOOLS</Text>
                    {equippedToolSlots.length === 0 ? (
                      <Text style={styles.emptyText}>No tools equipped.</Text>
                    ) : (
                      <View style={styles.gearList}>
                        {equippedToolSlots.map((slot) => {
                          const tool = equippedTools[slot] as any;
                          const rc = rarityColor(tool.rarity);
                          return (
                            <View key={slot} style={[styles.gearRow, { borderLeftColor: rc }]}>
                              <View style={styles.toolIcon}>
                                <Text style={styles.toolIconText}>
                                  {slot === "Pickaxe" ? "⛏️" : slot === "Axe" ? "🪓" : slot === "Fishing Rod" ? "🎣" : "🌿"}
                                </Text>
                              </View>
                              <View style={styles.gearInfo}>
                                <Text style={styles.gearName} numberOfLines={1}>{tool.name ?? slot}</Text>
                                <Text style={[styles.gearRarity, { color: rc }]}>{tool.rarity} · {slot}</Text>
                                {tool.quality && <Text style={styles.gearStat}>Quality: {tool.quality}</Text>}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </ScrollView>
                )}
              </>
            )}

            {/* ── Trade tab ─────────────────────────────────────────────── */}
            {tab === "trade" && (
              <View style={styles.tradeWrap}>
                {!authUsername ? (
                  <View style={styles.centerBlock}>
                    <Text style={styles.emptyText}>Log in to trade with other players.</Text>
                  </View>
                ) : isOwnProfile ? (
                  <View style={styles.centerBlock}>
                    <Text style={styles.emptyText}>This is your own profile.</Text>
                  </View>
                ) : (
                  <View style={styles.tradePadded}>
                    <Text style={styles.tradeTitle}>Trade with {username}</Text>
                    <Text style={styles.tradeDesc}>
                      Send a trade request to {username}. They can accept or decline. Once accepted, both players set their offers and confirm.
                    </Text>

                    {tradeError && (
                      <View style={styles.tradeErrorBox}>
                        <Text style={styles.tradeErrorText}>{tradeError}</Text>
                        <Pressable onPress={clearTradeError} hitSlop={8}>
                          <Text style={styles.tradeErrorDismiss}>✕</Text>
                        </Pressable>
                      </View>
                    )}

                    {friendError && (
                      <View style={styles.tradeErrorBox}>
                        <Text style={styles.tradeErrorText}>{friendError}</Text>
                        <Pressable onPress={clearFriendError} hitSlop={8}>
                          <Text style={styles.tradeErrorDismiss}>✕</Text>
                        </Pressable>
                      </View>
                    )}

                    {isAlreadyFriend ? (
                      <View style={styles.tradeStatusBox}>
                        <Text style={styles.tradeStatusLabel}>Already Friends</Text>
                        <Text style={styles.tradeStatusSub}>You are allies with {username}.</Text>
                      </View>
                    ) : hasPendingRequest ? (
                      <View style={styles.tradeStatusBox}>
                        <Text style={styles.tradeStatusLabel}>Friend Request Pending</Text>
                        <Text style={styles.tradeStatusSub}>Waiting for {username} to respond.</Text>
                      </View>
                    ) : (
                      <FantasyButton
                        size="md"
                        fullWidth
                        variant={friendRequested ? "dark" : "gold"}
                        label={friendRequested ? "REQUEST SENT" : "ADD FRIEND"}
                        onPress={handleSendFriendRequest}
                        disabled={friendRequested}
                        style={{ marginBottom: 10 }}
                      />
                    )}

                    {activeTrade ? (
                      <View style={styles.tradeStatusBox}>
                        <Text style={styles.tradeStatusLabel}>Active Trade</Text>
                        <Text style={styles.tradeStatusText}>
                          Status: <Text style={{ color: Colors.game.gold, fontFamily: "Cinzel_700Bold" }}>{activeTrade.status.toUpperCase()}</Text>
                        </Text>
                        <Text style={styles.tradeStatusSub}>Open the Trade window to manage this trade.</Text>
                      </View>
                    ) : (
                      <FantasyButton
                        size="md"
                        fullWidth
                        variant={tradeRequested ? "dark" : "gold"}
                        label={tradeRequested ? "REQUEST SENT" : "SEND TRADE REQUEST"}
                        onPress={handleRequestTrade}
                        disabled={tradeRequested}
                      />
                    )}
                  </View>
                )}
              </View>
            )}

            {/* ── Trade history tab ─────────────────────────────────────── */}
            {tab === "history" && (
              <ScrollView style={styles.profileScroll} showsVerticalScrollIndicator={false}>
                <Text style={styles.sectionLabel}>TRADE HISTORY WITH {username?.toUpperCase()}</Text>
                {tradeHistory.length === 0 ? (
                  <View style={styles.centerBlock}>
                    <Text style={styles.emptyText}>No completed trades with this player.</Text>
                  </View>
                ) : (
                  <View style={styles.historyList}>
                    {tradeHistory.map((trade) => {
                      const mine = trade.initiator === authUsername?.toLowerCase()
                        ? trade.initiatorOffer
                        : trade.recipientOffer;
                      const theirs = trade.initiator === authUsername?.toLowerCase()
                        ? trade.recipientOffer
                        : trade.initiatorOffer;
                      return (
                        <View key={trade.id} style={styles.historyCard}>
                          <View style={styles.historyHeader}>
                            <Text style={styles.historyStatus}>{trade.status.toUpperCase()}</Text>
                            <Text style={styles.historyDate}>
                              {new Date(trade.updatedAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                            </Text>
                          </View>
                          <Text style={styles.historyLine}>You gave: {tradeItemSummary(mine.items ?? [])}{mine.gold ? ` · ${mine.gold.toLocaleString()}G` : ""}</Text>
                          <Text style={styles.historyLine}>You received: {tradeItemSummary(theirs.items ?? [])}{theirs.gold ? ` · ${theirs.gold.toLocaleString()}G` : ""}</Text>
                        </View>
                      );
                    })}
                  </View>
                )}
              </ScrollView>
            )}

            {/* ── DM tab ────────────────────────────────────────────────── */}
            {tab === "dm" && (
              <View style={styles.dmWrap}>
                {!authUsername ? (
                  <View style={styles.centerBlock}>
                    <Text style={styles.errorText}>Log in to send private messages.</Text>
                  </View>
                ) : (
                  <>
                    <FlatList
                      ref={flatListRef}
                      data={conversation}
                      keyExtractor={(m) => m.id}
                      style={styles.dmList}
                      contentContainerStyle={styles.dmListContent}
                      onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
                      ListEmptyComponent={
                        <View style={styles.dmEmpty}>
                          <Text style={styles.dmEmptyText}>No messages yet.{"\n"}Say hi to {username}!</Text>
                        </View>
                      }
                      renderItem={({ item: dm }) => {
                        const isOwn = dm.echo;
                        const time = new Date(dm.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                        return (
                          <View style={[styles.dmBubbleRow, isOwn && styles.dmBubbleRowOwn]}>
                            {isOwn ? (
                              <LinearGradient
                                colors={Colors.grad.gold}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 0, y: 1 }}
                                style={[styles.dmBubble, styles.dmBubbleOwn]}
                              >
                                <Text style={[styles.dmText, styles.dmTextOwn]}>{dm.text}</Text>
                                <Text style={[styles.dmTime, styles.dmTimeOwn]}>{time}</Text>
                              </LinearGradient>
                            ) : (
                              <View style={[styles.dmBubble, styles.dmBubbleOther]}>
                                <Text style={styles.dmSender}>{dm.fromName}</Text>
                                <Text style={styles.dmText}>{dm.text}</Text>
                                <Text style={styles.dmTime}>{time}</Text>
                              </View>
                            )}
                          </View>
                        );
                      }}
                    />
                    <View style={styles.dmInputRow}>
                      <TextInput
                        style={styles.dmInput}
                        value={draft}
                        onChangeText={setDraft}
                        placeholder={`Message ${username}...`}
                        placeholderTextColor={Colors.game.textMuted}
                        maxLength={280}
                        onSubmitEditing={handleSend}
                        returnKeyType="send"
                        blurOnSubmit={false}
                      />
                      <Pressable
                        style={({ pressed }) => [
                          styles.dmSendBtn,
                          { opacity: (!draft.trim() || pressed) ? 0.5 : 1 },
                        ]}
                        onPress={handleSend}
                        disabled={!draft.trim()}
                        hitSlop={6}
                      >
                        <Text style={styles.dmSendText}>SEND</Text>
                      </Pressable>
                    </View>
                  </>
                )}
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
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  kavWrap: { flex: 1 },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(5,4,3,0.8)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    height: "75%",
    maxHeight: "75%",
    minHeight: 0,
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

  // ── Tab bar ──────────────────────────────────────────────────────────────
  tabScroll: { flexGrow: 0 },
  tabRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 0,
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.game.border,
    backgroundColor: Colors.game.background,
    gap: 5,
  },
  tabBtnActive: {
    borderColor: Colors.game.gold + "88",
    backgroundColor: Colors.game.gold + "18",
  },
  tabLabel: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 0.8,
  },
  tabLabelActive: {
    color: Colors.game.gold,
  },
  tabBadge: {
    backgroundColor: Colors.game.gold + "55",
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: "center",
  },
  tabBadgeText: {
    fontSize: 9,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.game.border,
    marginVertical: 12,
  },

  // ── Profile / shared content ──────────────────────────────────────────────
  centerBlock: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 30 },
  loadingText: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  errorText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.game.red, textAlign: "center" },
  profileScroll: { flex: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center", marginBottom: 4 },
  nameText: { fontSize: 18, fontFamily: "Cinzel_700Bold", color: Colors.game.text },
  onlineDot: { width: 8, height: 8, borderRadius: 4 },
  onlineLabel: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.game.textMuted },
  levelRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "center", marginBottom: 14 },
  lvLabel: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.game.textDim },
  lvValue: { fontSize: 30, fontFamily: "Cinzel_700Bold", color: Colors.game.gold, lineHeight: 34 },
  statsRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  statCard: {
    flex: 1, alignItems: "center", gap: 3, paddingVertical: 10,
    borderRadius: 12, backgroundColor: Colors.game.surface,
    borderWidth: 1, borderColor: Colors.game.gold + "22",
  },
  statLabel: { fontSize: 9, fontFamily: "Inter_600SemiBold", color: Colors.game.textMuted, letterSpacing: 0.5 },
  statValue: { fontSize: 15, fontFamily: "Cinzel_700Bold", color: Colors.game.gold },

  // ── Gear tab ─────────────────────────────────────────────────────────────
  sectionLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: Colors.game.textMuted, letterSpacing: 2, marginBottom: 8 },
  emptyText: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.game.textMuted, marginBottom: 8 },
  gearList: { gap: 8 },
  gearRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.game.surface,
    borderRadius: 10,
    padding: 10,
    borderLeftWidth: 3,
  },
  gearInfo: { flex: 1, gap: 2 },
  gearName: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.game.text },
  gearRarity: { fontSize: 10, fontFamily: "Inter_500Medium" },
  gearStat: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  toolIcon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  toolIconText: { fontSize: 26 },
  historyList: { gap: 8, paddingBottom: 16 },
  historyCard: {
    backgroundColor: Colors.game.surface,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.game.gold + "33",
    gap: 5,
  },
  historyHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  historyStatus: { fontSize: 10, fontFamily: "Cinzel_700Bold", color: Colors.game.green, letterSpacing: 1 },
  historyDate: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  historyLine: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.game.textDim, lineHeight: 16 },

  // ── Trade tab ─────────────────────────────────────────────────────────────
  tradeWrap: { flex: 1 },
  tradePadded: { flex: 1, gap: 16 },
  tradeTitle: { fontSize: 16, fontFamily: "Cinzel_700Bold", color: Colors.game.text, textAlign: "center" },
  tradeDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.game.textDim, textAlign: "center", lineHeight: 18 },
  tradeErrorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.game.red + "22",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.game.red + "55",
    padding: 10,
    gap: 8,
  },
  tradeErrorText: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.game.red },
  tradeErrorDismiss: { fontSize: 14, color: Colors.game.textMuted },
  tradeStatusBox: {
    gap: 6,
    backgroundColor: Colors.game.surface,
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.game.gold + "33",
    alignItems: "center",
  },
  tradeStatusLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: Colors.game.textMuted, letterSpacing: 2 },
  tradeStatusText: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  tradeStatusSub: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.game.textMuted, textAlign: "center" },

  // ── DM tab ───────────────────────────────────────────────────────────────
  dmWrap: { flex: 1, gap: 10 },
  dmList: { flex: 1 },
  dmListContent: { gap: 8, paddingBottom: 4 },
  dmEmpty: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 32 },
  dmEmptyText: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.game.textMuted, textAlign: "center", lineHeight: 20 },
  dmBubbleRow: { flexDirection: "row", justifyContent: "flex-start" },
  dmBubbleRowOwn: { justifyContent: "flex-end" },
  dmBubble: { maxWidth: "78%", borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, gap: 2 },
  dmBubbleOwn: { borderBottomRightRadius: 4 },
  dmBubbleOther: { backgroundColor: Colors.game.surface, borderWidth: 1, borderColor: Colors.game.border, borderBottomLeftRadius: 4 },
  dmSender: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: Colors.game.gold, marginBottom: 2 },
  dmText: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.game.textDim },
  dmTextOwn: { color: "#1a0a00" },
  dmTime: { fontSize: 9, fontFamily: "Inter_400Regular", color: Colors.game.textMuted, alignSelf: "flex-end" },
  dmTimeOwn: { color: "#3a2000" },
  dmInputRow: { flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 4 },
  dmInput: {
    flex: 1,
    backgroundColor: Colors.game.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.game.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.game.text,
  },
  dmSendBtn: { backgroundColor: Colors.game.gold, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11, alignItems: "center", justifyContent: "center" },
  dmSendText: { fontSize: 11, fontFamily: "Cinzel_700Bold", color: "#1a0a00", letterSpacing: 1 },

  closeBtn: { marginTop: 10 },
});
