import React, { useEffect, useState, useCallback } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Colors from "@/constants/colors";
import { QuestState, QuestUpgrade } from "@/context/MultiplayerContext";

interface RubyPack {
  productId: string;
  name: string;
  description: string;
  rubies: number;
  priceId: string;
  unitAmount: number;
  currency: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  username: string | null;
  onRequireLogin: () => void;
  rubies: number;
  currentEnergy: number;
  maxEnergy: number;
  energyLimitExtender: number;
  onBuyMaxEnergy: () => void;
  questState?: QuestState | null;
  onUpgradeQuest?: (upgrade: QuestUpgrade) => void;
}

const BASE_URL = "/api";

function formatPrice(unitAmount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
  }).format(unitAmount / 100);
}

function RubyPackCard({
  pack,
  onBuy,
  loading,
}: {
  pack: RubyPack;
  onBuy: (pack: RubyPack) => void;
  loading: boolean;
}) {
  const isPopular = pack.rubies === 500;
  const isBestValue = pack.rubies === 3000;

  return (
    <View style={[styles.card, isPopular && styles.cardPopular, isBestValue && styles.cardBest]}>
      {isPopular && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>POPULAR</Text>
        </View>
      )}
      {isBestValue && (
        <View style={[styles.badge, styles.badgeBest]}>
          <Text style={styles.badgeText}>BEST VALUE</Text>
        </View>
      )}
      <Text style={styles.rubyAmount}>◆ {pack.rubies.toLocaleString()}</Text>
      <Text style={styles.packName}>{pack.name}</Text>
      <Pressable
        style={({ pressed }) => [styles.buyBtn, pressed && styles.buyBtnPressed, loading && styles.buyBtnDisabled]}
        onPress={() => !loading && onBuy(pack)}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.buyBtnText}>{formatPrice(pack.unitAmount, pack.currency)}</Text>
        )}
      </Pressable>
    </View>
  );
}

