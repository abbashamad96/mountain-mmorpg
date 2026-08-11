import { Feather, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { BannerLabel, FantasyButton } from "@/components/ui";
import { ChatMessage, useMultiplayer } from "@/context/MultiplayerContext";
import { PlayerProfileModal } from "@/components/PlayerProfileModal";
import { FriendsModal } from "@/components/FriendsModal";
import { TradeModal } from "@/components/TradeModal";
import { TradeEntryCard } from "@/components/TradeEntryCard";

function MessageBubble({ msg, isOwn, onPressPlayer }: { msg: ChatMessage; isOwn: boolean; onPressPlayer: (username: string) => void }) {
  const time = new Date(msg.ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const isSystem = msg.type === "system";
  const profileName = msg.senderUsername ?? msg.senderName;
  const canOpenProfile = !isSystem && !!profileName;

  return (
    <View style={[styles.bubbleRow, isOwn && styles.bubbleRowOwn]}>
      {!isOwn && (
        <Pressable
          style={styles.avatar}
          disabled={!canOpenProfile}
          onPress={() => canOpenProfile && onPressPlayer(profileName)}
        >
          <Text style={styles.avatarText}>
            {msg.senderName.charAt(0).toUpperCase()}
          </Text>
        </Pressable>
      )}
      {isOwn ? (
        <LinearGradient
          colors={Colors.grad.gold}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[styles.bubble, styles.bubbleOwn]}
        >
          <Pressable
            disabled={!canOpenProfile}
            onPress={() => canOpenProfile && onPressPlayer(profileName)}
            hitSlop={4}
          >
            <Text style={[styles.senderName, styles.senderNameOwn]}>{msg.senderName}</Text>
          </Pressable>
          <Text style={[styles.bubbleText, styles.bubbleTextOwn]}>{msg.text}</Text>
          <Text style={[styles.timeText, styles.timeTextOwn]}>{time}</Text>
        </LinearGradient>
      ) : (
        <View style={[styles.bubble, styles.bubbleOther]}>
          <Pressable disabled={!canOpenProfile} onPress={() => canOpenProfile && onPressPlayer(profileName)}>
            <Text style={styles.senderName}>{msg.senderName}</Text>
          </Pressable>
          <Text style={styles.bubbleText}>{msg.text}</Text>
          <Text style={styles.timeText}>{time}</Text>
        </View>
      )}
    </View>
  );
}

interface ChatModalProps {
  visible: boolean;
  onClose: () => void;
}

export function ChatModal({ visible, onClose }: ChatModalProps) {
  const {
    status, yourId, playerName, authUsername, messages, sendChat,
    dmMessages, notifications, unreadDmCount, sendDm, markDmRead, onlineByUsername,
    friends, friendRequests, activeTrades, incomingTradeRequest,
    tradeHistoryByUser, getTradeHistory,
  } = useMultiplayer();
  const insets = useSafeAreaInsets();
  const bottomPad = Platform.OS === "web" ? 12 : insets.bottom;

  const [draft, setDraft] = React.useState("");
  const [section, setSection] = useState<"public" | "private" | "friends" | "trades" | "history">("public");
  const [privatePartner, setPrivatePartner] = useState<string | null>(null);
  const [privatePartnerInput, setPrivatePartnerInput] = useState("");
  const [privateDraft, setPrivateDraft] = useState("");
  const [showFriendsModal, setShowFriendsModal] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const [profileUsername, setProfileUsername] = useState<string | null>(null);

  const chatMessages = messages.filter((m) => m.type === "chat").slice(-40);
  const privateThreads = Object.entries(dmMessages)
    .map(([username, conversation]) => ({
      username,
      last: conversation[conversation.length - 1],
      count: conversation.length,
      unread: notifications.filter((notification) =>
        !notification.read && notification.partnerUsername === username.toLowerCase()
      ).length,
    }))
    .sort((a, b) => (b.last?.ts ?? 0) - (a.last?.ts ?? 0));
  const privateMessages = privatePartner
    ? (dmMessages[privatePartner.toLowerCase()] ?? [])
    : [];
  const tradeHistory = tradeHistoryByUser.__all__ ?? [];

  useEffect(() => {
    if (visible && section === "history") getTradeHistory();
  }, [visible, section, getTradeHistory]);

  const handleSend = useCallback(() => {
    const text = draft.trim();
    if (!text) return;
    sendChat(text);
    setDraft("");
  }, [draft, sendChat]);

  const handleOpenPrivate = useCallback(() => {
    const username = privatePartnerInput.trim().toLowerCase();
    if (!username) return;
    setPrivatePartner(username);
    markDmRead(username);
    setPrivatePartnerInput("");
  }, [privatePartnerInput, markDmRead]);

  const handleSendPrivate = useCallback(() => {
    const text = privateDraft.trim();
    if (!text || !privatePartner) return;
    sendDm(privatePartner, text);
    setPrivateDraft("");
  }, [privateDraft, privatePartner, sendDm]);

  const statusColor =
    status === "connected"
      ? Colors.game.green
      : status === "connecting"
        ? Colors.game.gold
        : Colors.game.red;

  const statusLabel =
    status === "connected" ? "Online" : status === "connecting" ? "Connecting..." : "Offline";

  const canSend = !!draft.trim() && status === "connected";

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <LinearGradient
        colors={Colors.grad.panel}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.root, { paddingTop: Platform.OS === "web" ? 0 : insets.top }]}
      >
        {/* Header */}
        <LinearGradient
          colors={Colors.grad.panelHi}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.header}
        >
          <View style={styles.headerLeft}>
            <BannerLabel title={playerName} icon="chatbubbles" size="sm" align="left" />
            <View style={styles.statusRow}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
            </View>
          </View>
          <FantasyButton
            icon="close"
            variant="dark"
            size="sm"
            onPress={onClose}
            style={styles.closeBtn}
          />
        </LinearGradient>

        <View style={styles.sectionTabs}>
          <Pressable
            style={[styles.sectionTab, section === "public" && styles.sectionTabActive]}
            onPress={() => setSection("public")}
          >
            <Feather name="globe" size={14} color={section === "public" ? Colors.game.gold : Colors.game.textMuted} />
            <Text style={[styles.sectionTabText, section === "public" && styles.sectionTabTextActive]}>PUBLIC</Text>
          </Pressable>
          <Pressable
            style={[styles.sectionTab, section === "private" && styles.sectionTabActive]}
            onPress={() => setSection("private")}
          >
            <Feather name="lock" size={14} color={section === "private" ? Colors.game.gold : Colors.game.textMuted} />
            <Text style={[styles.sectionTabText, section === "private" && styles.sectionTabTextActive]}>PRIVATE</Text>
            {unreadDmCount > 0 && (
              <View style={styles.sectionBadge}>
                <Text style={styles.sectionBadgeText}>{unreadDmCount}</Text>
              </View>
            )}
          </Pressable>
          <Pressable
            style={[styles.sectionTab, section === "friends" && styles.sectionTabActive]}
            onPress={() => setSection("friends")}
          >
            <Feather name="users" size={14} color={section === "friends" ? Colors.game.gold : Colors.game.textMuted} />
            <Text style={[styles.sectionTabText, section === "friends" && styles.sectionTabTextActive]}>FRIENDS</Text>
            {(friendRequests.length > 0 || incomingTradeRequest || activeTrades.length > 0) && (
              <View style={styles.sectionBadge}>
                <Text style={styles.sectionBadgeText}>{friendRequests.length + activeTrades.length + (incomingTradeRequest ? 1 : 0)}</Text>
              </View>
            )}
          </Pressable>
          <Pressable
            style={[styles.sectionTab, section === "trades" && styles.sectionTabActive]}
            onPress={() => setSection("trades")}
          >
            <Feather name="repeat" size={14} color={section === "trades" ? Colors.game.gold : Colors.game.textMuted} />
            <Text style={[styles.sectionTabText, section === "trades" && styles.sectionTabTextActive]}>TRADES</Text>
            {(incomingTradeRequest || activeTrades.length > 0) && (
              <View style={styles.sectionBadge}>
                <Text style={styles.sectionBadgeText}>{activeTrades.length + (incomingTradeRequest ? 1 : 0)}</Text>
              </View>
            )}
          </Pressable>
          <Pressable
            style={[styles.sectionTab, section === "history" && styles.sectionTabActive]}
            onPress={() => setSection("history")}
          >
            <Feather name="book-open" size={14} color={section === "history" ? Colors.game.gold : Colors.game.textMuted} />
            <Text style={[styles.sectionTabText, section === "history" && styles.sectionTabTextActive]}>HISTORY</Text>
            {tradeHistory.length > 0 && (
              <View style={styles.sectionBadge}>
                <Text style={styles.sectionBadgeText}>{tradeHistory.length}</Text>
              </View>
            )}
          </Pressable>
        </View>

        {section === "public" && <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          <FlatList
            data={[...chatMessages].reverse()}
            inverted
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble msg={item} isOwn={item.senderId === yourId} onPressPlayer={setProfileUsername} />
            )}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Feather name="message-circle" size={40} color={Colors.game.textMuted} />
                <Text style={styles.emptyText}>
                  {status === "connecting"
                    ? "Connecting to the mountain road..."
                    : "No messages yet. Say something!"}
                </Text>
              </View>
            }
          />

          <View style={[styles.inputRow, { paddingBottom: bottomPad > 0 ? bottomPad : 12 }]}>
            <TextInput
              ref={inputRef}
              style={styles.chatInput}
              value={draft}
              onChangeText={setDraft}
              placeholder="Say something..."
              placeholderTextColor={Colors.game.textMuted}
              returnKeyType="send"
              onSubmitEditing={handleSend}
              blurOnSubmit={false}
              maxLength={300}
              multiline={false}
              editable={status === "connected"}
            />
            <FantasyButton
              icon="send"
              variant="gold"
              size="md"
              onPress={handleSend}
              disabled={!canSend}
              style={styles.sendBtn}
            />
          </View>
        </KeyboardAvoidingView>}

        {section === "private" && (
          <KeyboardAvoidingView
            style={styles.privateSection}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={0}
          >
            <View style={styles.privateIntro}>
              <Text style={styles.sectionTitle}>PRIVATE MESSAGES</Text>
              <Text style={styles.sectionHint}>Choose a conversation or enter a username to start one.</Text>
            </View>
            <View style={styles.privateStartRow}>
              <TextInput
                style={styles.privateStartInput}
                value={privatePartnerInput}
                onChangeText={setPrivatePartnerInput}
                placeholder="Player username..."
                placeholderTextColor={Colors.game.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={handleOpenPrivate}
              />
              <Pressable style={styles.privateStartButton} onPress={handleOpenPrivate}>
                <Text style={styles.privateStartText}>OPEN</Text>
              </Pressable>
            </View>
            <View style={styles.privateThreadList}>
              {privateThreads.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Feather name="inbox" size={34} color={Colors.game.textMuted} />
                  <Text style={styles.emptyText}>No private conversations yet.</Text>
                </View>
              ) : (
                privateThreads.map((thread) => (
                  <Pressable
                    key={thread.username}
                    style={[styles.privateThread, privatePartner === thread.username && styles.privateThreadActive]}
                    onPress={() => {
                      setPrivatePartner(thread.username);
                      markDmRead(thread.username);
                    }}
                  >
                    <View style={styles.threadAvatar}>
                      <Text style={styles.avatarText}>{thread.username.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={styles.threadInfo}>
                      <View style={styles.threadNameRow}>
                        <View style={[styles.presenceDot, { backgroundColor: onlineByUsername[thread.username] ? Colors.game.green : Colors.game.textMuted }]} />
                        <Text style={styles.threadName}>{thread.username}</Text>
                      </View>
                      <Text style={styles.threadPreview} numberOfLines={1}>{thread.last?.text}</Text>
                    </View>
                    {thread.unread > 0 && <Text style={styles.threadCount}>{thread.unread}</Text>}
                  </Pressable>
                ))
              )}
            </View>
            {privatePartner && (
              <View style={styles.privateConversation}>
                <Pressable style={styles.privateConversationHeader} onPress={() => setProfileUsername(privatePartner)}>
                  <View style={styles.threadAvatar}>
                    <Text style={styles.avatarText}>{privatePartner.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={styles.threadNameRow}>
                    <View style={[styles.presenceDot, { backgroundColor: onlineByUsername[privatePartner] ? Colors.game.green : Colors.game.textMuted }]} />
                    <Text style={styles.conversationName}>{privatePartner}</Text>
                  </View>
                  <Feather name="user" size={14} color={Colors.game.gold} />
                </Pressable>
                <FlatList
                  data={privateMessages}
                  keyExtractor={(item) => item.id}
                  style={styles.privateMessageList}
                  contentContainerStyle={styles.privateMessageContent}
                  keyboardShouldPersistTaps="handled"
                  renderItem={({ item }) => (
                    <View style={[styles.privateBubbleRow, item.echo && styles.privateBubbleRowOwn]}>
                      <View style={[styles.privateBubble, item.echo ? styles.privateBubbleOwn : styles.privateBubbleOther]}>
                        <Text style={[styles.privateBubbleText, item.echo && styles.privateBubbleTextOwn]}>{item.text}</Text>
                        <Text style={[styles.privateTime, item.echo && styles.privateTimeOwn]}>
                          {new Date(item.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </Text>
                      </View>
                    </View>
                  )}
                />
                <View style={styles.privateInputRow}>
                  <TextInput
                    style={styles.chatInput}
                    value={privateDraft}
                    onChangeText={setPrivateDraft}
                    placeholder={`Message ${privatePartner}...`}
                    placeholderTextColor={Colors.game.textMuted}
                    returnKeyType="send"
                    onSubmitEditing={handleSendPrivate}
                    blurOnSubmit={false}
                    maxLength={280}
                  />
                  <FantasyButton icon="send" variant="gold" size="md" onPress={handleSendPrivate} disabled={!privateDraft.trim()} />
                </View>
              </View>
            )}
          </KeyboardAvoidingView>
        )}

        {section === "friends" && (
          <View style={styles.friendsSection}>
            <Feather name="users" size={34} color={Colors.game.gold} />
            <Text style={styles.sectionTitle}>FRIENDS</Text>
            <Text style={styles.sectionHint}>
              Manage your allies and friend requests here.
            </Text>
            <View style={styles.friendsSummary}>
              <View style={styles.summaryItem}><Text style={styles.summaryValue}>{friends.length}</Text><Text style={styles.summaryLabel}>FRIENDS</Text></View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}><Text style={styles.summaryValue}>{friendRequests.length}</Text><Text style={styles.summaryLabel}>REQUESTS</Text></View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}><Text style={styles.summaryValue}>{activeTrades.length + (incomingTradeRequest ? 1 : 0)}</Text><Text style={styles.summaryLabel}>TRADES</Text></View>
            </View>
            <FantasyButton
              icon="person"
              variant="gold"
              size="md"
              fullWidth
              label="OPEN FRIENDS"
              onPress={() => setShowFriendsModal(true)}
            />
            <Text style={styles.friendsHint}>Trading has its own section in this chat window.</Text>
          </View>
        )}

        {section === "trades" && (
          <View style={styles.friendsSection}>
            <Feather name="repeat" size={34} color={Colors.game.gold} />
            <Text style={styles.sectionTitle}>TRADES</Text>
            <Text style={styles.sectionHint}>
              Review trade requests, choose inventory items, and confirm when both sides are ready.
            </Text>
            <View style={styles.friendsSummary}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryValue}>{activeTrades.length + (incomingTradeRequest ? 1 : 0)}</Text>
                <Text style={styles.summaryLabel}>OPEN TRADES</Text>
              </View>
            </View>
            <FantasyButton
              icon="repeat"
              variant="gold"
              size="md"
              fullWidth
              label="OPEN TRADING"
              onPress={() => setShowTradeModal(true)}
            />
            <Text style={styles.friendsHint}>Trade changes automatically reset both confirmations.</Text>
          </View>
        )}

        {section === "history" && (
          <View style={styles.historySection}>
            <Feather name="book-open" size={34} color={Colors.game.gold} />
            <Text style={styles.sectionTitle}>TRADE HISTORY</Text>
            <Text style={styles.sectionHint}>A record of completed, cancelled, and declined trades across the mountain.</Text>
            {tradeHistory.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>No trade history yet.</Text>
              </View>
            ) : (
              <FlatList
                data={tradeHistory}
                keyExtractor={(trade) => trade.id}
                contentContainerStyle={styles.historyList}
                showsVerticalScrollIndicator={false}
                renderItem={({ item: trade }) => {
                  const me = (authUsername ?? "").toLowerCase();
                  const mine = trade.initiator === me ? trade.initiatorOffer : trade.recipientOffer;
                  const theirs = trade.initiator === me ? trade.recipientOffer : trade.initiatorOffer;
                  const partner = trade.initiator === me ? trade.recipient : trade.initiator;
                  return (
                    <View style={styles.historyCard}>
                      <View style={styles.historyCardHeader}>
                        <Text style={styles.historyPartner}>{partner}</Text>
                        <Text style={[styles.historyStatus, trade.status === "completed" && styles.historyStatusDone]}>
                          {trade.status.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.historyDate}>
                        {new Date(trade.updatedAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                      </Text>
                      <View style={styles.historyOffers}>
                        <View style={styles.historyOfferColumn}>
                          <Text style={styles.historyOfferLabel}>YOU GAVE</Text>
                          {mine.items?.length ? mine.items.map((entry: any, index: number) => (
                            <TradeEntryCard key={`${trade.id}-mine-${index}`} entry={entry} compact />
                          )) : <Text style={styles.historyEmptyLine}>No items</Text>}
                          {!!mine.gold && <Text style={styles.historyGold}>💰 {mine.gold.toLocaleString()}G</Text>}
                        </View>
                        <Feather name="arrow-right" size={16} color={Colors.game.gold} />
                        <View style={styles.historyOfferColumn}>
                          <Text style={styles.historyOfferLabel}>YOU RECEIVED</Text>
                          {theirs.items?.length ? theirs.items.map((entry: any, index: number) => (
                            <TradeEntryCard key={`${trade.id}-theirs-${index}`} entry={entry} compact />
                          )) : <Text style={styles.historyEmptyLine}>No items</Text>}
                          {!!theirs.gold && <Text style={styles.historyGold}>💰 {theirs.gold.toLocaleString()}G</Text>}
                        </View>
                      </View>
                    </View>
                  );
                }}
              />
            )}
          </View>
        )}
      </LinearGradient>

      <PlayerProfileModal
        visible={!!profileUsername}
        username={profileUsername}
        onClose={() => setProfileUsername(null)}
      />
      <FriendsModal
        visible={showFriendsModal}
        onClose={() => setShowFriendsModal(false)}
      />
      <TradeModal
        visible={showTradeModal}
        onClose={() => setShowTradeModal(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.game.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.game.gold + "55",
  },
  headerLeft: {
    flex: 1,
    gap: 6,
    alignItems: "flex-start",
  },
  playerNameText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.game.text,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingLeft: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  closeBtn: {
    flexShrink: 0,
  },
  sectionTabs: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.game.border,
  },
  sectionTab: {
    flex: 1,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.game.border,
    backgroundColor: Colors.game.background,
  },
  sectionTabActive: {
    borderColor: Colors.game.gold + "88",
    backgroundColor: Colors.game.gold + "18",
  },
  sectionTabText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 0.8,
  },
  sectionTabTextActive: { color: Colors.game.gold },
  sectionBadge: {
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.game.ember,
  },
  sectionBadgeText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  bubbleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginVertical: 4,
    gap: 8,
  },
  bubbleRowOwn: {
    flexDirection: "row-reverse",
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.game.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.game.gold + "55",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    color: Colors.game.gold,
  },
  bubble: {
    maxWidth: "72%",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bubbleOther: {
    backgroundColor: Colors.game.surface,
    borderWidth: 1,
    borderColor: Colors.game.gold + "22",
    borderBottomLeftRadius: 4,
  },
  bubbleOwn: {
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: Colors.game.goldBright,
  },
  senderName: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.game.gold,
    marginBottom: 2,
  },
  senderNameOwn: {
    color: Colors.game.text,
  },
  bubbleText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.game.text,
    lineHeight: 20,
  },
  bubbleTextOwn: {
    color: "#3A2A0A",
  },
  timeText: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
    marginTop: 3,
    alignSelf: "flex-end",
  },
  timeTextOwn: {
    color: "rgba(58,42,10,0.6)",
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 60,
    transform: [{ scaleY: -1 }],
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
    textAlign: "center",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.game.gold + "33",
    backgroundColor: Colors.game.backgroundDeep,
  },
  chatInput: {
    flex: 1,
    backgroundColor: Colors.game.surface,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.game.text,
    borderWidth: 1,
    borderColor: Colors.game.gold + "44",
    maxHeight: 100,
  },
  sendBtn: {
    flexShrink: 0,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: Colors.game.gold,
    letterSpacing: 1.4,
    textAlign: "center",
  },
  sectionHint: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
  },
  privateSection: { flex: 1, paddingHorizontal: 12, paddingTop: 12, gap: 10 },
  privateIntro: { gap: 4, alignItems: "center" },
  privateStartRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  privateStartInput: {
    flex: 1,
    backgroundColor: Colors.game.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.game.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: Colors.game.text,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  privateStartButton: {
    backgroundColor: Colors.game.gold,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  privateStartText: { fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.game.background, letterSpacing: 1 },
  privateThreadList: { maxHeight: 150, gap: 7 },
  privateThread: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.game.border,
    backgroundColor: Colors.game.surface,
  },
  privateThreadActive: { borderColor: Colors.game.gold + "88", backgroundColor: Colors.game.gold + "12" },
  threadAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.game.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.game.gold + "55",
  },
  threadInfo: { flex: 1, minWidth: 0, gap: 2 },
  threadNameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  presenceDot: { width: 7, height: 7, borderRadius: 4 },
  threadName: { fontSize: 12, fontFamily: "Inter_700Bold", color: Colors.game.text },
  threadPreview: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  threadCount: { fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  privateConversation: {
    flex: 1,
    minHeight: 150,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.game.border,
    backgroundColor: Colors.game.background,
    overflow: "hidden",
  },
  privateConversationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.game.border,
  },
  conversationName: { flex: 1, fontSize: 13, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  privateMessageList: { flex: 1 },
  privateMessageContent: { padding: 9, gap: 7 },
  privateBubbleRow: { flexDirection: "row", justifyContent: "flex-start" },
  privateBubbleRowOwn: { justifyContent: "flex-end" },
  privateBubble: { maxWidth: "80%", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12, gap: 2 },
  privateBubbleOther: { backgroundColor: Colors.game.surface, borderWidth: 1, borderColor: Colors.game.border, borderBottomLeftRadius: 3 },
  privateBubbleOwn: { backgroundColor: Colors.game.gold, borderBottomRightRadius: 3 },
  privateBubbleText: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.game.text },
  privateBubbleTextOwn: { color: Colors.game.background },
  privateTime: { fontSize: 9, fontFamily: "Inter_400Regular", color: Colors.game.textMuted, alignSelf: "flex-end" },
  privateTimeOwn: { color: "rgba(58,42,10,0.6)" },
  privateInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.game.border,
  },
  friendsSection: { flex: 1, alignItems: "center", padding: 22, gap: 12 },
  historySection: { flex: 1, padding: 18, gap: 10 },
  historyList: { paddingTop: 8, paddingBottom: 20, gap: 10 },
  historyCard: {
    backgroundColor: Colors.game.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.game.gold + "33",
    padding: 10,
    gap: 6,
  },
  historyCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  historyPartner: { fontSize: 13, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  historyStatus: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 1, color: Colors.game.textMuted },
  historyStatusDone: { color: Colors.game.green },
  historyDate: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  historyOffers: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  historyOfferColumn: { flex: 1, minWidth: 0, gap: 5 },
  historyOfferLabel: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 1, color: Colors.game.textDim },
  historyEmptyLine: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  historyGold: { fontSize: 10, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  friendsSummary: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.game.surface,
    borderWidth: 1,
    borderColor: Colors.game.gold + "22",
  },
  summaryItem: { flex: 1, alignItems: "center", gap: 3 },
  summaryValue: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  summaryLabel: { fontSize: 9, fontFamily: "Inter_700Bold", color: Colors.game.textMuted, letterSpacing: 0.7 },
  summaryDivider: { width: 1, height: 32, backgroundColor: Colors.game.border },
  friendsHint: { fontSize: 11, lineHeight: 16, color: Colors.game.textMuted, textAlign: "center" },
});
