import React, { useEffect } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import { FantasyButton } from "@/components/ui";
import { ItemImage } from "@/components/ItemImage";
import { useMultiplayer } from "@/context/MultiplayerContext";
import type { ItemSlot } from "@/context/GameContext";

const SLOT_ORDER: ItemSlot[] = ["Weapon", "Armor", "Helmet", "Boots", "Amulet", "Ring"];

interface PlayerProfileModalProps {
  visible: boolean;
  username: string | null;
  onClose: () => void;
}

export function PlayerProfileModal({ visible, username, onClose }: PlayerProfileModalProps) {
  const { playerProfile, playerProfileLoading, playerProfileError, requestPlayerProfile, clearPlayerProfile } = useMultiplayer();

  useEffect(() => {
    if (visible && username) {
      requestPlayerProfile(username);
    }
    if (!visible) {
      clearPlayerProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, username]);

  const equipped = playerProfile?.equippedItems ?? {};
  const equippedSlots = SLOT_ORDER.filter((s) => equipped[s]);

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
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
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
            </ScrollView>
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
    backgroundColor: "rgba(7,4,9,0.8)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "80%",
    minHeight: 220,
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
  centerBlock: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 30 },
  loadingText: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  errorText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.game.red, textAlign: "center" },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 24, gap: 14 },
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
});
