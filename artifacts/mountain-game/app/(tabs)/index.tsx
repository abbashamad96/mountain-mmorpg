import { Feather, Ionicons } from "@/components/ui/Icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import ReanimatedNS, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GemBar } from "@/components/ui";
import { AuctionHouseModal } from "@/components/AuctionHouseModal";
import { AuthModal } from "@/components/AuthModal";
import { OfflineOverlay } from "@/components/OfflineOverlay";
import { BattleDropModal, BattleDrop } from "@/components/BattleDropModal";
import { BattleModal } from "@/components/BattleModal";
import { ChatModal } from "@/components/ChatModal";
import { ChestDropModal } from "@/components/ChestDropModal";
import { ChestOpenModal } from "@/components/ChestOpenModal";
import { GatheringModal } from "@/components/GatheringModal";
import { NotificationsModal } from "@/components/NotificationsModal";
import { SceneView } from "@/components/SceneView";
import { MapBackdrop } from "@/components/MapBackdrop";
import { backdropState } from "@/lib/mapTheme";
import { StatsModal, BatchResultModal } from "@/components/StatsModal";
import { ProfileModal } from "@/components/ProfileModal";
import { ToolShopModal } from "@/components/ToolShopModal";
import { RubyShopModal } from "@/components/RubyShopModal";
import { QuickPotionPicker } from "@/components/QuickPotionPicker";
import { CraftingModal } from "@/components/CraftingModal";
import { TradeModal } from "@/components/TradeModal";
import { TradeSummaryModal } from "@/components/TradeSummaryModal";
import { FriendsModal } from "@/components/FriendsModal";
import { MapDetailsModal } from "@/components/MapDetailsModal";
import { CodexModal } from "@/components/CodexModal";
import { LoginRewardSummaryModal } from "@/components/LoginRewardSummaryModal";
import { QuestModal } from "@/components/QuestModal";
import { PvpBattleModal, PvpOutcomeModal } from "@/components/PvpBattleModal";
import { TimerBar } from "@/components/TimerBar";
import Colors from "@/constants/colors";
import {
  LogEntry,
  Material,
  RARITY_COLORS,
  MaterialEntry,
  NpcBattleStats,
  ItemChest,
  NpcDropResult,
  rollEvent,
  rollNpcDrop,
  useGame,
  getEffectiveStats,
  ActiveBuff,
  MAPS,
  MapId,
  GameMap,
  type GatherType } from "@/context/GameContext";
import {
  GameItem,
  Potion,
  ITEM_RARITY_COLORS,
  formatChestName,
  formatItemName,
  formatPotionName,
  ChestDrop,
} from "@/lib/items";
import { GatheringTool, MATERIAL_TO_TOOL, formatToolName } from "@/lib/tools";
import { FullChestDrop } from "@/components/ChestOpenModal";
import { useMultiplayer, BuyOrder } from "@/context/MultiplayerContext";
import { CRAFTING_MAX_ENERGY, CRAFTING_ENERGY_REGEN_MS } from "@/lib/crafting";
import { SALVAGE_XP_REWARDS } from "@/lib/salvaging";
import {
  buildDungeonNpc,
  rollDungeonNpcDrop,
  rollDungeonChestEvent,
  rollDungeonGoldXp,
  rollDungeonGatherMaterial,
  getDungeonMaxHp,
  DUNGEON_ENTRY_COST,
} from "@/lib/dungeon";
import { DungeonEntryModal } from "@/components/DungeonEntryModal";
import { DungeonHUD } from "@/components/DungeonHUD";
import { DungeonBagModal } from "@/components/DungeonBagModal";
import {
  DungeonExitOfferModal,
  DungeonDeathModal,
  DungeonExitSummaryModal,
} from "@/components/DungeonExitModal";

// ─── Tool shop prices ─────────────────────────────────────────────────────────

const SHOP_PRICES: Record<string, number> = {
  Common: 50_000,
  Uncommon: 200_000,
  Rare: 1_000_000,
  Epic: 5_000_000,
};

// ─── AH toast banner ──────────────────────────────────────────────────────────

type AhToastData = { id: string; msg: string; isGold: boolean };

function AhToast({ toast }: { toast: AhToastData }) {
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(fade, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.delay(2700),
      Animated.timing(fade, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);
  return (
    <Animated.View style={[toastStyles.toast, { opacity: fade }]}>
      <Feather
        name={toast.isGold ? "dollar-sign" : "package"}
        size={11}
        color={toast.isGold ? Colors.game.gold : Colors.game.blue}
      />
      <Text style={toastStyles.toastTxt}>{toast.msg}</Text>
    </Animated.View>
  );
}

const toastStyles = StyleSheet.create({
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(18,18,24,0.92)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.game.border,
    alignSelf: "flex-start",
  },
  toastTxt: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.game.text,
    flexShrink: 1,
  },
});

// ─── Scene / activity display helpers ────────────────────────────────────────

const SCENE_NAME_MAP: Record<string, string> = {
  default: "Mysterious Road",
  storm: "The Storm Path",
  treasure: "Ancient Ruins Trail",
  combat: "Danger Zone",
  ruins: "Forgotten Ruins",
  forest: "Enchanted Forest",
  snow: "Blizzard Pass",
  dungeon: "Sunken Dungeon",
  volcanic: "Volcanic Ridge",
  night: "Moonlit Path",
};

const SCENE_ACTIVITY_MAP: Record<string, { label: string; color: string }> = {
  default: { label: "EXPLORING", color: Colors.game.gold },
  storm: { label: "EXPLORING", color: Colors.game.gold },
  treasure: { label: "EXPLORING", color: Colors.game.gold },
  ruins: { label: "EXPLORING", color: Colors.game.gold },
  night: { label: "EXPLORING", color: Colors.game.gold },
  forest: { label: "GATHERING", color: Colors.game.green },
  snow: { label: "GATHERING", color: Colors.game.green },
  combat: { label: "COMBAT", color: Colors.game.red },
  dungeon: { label: "COMBAT", color: Colors.game.red },
  volcanic: { label: "COMBAT", color: Colors.game.red },
};

// ─── Event log stack (above scene image) ─────────────────────────────────────

const MAX_LOG_VISIBLE = 4;

const TIER_COLORS: Record<number, string> = {
  1: "#A78BFA",
  2: "#34D399",
  3: "#FCD34D",
};

