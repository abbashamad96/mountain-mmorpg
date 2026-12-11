import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Colors from "@/constants/colors";
import { ChestImage } from "@/components/ChestImage";
import { OrnatePanel, RivetFrame } from "@/components/ui";
import {
  LoginRewardClaim,
  LoginRewardKind,
} from "@/context/MultiplayerContext";
import { formatChestName, ITEM_RARITY_COLORS } from "@/lib/items";
import { RubyShardSplash } from "@/components/RubyShardSplash";

interface LoginRewardSummaryModalProps {
  claim: LoginRewardClaim | null;
  onClose: () => void;
  onOpenChest: (chest: LoginRewardClaim["chest"]) => void;
}

function rewardTitle(kind: LoginRewardKind): string {
  return `${kind.charAt(0).toUpperCase()}${kind.slice(1)} Login Reward`;
}

export function LoginRewardSummaryModal({
  claim,
  onClose,
  onOpenChest,
}: LoginRewardSummaryModalProps) {
  const [askToOpen, setAskToOpen] = useState(false);

  useEffect(() => {
    if (claim) setAskToOpen(false);
  }, [claim]);

  if (!claim) return null;

  const chestColor = ITEM_RARITY_COLORS[claim.chest.rarity];

  return (
    <>
      <Modal transparent visible animationType="fade" onRequestClose={onClose}>
        <View style={styles.overlay}>
          <OrnatePanel
            accent={Colors.game.gold}
            glow
            padding={18}
            style={styles.panel}
            contentStyle={styles.panelContent}
          >
            <Text style={styles.eyebrow}>REWARD CLAIMED</Text>
            <Text style={styles.title}>{rewardTitle(claim.kind)}</Text>
            <Text style={styles.subtitle}>The following rewards were added to your inventory.</Text>

            <View style={styles.summaryList}>
              <View style={styles.summaryRow}>
                {claim.rubyShards > 0 ? (
                  <RubyShardSplash style={styles.summaryRubyShardSplash} />
                ) : (
                  <Text style={styles.summaryIcon}>◆</Text>
                )}
                <Text style={styles.summaryLabel}>
                  {claim.rubyShards > 0 ? `${claim.rubyShards} Ruby Shards` : `${claim.rubies} ${claim.rubies === 1 ? "Ruby" : "Rubies"}`}
                </Text>
              </View>

              <Pressable
                style={[styles.chestRow, { borderColor: chestColor + "99" }]}
                onPress={() => setAskToOpen(true)}
              >
                <RivetFrame color={chestColor} size={70}>
                  <ChestImage rarity={claim.chest.rarity} tier={claim.chest.tier} size={52} compact />
                </RivetFrame>
                <View style={styles.chestCopy}>
                  <Text style={[styles.chestName, { color: chestColor }]}>
                    {formatChestName(claim.chest)}
                  </Text>
                  <Text style={styles.chestMeta}>
                    {claim.chest.rarity}  ·  T{claim.chest.tier}
                  </Text>
                  <Text style={styles.chestHint}>TAP TO CHOOSE WHEN TO OPEN</Text>
                </View>
                <Text style={[styles.chevron, { color: chestColor }]}>›</Text>
              </Pressable>
            </View>

            <Pressable style={styles.keepButton} onPress={onClose}>
              <Text style={styles.keepButtonText}>KEEP IN INVENTORY</Text>
            </Pressable>
          </OrnatePanel>
        </View>
      </Modal>

      <Modal
        transparent
        visible={askToOpen}
        animationType="fade"
        onRequestClose={() => setAskToOpen(false)}
      >
        <View style={styles.overlay}>
          <OrnatePanel
            accent={chestColor}
            glow
            padding={20}
            style={styles.confirmPanel}
            contentStyle={styles.panelContent}
          >
            <Text style={styles.eyebrow}>CHEST READY</Text>
            <Text style={[styles.title, { color: chestColor }]}>
              OPEN {formatChestName(claim.chest).toUpperCase()}?
            </Text>
            <Text style={styles.subtitle}>
              Opening consumes the chest and reveals one item. You can leave it safely in your inventory instead.
            </Text>
            <Pressable
              style={[styles.openButton, { backgroundColor: chestColor }]}
              onPress={() => {
                setAskToOpen(false);
                onOpenChest(claim.chest);
              }}
            >
              <Text style={styles.openButtonText}>OPEN CHEST</Text>
            </Pressable>
            <Pressable style={styles.keepButton} onPress={() => setAskToOpen(false)}>
              <Text style={styles.keepButtonText}>KEEP IT IN INVENTORY</Text>
            </Pressable>
          </OrnatePanel>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "rgba(0,0,0,0.86)",
  },
  panel: { width: "100%", maxWidth: 360 },
  confirmPanel: { width: "100%", maxWidth: 350 },
  panelContent: { gap: 10 },
  eyebrow: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
    textAlign: "center",
    letterSpacing: 2.2,
  },
  title: {
    fontSize: 17,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
    textAlign: "center",
    letterSpacing: 1.2,
  },
  subtitle: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
    lineHeight: 17,
  },
  summaryList: { gap: 8, marginTop: 4 },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 11,
    borderRadius: 11,
    backgroundColor: "rgba(224,138,46,0.11)",
    borderWidth: 1,
    borderColor: Colors.game.gold + "55",
  },
  summaryIcon: {
    width: 28,
    textAlign: "center",
    fontSize: 20,
    color: Colors.game.gold,
  },
  summaryRubyShardSplash: { width: 42, height: 36 },
  summaryLabel: {
    fontSize: 13,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  chestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 8,
    borderRadius: 12,
    backgroundColor: Colors.game.surface,
    borderWidth: 1,
  },
  chestCopy: { flex: 1, minWidth: 0 },
  chestName: {
    fontSize: 13,
    fontFamily: "Cinzel_700Bold",
  },
  chestMeta: {
    marginTop: 3,
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    color: Colors.game.textDim,
  },
  chestHint: {
    marginTop: 4,
    fontSize: 8,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 0.6,
  },
  chevron: {
    fontSize: 28,
    fontFamily: "Inter_400Regular",
    marginRight: 3,
  },
  openButton: {
    alignItems: "center",
    borderRadius: 11,
    paddingVertical: 13,
    marginTop: 3,
  },
  openButtonText: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.background,
    letterSpacing: 1.5,
  },
  keepButton: {
    alignItems: "center",
    borderRadius: 11,
    paddingVertical: 11,
    backgroundColor: Colors.game.surface,
    borderWidth: 1,
    borderColor: Colors.game.border,
  },
  keepButtonText: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 1,
  },
});