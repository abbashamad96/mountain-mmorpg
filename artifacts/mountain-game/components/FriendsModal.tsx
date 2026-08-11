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
import { useMultiplayer, Friend, FriendRequest } from "@/context/MultiplayerContext";
import { TradeModal } from "@/components/TradeModal";

interface FriendsModalProps {
  visible: boolean;
  onClose: () => void;
}

export function FriendsModal({ visible, onClose }: FriendsModalProps) {
  const {
    friends,
    friendRequests,
    incomingFriendRequest,
    friendError,
    clearFriendError,
    sendFriendRequest,
    respondFriendRequest,
    removeFriend,
    refreshFriends,
    authUsername,
    activeTrades,
    incomingTradeRequest,
    onlineByUsername,
  } = useMultiplayer();

  const [tab, setTab] = useState<"friends" | "requests" | "trading">("friends");
  const [usernameInput, setUsernameInput] = useState("");
  const [requestSent, setRequestSent] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);

  useEffect(() => {
    if (visible) {
      refreshFriends();
      setTab("friends");
      setUsernameInput("");
      setRequestSent(false);
      clearFriendError();
    }
  }, [visible]);

  useEffect(() => {
    if (incomingFriendRequest) {
      setTab("requests");
    }
  }, [incomingFriendRequest]);

  const tradeCount = (incomingTradeRequest ? 1 : 0) + activeTrades.length;

  function handleSendRequest() {
    const target = usernameInput.trim();
    if (!target || target.toLowerCase() === (authUsername ?? "").toLowerCase()) return;
    sendFriendRequest(target);
    setUsernameInput("");
    setRequestSent(true);
    setTimeout(() => setRequestSent(false), 3000);
  }

  function getOtherUsername(friend: Friend): string {
    const me = (authUsername ?? "").toLowerCase();
    return friend.user1 === me ? friend.user2 : friend.user1;
  }

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.overlay}>
        <LinearGradient colors={Colors.grad.panel} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <Text style={styles.title}>ALLIES</Text>
            {friendRequests.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{friendRequests.length}</Text>
              </View>
            )}
          </View>

          {/* Tabs */}
          <View style={styles.tabRow}>
            <Pressable
              style={[styles.tabBtn, tab === "friends" && styles.tabBtnActive]}
              onPress={() => setTab("friends")}
            >
              <Text style={[styles.tabLabel, tab === "friends" && styles.tabLabelActive]}>FRIENDS ({friends.length})</Text>
            </Pressable>
            <Pressable
              style={[styles.tabBtn, tab === "requests" && styles.tabBtnActive]}
              onPress={() => setTab("requests")}
            >
              <Text style={[styles.tabLabel, tab === "requests" && styles.tabLabelActive]}>
                REQUESTS{friendRequests.length > 0 ? ` (${friendRequests.length})` : ""}
              </Text>
            </Pressable>
            <Pressable
              style={[styles.tabBtn, tab === "trading" && styles.tabBtnActive]}
              onPress={() => setTab("trading")}
            >
              <Text style={[styles.tabLabel, tab === "trading" && styles.tabLabelActive]}>
                TRADING{tradeCount > 0 ? ` (${tradeCount})` : ""}
              </Text>
            </Pressable>
          </View>

          {friendError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{friendError}</Text>
            </View>
          )}

          {/* FRIENDS TAB */}
          {tab === "friends" && (
            <>
              {/* Add friend input */}
              <View style={styles.addRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Enter username..."
                  placeholderTextColor={Colors.game.textMuted}
                  value={usernameInput}
                  onChangeText={setUsernameInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onSubmitEditing={handleSendRequest}
                />
                <Pressable style={styles.addBtn} onPress={handleSendRequest}>
                  <Text style={styles.addBtnText}>ADD</Text>
                </Pressable>
              </View>
              {requestSent && <Text style={styles.successText}>Request sent!</Text>}

              {friends.length === 0 ? (
                <View style={styles.emptyBlock}>
                  <Text style={styles.emptyText}>No allies yet.</Text>
                  <Text style={styles.emptySub}>Send a request to team up.</Text>
                </View>
              ) : (
                <FlatList
                  data={friends}
                  keyExtractor={(f) => String(f.id)}
                  contentContainerStyle={styles.listContent}
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => {
                    const name = getOtherUsername(item);
                    return (
                      <View style={styles.friendCard}>
                        <View style={styles.friendLeft}>
                          <View style={styles.avatarCircle}>
                            <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
                          </View>
                          <View style={styles.friendInfo}>
                            <View style={styles.nameRow}>
                              <View style={[styles.presenceDot, { backgroundColor: onlineByUsername[name.toLowerCase()] ? Colors.game.green : Colors.game.textMuted }]} />
                              <Text style={styles.friendName}>{name}</Text>
                            </View>
                            <Text style={styles.friendStatus}>Ally</Text>
                          </View>
                        </View>
                        <Pressable style={styles.removeBtn} onPress={() => removeFriend(item.id)}>
                          <Text style={styles.removeText}>Remove</Text>
                        </Pressable>
                      </View>
                    );
                  }}
                />
              )}
            </>
          )}

          {/* REQUESTS TAB */}
          {tab === "requests" && (
            <>
              {friendRequests.length === 0 ? (
                <View style={styles.emptyBlock}>
                  <Text style={styles.emptyText}>No pending requests.</Text>
                </View>
              ) : (
                <FlatList
                  data={friendRequests}
                  keyExtractor={(f) => String(f.id)}
                  contentContainerStyle={styles.listContent}
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => {
                    const isIncoming = item.user2 === (authUsername ?? "").toLowerCase();
                    const other = isIncoming ? item.user1 : item.user2;
                    return (
                      <View style={styles.friendCard}>
                        <View style={styles.friendLeft}>
                          <View style={styles.avatarCircle}>
                            <Text style={styles.avatarText}>{other.charAt(0).toUpperCase()}</Text>
                          </View>
                          <View style={styles.friendInfo}>
                            <View style={styles.nameRow}>
                              <View style={[styles.presenceDot, { backgroundColor: onlineByUsername[other.toLowerCase()] ? Colors.game.green : Colors.game.textMuted }]} />
                              <Text style={styles.friendName}>{other}</Text>
                            </View>
                            <Text style={styles.friendStatus}>{isIncoming ? "Incoming request" : "Pending"}</Text>
                          </View>
                        </View>
                        {isIncoming ? (
                          <View style={styles.actionRow}>
                            <Pressable style={[styles.actionBtn, styles.acceptBtn]} onPress={() => respondFriendRequest(item.id, true)}>
                              <Text style={styles.actionText}>Accept</Text>
                            </Pressable>
                            <Pressable style={[styles.actionBtn, styles.rejectBtn]} onPress={() => respondFriendRequest(item.id, false)}>
                              <Text style={styles.actionText}>Reject</Text>
                            </Pressable>
                          </View>
                        ) : (
                          <Pressable style={styles.removeBtn} onPress={() => removeFriend(item.id)}>
                            <Text style={styles.removeText}>Cancel</Text>
                          </Pressable>
                        )}
                      </View>
                    );
                  }}
                />
              )}
            </>
          )}

          {tab === "trading" && (
            <View style={styles.tradingPreview}>
              <Text style={styles.tradingTitle}>TRADE REQUESTS & OFFERS</Text>
              <Text style={styles.tradingSub}>
                Pending requests and active trades stay here until they are finished.
              </Text>
              {tradeCount === 0 && (
                <View style={styles.emptyBlock}>
                  <Text style={styles.emptyText}>No pending trades.</Text>
                  <Text style={styles.emptySub}>Open another player's profile to send a trade request.</Text>
                </View>
              )}
              {tradeCount > 0 && (
                <View style={styles.tradeCountCard}>
                  <Text style={styles.tradeCountValue}>{tradeCount}</Text>
                  <Text style={styles.tradeCountLabel}>TRADE{tradeCount === 1 ? "" : "S"} NEEDING ATTENTION</Text>
                </View>
              )}
              <FantasyButton
                style={styles.openTradeBtn}
                size="md"
                fullWidth
                variant="gold"
                icon="repeat"
                label={tradeCount > 0 ? "OPEN TRADING" : "VIEW TRADING"}
                onPress={() => setShowTradeModal(true)}
              />
            </View>
          )}

          <FantasyButton style={styles.closeBtn} size="md" fullWidth variant="dark" icon="close" label="CLOSE" onPress={onClose} />
          </LinearGradient>
        </View>
      </Modal>
      <TradeModal
        visible={showTradeModal}
        onClose={() => setShowTradeModal(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(7,4,9,0.8)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%", borderWidth: 1, borderBottomWidth: 0, borderColor: Colors.game.gold + "55" },
  handle: { width: 44, height: 4, backgroundColor: Colors.game.gold + "66", borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  title: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  badge: { backgroundColor: Colors.game.ember, borderRadius: 10, minWidth: 20, height: 20, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  badgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#fff" },
  tabRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: Colors.game.border, alignItems: "center", backgroundColor: "rgba(255,255,255,0.03)" },
  tabBtnActive: { backgroundColor: Colors.game.gold + "18", borderColor: Colors.game.gold + "55" },
  tabLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.game.textDim },
  tabLabelActive: { color: Colors.game.gold },
  errorBanner: { backgroundColor: "rgba(255,80,80,0.12)", borderRadius: 10, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: "#ff555544" },
  errorText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.game.red },
  addRow: { flexDirection: "row", gap: 8, marginBottom: 8, alignItems: "center" },
  input: { flex: 1, backgroundColor: Colors.game.surface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Colors.game.text, fontSize: 14, fontFamily: "Inter_400Regular", borderWidth: 1, borderColor: Colors.game.border },
  addBtn: { backgroundColor: Colors.game.gold, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  addBtnText: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#2a1e00" },
  successText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: Colors.game.green, marginBottom: 8 },
  emptyBlock: { alignItems: "center", paddingVertical: 40, gap: 6 },
  emptyText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.game.textDim },
  emptySub: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  listContent: { paddingBottom: 12, gap: 8 },
  friendCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: Colors.game.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: Colors.game.gold + "22" },
  friendLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  avatarCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.game.gold + "22", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.game.gold + "44" },
  avatarText: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  friendInfo: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  presenceDot: { width: 7, height: 7, borderRadius: 4 },
  friendName: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.game.text },
  friendStatus: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.game.textMuted },
  removeBtn: { borderWidth: 1, borderColor: Colors.game.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  removeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: Colors.game.textDim },
  actionRow: { flexDirection: "row", gap: 6 },
  actionBtn: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  acceptBtn: { backgroundColor: Colors.game.green + "22", borderWidth: 1, borderColor: Colors.game.green + "55" },
  rejectBtn: { backgroundColor: Colors.game.red + "22", borderWidth: 1, borderColor: Colors.game.red + "55" },
  actionText: { fontSize: 11, fontFamily: "Inter_700Bold", color: Colors.game.text },
  closeBtn: { marginTop: 10 },
  tradingPreview: { flex: 1, alignItems: "center", paddingVertical: 18, gap: 10 },
  tradingTitle: { fontSize: 13, fontFamily: "Inter_700Bold", color: Colors.game.gold, letterSpacing: 1.5 },
  tradingSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.game.textDim, textAlign: "center", lineHeight: 18 },
  tradeCountCard: { alignItems: "center", justifyContent: "center", minWidth: 150, paddingVertical: 16, paddingHorizontal: 24, borderRadius: 14, backgroundColor: Colors.game.surface, borderWidth: 1, borderColor: Colors.game.gold + "44", marginVertical: 10 },
  tradeCountValue: { fontSize: 28, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  tradeCountLabel: { fontSize: 9, fontFamily: "Inter_700Bold", color: Colors.game.textMuted, letterSpacing: 1, marginTop: 3 },
  openTradeBtn: { marginTop: 6 },
});