function LogEntryRow({ entry }: { entry: LogEntry }) {
  const mat = entry.material;
  const isVictory = entry.victory === true;
  const chest = entry.chest;
  const itemDrop = entry.itemDrop;

  // Extract NPC name from summary for battle entries
  let npcName = "";
  if (entry.type === "battle") {
    const m = isVictory
      ? entry.summary.match(/^Defeated (.+?) \+/)
      : entry.summary.match(/^Fled from (.+)$/);
    npcName = m ? m[1] : "";
  }

  return (
    <View style={logStackStyles.row}>
      {/* Left icon */}
      <View style={logStackStyles.iconWrap}>
        {entry.type === "gather" && (
          <Text style={logStackStyles.emoji}>⛏</Text>
        )}
        {entry.type === "battle" && (
          <Text style={logStackStyles.emoji}>{isVictory ? "⚔" : "🏃"}</Text>
        )}
        {entry.type === "item_chest" && (
          <Text style={logStackStyles.emoji}>📦</Text>
        )}
      </View>

      {/* Content */}
      <View style={logStackStyles.content}>
        {/* Gold / XP event */}
        {entry.type === "gold_xp" && (
          <View style={logStackStyles.inlineRow}>
            {entry.goldGained > 0 && (
              <View style={logStackStyles.inlineRow}>
                <Text style={logStackStyles.gold}>+{entry.goldGained}g</Text>
                {entry.goldBonus && entry.goldBonus > 0 && (
                  <Text style={logStackStyles.bonus}>
                    +{entry.goldBonus} potion
                  </Text>
                )}
              </View>
            )}
            {entry.xpGained > 0 && (
              <View style={logStackStyles.inlineRow}>
                <Text style={logStackStyles.xp}>+{entry.xpGained} xp</Text>
                {entry.xpBonus && entry.xpBonus > 0 && (
                  <Text style={logStackStyles.bonus}>
                    +{entry.xpBonus} potion
                  </Text>
                )}
              </View>
            )}
          </View>
        )}

        {/* Chest found exploration event */}
        {entry.type === "item_chest" && chest && !itemDrop && (
          <View style={logStackStyles.battleBlock}>
            <View style={logStackStyles.inlineRow}>
              <Text style={logStackStyles.dimLabel}>Found</Text>
              <Text
                style={[
                  logStackStyles.matName,
                  { color: ITEM_RARITY_COLORS[chest.rarity] },
                ]}
              >
                {chest.rarity} Chest
              </Text>
              <View style={[logStackStyles.tierBadge, { borderColor: "#555" }]}>
                <Text style={[logStackStyles.tierTxt, { color: "#aaa" }]}>
                  T{chest.tier}
                </Text>
              </View>
            </View>
            <Text style={logStackStyles.dimLabel}>
              Added to bag — open from ITEMS tab
            </Text>
          </View>
        )}

        {/* Chest opened item drop */}
        {entry.type === "item_chest" && itemDrop && (
          <View style={logStackStyles.battleBlock}>
            <View style={logStackStyles.inlineRow}>
              <Text style={logStackStyles.dimLabel}>Opened</Text>
              <Text
                style={[
                  logStackStyles.matName,
                  { color: ITEM_RARITY_COLORS[chest!.rarity] },
                ]}
              >
                {formatChestName(chest!)}
              </Text>
              <Text style={logStackStyles.dimLabel}>Got</Text>
              <Text
                style={[
                  logStackStyles.matName,
                  { color: ITEM_RARITY_COLORS[itemDrop.rarity] },
                ]}
              >
                {formatItemName(itemDrop)}
              </Text>
            </View>
          </View>
        )}

        {/* Gather event */}
        {entry.type === "gather" &&
          mat &&
          (() => {
            const countMatch = entry.summary.match(/×(\d+)/);
            const count = countMatch ? parseInt(countMatch[1]) : 1;
            return (
              <View style={logStackStyles.battleBlock}>
                <View style={logStackStyles.inlineRow}>
                  <Text style={logStackStyles.dimLabel}>Gathered</Text>
                  <Text
                    style={[
                      logStackStyles.matName,
                      { color: RARITY_COLORS[mat.rarity] ?? Colors.game.text },
                    ]}
                  >
                    {mat.type}
                  </Text>
                  {mat.version > 0 && (
                    <View
                      style={[
                        logStackStyles.tierBadge,
                        {
                          borderColor:
                            TIER_COLORS[mat.version] ?? Colors.game.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          logStackStyles.tierTxt,
                          {
                            color: TIER_COLORS[mat.version] ?? Colors.game.text,
                          },
                        ]}
                      >
                        T{mat.version}
                      </Text>
                    </View>
                  )}
                  <Text
                    style={[
                      logStackStyles.rarityLabel,
                      { color: RARITY_COLORS[mat.rarity] ?? Colors.game.text },
                    ]}
                  >
                    {mat.rarity}
                  </Text>
                  {count > 1 && (
                    <Text style={logStackStyles.dimLabel}>×{count}</Text>
                  )}
                </View>
                {entry.xpGained > 0 && (
                  <View style={logStackStyles.inlineRow}>
                    <Text style={logStackStyles.xp}>+{entry.xpGained} xp</Text>
                    {entry.xpBonus && entry.xpBonus > 0 && (
                      <Text style={logStackStyles.bonus}>
                        +{entry.xpBonus} potion
                      </Text>
                    )}
                  </View>
                )}
              </View>
            );
          })()}

        {/* Battle event */}
        {entry.type === "battle" && (
          <View style={logStackStyles.battleBlock}>
            {/* Row 1: verb + NPC name (colored by rarity) + tier */}
            <View style={logStackStyles.inlineRow}>
              <Text style={logStackStyles.dimLabel}>
                {isVictory ? "Defeated" : "Fled from"}
              </Text>
              <Text
                style={[
                  logStackStyles.npcName,
                  entry.npcRarity
                    ? { color: RARITY_COLORS[entry.npcRarity] }
                    : null,
                ]}
                numberOfLines={1}
              >
                {npcName}
              </Text>
              {entry.npcVersion !== undefined && entry.npcVersion > 0 && (
                <View
                  style={[
                    logStackStyles.tierBadge,
                    {
                      borderColor:
                        TIER_COLORS[entry.npcVersion] ?? Colors.game.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      logStackStyles.tierTxt,
                      {
                        color:
                          TIER_COLORS[entry.npcVersion] ?? Colors.game.text,
                      },
                    ]}
                  >
                    T{entry.npcVersion}
                  </Text>
                </View>
              )}
            </View>

            {/* Row 2: gold + xp rewards */}
            {(entry.goldGained > 0 || entry.xpGained > 0) && (
              <View style={logStackStyles.inlineRow}>
                {entry.goldGained > 0 && (
                  <View style={logStackStyles.inlineRow}>
                    <Text style={logStackStyles.gold}>
                      +{entry.goldGained}g
                    </Text>
                    {entry.goldBonus && entry.goldBonus > 0 && (
                      <Text style={logStackStyles.bonus}>
                        +{entry.goldBonus} potion
                      </Text>
                    )}
                  </View>
                )}
                {entry.xpGained > 0 && (
                  <View style={logStackStyles.inlineRow}>
                    <Text style={logStackStyles.xp}>+{entry.xpGained} xp</Text>
                    {entry.xpBonus && entry.xpBonus > 0 && (
                      <Text style={logStackStyles.bonus}>
                        +{entry.xpBonus} potion
                      </Text>
                    )}
                  </View>
                )}
              </View>
            )}

            {/* Row 3: drop — material OR item OR chest */}
            {mat && (
              <View style={logStackStyles.inlineRow}>
                <Text
                  style={[
                    logStackStyles.matName,
                    { color: RARITY_COLORS[mat.rarity] ?? Colors.game.text },
                  ]}
                >
                  {mat.type}
                </Text>
                {mat.version > 0 && (
                  <View
                    style={[
                      logStackStyles.tierBadge,
                      {
                        borderColor:
                          TIER_COLORS[mat.version] ?? Colors.game.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        logStackStyles.tierTxt,
                        { color: TIER_COLORS[mat.version] ?? Colors.game.text },
                      ]}
                    >
                      T{mat.version}
                    </Text>
                  </View>
                )}
              </View>
            )}
            {itemDrop && (
              <View style={logStackStyles.inlineRow}>
                <Text style={logStackStyles.dimLabel}>drop:</Text>
                <Text
                  style={[
                    logStackStyles.matName,
                    { color: ITEM_RARITY_COLORS[itemDrop.rarity] },
                  ]}
                >
                  {itemDrop.name}
                </Text>
                <Text style={[logStackStyles.dimLabel]}>({itemDrop.slot})</Text>
              </View>
            )}
            {chest && (
              <View style={logStackStyles.inlineRow}>
                <Text style={logStackStyles.dimLabel}>drop:</Text>
                <Text
                  style={[
                    logStackStyles.matName,
                    { color: ITEM_RARITY_COLORS[chest.rarity] },
                  ]}
                >
                  📦 {chest.rarity} Chest
                </Text>
              </View>
            )}
            {entry.potionDrop && (
              <View style={logStackStyles.inlineRow}>
                <Text
                  style={[
                    logStackStyles.matName,
                    { color: ITEM_RARITY_COLORS[entry.potionDrop.rarity] },
                  ]}
                >
                  {entry.potionDrop.type} Potion
                </Text>
              </View>
            )}
            {!mat && !itemDrop && !chest && !entry.potionDrop && isVictory && (
              <Text style={logStackStyles.dimLabel}>no drop</Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

function EventLogStack({ logs }: { logs: LogEntry[] }) {
  // eventLog is stored newest-first; take the most recent N then reverse for oldest-top display
  const nonGoldXp = logs.filter((e) => e.type !== "gold_xp");
  const recent = nonGoldXp.slice(0, MAX_LOG_VISIBLE).reverse();
  const animMapRef = useRef<Map<string, Animated.Value>>(new Map());
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const map = animMapRef.current;
    let changed = false;
    for (const entry of recent) {
      if (!map.has(entry.id)) {
        const anim = new Animated.Value(0);
        map.set(entry.id, anim);
        Animated.timing(anim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }).start();
        changed = true;
      }
    }
    for (const key of Array.from(map.keys())) {
      const stillInRecent = recent.find((e) => e.id === key);
      if (!stillInRecent) {
        map.delete(key);
        changed = true;
      }
    }
    if (changed) forceUpdate((n) => n + 1);
  }, [recent]);

  if (recent.length === 0) return null;
  const map = animMapRef.current;

  return (
    <View style={logStackStyles.container}>
      {recent.map((entry) => {
        const anim = map.get(entry.id);
        if (!anim) return null;
        const translateY = anim.interpolate({
          inputRange: [0, 1],
          outputRange: [14, 0],
        });
        return (
          <Animated.View
            key={entry.id}
            style={{ opacity: anim, transform: [{ translateY }] }}
          >
            <LogEntryRow entry={entry} />
          </Animated.View>
        );
      })}
    </View>
  );
}

function FloatingGoldXpToasts({ logs }: { logs: LogEntry[] }) {
  const goldXpEntries = logs.filter((e) => e.type === "gold_xp").slice(0, 3);
  const animMapRef = useRef<Map<string, Animated.Value>>(new Map());
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const map = animMapRef.current;
    let changed = false;
    for (const entry of goldXpEntries) {
      if (!map.has(entry.id)) {
        const anim = new Animated.Value(0);
        map.set(entry.id, anim);
        Animated.timing(anim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }).start();
        changed = true;
        setTimeout(() => {
          Animated.timing(anim, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }).start();
        }, 3000);
      }
    }
    for (const key of Array.from(map.keys())) {
      if (!goldXpEntries.find((e) => e.id === key)) {
        map.delete(key);
        changed = true;
      }
    }
    if (changed) forceUpdate((n) => n + 1);
  }, [goldXpEntries]);

  if (goldXpEntries.length === 0) return null;
  const map = animMapRef.current;

  return (
    <View style={floatStyles.container} pointerEvents="none">
      {goldXpEntries.map((entry) => {
        const anim = map.get(entry.id);
        if (!anim) return null;
        return (
          <Animated.View
            key={entry.id}
            style={[floatStyles.toast, { opacity: anim }]}
          >
            {entry.goldGained > 0 && (
              <Text style={floatStyles.goldText}>+{entry.goldGained}g</Text>
            )}
            {entry.xpGained > 0 && (
              <Text style={floatStyles.xpText}>+{entry.xpGained} xp</Text>
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}

const logStackStyles = StyleSheet.create({
  container: { gap: 3 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "rgba(10,7,18,0.85)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(224,138,46,0.35)",
  },
  iconWrap: {
    width: 16,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 1,
  },
  gCoin: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.game.gold,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#94501A",
  },
  gCoinTxt: { fontSize: 9, fontFamily: "Cinzel_700Bold", color: "#3D1D08" },
  xpStar: { fontSize: 13, color: Colors.game.purpleLight },
  emoji: { fontSize: 11 },
  content: { flex: 1, gap: 2 },
  battleBlock: { gap: 2 },
  inlineRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  dimLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  matName: { fontSize: 10, fontFamily: "Cinzel_700Bold" },
  rarityLabel: { fontSize: 10, fontFamily: "Inter_500Medium", opacity: 0.85 },
  npcName: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    color: Colors.game.text,
  },
  gold: { fontSize: 10, fontFamily: "Cinzel_700Bold", color: Colors.game.gold },
  xp: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    color: Colors.game.purpleLight,
  },
  bonus: {
    fontSize: 9,
    fontFamily: "Inter_500Medium",
    color: Colors.game.blueLight,
    opacity: 0.8,
  },
  tierBadge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 3,
    paddingVertical: 1,
  },
  tierTxt: { fontSize: 9, fontFamily: "Cinzel_700Bold" },
});

// ─── Active buff countdown pills ──────────────────────────────────────────────

const BUFF_ICONS: Record<string, string> = {
  Gold: "💰",
  XP: "⭐",
  Exploration: "⚡",
};
const BUFF_PILL_COLORS: Record<string, string> = {
  Gold: Colors.game.gold,
  XP: Colors.game.purpleLight,
  Exploration: Colors.game.blueLight,
};

function ActiveBuffPills({ buffs }: { buffs: ActiveBuff[] }) {
  const [, setTick] = useState(0);

  const now = Date.now();
  const active = buffs.filter((b) => b.expiresAt > now);

  useEffect(() => {
    if (active.length === 0) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [active.length]);

  if (active.length === 0) return null;

  return (
    <View style={pillStyles.row}>
      {active.map((buff) => {
        const remaining = Math.max(
          0,
          Math.ceil((buff.expiresAt - Date.now()) / 1000),
        );
        if (remaining <= 0) return null;
        const color = BUFF_PILL_COLORS[buff.type] ?? Colors.game.gold;
        const pct = Math.round((buff.multiplier - 1) * 100);
        return (
          <View
            key={buff.type}
            style={[pillStyles.pill, { borderColor: color + "55" }]}
          >
            <Text style={pillStyles.pillIcon}>
              {BUFF_ICONS[buff.type] ?? "✨"}
            </Text>
            <Text style={[pillStyles.pillLabel, { color }]}>
              {buff.type} +{pct}%
            </Text>
            <View
              style={[pillStyles.pillTimer, { backgroundColor: color + "22" }]}
            >
              <Text style={[pillStyles.pillTime, { color }]}>{remaining}s</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const pillStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.game.surface,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  pillIcon: { fontSize: 10 },
  pillLabel: { fontSize: 9, fontFamily: "Inter_600SemiBold" },
  pillTimer: {
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginLeft: 1,
  },
  pillTime: { fontSize: 9, fontFamily: "Cinzel_700Bold" },
});

// ─── Bottom tab bar ───────────────────────────────────────────────────────────

interface BottomTabBarProps {
  onPressAH: () => void;
  onPressInventory: () => void;
  onPressQuests: () => void;
  onPressChat: () => void;
  onPressCraft: () => void;
  onPressMaps: () => void;
  bottomPad: number;
}

function TabButton({
  icon,
  label,
  color,
  active,
  badge,
  badgeColor,
  onPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  color: string;
  active?: boolean;
  badge?: number;
  badgeColor?: string;
  onPress?: () => void;
}) {
  const scale = useSharedValue(1);
  const lift = useSharedValue(0);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateY: lift.value }],
  }));

  const handleIn = () => {
    scale.value = withTiming(0.88, { duration: 90 });
    lift.value = withTiming(-3, { duration: 90 });
  };
  const handleOut = () => {
    scale.value = withSequence(
      withTiming(1.08, { duration: 110 }),
      withTiming(1, { duration: 90 }),
    );
    lift.value = withTiming(0, { duration: 140 });
  };
  const handlePress = () => {
    if (Platform.OS !== "web")
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress?.();
  };

  return (
    <ReanimatedNS.View style={[tabBarStyles.tabWrap, animStyle]}>
      <Pressable
        style={tabBarStyles.tab}
        onPress={onPress ? handlePress : undefined}
        onPressIn={onPress ? handleIn : undefined}
        onPressOut={onPress ? handleOut : undefined}
        hitSlop={8}
      >
        <View
          style={[
            tabBarStyles.iconBubble,
            active && { borderColor: color, backgroundColor: color + "22" },
          ]}
        >
          <Feather name={icon} size={20} color={color} />
          {badge != null && badge > 0 && (
            <View
              style={[
                tabBarStyles.badge,
                { backgroundColor: badgeColor ?? Colors.game.purple },
              ]}
            >
              <Text style={tabBarStyles.badgeText}>
                {badge > 9 ? "9+" : String(badge)}
              </Text>
            </View>
          )}
        </View>
        <Text
          style={[
            tabBarStyles.label,
            { color: active ? color : Colors.game.textDim },
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </ReanimatedNS.View>
  );
}

function BottomTabBar({
  onPressAH,
  onPressInventory,
  onPressQuests,
  onPressChat,
  onPressCraft,
  onPressMaps,
  bottomPad,
}: BottomTabBarProps) {
  return (
    <LinearGradient
      colors={["rgba(31,24,19,0.88)", "rgba(10,8,7,0.97)"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[tabBarStyles.bar, { paddingBottom: Math.max(0, bottomPad - 2) }]}
    >
      <LinearGradient
        colors={["transparent", Colors.game.gold, "transparent"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={tabBarStyles.topTrim}
      />
      <TabButton
        icon="map"
        label="Maps"
        color={Colors.game.gold}
        onPress={onPressMaps}
      />
      <TabButton
        icon="shopping-bag"
        label="Market"
        color={Colors.game.goldLight}
        onPress={onPressAH}
      />
      <TabButton
        icon="filter"
        label="Craft"
        color={Colors.game.blueLight}
        onPress={onPressCraft}
      />
      <TabButton
        icon="package"
        label="Inventory"
        color={Colors.game.purpleLight}
        onPress={onPressInventory}
        badgeColor={Colors.game.purple}
      />
      <TabButton
        icon="award"
        label="Quests"
        color={Colors.game.gold}
        onPress={onPressQuests}
      />
      <TabButton
        icon="message-circle"
        label="Chat"
        color={Colors.game.greenLight}
        onPress={onPressChat}
      />
    </LinearGradient>
  );
}

const tabBarStyles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: Colors.game.gold + "55",
    paddingTop: 10,
    paddingHorizontal: 8,
    position: "relative",
  },
  topTrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    opacity: 0.6,
  },
  tabWrap: { flex: 1 },
  tab: { alignItems: "center", justifyContent: "center", gap: 4 },
  iconBubble: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#3D2F22",
    borderBottomWidth: 3,
    borderBottomColor: "#050403",
    backgroundColor: "rgba(10,8,7,0.78)",
    position: "relative",
  },
  label: {
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    color: Colors.game.textDim,
    letterSpacing: 0.3,
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    borderRadius: 9,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: Colors.game.background,
  },
  badgeText: { fontSize: 8, fontFamily: "Cinzel_700Bold", color: "#fff" },
});

export default function GameScreen() {
  const {
    gameState,
    setScene,
    setCurrentMap,
    applyGoldXp,
    addMaterials,
    addLogEntry,
    incrementEvents,
    incrementEnemiesDefeated,
    recordNpcVictory,
    loadState,
    resetGameState,
    addItemToBag,
    addChestToBag,
    removeChestFromBag,
    addPotionToBag,
    getActiveBuffMultiplier,
    addToolToBag,
    consumePotion,
    equipItem,
    removeItemFromBag,
    salvageItem,
    sellItemToNpc,
    useSweepCharge,
    purchaseEnergyWithRubies,
    purchaseEnergyLimitExtender,
    regenCraftingEnergy,
    checkCraftingJobs,
    enterDungeon,
    exitDungeon,
    setDungeonHp,
    addDungeonGold,
    applyDungeonXp,
    addDungeonMaterial,
    addDungeonItem,
    addDungeonChest,
    addDungeonPotion,
    addDungeonTool,
    consumeDungeonPotion,
    incrementDungeonExplore,
    setDungeonHpAndRegen,
    getDungeonHp,
  } = useGame();
  const {
    ahEvents,
    consumeAhEvent,
    isAuthenticated,
    authUsername,
    serverGameState,
    clearServerGameState,
    saveGameState,
    accountSwitched,
    consumeAccountSwitch,
    sessionExpired,
    kicked,
    clearKicked,
    status,
    isOnline,
    unreadCount,
    completedTradeSummary,
    clearCompletedTradeSummary,
    logout,
    fillBuyOrder,
    buyOrders,
    yourId,
    loginRewardClaimed,
    clearLoginRewardClaimed,
    questState,
    questLoading,
    questError,
    questClaimed,
    clearQuestClaimed,
    clearQuestError,
    refreshQuest,
    addQuest,
    claimQuest,
    upgradeQuest,
    recordQuestEvent,
    completeDungeonQuestEvents,
    pvpStatus,
    pvpBattleState,
    pvpBattleLogs,
    pvpBattleResult,
    requestPvpExplore,
    recordPvpGatherPress,
    sendPvpBattleAction,
    resetPvpSession,
    clearPvpBattle,
  } = useMultiplayer();

  const hasEverConnectedRef = useRef(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [cooldownDuration, setCooldownDuration] = useState(2500);
  const cooldownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const gatherXpRef = useRef(0);
  const gatherXpBonusRef = useRef(0);

  const [artIndex, setArtIndex] = useState(0);
  backdropState.artIndex = artIndex;
  const artTriggerRef = useRef(0);
  const artThresholdRef = useRef(Math.floor(10 + Math.random() * 11));

  const [showStats, setShowStats] = useState(false);
  const [statsDefaultTab, setStatsDefaultTab] = useState<
    "inventory" | "equipment" | "tools"
  >("inventory");
  const [showProfile, setShowProfile] = useState(false);
  const [showCodex, setShowCodex] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showAuction, setShowAuction] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showQuests, setShowQuests] = useState(false);
  const [gatherMaterial, setGatherMaterial] = useState<Material | null>(null);
  const [gatherAttempts, setGatherAttempts] = useState(1);
  const [showGather, setShowGather] = useState(false);
  const [battleNpc, setBattleNpc] = useState<NpcBattleStats | null>(null);
  const battleNpcRef = useRef<NpcBattleStats | null>(null);
  const [showBattle, setShowBattle] = useState(false);
  const [preSelectForAh, setPreSelectForAh] = useState<MaterialEntry | null>(
    null,
  );
  const [preSelectItemForAh, setPreSelectItemForAh] = useState<GameItem | null>(
    null,
  );
  const [preSelectChestForAh, setPreSelectChestForAh] =
    useState<ItemChest | null>(null);
  const [preSelectPotionForAh, setPreSelectPotionForAh] = useState<any>(null);
  const [preSelectToolForAh, setPreSelectToolForAh] =
    useState<GatheringTool | null>(null);
  const [pendingDropChest, setPendingDropChest] = useState<ItemChest | null>(
    null,
  );
  const pendingDropCooldownRef = useRef<number>(500);
  const [autoOpenChest, setAutoOpenChest] = useState<ItemChest | null>(null);
  const [autoOpenChestFromBag, setAutoOpenChestFromBag] = useState(false);
  const [battleDrops, setBattleDrops] = useState<BattleDrop[]>([]);
  const [battleDropNpcName, setBattleDropNpcName] = useState("");
  const [showBattleDrops, setShowBattleDrops] = useState(false);
  const autoStartChestId = useRef<string | null>(null);
  const [ahToasts, setAhToasts] = useState<AhToastData[]>([]);
  const [_showToolShop] = useState(false);
  const [showCrafting, setShowCrafting] = useState(false);
  const [showRubyShop, setShowRubyShop] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [selectedMap, setSelectedMap] = useState<GameMap | null>(null);

  // ── Dungeon state ─────────────────────────────────────────────────────────
  const [showDungeonEntry, setShowDungeonEntry] = useState(false);
  const [showDungeonBag, setShowDungeonBag] = useState(false);
  const [showDungeonExitOffer, setShowDungeonExitOffer] = useState(false);
  const [showDungeonDeath, setShowDungeonDeath] = useState(false);
  const [dungeonDeathGoldKept, setDungeonDeathGoldKept] = useState(0);
  const [dungeonDeathGoldLost, setDungeonDeathGoldLost] = useState(0);
  const [dungeonDeathSurvived, setDungeonDeathSurvived] = useState<{
    materials: MaterialEntry[]; items: GameItem[]; chests: ItemChest[]; potions: Potion[]; tools: GatheringTool[];
  }>({ materials: [], items: [], chests: [], potions: [], tools: [] });
  const [dungeonDeathLost, setDungeonDeathLost] = useState<{
    materials: MaterialEntry[]; items: GameItem[]; chests: ItemChest[]; potions: Potion[]; tools: GatheringTool[];
  }>({ materials: [], items: [], chests: [], potions: [], tools: [] });
  const [pendingDeathRecovery, setPendingDeathRecovery] = useState(false);
  const [pvpPostMortem, setPvpPostMortem] = useState<{
    outcome: "defeat";
    opponent: string;
    postMortem?: any;
  } | null>(null);
  const [showDungeonExitSummary, setShowDungeonExitSummary] = useState(false);
  const [dungeonExitSummaryData, setDungeonExitSummaryData] = useState<{
    level: number; gold: number;
    materials: typeof char.dungeonMaterials;
    items: typeof char.dungeonItemBag;
    chests: typeof char.dungeonChestBag;
    potions: typeof char.dungeonPotionBag;
    tools: typeof char.dungeonToolBag;
  } | null>(null);
  const [explorePressed, setExplorePressed] = useState(false);
  const [exploreBtnW, setExploreBtnW] = useState(260);

  const [singleResult, setSingleResult] = useState<{
    open: boolean;
    action: "salvage" | "sell";
    count: number;
    totalGold: number;
    items: {
      name: string;
      rarity: string;
      slot: string;
      gold?: number;
      mats?: string;
    }[];
    allMats?: { type: string; rarity: string; tier: number; count: number }[];
    totalXp?: number;
  } | null>(null);

  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const char = gameState.character;
  // Dungeon events belong to the overworld area where the run began. Sending
  // that map keeps area-specific quests progressing during the run instead of
  // waiting for the exit message.
  const questMapId = char.inDungeon
    ? char.lastMapBeforeEntry
    : gameState.currentMap;

  // ── Track first successful connection so overlay doesn't flash on boot ──
  useEffect(() => {
    if (status === "connected") hasEverConnectedRef.current = true;
  }, [status]);

  // ── Wipe local state when saved session is rejected by server ────────────
  // sessionExpired is cleared in the context's auth_ok handler on re-login.
  useEffect(() => {
    if (sessionExpired) {
      resetGameState();
    }
  }, [sessionExpired, resetGameState]);

  // ── Show kick notification when logged in from another location ───────────
  useEffect(() => {
    if (kicked) {
      addLogEntry({
        id: `kick-${Date.now()}`,
        timestamp: Date.now(),
        type: "system",
        summary: "You were logged out: account opened in another location.",
        goldGained: 0,
        xpGained: 0,
        material: null,
      });
      clearKicked();
    }
  }, [kicked, clearKicked, addLogEntry]);

  // ── Load server state on login — always reset local first so server wins ──
  useEffect(() => {
    if (serverGameState !== null) {
      resetGameState();
      consumeAccountSwitch();
      loadState(serverGameState as any);
      clearServerGameState();
      // Crash recovery: if the saved state has inDungeon=true but hp<=0 the
      // player crashed mid-dungeon. Schedule death-penalty application after
      // the state loads into the component on the next render.
      const savedChar = (serverGameState as any)?.character;
      if (savedChar?.pendingPvpMortem) {
        setPvpPostMortem({
          outcome: "defeat",
          opponent: String(savedChar.pendingPvpMortem.winner ?? "Opponent"),
          postMortem: savedChar.pendingPvpMortem,
        });
      }
      if (savedChar?.inDungeon === true && (savedChar?.dungeonCurrentHp ?? 1) <= 0) {
        setPendingDeathRecovery(true);
      }
    }
  }, [
    serverGameState,
    resetGameState,
    consumeAccountSwitch,
    loadState,
    clearServerGameState,
  ]);

  // ── Auto-save game state when authenticated and connected ────────────────
  // Fires ~1 s after any gameState change (combat, gather, AH event, stat
  // allocation…).  Connection is checked before scheduling — if the socket
  // drops mid-action the timer is never started and the save waits until
  // the reconnect re-triggers this effect with status === "connected".
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!isAuthenticated || status !== "connected" || !authUsername || serverGameState !== null) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const saveUsername = authUsername.trim().toLowerCase();
    const snapshot = gameState;
    saveTimer.current = setTimeout(() => {
      saveGameState(snapshot, saveUsername);
    }, 1000);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [gameState, isAuthenticated, status, authUsername, serverGameState, saveGameState]);

  // ── Energy regen + UI tick timer (forces re-render every second for countdown) ────
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      regenCraftingEnergy();
      checkCraftingJobs();
      setTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [regenCraftingEnergy, checkCraftingJobs]);

  // ── AH toast helper ───────────────────────────────────────────────────────
  const pushToast = useCallback((msg: string, isGold: boolean) => {
    if (!msg || !msg.trim()) return;
    const id = `t-${Date.now()}-${Math.random()}`;
    setAhToasts((prev) => [...prev, { id, msg, isGold }]);
    setTimeout(
      () => setAhToasts((prev) => prev.filter((t) => t.id !== id)),
      3600,
    );
  }, []);

  // ── Process AH + buy order events ────────────────────────────────────────
  useEffect(() => {
    for (const ev of ahEvents) {
      if (ev.kind === "sale") {
        applyGoldXp(ev.listing!.price, 0);
        const matTypeStr = ev.listing?.material?.type as string | undefined;
        const isSaleEquip = matTypeStr === "Equipment";
        const isSaleChest = matTypeStr === "Chest";
        const isSalePotion = matTypeStr === "Potion";
        pushToast(
          isSaleEquip
            ? `${(ev.listing!.item as any)?.slot ?? "Equipment"} sold! +${ev.listing!.price.toLocaleString()}G`
            : isSaleChest
              ? `Chest sold! +${ev.listing!.price.toLocaleString()}G`
              : isSalePotion
                ? `Potion sold! +${ev.listing!.price.toLocaleString()}G`
                : `Listing sold! +${ev.listing!.price.toLocaleString()}G`,
          true,
        );
        consumeAhEvent(ev.id);
      } else if (ev.kind === "bought") {
        const matTypeStr = ev.listing?.material?.type as string | undefined;
        const isBoughtEquip = matTypeStr === "Equipment";
        const isBoughtChest = matTypeStr === "Chest";
        const isBoughtPotion = matTypeStr === "Potion";
        if (isBoughtPotion) {
          addPotionToBag(ev.listing!.item as any);
          pushToast(`Received ${ev.listing!.material.rarity} Potion!`, false);
        } else if (!isBoughtEquip && !isBoughtChest) {
          addMaterials(Array(ev.listing!.count).fill(ev.listing!.material));
          pushToast(
            `Received ×${ev.listing!.count} ${ev.listing!.material.rarity} ${ev.listing!.material.type}`,
            false,
          );
        } else if (isBoughtEquip) {
          pushToast(
            `Received ${ev.listing!.material.rarity} ${(ev.listing!.item as any)?.slot ?? "Equipment"}!`,
            false,
          );
        } else {
          pushToast(
            `Received T${ev.listing!.material.version ?? 0} ${ev.listing!.material.rarity} Chest!`,
            false,
          );
        }
        consumeAhEvent(ev.id);
      } else if (ev.kind === "cancelled") {
        const matTypeStr = ev.listing?.material?.type as string | undefined;
        const isCancelledEquip = matTypeStr === "Equipment";
        const isCancelledChest = matTypeStr === "Chest";
        const isCancelledPotion = matTypeStr === "Potion";
        if (isCancelledPotion) {
          addPotionToBag(ev.listing!.item as any);
        } else if (!isCancelledEquip && !isCancelledChest) {
          addMaterials(Array(ev.listing!.count).fill(ev.listing!.material));
        }
        consumeAhEvent(ev.id);
      } else if (ev.kind === "bo_sold") {
        if (ev.boGoldEarned && ev.boGoldEarned > 0) {
          applyGoldXp(ev.boGoldEarned, 0);
          pushToast(
            `Buy order filled! +${ev.boGoldEarned.toLocaleString()}G`,
            true,
          );
        }
        consumeAhEvent(ev.id);
      } else if (ev.kind === "bo_received") {
        if (ev.boMaterial) {
          const isPotion = ev.boMaterial.type === "Potion";
          pushToast(
            isPotion
              ? `Received ${ev.boMaterial.rarity} Potion from order`
              : `Received ×${ev.boCount} ${ev.boMaterial.rarity} ${ev.boMaterial.type} from order`,
            false,
          );
        }
        consumeAhEvent(ev.id);
      } else if (ev.kind === "bo_cancelled") {
        if (ev.boGoldReturn && ev.boGoldReturn > 0) {
          applyGoldXp(ev.boGoldReturn, 0);
          pushToast(
            `Order cancelled — +${ev.boGoldReturn.toLocaleString()}G refunded`,
            true,
          );
        }
        consumeAhEvent(ev.id);
      }
    }
  }, [ahEvents, applyGoldXp, addMaterials, consumeAhEvent, pushToast]);

  // ── Scene exploration ─────────────────────────────────────────────────────
  // ── Dungeon exit helpers ───────────────────────────────────────────────────
  const handleDungeonExit = useCallback((died: boolean) => {
    const ch = char;
    if (ch.lastMapBeforeEntry) {
      completeDungeonQuestEvents(ch.lastMapBeforeEntry);
    }
    // Snapshot dungeon data BEFORE calling exitDungeon (which clears it)
    const totalDungeonGold = ch.dungeonGold ?? 0;
    const snapshotMaterials = [...(ch.dungeonMaterials ?? [])];
    const snapshotItems = [...(ch.dungeonItemBag ?? [])];
    const snapshotChests = [...(ch.dungeonChestBag ?? [])];
    const snapshotPotions = [...(ch.dungeonPotionBag ?? [])];
    const snapshotTools = [...(ch.dungeonToolBag ?? [])];
    const snapshotLevel = ch.dungeonLevel ?? 0;

    if (died) {
      const kept = Math.floor(totalDungeonGold * 0.5);
      const lost = totalDungeonGold - kept;

      // Compute survival rolls here so we can show lost vs kept in the modal
      const survivingMaterials: MaterialEntry[] = [];
      const lostMaterials: MaterialEntry[] = [];
      for (const entry of snapshotMaterials) {
        const loseBase = Math.floor(entry.count / 2);
        const oddUnit = entry.count % 2;
        const loseExtra = oddUnit > 0 && Math.random() < 0.5 ? 1 : 0;
        const survived = entry.count - loseBase - loseExtra;
        const lostCount = entry.count - survived;
        if (survived > 0) survivingMaterials.push({ ...entry, count: survived });
        if (lostCount > 0) lostMaterials.push({ ...entry, count: lostCount });
      }
      const survivingItems: GameItem[] = [];
      const lostItems: GameItem[] = [];
      for (const item of snapshotItems) {
        if (Math.random() >= 0.5) survivingItems.push(item);
        else lostItems.push(item);
      }
      const survivingChests: ItemChest[] = [];
      const lostChests: ItemChest[] = [];
      for (const chest of snapshotChests) {
        if (Math.random() >= 0.5) survivingChests.push(chest);
        else lostChests.push(chest);
      }
      const survivingPotions: Potion[] = [];
      const lostPotions: Potion[] = [];
      for (const potion of snapshotPotions) {
        if (Math.random() >= 0.5) survivingPotions.push(potion);
        else lostPotions.push(potion);
      }
      const survivingTools: GatheringTool[] = [];
      const lostTools: GatheringTool[] = [];
      for (const tool of snapshotTools) {
        if (Math.random() >= 0.5) survivingTools.push(tool);
        else lostTools.push(tool);
      }

      setDungeonDeathGoldKept(kept);
      setDungeonDeathGoldLost(lost);
      setDungeonDeathSurvived({ materials: survivingMaterials, items: survivingItems, chests: survivingChests, potions: survivingPotions, tools: survivingTools });
      setDungeonDeathLost({ materials: lostMaterials, items: lostItems, chests: lostChests, potions: lostPotions, tools: lostTools });
      exitDungeon(true, { goldKept: kept, survivingMaterials, survivingItems, survivingChests, survivingPotions, survivingTools });
      resetPvpSession();
      setShowDungeonDeath(true);
    } else {
      setDungeonExitSummaryData({
        level: snapshotLevel,
        gold: totalDungeonGold,
        materials: snapshotMaterials,
        items: snapshotItems,
        chests: snapshotChests,
        potions: snapshotPotions,
        tools: snapshotTools,
      });
      exitDungeon(false);
      resetPvpSession();
      setShowDungeonExitSummary(true);
    }
  }, [char, completeDungeonQuestEvents, exitDungeon, resetPvpSession]);

  // ── Crash-recovery: apply death penalty if player reloads with hp<=0 in dungeon ──
  useEffect(() => {
    if (pendingDeathRecovery && char.inDungeon) {
      setPendingDeathRecovery(false);
      handleDungeonExit(true);
    }
  }, [pendingDeathRecovery, char.inDungeon, handleDungeonExit]);

  const handleScenePress = useCallback(async () => {
    if (isInteracting) return;

    // ── DUNGEON MODE explore ─────────────────────────────────────────────
    if (char.inDungeon) {
      const baseDuration = Math.floor(2000 + Math.random() * 1000);
      const duration = Math.max(600, Math.floor(baseDuration / getActiveBuffMultiplier("Exploration")));
      setCooldownDuration(duration);
      setIsInteracting(true);
      const pvpDecision = await requestPvpExplore();
      if (!pvpDecision.allow) {
        if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
        setIsInteracting(false);
        return;
      }
      recordQuestEvent("explores", 1, questMapId);

      // HP regen fires on every explore event
      const dungeonRegenAndLevel = () => {
        const { leveledUp, newLevel } = incrementDungeonExplore();
        if (leveledUp) {
          addLogEntry({
            id: `dl-${Date.now()}`, timestamp: Date.now(), type: "gold_xp",
            summary: `[Dungeon] Reached Level ${newLevel}!`,
            goldGained: 0, xpGained: 0, material: null,
          });
        }
        return { leveledUp, newLevel };
      };

      const eventRoll = Math.random();
      if (eventRoll < 0.70) {
        // Gold + XP event (70%)
        const result = rollDungeonGoldXp(char, char.dungeonLevel ?? 0);
        applyDungeonXp(result.xp);
        addDungeonGold(result.gold);
        addLogEntry({
          id: `dg-${Date.now()}`, timestamp: Date.now(), type: "gold_xp",
          summary: `[Dungeon] +${result.gold}g +${result.xp}xp`,
          goldGained: result.gold, xpGained: result.xp, material: null,
        });
        // 5% chance: exit portal offer
        if (Math.random() < 0.05) {
          setTimeout(() => setShowDungeonExitOffer(true), 400);
        }
        dungeonRegenAndLevel();
        if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
        cooldownTimer.current = setTimeout(() => setIsInteracting(false), duration);
      } else if (eventRoll < 0.80) {
        // Battle (10%) — use real NPC formula + dungeon level amplification
        const npc = buildDungeonNpc(char, char.dungeonLevel ?? 0);
        battleNpcRef.current = npc;
        setBattleNpc(npc);
        // regen happens when battle resolves (in handleBattleComplete via incrementDungeonExplore)
        setShowBattle(true);
      } else if (eventRoll < 0.90) {
        // Gather event (10%) — open GatherModal, materials → dungeon bag
        const mat = rollDungeonGatherMaterial(char.dungeonLevel ?? 0);
        gatherXpRef.current = 0;
        gatherXpBonusRef.current = 0;
        setGatherMaterial(mat);
        const matchedTool = char.equippedTools[MATERIAL_TO_TOOL[mat.type as GatherType]];
        let computedAttempts: number;
        if (matchedTool) {
          const base =
            matchedTool.effectMinBonus +
            Math.floor(Math.random() * (matchedTool.effectMaxBonus - matchedTool.effectMinBonus + 1));
          const bonus = Math.random() * 100 < matchedTool.effectChance ? 1 : 0;
          computedAttempts = base + bonus;
        } else {
          computedAttempts = 1 + Math.floor(Math.random() * 3);
        }
        setGatherAttempts(computedAttempts);
        setShowGather(true);
        // regen + level tracked when gather completes (handleDungeonGatherComplete)
      } else {
        // Chest event (10%) — every obtained chest uses the shared
        // 5% collectible/tradable, 95% auto-open rule.
        const { chest, collectible } = rollDungeonChestEvent(char.dungeonLevel ?? 0);
        dungeonRegenAndLevel();
        if (collectible) {
          // Collectible: add to dungeon chest bag, show in BattleDropModal (isDungeon)
          addLogEntry({
            id: `dc-${Date.now()}`, timestamp: Date.now(), type: "gather",
            summary: `[Dungeon] Found collectible 📦 ${chest.rarity} Chest T${chest.tier}`,
            goldGained: 0, xpGained: 0, material: null,
          });
          setBattleDrops([{ type: "chest", chest, collectable: collectible }]);
          setBattleDropNpcName("Dungeon Chest");
          setShowBattleDrops(true);
        } else {
          // Auto-open: immediately open the chest, items go to main bag via existing flow
          addLogEntry({
            id: `dc-${Date.now()}`, timestamp: Date.now(), type: "gather",
            summary: `[Dungeon] Auto-opening 📦 ${chest.rarity} Chest T${chest.tier}`,
            goldGained: 0, xpGained: 0, material: null,
          });
          setAutoOpenChest(chest);
          if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
          cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
        }
      }
      return;
    }

    const baseDuration = Math.floor(2850 + Math.random() * 1500);
    const cooldownReduction = getActiveBuffMultiplier("Exploration");
    const duration = Math.max(
      800,
      Math.floor(baseDuration / cooldownReduction),
    );
    setCooldownDuration(duration);
    setIsInteracting(true);

    const roll = rollEvent(char, gameState.currentMap);
    setScene(roll.sceneType);
    incrementEvents();
    recordQuestEvent("explores", 1, questMapId);

    artTriggerRef.current += 1;
    if (artTriggerRef.current >= artThresholdRef.current) {
      artTriggerRef.current = 0;
      artThresholdRef.current = Math.floor(10 + Math.random() * 11);
      setArtIndex((prev) => prev + 1);
    }

    if (roll.type === "gold_xp") {
      const result = applyGoldXp(roll.goldGained, roll.xpGained);
      const goldBonus = result.goldBonus;
      const xpBonus = result.xpBonus;
      const baseGold = roll.goldGained;
      const baseXp = roll.xpGained;
      if (baseGold > 0 || baseXp > 0) {
        const goldStr =
          baseGold > 0
            ? `+${baseGold}g${goldBonus > 0 ? ` (+${goldBonus} potion)` : ""}`
            : "";
        const xpStr =
          baseXp > 0
            ? ` +${baseXp}xp${xpBonus > 0 ? ` (+${xpBonus} potion)` : ""}`
            : "";
        addLogEntry({
          id: roll.id,
          timestamp: roll.timestamp,
          type: "gold_xp",
          summary: `${goldStr}${xpStr}`,
          goldGained: baseGold,
          xpGained: baseXp,
          goldBonus: result.goldBonus > 0 ? result.goldBonus : undefined,
          xpBonus: result.xpBonus > 0 ? result.xpBonus : undefined,
          material: null,
        });
      }
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
      cooldownTimer.current = setTimeout(
        () => setIsInteracting(false),
        duration,
      );
    } else if (roll.type === "gather" && roll.material) {
      gatherXpRef.current = 0;
      gatherXpBonusRef.current = 0;
      setGatherMaterial(roll.material);
      // Tool determines node count for this event (RubyShard is an ore, so pickaxe applies)
      const matchedTool = char.equippedTools[MATERIAL_TO_TOOL[roll.material.type as GatherType]];
      let computedAttempts: number;
      if (matchedTool) {
        const base =
          matchedTool.effectMinBonus +
          Math.floor(
            Math.random() *
              (matchedTool.effectMaxBonus - matchedTool.effectMinBonus + 1),
          );
        const bonus = Math.random() * 100 < matchedTool.effectChance ? 1 : 0;
        computedAttempts = base + bonus;
      } else {
        computedAttempts = roll.gatherAttempts;
      }
      setGatherAttempts(computedAttempts);
      setShowGather(true);
    } else if (roll.type === "battle" && roll.npc) {
      battleNpcRef.current = roll.npc;
      setBattleNpc(roll.npc);
      setShowBattle(true);
    } else if (roll.type === "item_chest" && roll.chest) {
      // All chest sources use the same 5% collectible/tradable,
      // 95% auto-open rule.
      pendingDropCooldownRef.current = duration;
      if (roll.chest.tradable) {
        setPendingDropChest(roll.chest);
      } else {
        setAutoOpenChest(roll.chest);
      }
    }
  }, [
    isInteracting,
    char,
    applyGoldXp,
    addMaterials,
    addItemToBag,
    addLogEntry,
    incrementEvents,
    setScene,
    getActiveBuffMultiplier,
    applyDungeonXp,
    addDungeonGold,
    addDungeonMaterial,
    buildDungeonNpc,
    incrementDungeonExplore,
    handleDungeonExit, recordQuestEvent, requestPvpExplore, gameState.currentMap,
  ]);

  const handleGatherComplete = useCallback(
    (gathered: Material[]) => {
      setShowGather(false);
      if (gathered.length > 0) {
        addMaterials(gathered);
        recordQuestEvent("materials", gathered.length, questMapId);
        const mat = gathered[0];
        const totalXp = gatherXpRef.current;
        const xpBonus = gatherXpBonusRef.current;
        addLogEntry({
          id: `g-${Date.now()}`,
          timestamp: Date.now(),
          type: "gather",
          summary: `Gathered ${mat.type} ×${gathered.length}`,
          goldGained: 0,
          xpGained: totalXp,
          xpBonus: xpBonus > 0 ? xpBonus : undefined,
          material: mat,
        });
      }
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
      cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
    },
    [addMaterials, addLogEntry, recordQuestEvent, questMapId],
  );

  const handleDungeonGatherComplete = useCallback(
    (gathered: Material[]) => {
      setShowGather(false);
      if (gathered.length > 0) {
        // Route each gathered material to the dungeon bag
        for (const mat of gathered) {
          addDungeonMaterial(mat, 1);
        }
        recordQuestEvent("materials", gathered.length, questMapId);
        const mat = gathered[0];
        const totalXp = gatherXpRef.current;
        addLogEntry({
          id: `dg-${Date.now()}`,
          timestamp: Date.now(),
          type: "gather",
          summary: `[Dungeon] Gathered ${mat.type} ×${gathered.length}${totalXp > 0 ? ` +${totalXp}xp` : ""}`,
          goldGained: 0,
          xpGained: totalXp,
          material: mat,
        });
      }
      // Tick regen + dungeon level
      const { leveledUp, newLevel } = incrementDungeonExplore();
      if (leveledUp) {
        addLogEntry({
          id: `dl-${Date.now()}`, timestamp: Date.now(), type: "gold_xp",
          summary: `[Dungeon] Reached Level ${newLevel}!`,
          goldGained: 0, xpGained: 0, material: null,
        });
      }
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
      cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
    },
    [addDungeonMaterial, addLogEntry, incrementDungeonExplore, recordQuestEvent, questMapId],
  );

  const handleBattleComplete = useCallback(
    (victory: boolean, goldReward: number, xpReward: number, remainingHp: number) => {
      setShowBattle(false);

      // ── Dungeon battle ─────────────────────────────────────────────────────
      if (char.inDungeon) {
        if (!victory) {
          // Player died (fled counts as defeat in dungeon)
          handleDungeonExit(true);
          return;
        }
        incrementEnemiesDefeated();
        const npc = battleNpcRef.current;
        if (npc) {
          // Set HP FIRST so stateRef immediately reflects the post-battle value.
          // Gold and XP updates that follow will chain from this correct base via
          // React's functional-update batching, so they preserve dungeonCurrentHp.
          const { leveledUp: dungeonLeveledUp, newLevel: dungeonNewLevel } = setDungeonHpAndRegen(remainingHp);
          recordNpcVictory(npc, Math.max(char.dungeonLevel ?? 0, dungeonNewLevel));
           recordQuestEvent("monsters", 1, questMapId);
          const goldMult = getActiveBuffMultiplier("Gold");
          const rawGold = npc.goldReward;
          const boostedGold = goldMult > 1 ? Math.floor(rawGold * goldMult) : rawGold;
          const dungeonGoldBonus = boostedGold - rawGold;
          addDungeonGold(boostedGold);
          const { xpBonus: dungeonXpBonus } = applyDungeonXp(npc.xpReward);
          // Roll drop — rollDungeonNpcDrop always returns either material or chest (never null)
          const drop = rollDungeonNpcDrop(npc, char.dungeonLevel ?? 0);
          const dungeonDrops: BattleDrop[] = [];
          if (drop.type === "material") {
            dungeonDrops.push({ type: "material", material: drop.material, count: drop.count });
          } else if (drop.type === "chest") {
            dungeonDrops.push({ type: "chest", chest: drop.chest, collectable: drop.collectible });
          } else if (drop.type === "tool") {
            dungeonDrops.push({ type: "tool", tool: drop.tool });
          }
          let dropSuffix = "";
           if (dungeonDrops[0]?.type === "material") dropSuffix = ` · ${dungeonDrops[0].material.rarity} ${dungeonDrops[0].material.type}`;
           else if (dungeonDrops[0]?.type === "chest") dropSuffix = ` · 📦 ${dungeonDrops[0].chest.rarity} Chest`;
           else if (dungeonDrops[0]?.type === "tool") dropSuffix = ` · 🛠 ${formatToolName(dungeonDrops[0].tool)}`;
          addLogEntry({
            id: `db-${Date.now()}`, timestamp: Date.now(), type: "battle",
            summary: `[Dungeon] Defeated ${npc.name} +${boostedGold}g${dungeonGoldBonus > 0 ? ` (+${dungeonGoldBonus} potion)` : ""} +${npc.xpReward}xp${dungeonXpBonus > 0 ? ` (+${dungeonXpBonus} potion)` : ""}${dropSuffix}`,
            goldGained: boostedGold, xpGained: npc.xpReward,
            goldBonus: dungeonGoldBonus > 0 ? dungeonGoldBonus : undefined,
            xpBonus: dungeonXpBonus > 0 ? dungeonXpBonus : undefined,
            npcRarity: npc.rarity, npcVersion: npc.version, victory: true,
            material: null,
          });
          pushToast(`⚔ ${npc.name} +${boostedGold}g +${npc.xpReward}xp`, true);
          if (dungeonLeveledUp) {
            addLogEntry({
              id: `dlvl-${Date.now()}`, timestamp: Date.now(), type: "system",
              summary: `[Dungeon] ⬆ Reached Dungeon Level ${dungeonNewLevel}!`,
              goldGained: 0, xpGained: 0, npcRarity: "Common", npcVersion: 1, victory: true, material: null,
            });
          }
          if (dungeonDrops.length > 0) {
            setBattleDrops(dungeonDrops);
            setBattleDropNpcName(npc.name);
            setShowBattleDrops(true);
          } else {
            if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
            cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
          }
        } else {
          if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
          cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
        }
        return;
      }

      if (victory) incrementEnemiesDefeated();
      let battleResult = null as null | ReturnType<typeof applyGoldXp>;
      if (victory && (goldReward > 0 || xpReward > 0)) {
        battleResult = applyGoldXp(goldReward, xpReward);
      }
      const npc = battleNpcRef.current;
      if (npc) {
        if (victory) {
          recordNpcVictory(npc);
          recordQuestEvent("monsters", 1, questMapId);
        }
        let drops: BattleDrop[] = [];
        let droppedMat: Material | null = null;
        let dropCount = 0;
        let droppedItem = undefined as
          | typeof undefined
          | NonNullable<LogEntry["itemDrop"]>;
        let droppedChest = undefined as
          | typeof undefined
          | NonNullable<LogEntry["chest"]>;
        let droppedPotion = undefined as
          | typeof undefined
          | NonNullable<LogEntry["potionDrop"]>;

        if (victory) {
          const drop: NpcDropResult = rollNpcDrop(npc);
          if (drop?.type === "material") {
            droppedMat = drop.material;
            dropCount = drop.count;
            drops.push({
              type: "material",
              material: drop.material,
              count: drop.count,
            });
          } else if (drop?.type === "item") {
            droppedItem = drop.item;
            drops.push({ type: "item", item: drop.item });
          } else if (drop?.type === "potion") {
            droppedPotion = drop.potion;
            drops.push({ type: "potion", potion: drop.potion });
          } else if (drop?.type === "chest") {
            droppedChest = drop.chest;
            drops.push({ type: "chest", chest: drop.chest, collectable: drop.collectable });
          } else if (drop?.type === "tool") {
            drops.push({ type: "tool", tool: drop.tool });
          }
        }

        let dropSuffix = "";
        if (droppedMat)
          dropSuffix = ` \u00b7 ${droppedMat.type}${dropCount > 1 ? ` \u00d7${dropCount}` : ""}`;
        else if (droppedItem) dropSuffix = ` \u00b7 ${droppedItem.name}`;
        else if (droppedPotion)
          dropSuffix = ` \u00b7 ${droppedPotion.type} Potion`;
        else if (droppedChest)
          dropSuffix = ` \u00b7 \ud83d\udce6 ${droppedChest.rarity} Chest`;

        const goldBonus = battleResult ? battleResult.goldBonus : 0;
        const xpBonus = battleResult ? battleResult.xpBonus : 0;
        const goldStr =
          goldReward > 0
            ? `+${goldReward}g${goldBonus > 0 ? ` (+${goldBonus} potion)` : ""}`
            : "";
        const xpStr =
          xpReward > 0
            ? ` +${xpReward}xp${xpBonus > 0 ? ` (+${xpBonus} potion)` : ""}`
            : "";

        addLogEntry({
          id: `b-${Date.now()}`,
          timestamp: Date.now(),
          type: "battle",
          summary: victory
            ? `Defeated ${npc.name} (T${npc.version}) ${goldStr}${xpStr}${dropSuffix}`
            : `Fled from ${npc.name}`,
          goldGained: goldReward,
          xpGained: xpReward,
          goldBonus: goldBonus > 0 ? goldBonus : undefined,
          xpBonus: xpBonus > 0 ? xpBonus : undefined,
          material: droppedMat,
          dropCount: dropCount > 0 ? dropCount : undefined,
          npcRarity: npc.rarity,
          npcVersion: npc.version,
          victory,
          itemDrop: droppedItem,
          potionDrop: droppedPotion,
          chest: droppedChest,
        });

        if (victory) pushToast(`⚔ ${npc.name} defeated! ${goldStr}${xpStr}`, true);
        if (drops.length > 0 && victory) {
          setBattleDrops(drops);
          setBattleDropNpcName(npc.name);
          setShowBattleDrops(true);
        } else {
          cooldownTimer.current = setTimeout(
            () => setIsInteracting(false),
            500,
          );
        }
      } else {
        cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
      }
    },
     [applyGoldXp, addLogEntry, char, handleDungeonExit, incrementEnemiesDefeated, recordNpcVictory, recordQuestEvent, questMapId, setDungeonHpAndRegen, addDungeonGold, applyDungeonXp, addDungeonMaterial, addDungeonChest, addDungeonPotion, rollDungeonNpcDrop, pushToast, getActiveBuffMultiplier],
  );

  const handleCollectBattleDrops = useCallback(
    (handledIndices: Set<number> = new Set()) => {
      battleDrops.forEach((drop, idx) => {
        if (handledIndices.has(idx)) return;
        if (char.inDungeon) {
          // Dungeon chests only enter the dungeon bag when collectible.
          if (drop.type === "material") {
            addDungeonMaterial(drop.material, drop.count);
          } else if (drop.type === "chest") {
            if (drop.collectable) {
              addDungeonChest(drop.chest);
            } else {
              autoStartChestId.current = drop.chest.id;
              setAutoOpenChest(drop.chest);
              pendingDropCooldownRef.current = 400;
            }
          } else if (drop.type === "tool") {
            addDungeonTool(drop.tool);
          }
          // items/potions/tools don't appear in dungeon drops but handled gracefully
        } else {
          if (drop.type === "material") {
            const mats = Array.from({ length: drop.count }, () => ({
              ...drop.material,
            }));
            addMaterials(mats);
          } else if (drop.type === "item") {
            addItemToBag(drop.item);
          } else if (drop.type === "potion") {
            addPotionToBag(drop.potion);
          } else if (drop.type === "chest") {
            if (drop.collectable) {
              addChestToBag(drop.chest);
            } else {
              autoStartChestId.current = drop.chest.id;
              setAutoOpenChest(drop.chest);
              pendingDropCooldownRef.current = 400;
            }
          } else if (drop.type === "tool") {
            if (char.inDungeon) addDungeonTool(drop.tool);
            else addToolToBag(drop.tool);
          }
        }
      });
      setShowBattleDrops(false);
      setBattleDrops([]);
      if (!battleDrops.some((d) => d.type === "chest" && !d.collectable) || char.inDungeon) {
        cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
      }
    },
    [char.inDungeon, battleDrops, addMaterials, addItemToBag, addPotionToBag, addToolToBag, addChestToBag, addDungeonMaterial, addDungeonChest, addDungeonTool],
  );

  const handleCloseBattleDrops = useCallback(() => {
    setShowBattleDrops(false);
    setBattleDrops([]);
    cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
  }, []);

  // ── List item from inventory → AH ─────────────────────────────────────────
  const handleListOnAh = useCallback((entry: MaterialEntry) => {
    setShowStats(false);
    setPreSelectForAh(entry);
    setPreSelectItemForAh(null);
    setShowAuction(true);
  }, []);

  const handleListItemOnAh = useCallback((item: GameItem) => {
    setShowStats(false);
    setPreSelectForAh(null);
    setPreSelectItemForAh(item);
    setShowAuction(true);
  }, []);

  const handleAhClose = useCallback(() => {
    setShowAuction(false);
    setPreSelectForAh(null);
    setPreSelectItemForAh(null);
    setPreSelectChestForAh(null);
    setPreSelectPotionForAh(null);
    setPreSelectToolForAh(null);
  }, []);

  const handleListChestOnAh = useCallback((chest: ItemChest) => {
    setShowStats(false);
    setPreSelectChestForAh(chest);
    setShowAuction(true);
  }, []);

  const handleListPotionOnAh = useCallback((potion: any) => {
    setShowStats(false);
    setPreSelectPotionForAh(potion);
    setShowAuction(true);
  }, []);

  const handleListToolOnAh = useCallback((tool: GatheringTool) => {
    setShowStats(false);
    setPreSelectToolForAh(tool);
    setShowAuction(true);
  }, []);

  const handleListBattleDropOnAh = useCallback((drop: BattleDrop) => {
    if (drop.type === "material") {
      const key = `${drop.material.type}-${drop.material.rarity}-${drop.material.version}`;
      setPreSelectForAh({ material: drop.material, count: drop.count, key });
    } else if (drop.type === "item") {
      setPreSelectItemForAh(drop.item);
    } else if (drop.type === "potion") {
      setPreSelectPotionForAh(drop.potion);
    } else if (drop.type === "tool") {
      setPreSelectToolForAh(drop.tool);
    } else if (drop.type === "chest") {
      setPreSelectChestForAh(drop.chest);
    }
    setShowAuction(true);
  }, []);

  const handleBattleDropListItemOnAh = useCallback((item: GameItem) => {
    setPreSelectItemForAh(item);
    setShowAuction(true);
  }, []);

  const handleBattleDropListPotionOnAh = useCallback((potion: Potion) => {
    setPreSelectPotionForAh(potion);
    setShowAuction(true);
  }, []);

  const handleBattleDropListToolOnAh = useCallback((tool: GatheringTool) => {
    setPreSelectToolForAh(tool);
    setShowAuction(true);
  }, []);

  const handleQuickSellBattleDropMaterial = useCallback(
    (qty: number, order: BuyOrder, material: Material) => {
      if (qty <= 0) return;
      fillBuyOrder(order.id, qty, material.version);
    },
    [fillBuyOrder]
  );

  const handleChestDropCollect = useCallback(
    (chest: ItemChest) => {
      addChestToBag(chest);
      setPendingDropChest(null);
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
      cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
    },
    [addChestToBag],
  );

  // ── Inactivity auto-logout (5 minutes) ────────────────────────────────────────
  // Any press anywhere on the screen resets the 5-minute timer.  If the
  // player walks away from the device, the timer expires and they are logged
  // out automatically (game state is already saved by the per-action save).
  const inactivityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const INACTIVITY_MS = 5 * 60 * 1000;
  useEffect(() => {
    if (!isAuthenticated) return;
    function reset() {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      inactivityTimer.current = setTimeout(() => {
        logout();
        setShowAuth(true);
      }, INACTIVITY_MS);
    }
    reset();
    return () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    };
  }, [isAuthenticated, logout]);

  const handleClosePvpOutcome = useCallback(() => {
    const defeatResult = pvpBattleResult?.outcome === "defeat" ? pvpBattleResult : pvpPostMortem;
    if (defeatResult) {
      loadState({
        ...gameState,
        character: { ...gameState.character, pendingPvpMortem: null },
      });
      setPvpPostMortem(null);
    }
    clearPvpBattle();
  }, [clearPvpBattle, gameState, loadState, pvpBattleResult, pvpPostMortem]);

  return (
    <Pressable
      style={styles.root}
      onPress={() => {
        if (inactivityTimer.current) {
          clearTimeout(inactivityTimer.current);
        }
        inactivityTimer.current = setTimeout(() => {
          logout();
          setShowAuth(true);
        }, INACTIVITY_MS);
      }}
    >
      <MapBackdrop variant="screen" artIndex={artIndex} />
      {/* ── Character header card ─────────────────────────────────────────── */}
      <LinearGradient
        colors={
          char.inDungeon
            ? (["rgba(45,0,65,0.98)", "rgba(15,0,35,0.99)"] as [string, string])
            : (["rgba(31,24,19,0.82)", "rgba(10,8,7,0.55)"] as [string, string])
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[
          styles.characterCard,
          { paddingTop: topPad },
          char.inDungeon && styles.characterCardDungeon,
        ]}
      >
        <View style={styles.charRow}>
          {/* Avatar circle — tap to open profile */}
          <Pressable
            style={styles.avatarWrap}
            onPress={() => {
              setShowProfile(true);
            }}
            hitSlop={6}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarInitial}>
                {authUsername ? authUsername[0].toUpperCase() : "?"}
              </Text>
            </View>
            <View style={styles.levelBadge}>
              <Text style={styles.levelBadgeText}>LV{char.level}</Text>
            </View>
            {char.pendingStatPoints > 0 && (
              <View style={styles.statBubble}>
                <Text style={styles.statBubbleText}>
                  {char.pendingStatPoints > 9 ? "9+" : char.pendingStatPoints}
                </Text>
              </View>
            )}
          </Pressable>

          {/* Name + scene + XP bar */}
          <View style={styles.charMeta}>
            <Text style={styles.charName} numberOfLines={1}>
              {authUsername ?? "Traveler"}
            </Text>
            <Text style={styles.charScene} numberOfLines={1}>
              {MAPS[gameState.currentMap].name}
            </Text>
            <View style={styles.xpRow}>
              <GemBar
                progress={Math.min(1, char.xp / char.xpToNext)}
                gem="amethyst"
                height={7}
                framed={false}
                style={styles.xpBar}
              />
              <Text style={styles.xpText}>
                {char.xp}/{char.xpToNext} XP
              </Text>
            </View>
          </View>

          {/* Gold + activity badge + the single notification entry point */}
          <View style={styles.charRight}>
            <View style={styles.goldRow}>
              <Pressable
                style={styles.notifBtn}
                onPress={() => setShowCodex(true)}
                hitSlop={4}
                accessibilityLabel="Open codex"
              >
                <Feather name="book-open" size={16} color={Colors.game.goldLight} />
              </Pressable>
              <Pressable
                style={styles.notifBtn}
                onPress={() => setShowNotifications(true)}
                hitSlop={4}
              >
                <Feather
                  name="bell"
                  size={16}
                  color={
                    unreadCount > 0 ? Colors.game.gold : Colors.game.goldLight
                  }
                />
                {unreadCount > 0 && (
                  <View style={styles.notifBadge}>
                    <Text style={styles.notifBadgeText}>{unreadCount}</Text>
                  </View>
                )}
              </Pressable>
              <Text style={styles.goldIcon}>🪙</Text>
              <Text style={styles.goldValue}>{char.gold.toLocaleString()}</Text>
            </View>
            <Pressable
              style={styles.rubyRow}
              onPress={() => setShowRubyShop(true)}
              hitSlop={6}
            >
              <Text style={[styles.rubyIcon, { color: "#8B0000" }]}>◆</Text>
              <Text style={styles.rubyValue}>
                {char.rubies.toLocaleString()}
              </Text>
              <Text style={styles.rubyPlus}>+</Text>
            </Pressable>
            {(() => {
              const act =
                SCENE_ACTIVITY_MAP[gameState.currentScene] ??
                SCENE_ACTIVITY_MAP.default;
              return (
                <View
                  style={[
                    styles.activityBadge,
                    {
                      backgroundColor: act.color + "22",
                      borderColor: act.color + "88",
                    },
                  ]}
                >
                  <Text style={[styles.activityText, { color: act.color }]}>
                    {act.label}
                  </Text>
                </View>
              );
            })()}
          </View>
        </View>
        {/* Energy bar + countdown */}
        <View style={styles.energyBarRow}>
          <Ionicons name="flash" size={13} color={Colors.game.blueLight} />
          <GemBar
            progress={Math.min(
              1,
              char.craftingEnergy /
                (CRAFTING_MAX_ENERGY + char.energyLimitExtender),
            )}
            gem="sapphire"
            height={6}
            framed={false}
            style={styles.energyBar}
          />
          <Text style={styles.energyText}>
            {char.craftingEnergy}/
            {CRAFTING_MAX_ENERGY + char.energyLimitExtender}
          </Text>
          {char.craftingEnergy <
            CRAFTING_MAX_ENERGY + char.energyLimitExtender && (
            <Text style={styles.energyTimer}>
              {(() => {
                const now = Date.now();
                const ms = Math.max(
                  0,
                  char.energyLastRegen + CRAFTING_ENERGY_REGEN_MS - now,
                );
                const s = Math.ceil(ms / 1000);
                const m = Math.floor(s / 60);
                const ss = String(s % 60).padStart(2, "0");
                return `+1 in ${m}:${ss}`;
              })()}
            </Text>
          )}
        </View>
        <View style={styles.energyBarRow}>
          <Feather name="award" size={12} color={Colors.game.gold} />
          <GemBar progress={Number(questState?.points ?? 0) / Math.max(1, Number(questState?.pointCap ?? 1))} gem="gold" height={6} style={styles.energyBar} />
          <Text style={styles.energyText}>{Number(questState?.points ?? 0)}/{Number(questState?.pointCap ?? 0)}</Text>
        </View>
      </LinearGradient>

      {/* ── Active potion buff pills ──────────────────────────────────────── */}
      <ActiveBuffPills buffs={char.activeBuffs} />

      {/* ── AH toasts ────────────────────────────────────────────────────── */}
      {ahToasts.length > 0 && (
        <View style={styles.toastsWrap}>
          {ahToasts.map((t) => (
            <AhToast key={t.id} toast={t} />
          ))}
        </View>
      )}

      {/* ── Floating gold/xp toasts ─────────────────────────────────────── */}
      <FloatingGoldXpToasts logs={gameState.eventLog} />

      {/* ── Scrollable event log ─────────────────────────────────────────── */}
      <ScrollView
        style={styles.scrollBody}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logWrap}>
          <EventLogStack logs={gameState.eventLog} />
        </View>
      </ScrollView>

      {/* ── Dungeon HUD (visible when in dungeon) ────────────────────────── */}
      {char.inDungeon && (
        <DungeonHUD
          currentHp={char.dungeonCurrentHp ?? 0}
          maxHp={getDungeonMaxHp(char)}
          dungeonLevel={char.dungeonLevel ?? 0}
          dungeonGold={char.dungeonGold ?? 0}
          exploreCount={char.dungeonExploreCount ?? 0}
          lootCount={
            (char.dungeonMaterials ?? []).reduce((s, e) => s + e.count, 0) +
            (char.dungeonItemBag ?? []).length +
            (char.dungeonChestBag ?? []).length +
            (char.dungeonPotionBag ?? []).length
          }
          onBagPress={() => setShowDungeonBag(true)}
          ominousActive={pvpStatus.active || pvpStatus.battleActive}
          ominousWaiting={pvpStatus.waiting}
          ominousFailedMatches={pvpStatus.failedMatchCount}
        />
      )}

      {/* ── Fixed scene art + explore + potion picker ─────────────────────── */}
      <View style={styles.bottomFixed}>
        <View style={styles.sceneWrapFixed}>
          <SceneView
            scene={char.inDungeon ? "dungeon" : gameState.currentScene}
            artIndex={artIndex}
            mapId={gameState.currentMap}
            isDungeon={char.inDungeon}
            dungeonLevel={char.dungeonLevel ?? 0}
          />
        </View>
        <View
          style={[
            styles.exploreRow,
            { flexDirection: "row", alignItems: "center", gap: 10 },
          ]}
        >
          <View style={{ position: "relative", width: 52, height: 52 }}>
            <QuickPotionPicker
              potionBag={char.potionBag}
              onUse={(potion) => {
                consumePotion(potion);
                pushToast(`Used ${formatPotionName(potion)}`, false);
              }}
            />
          </View>
          <View
            style={[styles.exploreBtnWrap, { width: "80%" }]}
            onLayout={(e) => setExploreBtnW(e.nativeEvent.layout.width)}
          >
            <Pressable
              style={({ pressed }) => [
                styles.exploreBtn,
                pressed && styles.exploreBtnPressed,
                isInteracting && styles.exploreBtnDisabled,
              ]}
              onPress={handleScenePress}
              onPressIn={() => setExplorePressed(true)}
              onPressOut={() => setExplorePressed(false)}
              disabled={isInteracting}
              testID="scene-press-button"
            >
              <Image
                source={require("@/assets/ui/banner.png")}
                style={[
                  styles.exploreBtnBanner,
                  {
                    width: Math.min(exploreBtnW, 340) * 0.69615,
                    height: Math.min(exploreBtnW, 340) * 0.69615 * (511 / 1347),
                    left: (exploreBtnW - Math.min(exploreBtnW, 340) * 0.69615) / 2,
                    marginTop: -(Math.min(exploreBtnW, 340) * 0.69615 * (511 / 1347)) / 2,
                  },
                ]}
                resizeMode="contain"
              />
              <View style={styles.exploreBtnGrad}>
                <Text style={styles.exploreBtnLabel}>
                  {isInteracting ? "EXPLORING..." : "EXPLORE"}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>
      </View>

      {/* ── Timer bar ────────────────────────────────────────────────────── */}
      <TimerBar
        isActive={isInteracting}
        duration={cooldownDuration}
        color={
          getActiveBuffMultiplier("Exploration") > 1
            ? Colors.game.blueLight
            : undefined
        }
      />


      {/* ── Bottom tab bar ───────────────────────────────────────────────── */}
      <BottomTabBar
        onPressAH={() => setShowAuction(true)}
        onPressInventory={() => {
          setStatsDefaultTab("inventory");
          setShowStats(true);
        }}
        onPressQuests={() => setShowQuests(true)}
        onPressChat={() => setShowChat(true)}
        onPressCraft={() => setShowCrafting(true)}
        onPressMaps={char.inDungeon ? () => {} : () => setShowMapPicker(true)}
        bottomPad={bottomPad}
      />

      {/* Modals */}
      <QuestModal
        visible={showQuests}
        state={questState}
        loading={questLoading}
        error={questError}
        claimed={questClaimed}
        onClose={() => setShowQuests(false)}
        onRefreshQuest={refreshQuest}
        onAddQuest={addQuest}
        onClaim={claimQuest}
        onClearError={clearQuestError}
        onClearClaimed={clearQuestClaimed}
      />
      <CraftingModal
        visible={showCrafting}
        onClose={() => setShowCrafting(false)}
      />
      <AuctionHouseModal
        visible={showAuction}
        onClose={handleAhClose}
        preSelectedEntry={preSelectForAh}
        preSelectedItem={preSelectItemForAh}
        preSelectedChest={preSelectChestForAh}
        preSelectedPotion={preSelectPotionForAh}
        preSelectedTool={preSelectToolForAh}
        onShopBuy={(tool) => {
          applyGoldXp(-SHOP_PRICES[tool.rarity as keyof typeof SHOP_PRICES], 0);
          addToolToBag(tool);
        }}
      />
      <ChestDropModal
        chest={pendingDropChest}
        onCollect={handleChestDropCollect}
        onClose={() => {
          setPendingDropChest(null);
          if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
          cooldownTimer.current = setTimeout(
            () => setIsInteracting(false),
            500,
          );
        }}
        onOpenChest={(chest) => {
          setPendingDropChest(null);
          setAutoOpenChest(chest);
        }}
      />
      <LoginRewardSummaryModal
        claim={loginRewardClaimed}
        onClose={clearLoginRewardClaimed}
        onOpenChest={(chest) => {
          clearLoginRewardClaimed();
          setAutoOpenChestFromBag(true);
          setAutoOpenChest(chest);
        }}
      />
      {autoOpenChest && (
        <ChestOpenModal
          key={autoOpenChest.id}
          autoStart={autoStartChestId.current === autoOpenChest.id}
          chest={autoOpenChest}
          playerLevel={char.level}
          onClose={autoOpenChestFromBag ? () => {
            setAutoOpenChest(null);
            setAutoOpenChestFromBag(false);
          } : undefined}
          onSellRevealedOnAh={char.inDungeon ? undefined : (drop) => {
            if (autoOpenChestFromBag) removeChestFromBag(autoOpenChest!.id);
            setAutoOpenChest(null);
            setAutoOpenChestFromBag(false);
            if ("slot" in drop) {
              handleListItemOnAh(drop as GameItem);
            } else {
              handleListPotionOnAh(drop as any);
            }
            if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
            cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
          }}
          onClaim={(drop: FullChestDrop) => {
            const isTool = "passiveChance" in drop;
            const isItem = !isTool && "slot" in drop;
            const chest = autoOpenChest!;
            let dropName = "";
            if (isTool) {
              if (char.inDungeon) addDungeonTool(drop as GatheringTool);
              else addToolToBag(drop as GatheringTool);
              dropName = formatToolName(drop as GatheringTool);
            } else if (isItem) {
              if (char.inDungeon) addDungeonItem(drop as GameItem);
              else addItemToBag(drop as GameItem);
              dropName = formatItemName(drop as GameItem);
            } else {
              if (char.inDungeon) addDungeonPotion(drop as any);
              else addPotionToBag(drop as any);
              dropName = formatPotionName(drop as any);
            }
            if (autoOpenChestFromBag) removeChestFromBag(chest.id);
            pushToast(`Chest opened! Got ${dropName}`, false);
            addLogEntry({
              id: `c-${Date.now()}`, timestamp: Date.now(), type: "item_chest",
              summary: `${char.inDungeon ? "[Dungeon] " : ""}Found ${chest.rarity} Chest and got ${dropName}`,
              goldGained: 0, xpGained: 0, material: null, chest,
              itemDrop: isItem ? (drop as GameItem) : undefined,
              potionDrop: !isTool && !isItem ? (drop as any) : undefined,
            });
            setAutoOpenChest(null);
            setAutoOpenChestFromBag(false);
            if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
            cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
          }}
          onEquipItem={char.inDungeon ? undefined : (item) => {
            if (autoOpenChestFromBag) removeChestFromBag(autoOpenChest!.id);
            addItemToBag(item);
            equipItem(item);
            removeItemFromBag(item.id);
            pushToast(`Equipped ${formatItemName(item)}`, false);
            addLogEntry({
              id: `c-${Date.now()}`, timestamp: Date.now(), type: "item_chest",
              summary: `You opened ${formatChestName(autoOpenChest!)} and equipped ${formatItemName(item)}`,
              goldGained: 0, xpGained: 0, material: null, itemDrop: item, chest: autoOpenChest,
            });
            setAutoOpenChest(null);
            setAutoOpenChestFromBag(false);
            if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
            cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
          }}
          onSalvageItem={char.inDungeon ? undefined : (item) => {
            if (autoOpenChestFromBag) removeChestFromBag(autoOpenChest!.id);
            const result = salvageItem(item.id, item);
            if (result) recordQuestEvent("salvaging", 1);
            const matsDesc = result && result.totalCount > 0
              ? result.materials.map((m) => `${m.count} ${m.rarity} ${m.type}`).join(", ")
              : "nothing";
            const salvageXp = SALVAGE_XP_REWARDS[item.rarity as keyof typeof SALVAGE_XP_REWARDS] ?? 5;
            setSingleResult({
              open: true, action: "salvage", count: 1, totalGold: 0,
              items: [{ name: formatItemName(item), rarity: item.rarity, slot: item.slot, mats: matsDesc }],
              allMats: result ? result.materials : [], totalXp: salvageXp,
            });
            addLogEntry({
              id: `c-${Date.now()}`, timestamp: Date.now(), type: "item_chest",
              summary: `You opened ${formatChestName(autoOpenChest!)} and salvaged ${formatItemName(item)}`,
              goldGained: 0, xpGained: 0, material: null, chest: autoOpenChest,
            });
            setAutoOpenChest(null);
            setAutoOpenChestFromBag(false);
            if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
            cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
            return result;
          }}
          onSellItemToNpc={char.inDungeon ? undefined : (item) => {
            if (autoOpenChestFromBag) removeChestFromBag(autoOpenChest!.id);
            const gold = sellItemToNpc(item.id, item) ?? 0;
            setSingleResult({
              open: true, action: "sell", count: 1, totalGold: gold,
              items: [{ name: formatItemName(item), rarity: item.rarity, slot: item.slot, gold }],
            });
            addLogEntry({
              id: `c-${Date.now()}`, timestamp: Date.now(), type: "item_chest",
              summary: `You opened ${formatChestName(autoOpenChest!)} and sold ${formatItemName(item)} to NPC`,
              goldGained: 0, xpGained: 0, material: null, chest: autoOpenChest,
            });
            setAutoOpenChest(null);
            setAutoOpenChestFromBag(false);
            if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
            cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
          }}
          onConsumePotion={(potion) => {
            if (autoOpenChestFromBag) removeChestFromBag(autoOpenChest!.id);
            if (char.inDungeon) addDungeonPotion(potion as any);
            else addPotionToBag(potion as any);
            consumePotion(potion as any);
            pushToast(`Consumed ${formatPotionName(potion as any)}`, false);
            addLogEntry({
              id: `c-${Date.now()}`, timestamp: Date.now(), type: "item_chest",
              summary: `You opened ${formatChestName(autoOpenChest!)} and consumed ${formatPotionName(potion as any)}`,
              goldGained: 0, xpGained: 0, material: null, chest: autoOpenChest,
            });
            setAutoOpenChest(null);
            setAutoOpenChestFromBag(false);
            if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
            cooldownTimer.current = setTimeout(() => setIsInteracting(false), 500);
          }}
        />
      )}
      {singleResult && (
        <BatchResultModal
          result={singleResult}
          onClose={() => setSingleResult(null)}
        />
      )}
      <AuthModal
        visible={showAuth || !isAuthenticated}
        onClose={() => setShowAuth(false)}
      />
      <NotificationsModal
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
        onOpenTrade={() => setShowTradeModal(true)}
      />
      <TradeSummaryModal
        summary={completedTradeSummary}
        onClose={clearCompletedTradeSummary}
      />
      <ProfileModal
        visible={showProfile}
        onClose={() => setShowProfile(false)}
        onRequireLogin={() => {
          setShowProfile(false);
          setShowAuth(true);
        }}
      />
      <CodexModal
        visible={showCodex}
        onClose={() => setShowCodex(false)}
      />
      <RubyShopModal
        visible={showRubyShop}
        onClose={() => setShowRubyShop(false)}
        username={authUsername}
        onRequireLogin={() => {
          setShowRubyShop(false);
          setShowAuth(true);
        }}
        rubies={char.rubies}
        currentEnergy={char.craftingEnergy}
        maxEnergy={CRAFTING_MAX_ENERGY + char.energyLimitExtender}
        energyLimitExtender={char.energyLimitExtender}
        onBuyMaxEnergy={purchaseEnergyLimitExtender}
        questState={questState}
        onUpgradeQuest={upgradeQuest}
      />
      {/* Map picker modal */}
      {showMapPicker && (
        <View
          style={{
            position: "absolute",
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: "rgba(5,4,3,0.85)",
            justifyContent: "center", alignItems: "center",
            zIndex: 100, padding: 20,
          }}
        >
          <View style={{
            width: "100%", maxWidth: 360, backgroundColor: Colors.game.surface,
            borderRadius: 16, borderWidth: 1, borderColor: Colors.game.gold + "44",
            padding: 16, gap: 8,
          }}>
            <Text style={{
              fontSize: 18, fontFamily: "Cinzel_700Bold", color: Colors.game.gold,
              textAlign: "center", marginBottom: 4,
            }}>
              Choose Region
            </Text>
            {Object.values(MAPS).map((map) => {
              const locked = map.cost > 0 && gameState.currentMap !== map.id;
              const current = gameState.currentMap === map.id;
              return (
                <Pressable
                  key={map.id}
                  onPress={() => {
                    setSelectedMap(map);
                  }}
                  style={({ pressed }) => ({
                    flexDirection: "row", alignItems: "center", gap: 10,
                    padding: 10, borderRadius: 10,
                    backgroundColor: current ? Colors.game.gold + "22" : pressed ? Colors.game.gold + "11" : "transparent",
                    borderWidth: current ? 1 : 0, borderColor: Colors.game.gold + "66",
                  })}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{
                      fontSize: 13, fontFamily: "Cinzel_700Bold",
                      color: current ? Colors.game.gold : Colors.game.text,
                    }}>
                      {map.name}
                    </Text>
                    <Text style={{
                      fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.game.textMuted,
                    }}>
                      {map.theme} {locked ? `\u00b7 ${map.cost.toLocaleString()}g` : ""}
                    </Text>
                  </View>
                  {current && (
                    <Pressable
                      onPress={() => setShowMapPicker(false)}
                      hitSlop={8}
                      style={({ pressed }) => ({
                        width: 26, height: 26, borderRadius: 13,
                        alignItems: "center", justifyContent: "center",
                        backgroundColor: pressed ? Colors.game.gold + "44" : Colors.game.gold + "22",
                        borderWidth: 1, borderColor: Colors.game.gold + "88",
                      })}
                    >
                      <Feather name="x" size={14} color={Colors.game.gold} />
                    </Pressable>
                  )}
                  {locked && char.gold < map.cost && (
                    <Feather name="lock" size={14} color={Colors.game.textMuted} />
                  )}
                </Pressable>
              );
            })}
            {/* ── Dungeon entry row ─────────────────────────────────────── */}
            <View style={{ height: 1, backgroundColor: "#6D28D9" + "33", marginVertical: 4 }} />
            <Pressable
              onPress={() => {
                setShowMapPicker(false);
                setShowDungeonEntry(true);
              }}
              style={({ pressed }) => ({
                flexDirection: "row", alignItems: "center", gap: 10,
                padding: 10, borderRadius: 10,
                backgroundColor: pressed ? "#3B0764" : "#1E0A3C",
                borderWidth: 1, borderColor: "#6D28D9" + "55",
              })}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontFamily: "Cinzel_700Bold", color: "#A78BFA" }}>
                  ⚔ Infinite Dungeon
                </Text>
                <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: "#7C3AED" + "CC", marginTop: 1 }}>
                  {char.level < 200
                    ? `Level 200 required (you are ${char.level})`
                    : char.gold >= DUNGEON_ENTRY_COST
                      ? "50,000 🪙 entry fee"
                      : `Need ${(DUNGEON_ENTRY_COST - char.gold).toLocaleString()} more gold`}
                </Text>
              </View>
              <Feather name="chevron-right" size={14} color="#7C3AED" />
            </Pressable>

            <Pressable
              onPress={() => setShowMapPicker(false)}
              style={{ marginTop: 4, padding: 10, alignItems: "center" }}
            >
              <Text style={{ fontSize: 12, color: Colors.game.textMuted, fontFamily: "Inter_500Medium" }}>
                Close
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Map Details Modal */}
      <MapDetailsModal
        visible={!!selectedMap}
        map={selectedMap}
        currentMapId={gameState.currentMap}
        gold={char.gold}
        onClose={() => setSelectedMap(null)}
        onTravel={(mapId: MapId, cost: number) => {
          setSelectedMap(null);
          setShowMapPicker(false);
          setCurrentMap(mapId);
          if (cost > 0) {
            addLogEntry({
              id: `map-${Date.now()}`, timestamp: Date.now(), type: "gold_xp",
              summary: `Entered ${MAPS[mapId].name} (-${cost.toLocaleString()} gold)`,
              goldGained: -cost, xpGained: 0,
              material: null,
            });
          }
        }}
      />
      <ChatModal visible={showChat} onClose={() => setShowChat(false)} />
      <TradeModal visible={showTradeModal} onClose={() => setShowTradeModal(false)} />
      <FriendsModal visible={showFriends} onClose={() => setShowFriends(false)} />
      {showStats && (
        <StatsModal
          visible
          onClose={() => setShowStats(false)}
          defaultTab={statsDefaultTab}
          onListOnAh={handleListOnAh}
          onListItemOnAh={handleListItemOnAh}
          onListPotionOnAh={handleListPotionOnAh}
          onListToolOnAh={handleListToolOnAh}
        />
      )}
      <GatheringModal
        visible={showGather}
        material={gatherMaterial}
        totalAttempts={gatherAttempts}
        xpToNext={char.xpToNext}
        equippedTool={
          gatherMaterial
            ? (char.equippedTools[MATERIAL_TO_TOOL[gatherMaterial.type as GatherType]] ?? null)
            : null
        }
        sweepCharges={char.craftingEnergy}
        maxEnergy={CRAFTING_MAX_ENERGY + char.energyLimitExtender}
        onComplete={char.inDungeon ? handleDungeonGatherComplete : handleGatherComplete}
         onGatherPress={recordPvpGatherPress}
        onAttemptXp={(xp) => {
          if (!char.inDungeon) {
            const result = applyGoldXp(0, xp);
            gatherXpRef.current += xp;
            gatherXpBonusRef.current += result.xpBonus;
          } else {
            gatherXpRef.current += xp;
          }
        }}
        onSweep={() => {
          if (useSweepCharge()) recordQuestEvent("energy_spent", 1, questMapId);
        }}
      />
       <PvpBattleModal
         battle={pvpBattleState}
         logs={pvpBattleLogs}
         waitingUntil={pvpStatus.waiting ? pvpStatus.waitingUntil : undefined}
         onAction={sendPvpBattleAction}
       />
       <PvpOutcomeModal result={pvpBattleResult ?? pvpPostMortem} onClose={handleClosePvpOutcome} />
      <BattleModal
        visible={showBattle}
        npc={battleNpc}
        playerStats={getEffectiveStats(char)}
        playerLevel={char.level}
        startingHp={char.inDungeon ? getDungeonHp() : undefined}
        healingPotions={[
          ...char.potionBag.filter((p) => p.type === "Heal"),
          ...(char.inDungeon ? (char.dungeonPotionBag ?? []).filter((p) => p.type === "Heal") : []),
        ].map((p) => ({
          id: p.id,
          rarity: p.rarity,
          tier: p.tier,
          effectPercent: p.effectPercent,
        }))}
        onHeal={(id) => {
          const maxHp = Math.max(1, Math.floor(getEffectiveStats(char).health * 10));
          // Check main potionBag first
          let potion = char.potionBag.find((p) => p.id === id && p.type === "Heal");
          if (potion) {
            const restored = Math.floor((maxHp * potion.effectPercent) / 100);
            consumePotion(potion);
            return restored;
          }
          // Check dungeon potionBag
          if (char.inDungeon) {
            potion = (char.dungeonPotionBag ?? []).find((p) => p.id === id && p.type === "Heal");
            if (potion) {
              const restored = Math.floor((maxHp * potion.effectPercent) / 100);
              consumeDungeonPotion(potion);
              return restored;
            }
          }
          return 0;
        }}
        onComplete={handleBattleComplete}
      />

      {/* ── Dungeon modals ────────────────────────────────────────────────── */}
      {showDungeonBag && (
        <DungeonBagModal onClose={() => setShowDungeonBag(false)} />
      )}
      <DungeonEntryModal
        visible={showDungeonEntry}
        gold={char.gold}
        playerLevel={char.level}
        onConfirm={() => { enterDungeon(); }}
        onClose={() => setShowDungeonEntry(false)}
      />
      <DungeonExitOfferModal
        visible={showDungeonExitOffer}
        dungeonLevel={char.dungeonLevel ?? 0}
        dungeonGold={char.dungeonGold ?? 0}
        onStay={() => setShowDungeonExitOffer(false)}
        onExit={() => { setShowDungeonExitOffer(false); handleDungeonExit(false); }}
      />
      <DungeonDeathModal
        visible={showDungeonDeath}
        dungeonLevel={char.dungeonLevel ?? 0}
        goldKept={dungeonDeathGoldKept}
        goldLost={dungeonDeathGoldLost}
        survivingMaterials={dungeonDeathSurvived.materials}
        survivingItems={dungeonDeathSurvived.items}
        survivingChests={dungeonDeathSurvived.chests}
        survivingPotions={dungeonDeathSurvived.potions}
         survivingTools={dungeonDeathSurvived.tools}
        lostMaterials={dungeonDeathLost.materials}
        lostItems={dungeonDeathLost.items}
        lostChests={dungeonDeathLost.chests}
        lostPotions={dungeonDeathLost.potions}
         lostTools={dungeonDeathLost.tools}
        onClose={() => {
          setShowDungeonDeath(false);
          setIsInteracting(false);
        }}
      />
      {dungeonExitSummaryData && (
        <DungeonExitSummaryModal
          visible={showDungeonExitSummary}
          dungeonLevel={dungeonExitSummaryData.level}
          dungeonGold={dungeonExitSummaryData.gold}
          materials={dungeonExitSummaryData.materials}
          items={dungeonExitSummaryData.items}
          chests={dungeonExitSummaryData.chests}
          potions={dungeonExitSummaryData.potions}
           tools={dungeonExitSummaryData.tools}
          onClose={() => { setShowDungeonExitSummary(false); setDungeonExitSummaryData(null); }}
        />
      )}
      <BattleDropModal
        visible={showBattleDrops}
        npcName={battleDropNpcName}
        drops={battleDrops}
        onCollectAll={handleCollectBattleDrops}
        onClose={handleCloseBattleDrops}
        isDungeon={char.inDungeon}
        onListOnAh={char.inDungeon ? undefined : handleListBattleDropOnAh}
        onListItemOnAh={char.inDungeon ? undefined : handleBattleDropListItemOnAh}
        onListPotionOnAh={char.inDungeon ? undefined : handleBattleDropListPotionOnAh}
        onListToolOnAh={char.inDungeon ? undefined : handleBattleDropListToolOnAh}
        onOpenChest={char.inDungeon ? undefined : (chest) => {
          setShowBattleDrops(false);
          setBattleDrops([]);
          autoStartChestId.current = chest.id;
          setAutoOpenChest(chest);
        }}
        onQuickSellMaterial={char.inDungeon ? undefined : handleQuickSellBattleDropMaterial}
      />

      {/* Offline / disconnected overlay — Modal so it renders above all RN modals.
          Show immediately when the device has no network (cold-start included).
          Use hasEverConnectedRef to gate WS-only disconnects so we don't flash
          the overlay on the initial connect attempt at boot. */}
      {(!isOnline ||
        (hasEverConnectedRef.current && status !== "connected")) && (
        <OfflineOverlay />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.game.background,
  },

  // ── Character header ──────────────────────────────────────────────────────
  characterCard: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.game.gold + "55",
  },
  characterCardDungeon: {
    borderBottomColor: "#9000cc88",
  },
  charRow: { flexDirection: "row", alignItems: "center", gap: 12 },

  avatarWrap: { alignItems: "center", gap: 5 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.game.surfaceAlt,
    borderWidth: 2,
    borderColor: Colors.game.gold + "88",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 22,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
  },
  levelBadge: {
    backgroundColor: Colors.game.gold + "22",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: Colors.game.gold + "55",
  },
  levelBadgeText: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
  },
  statBubble: {
    position: "absolute",
    top: -2,
    right: -6,
    backgroundColor: Colors.game.purple,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: Colors.game.background,
  },
  statBubbleText: { fontSize: 8, fontFamily: "Cinzel_700Bold", color: "#fff" },

  charMeta: { flex: 1, gap: 2 },
  charName: {
    fontSize: 16,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
    letterSpacing: 0.2,
  },
  charScene: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  xpRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  xpBar: { flex: 1 },
  xpText: {
    fontSize: 9,
    fontFamily: "Inter_500Medium",
    color: Colors.game.textMuted,
  },

  charRight: {
    width: 100,
    flexShrink: 0,
    alignItems: "flex-end",
    gap: 5,
  },
  notifBtn: {
    position: "relative",
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10,8,7,0.78)",
    borderWidth: 1.5,
    borderColor: Colors.game.gold + "88",
    borderBottomWidth: 3,
    borderBottomColor: "#050403",
    zIndex: 5,
    shadowColor: Colors.game.gold,
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 3,
  },
  notifBadge: {
    position: "absolute",
    top: -3,
    right: -5,
    backgroundColor: Colors.game.red,
    borderRadius: 7,
    minWidth: 14,
    height: 14,
    paddingHorizontal: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadgeText: { fontSize: 8, fontFamily: "Cinzel_700Bold", color: "#fff" },
  goldRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  goldIcon: { fontSize: 14 },
  goldValue: {
    fontSize: 16,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold,
  },
  rubyRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  rubyIcon: { fontSize: 13 },
  rubyValue: { fontSize: 14, fontFamily: "Cinzel_700Bold", color: "#E91E8C" },
  rubyPlus: { fontSize: 12, fontFamily: "Cinzel_700Bold", color: "#E91E8C88" },
  energyBarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 2,
  },
  energyBar: { flex: 1 },
  energyText: {
    fontSize: 9,
    fontFamily: "Inter_500Medium",
    color: Colors.game.textMuted,
    minWidth: 28,
    textAlign: "right",
  },
  energyTimer: {
    fontSize: 9,
    fontFamily: "Inter_500Medium",
    color: Colors.game.blueLight,
  },
  activityBadge: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  activityText: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    letterSpacing: 0.8,
  },

  // ── Content areas ─────────────────────────────────────────────────────────
  toastsWrap: { paddingHorizontal: 16, paddingTop: 6, gap: 4 },
  logWrap: { paddingHorizontal: 16, paddingTop: 6 },
  bottomFixed: { flexShrink: 0, alignItems: "center" },
  sceneWrapFixed: {
    paddingHorizontal: 16,
    paddingTop: 0,
    height: 180,
    flexShrink: 0,
    alignSelf: "stretch",
    marginTop: 0,
  },
  scrollBody: { flex: 1 },
  scrollContent: { paddingBottom: 12 },

  // ── Explore button at bottom ─────────────────────────────────────────────
  exploreRow: {
    paddingHorizontal: 16,
    paddingTop: 32,
    paddingBottom: 8,
    alignSelf: "stretch",
  },
  exploreBtnWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  exploreBtn: { borderRadius: 16, alignSelf: "stretch", position: "relative" },
  exploreBtnPressed: { opacity: 0.85 },
  exploreBtnDisabled: { opacity: 0.5 },
  exploreBtnGrad: {
    paddingVertical: 29,
    paddingHorizontal: 32,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  exploreBtnBanner: {
    position: "absolute",
    top: "50%",
    zIndex: 1,
  },

  exploreBtnLabel: {
    fontSize: 16,
    fontFamily: "Cinzel_700Bold",
    color: "#fff",
    letterSpacing: 3,
    textTransform: "uppercase",
    marginTop: 4,
  },
});

