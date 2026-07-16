import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import { FantasyButton } from "@/components/ui";
import { ItemImage } from "@/components/ItemImage";
import { useMultiplayer, DmMessage } from "@/context/MultiplayerContext";
import type { ItemSlot } from "@/context/GameContext";

const SLOT_ORDER: ItemSlot[] = ["Weapon", "Armor", "Helmet", "Boots", "Amulet", "Ring"];

type Tab = "profile" | "dm";

interface PlayerProfileModalProps {
  visible: boolean;
  username: string | null;
  onClose: () => void;
}

export function PlayerProfileModal({ visible, username, onClose }: PlayerProfileModalProps) {
  const {
    playerProfile, playerProfileLoading, playerProfileError,
    requestPlayerProfile, clearPlayerProfile,
    dmMessages, sendDm, authUsername,
  } = useMultiplayer();

  const [tab, setTab] = useState<Tab>("profile");
  const [draft, setDraft] = useState("");
  const flatListRef = useRef<FlatList<DmMessage>>(null);

  useEffect(() => {
    if (visible && username) {
      requestPlayerProfile(username);
      setTab("profile");
      setDraft("");
    }
    if (!visible) {
      clearPlayerProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, username]);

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

  const equipped = playerProfile?.equippedItems ?? {};
  const equippedSlots = SLOT_ORDER.filter((s) => equipped[s]);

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
            <View style={styles.tabRow}>
              <Pressable
                style={[styles.tabBtn, tab === "profile" && styles.tabBtnActive]}
                onPress={() => setTab("profile")}
                hitSlop={6}
              >
                <Text style={[styles.tabLabel, tab === "profile" && styles.tabLabelActive]}>
                  👤 PROFILE
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tabBtn, tab === "dm" && styles.tabBtnActive]}
                onPress={() => setTab("dm")}
                hitSlop={6}
              >
                <Text style={[styles.tabLabel, tab === "dm" && styles.tabLabelActive]}>
                  💬 MESSAGE
                </Text>
                {conversation.length > 0 && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>{conversation.length}</Text>
                  </View>
                )}
              </Pressable>
            </View>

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
                  <View style={styles.profileScroll}>
                    <View style={styles.headerRow}>
                      <Text style={styles.nameText}>{playerProfile.username}</Text>
                      <View style={[styles.onlineDot, { backgroundColor: playerProfile.online ? Colors.game.green : Colors.game.textMuted }]} />
                      <Text style={styles.onlineLabel}>{playerProfile.online ? "Online" : "Offline"}</Text>
                    </View>

                    <View style={styles.levelRow}>
                      <Text style={styles.lvLabel}>LV </Text>
                      <Text style={styles.lvValue}>{playerProfile.level}</Text>
                    </View>

                    <View style={styles.skillsRow}>
                      <View style={styles.skillCard}>
                        <Text style={styles.skillLabel}>Crafting</Text>
                        <Text style={styles.skillValue}>Lv {playerProfile.craftingSkillLevel}</Text>
                      </View>
                      <View style={styles.skillCard}>
                        <Text style={styles.skillLabel}>Salvaging</Text>
                        <Text style={styles.skillValue}>Lv {playerProfile.salvagingSkillLevel}</Text>
                      </View>
                    </View>

                    <Text style={styles.sectionLabel}>EQUIPMENT</Text>
                    {equippedSlots.length === 0 ? (
                      <Text style={styles.emptyText}>No equipment equipped.</Text>
                    ) : (
                      <View style={styles.equipGrid}>
                        {equippedSlots.map((slot) => {
                          const item = equipped[slot] as any;
                          return (
                            <View key={slot} style={styles.equipCell}>
                              <ItemImage
                                slot={slot}
                                rarity={item.rarity}
                                quality={item.quality}
                                tier={item.tier}
                                size={56}
                                compact
                              />
                              <Text style={styles.equipSlotLabel} numberOfLines={1}>{slot}</Text>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                )}
              </>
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
    backgroundColor: "rgba(7,4,9,0.8)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "85%",
    minHeight: 280,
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
  tabRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 0,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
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
    fontFamily: "Inter_700Bold",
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
    fontFamily: "Inter_700Bold",
    color: Colors.game.text,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.game.border,
    marginVertical: 12,
  },

  // ── Profile content ──────────────────────────────────────────────────────
  centerBlock: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 30 },
  loadingText: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  errorText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.game.red, textAlign: "center" },
  profileScroll: { flex: 1, gap: 14 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center" },
  nameText: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.game.text },
  onlineDot: { width: 8, height: 8, borderRadius: 4 },
  onlineLabel: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.game.textMuted },
  levelRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "center" },
  lvLabel: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.game.textDim },
  lvValue: { fontSize: 30, fontFamily: "Inter_700Bold", color: Colors.game.gold, lineHeight: 34 },
  skillsRow: { flexDirection: "row", gap: 10 },
  skillCard: {
    flex: 1, alignItems: "center", gap: 3, paddingVertical: 12,
    borderRadius: 12, backgroundColor: Colors.game.surface,
    borderWidth: 1, borderColor: Colors.game.gold + "22",
  },
  skillLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: Colors.game.textMuted, letterSpacing: 0.5 },
  skillValue: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.game.gold },
  sectionLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: Colors.game.textMuted, letterSpacing: 2 },
  emptyText: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  equipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  equipCell: { alignItems: "center", gap: 4, width: 64 },
  equipSlotLabel: { fontSize: 9, fontFamily: "Inter_500Medium", color: Colors.game.textMuted },
  closeBtn: { marginTop: 10 },

  // ── DM tab ───────────────────────────────────────────────────────────────
  dmWrap: {
    flex: 1,
    gap: 10,
  },
  dmList: {
    flex: 1,
  },
  dmListContent: {
    gap: 8,
    paddingBottom: 4,
  },
  dmEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
  },
  dmEmptyText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  dmBubbleRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
  },
  dmBubbleRowOwn: {
    justifyContent: "flex-end",
  },
  dmBubble: {
    maxWidth: "78%",
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 2,
  },
  dmBubbleOwn: {
    borderBottomRightRadius: 4,
  },
  dmBubbleOther: {
    backgroundColor: Colors.game.surface,
    borderWidth: 1,
    borderColor: Colors.game.border,
    borderBottomLeftRadius: 4,
  },
  dmSender: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    color: Colors.game.gold,
    marginBottom: 2,
  },
  dmText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  dmTextOwn: {
    color: "#1a0a00",
  },
  dmTime: {
    fontSize: 9,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
    alignSelf: "flex-end",
  },
  dmTimeOwn: {
    color: "#3a2000",
  },
  dmInputRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    marginBottom: 4,
  },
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
  dmSendBtn: {
    backgroundColor: Colors.game.gold,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  dmSendText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: "#1a0a00",
    letterSpacing: 1,
  },
});