export function RubyShopModal({
  visible,
  onClose,
  username,
  onRequireLogin,
  rubies,
  currentEnergy,
  maxEnergy,
  energyLimitExtender,
  onBuyMaxEnergy,
  questState,
  onUpgradeQuest,
}: Props) {
  const [packs, setPacks] = useState<RubyPack[]>([]);
  const [loadingPacks, setLoadingPacks] = useState(false);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [maxEnergyMsg, setMaxEnergyMsg] = useState<string | null>(null);
  const [confirmUpgrade, setConfirmUpgrade] = useState<QuestUpgrade | null>(null);

  const fetchPacks = useCallback(async () => {
    setLoadingPacks(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_URL}/stripe/products`);
      if (!res.ok) throw new Error("Failed to load shop");
      const data = await res.json();
      setPacks(data.products ?? []);
    } catch {
      setError("Could not load the shop. Please try again.");
    } finally {
      setLoadingPacks(false);
    }
  }, []);

  useEffect(() => {
    if (visible) fetchPacks();
  }, [visible, fetchPacks]);

  const handleBuy = useCallback(
    async (pack: RubyPack) => {
      if (!username) {
        onRequireLogin();
        return;
      }
      setBuyingId(pack.priceId);
      setError(null);
      try {
        const res = await fetch(`${BASE_URL}/stripe/checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ priceId: pack.priceId, username }),
        });
        const data = await res.json();
        if (data.url) {
          Linking.openURL(data.url);
          onClose();
        } else {
          setError(data.error ?? "Checkout failed. Try again.");
        }
      } catch {
        setError("Checkout failed. Please try again.");
      } finally {
        setBuyingId(null);
      }
    },
    [username, onRequireLogin, onClose],
  );

  const handleBuyMaxEnergy = useCallback(() => {
    setMaxEnergyMsg(null);
    if (rubies < 8) {
      setMaxEnergyMsg("Not enough rubies. Need 8 to extend max energy.");
      return;
    }
    onBuyMaxEnergy();
    setMaxEnergyMsg("Max energy extended! +1 slot");
  }, [rubies, onBuyMaxEnergy]);

  return (
    <>
      <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>◆ Ruby Shop</Text>
              <Text style={styles.subtitle}>Purchase rubies to use in-game</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          {!username && (
            <View style={styles.loginBanner}>
              <Text style={styles.loginBannerText}>
                You need to be logged in to purchase rubies.
              </Text>
              <Pressable style={styles.loginBannerBtn} onPress={() => { onClose(); onRequireLogin(); }}>
                <Text style={styles.loginBannerBtnText}>Log In / Register</Text>
              </Pressable>
            </View>
          )}

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Energy purchase section */}
          <View style={styles.energySection}>
            <Text style={styles.energyTitle}>Energy</Text>
            <Text style={styles.energySubtitle}>Current: {currentEnergy}/{maxEnergy} (base {maxEnergy - energyLimitExtender} + {energyLimitExtender} extended)</Text>
            <Text style={styles.energyCost}>◆ 8 rubies = +1 Max Energy (permanent)</Text>
            <Pressable
              style={({ pressed }) => [
                styles.energyBtn,
                pressed && styles.energyBtnPressed,
                rubies < 8 && styles.energyBtnDisabled,
              ]}
              onPress={handleBuyMaxEnergy}
              disabled={rubies < 8}
            >
              <Text style={styles.energyBtnText}>EXTEND MAX ENERGY</Text>
            </Pressable>
            {maxEnergyMsg && (
              <Text style={styles.energyMsg}>{maxEnergyMsg}</Text>
            )}
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
              {onUpgradeQuest && (
                <View style={styles.questSection}>
                  <Text style={styles.questTitle}>Quest Upgrades</Text>
                  <Text style={styles.questSubtitle}>
                    Spend rubies to increase your quest capacity and unlock more quest slots.
                  </Text>
                  <View style={styles.questUpgradeGrid}>
                    <Pressable
                      testID="ruby-shop-points-upgrade-button"
                      style={[
                        styles.questUpgradeCard,
                        ((questState?.pointCap ?? 1) >= 99 || rubies < 60) && styles.questUpgradeDisabled,
                      ]}
                      onPress={() =>
                        (questState?.pointCap ?? 1) < 99 && rubies >= 60 && setConfirmUpgrade("points")
                      }
                      disabled={(questState?.pointCap ?? 1) >= 99 || rubies < 60}
                    >
                      <Text style={styles.questUpgradeName}>POINT CAPACITY</Text>
                      <Text style={styles.questUpgradeCopy}>
                        Current cap: {questState?.pointCap ?? "—"} / 99
                      </Text>
                      <Text style={styles.questUpgradeCost}>
                        {(questState?.pointCap ?? 1) >= 99 ? "MAXIMUM REACHED" : "◆ 60 RUBIES"}
                      </Text>
                    </Pressable>
                    <Pressable
                      testID="ruby-shop-slots-upgrade-button"
                      style={[
                        styles.questUpgradeCard,
                          ((questState?.slots ?? 4) >= 7 || rubies < 500) && styles.questUpgradeDisabled,
                      ]}
                      onPress={() =>
                         (questState?.slots ?? 4) < 7 && rubies >= 500 && setConfirmUpgrade("slots")
                      }
                        disabled={(questState?.slots ?? 4) >= 7 || rubies < 500}
                    >
                      <Text style={styles.questUpgradeName}>QUEST SLOTS</Text>
                      <Text style={styles.questUpgradeCopy}>
                         {questState?.slots ?? "—"} / 7 unlocked
                      </Text>
                      <Text style={styles.questUpgradeCost}>
                         {(questState?.slots ?? 4) >= 7 ? "MAXIMUM REACHED" : "◆ 500 RUBIES"}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
              {loadingPacks ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="large" color="#E91E8C" />
                  <Text style={styles.loadingText}>Loading shop…</Text>
                </View>
              ) : packs.length === 0 ? (
                <View style={styles.loadingWrap}>
                  <Text style={styles.loadingText}>No products available.</Text>
                </View>
              ) : (
                <>
                  <View style={styles.grid}>
                    {packs.map((pack) => (
                      <RubyPackCard
                        key={pack.priceId}
                        pack={pack}
                        onBuy={handleBuy}
                        loading={buyingId === pack.priceId}
                      />
                    ))}
                  </View>
                  <Text style={styles.disclaimer}>
                    Payments processed securely by Stripe. Rubies are credited to your account after
                    purchase. No refunds.
                  </Text>
                </>
              )}
          </ScrollView>
        </View>
      </View>
      </Modal>
      <Modal transparent visible={!!confirmUpgrade} animationType="fade" onRequestClose={() => setConfirmUpgrade(null)}>
      <View style={styles.confirmOverlay}>
        <View style={styles.confirmCard}>
          <Text style={styles.confirmTitle}>CONFIRM QUEST UPGRADE</Text>
          <Text style={styles.confirmCopy}>
            {confirmUpgrade === "points"
              ? "Increase quest point capacity for 60 rubies?"
              : "Unlock another quest slot for 500 rubies?"}
          </Text>
          <Pressable
            testID="ruby-shop-upgrade-confirm-button"
            style={styles.confirmButton}
            onPress={() => {
              if (confirmUpgrade) onUpgradeQuest?.(confirmUpgrade);
              setConfirmUpgrade(null);
            }}
          >
            <Text style={styles.confirmButtonText}>UPGRADE</Text>
          </Pressable>
          <Pressable style={styles.confirmCancel} onPress={() => setConfirmUpgrade(null)}>
            <Text style={styles.confirmCancelText}>CANCEL</Text>
          </Pressable>
        </View>
      </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Colors.game.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#E91E8C44",
    maxHeight: "85%",
    paddingBottom: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    padding: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.game.border,
  },
  title: {
    fontSize: 22,
    fontFamily: "Cinzel_700Bold",
    color: "#E91E8C",
  },
  subtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnText: {
    fontSize: 18,
    color: Colors.game.textDim,
  },
  loginBanner: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: "#1a1a2a",
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.game.border,
    gap: 10,
  },
  loginBannerText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
  },
  loginBannerBtn: {
    backgroundColor: "#E91E8C22",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#E91E8C88",
    alignSelf: "center",
  },
  loginBannerBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#E91E8C",
  },
  errorBox: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: "#2a1a1a",
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.game.red + "66",
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.game.red,
    textAlign: "center",
  },
  loadingWrap: {
    paddingVertical: 48,
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingTop: 12 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "center",
  },
  card: {
    width: "46%",
    minWidth: 140,
    backgroundColor: Colors.game.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.game.border,
    padding: 14,
    alignItems: "center",
    gap: 8,
    position: "relative",
  },
  cardPopular: {
    borderColor: "#E91E8C88",
    backgroundColor: "#1a0d18",
  },
  cardBest: {
    borderColor: Colors.game.gold + "88",
    backgroundColor: "#1a1500",
  },
  badge: {
    position: "absolute",
    top: -10,
    backgroundColor: "#E91E8C",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeBest: {
    backgroundColor: Colors.game.gold,
  },
  badgeText: {
    fontSize: 9,
    fontFamily: "Cinzel_700Bold",
    color: "#fff",
    letterSpacing: 0.5,
  },
  rubyAmount: {
    fontSize: 20,
    fontFamily: "Cinzel_700Bold",
    color: "#E91E8C",
    marginTop: 8,
  },
  packName: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: Colors.game.textDim,
    textAlign: "center",
  },
  buyBtn: {
    backgroundColor: "#E91E8C",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    width: "100%",
    alignItems: "center",
    marginTop: 4,
  },
  buyBtnPressed: {
    backgroundColor: "#c0156f",
  },
  buyBtnDisabled: {
    backgroundColor: "#8B0050",
  },
  buyBtnText: {
    fontSize: 14,
    fontFamily: "Cinzel_700Bold",
    color: "#fff",
  },
  disclaimer: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
    marginTop: 16,
    lineHeight: 15,
  },
  energySection: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: Colors.game.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.game.border,
    gap: 8,
  },
  energyTitle: {
    fontSize: 14,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  energySubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  energyCost: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: "#E91E8C",
  },
  energyBtn: {
    backgroundColor: "#E91E8C",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 4,
  },
  energyBtnPressed: {
    backgroundColor: "#c0156f",
  },
  energyBtnDisabled: {
    backgroundColor: "#5a1a3a",
  },
  energyBtnText: {
    fontSize: 13,
    fontFamily: "Cinzel_700Bold",
    color: "#fff",
    letterSpacing: 1,
  },
  energyMsg: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: Colors.game.textDim,
    textAlign: "center",
  },
  questSection: {
    marginBottom: 16,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.game.purpleLight + "66",
    backgroundColor: "rgba(104,63,150,0.14)",
  },
  questTitle: {
    fontSize: 16,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.purpleLight,
  },
  questSubtitle: {
    marginTop: 4,
    marginBottom: 10,
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  questUpgradeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  questUpgradeCard: {
    flex: 1,
    minWidth: 135,
    padding: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: Colors.game.purpleLight + "88",
    backgroundColor: Colors.game.surface,
  },
  questUpgradeDisabled: {
    opacity: 0.48,
  },
  questUpgradeName: {
    fontSize: 11,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  questUpgradeCopy: {
    marginTop: 4,
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  questUpgradeCost: {
    marginTop: 7,
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
  },
  confirmOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "rgba(0,0,0,0.78)",
  },
  confirmCard: {
    width: "100%",
    maxWidth: 340,
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.game.gold,
    backgroundColor: Colors.game.background,
  },
  confirmTitle: {
    fontSize: 16,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
    textAlign: "center",
  },
  confirmCopy: {
    marginTop: 10,
    marginBottom: 16,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
  },
  confirmButton: {
    padding: 12,
    borderRadius: 9,
    alignItems: "center",
    backgroundColor: Colors.game.gold,
  },
  confirmButtonText: {
    fontSize: 11,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.background,
  },
  confirmCancel: {
    marginTop: 8,
    padding: 9,
    alignItems: "center",
  },
  confirmCancelText: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.game.border,
    marginVertical: 12,
  },
});