function ExploreButtonParticles({
  isInteracting,
  pressed,
}: {
  isInteracting: boolean;
  pressed: boolean;
}) {
  const particles = useRef(
    Array.from({ length: 8 }).map((_, i) => ({
      id: i,
      baseX: new Animated.Value(0),
      baseY: new Animated.Value(0),
      opacity: new Animated.Value(0.6),
      scale: new Animated.Value(0.5),
    })),
  ).current;

  useEffect(() => {
    const anims: Animated.CompositeAnimation[] = [];
    particles.forEach((p, i) => {
      const angle = (i / 8) * Math.PI * 2;
      const radius = 42;
      const offsetX = Math.cos(angle) * radius;
      const offsetY = Math.sin(angle) * radius;
      p.baseX.setValue(offsetX);
      p.baseY.setValue(offsetY);
      const floatAnim = Animated.loop(
        Animated.sequence([
          Animated.timing(p.opacity, {
            toValue: 0.9,
            duration: 800 + i * 120,
            useNativeDriver: true,
          }),
          Animated.timing(p.opacity, {
            toValue: 0.4,
            duration: 800 + i * 120,
            useNativeDriver: true,
          }),
        ]),
      );
      floatAnim.start();
      anims.push(floatAnim);
    });
    return () => {
      anims.forEach((a) => a.stop());
    };
  }, []);

  useEffect(() => {
    if (pressed) {
      particles.forEach((p, i) => {
        const angle = (i / 8) * Math.PI * 2;
        const burstDist = 60;
        Animated.parallel([
          Animated.timing(p.baseX, {
            toValue: Math.cos(angle) * burstDist,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(p.baseY, {
            toValue: Math.sin(angle) * burstDist,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(p.scale, {
            toValue: 1.2,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start(() => {
          const radius = 42;
          Animated.parallel([
            Animated.timing(p.baseX, {
              toValue: Math.cos(angle) * radius,
              duration: 400,
              useNativeDriver: true,
            }),
            Animated.timing(p.baseY, {
              toValue: Math.sin(angle) * radius,
              duration: 400,
              useNativeDriver: true,
            }),
            Animated.timing(p.scale, {
              toValue: 0.5,
              duration: 400,
              useNativeDriver: true,
            }),
          ]).start();
        });
      });
    }
  }, [pressed]);

  if (isInteracting) return null;

  return (
    <View style={particleStyles.wrap} pointerEvents="none">
      {particles.map((p) => (
        <Animated.View
          key={p.id}
          style={[
            particleStyles.dot,
            {
              opacity: p.opacity,
              transform: [
                { translateX: p.baseX },
                { translateY: p.baseY },
                { scale: p.scale },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const particleStyles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.game.goldLight,
  },
});

const floatStyles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 6,
    left: 0,
    right: 0,
    alignItems: "center",
    gap: 4,
    zIndex: 50,
    pointerEvents: "none",
  },
  toast: {
    backgroundColor: "rgba(20,14,0,0.88)",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.game.gold + "66",
    shadowColor: Colors.game.gold,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  goldText: {
    fontSize: 13,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.goldLight,
  },
  xpText: {
    fontSize: 13,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.purpleLight,
  },
});
