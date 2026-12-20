import { statText } from "@/lib/items";
import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  FlatList,
  TextInput,
  useWindowDimensions,
  ActivityIndicator,
  InteractionManager,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@/components/ui/Icons";
import Colors from "@/constants/colors";
import { MapBackdrop } from "@/components/MapBackdrop";
import { FantasyButton, OrnatePanel, RivetFrame, GemBar } from "@/components/ui";
import { MaterialEntry, RARITY_COLORS, RARITIES, useGame, MaterialType, ItemChest } from "@/context/GameContext";
import { SALVAGE_XP_REWARDS } from "@/lib/salvaging";
import { useMultiplayer } from "@/context/MultiplayerContext";
import {
  Potion,
  GameItem,
  ITEM_RARITIES,
  ITEM_RARITY_COLORS,
  ITEM_QUALITIES,
  ITEM_QUALITY_COLORS,
  formatChestName,
  ItemRarity,
  ItemSlot,
  ItemTier,
  PotionRarity,
  PotionType,
} from "@/lib/items";
import { GatheringTool, TOOL_TYPES, ToolType } from "@/lib/tools";
import { getMaterialImageSource, MaterialImage } from "./MaterialImage";
import { RarityText } from "./RarityText";
import { EquipmentTab } from "./EquipmentTab";
import { ChestImage, getChestImageSource } from "./ChestImage";
import { ChestOpenModal } from "./ChestOpenModal";
import { ItemBagModal } from "./ItemBagModal";
import { getItemImageSource, ItemImage } from "./ItemImage";
import { getPotionImageSource, PotionImage } from "./PotionImage";
import { PotionBagModal } from "./PotionBagModal";
import { ToolsTab } from "./ToolsTab";
import { getToolImageSource, ToolImage } from "./ToolImage";
import { isStoneType, STONE_TYPES, stoneSlot } from "@/lib/upgrade";
import { SalvageResultView } from "./SalvageResultView";
import { preloadImageSources } from "@/lib/imagePreload";

// ─── Config ───────────────────────────────────────────────────────────────────

interface StatsModalProps {
  visible: boolean;
  onClose: () => void;
  defaultTab?: "inventory" | "equipment" | "tools";
  onListOnAh?: (entry: MaterialEntry) => void;
  onListItemOnAh?: (item: GameItem) => void;
  onListPotionOnAh?: (potion: Potion) => void;
  onListToolOnAh?: (tool: GatheringTool) => void;
}

const STAT_CONFIG = [
  { key: "strength" as const, label: "Strength", icon: "⚔", color: Colors.game.red, desc: "Damage per hit · +0.25 per level", bonus: "+1 STR" },
  { key: "health" as const, label: "Health", icon: "♥", color: Colors.game.green, desc: "HP points · +0.1 per level · max HP = pts × 10", bonus: "+10 HP" },
  { key: "defence" as const, label: "Defence", icon: "🛡", color: Colors.game.blue, desc: "Increases block chance", bonus: "+1 def" },
  { key: "speed" as const, label: "Speed", icon: "⚡", color: Colors.game.gold, desc: "Higher speed = more turns · +0.1 per level", bonus: "+1 SPD" },
];

const RARITY_DESC: Record<string, string> = {
  Common: "Widely found along the mountain road.",
  Uncommon: "Requires a keen eye to gather.",
  Rare: "Scarce and sought after by travelers.",
  Epic: "Powerful materials of unusual origin.",
  Elite: "Fierce rarity — few ever find these.",
  Legendary: "Storied materials of ancient power.",
  Superior: "Transcends ordinary classification.",
  Cosmic: "Touched by forces beyond understanding.",
};

const VERSION_LABELS: Record<number, { label: string; color: string }> = {
  0: { label: "Standard", color: Colors.game.textMuted },
  1: { label: "Tier I", color: "#A78BFA" },
  2: { label: "Tier II", color: "#34D399" },
  3: { label: "Tier III", color: "#FCD34D" },
};

const TYPE_ICONS: Record<MaterialType, string> = {
  Ore: "⛏",
  Wood: "🪵",
  Herb: "🌿",
  Leather: "🔪",
  RubyShard: "💎",
  "Weapon Stone": "🗡",
  "Armor Stone": "🛡",
  "Boots Stone": "🥾",
  "Helmet Stone": "⛑",
  "Amulet Stone": "📿",
  "Ring Stone": "💍",
};

const TYPE_COLORS: Record<MaterialType, string> = {
  Ore: "#A0A0A0",
  Wood: "#A07B3C",
  Herb: "#22C55E",
  Leather: "#CD853F",
  RubyShard: "#A855F7",
  "Weapon Stone": "#38BDF8",
  "Armor Stone": "#38BDF8",
  "Boots Stone": "#38BDF8",
  "Helmet Stone": "#38BDF8",
  "Amulet Stone": "#38BDF8",
  "Ring Stone": "#38BDF8",
};

type InventoryCategory =
  | "equipment"
  | "potions"
  | "leather"
  | "ores"
  | "wood"
  | "herbs"
  | "ruby"
  | "chests"
  | "tools"
  | "stones"
  | "mats";

const INVENTORY_CATEGORIES: { key: InventoryCategory; label: string; icon: string; color: string }[] = [
  { key: "mats", label: "Mats", icon: "⛏", color: "#CD853F" },
  { key: "equipment", label: "Equipment", icon: "⚔", color: Colors.game.red },
  { key: "potions", label: "Potions", icon: "⚗", color: Colors.game.purpleLight },
  { key: "leather", label: "Leather", icon: "🔪", color: "#CD853F" },
  { key: "ores", label: "Ores", icon: "⛏", color: "#A0A0A0" },
  { key: "wood", label: "Wood", icon: "🪵", color: "#A07B3C" },
  { key: "herbs", label: "Herbs", icon: "🌿", color: Colors.game.green },
  { key: "stones", label: "Stones", icon: "🔷", color: "#38BDF8" },
  { key: "ruby", label: "Ruby", icon: "💎", color: Colors.game.purpleLight },
  { key: "chests", label: "Chests", icon: "📦", color: Colors.game.gold },
  { key: "tools", label: "Tools", icon: "🛠", color: Colors.game.blueLight },
];

const MAX_INVENTORY_CELLS = 5000;
// Keep eager image decoding bounded without limiting what the inventory renders.
const MAX_INVENTORY_PREFETCH = 72;
const EMPTY_MATERIAL_COUNTS: Record<MaterialType, number> = {
  Ore: 0,
  Wood: 0,
  Herb: 0,
  Leather: 0,
  RubyShard: 0,
  "Weapon Stone": 0,
  "Armor Stone": 0,
  "Boots Stone": 0,
  "Helmet Stone": 0,
  "Amulet Stone": 0,
  "Ring Stone": 0,
};

const inventoryRarityRank = (rarity: unknown) => {
  if (typeof rarity !== "string") return Number.MAX_SAFE_INTEGER;
  const itemRank = ITEM_RARITIES.indexOf(rarity as ItemRarity);
  if (itemRank >= 0) return itemRank;
  return RARITIES.indexOf(rarity as (typeof RARITIES)[number]);
};

const compareInventoryRarityTier = (
  a: { rarity?: unknown; tier?: number; quality?: unknown },
  b: { rarity?: unknown; tier?: number; quality?: unknown },
) => {
  const rarityDifference = inventoryRarityRank(a.rarity) - inventoryRarityRank(b.rarity);
  if (rarityDifference) return rarityDifference;
  const tierDifference = (a.tier ?? 0) - (b.tier ?? 0);
  if (tierDifference) return tierDifference;
  const qualityA = typeof a.quality === "string"
    ? ITEM_QUALITIES.indexOf(a.quality as (typeof ITEM_QUALITIES)[number])
    : -1;
  const qualityB = typeof b.quality === "string"
    ? ITEM_QUALITIES.indexOf(b.quality as (typeof ITEM_QUALITIES)[number])
    : -1;
  return qualityA - qualityB;
};

const EquipmentInventoryCell = React.memo(function EquipmentInventoryCell({
  item,
  selected,
  multiSelectMode,
  onToggle,
  onOpen,
}: {
  item: GameItem;
  selected: boolean;
  multiSelectMode: boolean;
  onToggle: (id: string) => void;
  onOpen: (item: GameItem) => void;
}) {
  const rarityColor = ITEM_RARITY_COLORS[item.rarity];
  const qualityColor = ITEM_QUALITY_COLORS[item.quality];
  return (
    <Pressable
      style={[styles.invSlotWrap, selected && styles.invSlotWrapSelected]}
      onPress={() => multiSelectMode ? onToggle(item.id) : onOpen(item)}
    >
      <RivetFrame
        color={selected ? Colors.game.green : rarityColor}
        style={selected ? { borderWidth: 3 } : undefined}
      >
        <ItemImage slot={item.slot} rarity={item.rarity} quality={item.quality} tier={item.tier} size={68} compact />
        {multiSelectMode && (
          <View style={[styles.checkOverlay, selected && styles.checkOverlayActive]}>
            {selected && <Text style={styles.checkMark}>✓</Text>}
          </View>
        )}
      </RivetFrame>
      <View style={[styles.countBadge, { backgroundColor: rarityColor }]}>
        <Text style={styles.countText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          T{item.tier} · {item.quality}
        </Text>
      </View>
      <View style={styles.typeLabel}>
        <Text style={[styles.typeLabelText, { color: rarityColor }]} adjustsFontSizeToFit minimumFontScale={0.7}>
          {item.name}
        </Text>
        <Text style={[styles.typeLabelText, { color: qualityColor }]} adjustsFontSizeToFit minimumFontScale={0.7}>
          {item.stats.strength > 0 && `⚔${statText(item, "strength")} `}{item.stats.health > 0 && `♥${statText(item, "health")} `}{item.stats.defence > 0 && `🛡${statText(item, "defence")} `}{item.stats.speed > 0 && `⚡${statText(item, "speed")} `}
        </Text>
      </View>
    </Pressable>
  );
});

const ITEM_SLOTS: ItemSlot[] = ["Weapon", "Armor", "Boots", "Helmet", "Amulet", "Ring"];
const POTION_TYPES: PotionType[] = ["Gold", "XP", "Exploration", "Energy", "Heal"];
const POTION_RARITIES: PotionRarity[] = ["Common", "Uncommon", "Rare", "Epic", "Elite", "Legendary"];
const ITEM_TIERS: ItemTier[] = [0, 1, 2, 3];

function isItemRarity(value: unknown): value is ItemRarity {
  return typeof value === "string" && ITEM_RARITIES.includes(value as ItemRarity);
}

function isItemSlot(value: unknown): value is ItemSlot {
  return typeof value === "string" && ITEM_SLOTS.includes(value as ItemSlot);
}

function isItemTier(value: unknown): value is ItemTier {
  return typeof value === "number" && ITEM_TIERS.includes(value as ItemTier);
}

function isItemQuality(value: unknown): value is GameItem["quality"] {
  return value === "Basic" || value === "Good" || value === "Excellent";
}

function isItemStats(value: unknown): value is GameItem["stats"] {
  if (!value || typeof value !== "object") return false;
  const stats = value as Record<string, unknown>;
  return ["strength", "health", "defence", "speed"].every(
    (key) => typeof stats[key] === "number" && Number.isFinite(stats[key]),
  );
}

function isPotionType(value: unknown): value is PotionType {
  return typeof value === "string" && POTION_TYPES.includes(value as PotionType);
}

function isPotionRarity(value: unknown): value is PotionRarity {
  return typeof value === "string" && POTION_RARITIES.includes(value as PotionRarity);
}

function isToolType(value: unknown): value is ToolType {
  return typeof value === "string" && TOOL_TYPES.includes(value as ToolType);
}

type PotionStack = { rep: Potion; count: number };
type ChestStack = { rep: ItemChest; count: number };
// ─── Item detail modal ────────────────────────────────────────────────────────

function ItemDetailModal({
  entry,
  onClose,
  onListOnAh,
}: {
  entry: MaterialEntry;
  onClose: () => void;
  onListOnAh?: (entry: MaterialEntry) => void;
}) {
  const { removeMaterial, convertRubyShards } = useGame();
  const { buyOrders, yourId, fillBuyOrder } = useMultiplayer();
  const rc = RARITY_COLORS[entry.material.rarity];
  const vInfo = VERSION_LABELS[entry.material.version] ?? VERSION_LABELS[0];
  const [sellQty, setSellQty] = useState(1);

  const matchingOrders = buyOrders.filter(
    (o) =>
      o.material.type === entry.material.type &&
      o.material.rarity === entry.material.rarity &&
      (o.material.version === null || o.material.version === entry.material.version) &&
      o.buyerId !== yourId &&
      o.count - o.filled > 0
  );
  const bestOrder = [...matchingOrders].sort((a, b) => b.pricePerUnit - a.pricePerUnit)[0] ?? null;
  const maxFill = bestOrder ? Math.min(entry.count, bestOrder.count - bestOrder.filled) : 0;
  const fillCount = Math.min(sellQty, maxFill);
  const quickSellGold = bestOrder ? fillCount * bestOrder.pricePerUnit : 0;

  useEffect(() => {
    setSellQty(1);
  }, [entry.key]);

  const handleQuickSell = () => {
    if (!bestOrder || fillCount <= 0) return;
    removeMaterial(entry.key, fillCount);
    fillBuyOrder(bestOrder.id, fillCount, entry.material.version);
    onClose();
  };

  return (
    <Modal transparent visible animationType="fade">
      <Pressable style={styles.detailOverlay} onPress={onClose}>
        <Pressable style={styles.detailCardWrap} onPress={(e) => e.stopPropagation()}>
          <OrnatePanel accent={rc} glow padding={18} contentStyle={styles.detailPanel}>
          <View style={styles.detailImgWrap}>
            <MaterialImage
              type={entry.material.type}
              rarity={entry.material.rarity}
              version={entry.material.version}
              size={96}
              compact={false}
              animateParticles={false}
            />
          </View>
          <View style={styles.detailInfo}>
            <RarityText
              rarity={entry.material.rarity}
              version={entry.material.version}
              label={`${entry.material.rarity} ${entry.material.type}`}
              style={styles.detailName}
            />
            <View style={styles.detailTagRow}>
              <View style={[styles.detailTag, { borderColor: rc }]}>
                <Text style={[styles.detailTagTxt, { color: rc }]}>{entry.material.type.toUpperCase()}</Text>
              </View>
              <View style={[styles.detailTag, { borderColor: vInfo.color }]}>
                <Text style={[styles.detailTagTxt, { color: vInfo.color }]}>{vInfo.label.toUpperCase()}</Text>
              </View>
            </View>
            <Text style={styles.detailDesc}>{RARITY_DESC[entry.material.rarity] ?? ""}</Text>
            <View style={styles.detailCountRow}>
              <Text style={styles.detailCountLabel}>IN INVENTORY</Text>
              <Text style={[styles.detailCount, { color: rc }]}>×{entry.count}</Text>
            </View>
          </View>

          {/* Ruby Shard conversion */}
          {entry.material.type === "RubyShard" && entry.count >= 30 && (
            <FantasyButton variant="amethyst" fullWidth onPress={() => { convertRubyShards(); onClose(); }}>
              <View style={styles.detailBtnStack}>
                <Text style={styles.quickSellTxt}>
                  💎 CONVERT {Math.floor(entry.count / 30) * 30} SHARDS → {Math.floor(entry.count / 30)} RUBIES
                </Text>
                <Text style={styles.quickSellSub}>30 shards = 1 ruby</Text>
              </View>
            </FantasyButton>
          )}

          {/* Quick Sell quantity selector */}
          {bestOrder && (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 }}>
                <Pressable
                  style={[styles.qtyBtn, sellQty <= 1 && styles.qtyBtnDisabled]}
                  onPress={() => setSellQty((q) => Math.max(1, q - 1))}
                  disabled={sellQty <= 1}
                >
                  <Text style={styles.qtyBtnTxt}>−</Text>
                </Pressable>
                <Text style={styles.qtyValue}>×{sellQty}</Text>
                <Pressable
                  style={[styles.qtyBtn, sellQty >= entry.count && styles.qtyBtnDisabled]}
                  onPress={() => setSellQty((q) => Math.min(entry.count, q + 1))}
                  disabled={sellQty >= entry.count}
                >
                  <Text style={styles.qtyBtnTxt}>+</Text>
                </Pressable>
              </View>
              <FantasyButton variant="emerald" fullWidth onPress={handleQuickSell}>
                <View style={styles.detailBtnStack}>
                  <Text style={styles.quickSellTxt}>
                    ⚡ QUICK SELL ×{fillCount}  ·  {quickSellGold.toLocaleString()}G
                  </Text>
                  <Text style={styles.quickSellSub}>Best buy order — {bestOrder.pricePerUnit}G each · by {bestOrder.buyerName}</Text>
                </View>
              </FantasyButton>
            </View>
          )}

          {/* List on AH */}
          {onListOnAh && (
            <FantasyButton
              variant="gold"
              size="sm"
              fullWidth
              icon="pricetag"
              label="LIST ON AUCTION HOUSE"
              onPress={() => onListOnAh(entry)}
            />
          )}

          <FantasyButton variant="dark" size="sm" fullWidth icon="close" label="CLOSE" onPress={onClose} />
          </OrnatePanel>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Batch result modal ──────────────────────────────────────────────────────

export function BatchResultModal({
  result,
  onClose,
}: {
  result: {
    open: boolean;
    action: "salvage" | "sell";
    count: number;
    totalGold: number;
    items: { name: string; rarity: string; slot: string; gold?: number; mats?: string }[];
    allMats?: { type: string; rarity: string; tier: number; count: number }[];
    totalXp?: number;
  };
  onClose: () => void;
}) {
  const title = result.action === "salvage" ? "Salvage Results" : "Sell Results";
  const accent = result.action === "salvage" ? Colors.game.blue : Colors.game.ember;

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <View style={brm.overlay}>
        <OrnatePanel accent={accent} glow corners style={{ width: "90%", maxWidth: 380 }}>
          <View style={brm.card}>
            <Text style={[brm.title, { color: accent }]}>{title}</Text>
            <Text style={brm.summary}>
              {result.action === "salvage"
                ? `${result.count} item${result.count !== 1 ? "s" : ""} salvaged`
                : `${result.count} item${result.count !== 1 ? "s" : ""} sold for ${result.totalGold.toLocaleString()}g`}
            </Text>

            <ScrollView style={brm.list} showsVerticalScrollIndicator={false}>
              {result.action === "salvage" && result.allMats && (
                <SalvageResultView
                  result={{ materials: result.allMats as any, totalCount: result.allMats.reduce((s, m) => s + m.count, 0), yieldPct: 0 }}
                  xp={result.totalXp}
                />
              )}
              {result.action === "sell" && (
                <>
                  {result.items.map((it, idx) => (
                    <View key={idx} style={brm.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={brm.itemName}>{it.name}</Text>
                        <Text style={brm.itemMeta}>
                          {it.rarity} {it.slot}
                        </Text>
                      </View>
                      <Text style={[brm.itemGold, { color: Colors.game.goldLight }]}>+{it.gold?.toLocaleString()}g</Text>
                    </View>
                  ))}
                </>
              )}
            </ScrollView>

            <FantasyButton
              fullWidth
              variant="dark"
              icon="close"
              label="CLOSE"
              onPress={onClose}
            />
          </View>
        </OrnatePanel>
      </View>
    </Modal>
  );
}

const brm = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    padding: 16,
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontFamily: "Cinzel_700Bold",
    textAlign: "center",
    letterSpacing: 1,
  },
  summary: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
    marginBottom: 4,
  },
  list: {
    maxHeight: 280,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.game.border,
  },
  itemName: {
    fontSize: 13,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  itemMeta: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  itemGold: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
  },
  itemMats: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    flexShrink: 1,
    textAlign: "right",
  },
});

// ─── Profile tab sub-component ───────────────────────────────────────────────
// ─── Main modal ───────────────────────────────────────────────────────────────

export function StatsModal({ visible, onClose, defaultTab = "inventory", onListOnAh, onListItemOnAh, onListPotionOnAh, onListToolOnAh }: StatsModalProps) {
  const { gameState, addItemToBag, addPotionToBag, removeChestFromBag, equipItem, removeItemFromBag, consumePotion, removePotionFromBag, addToolToBag, salvageItem, salvageItems, sellItemToNpc, sellItemsToNpc } = useGame();
  const { fillBuyOrder, recordQuestEvent } = useMultiplayer();
  const char = gameState.character;
  const [selectedEntry, setSelectedEntry] = useState<MaterialEntry | null>(null);
  const [selectedChest, setSelectedChest] = useState<ItemChest | null>(null);
  const [selectedBagItem, setSelectedBagItem] = useState<GameItem | null>(null);
  const [selectedPotion, setSelectedPotion] = useState<Potion | null>(null);
  const [activeTab, setActiveTab] = useState<"inventory" | "equipment" | "tools">("inventory");
  const [inventoryCategory, setInventoryCategory] = useState<InventoryCategory>("equipment");
  const [inventoryReady, setInventoryReady] = useState(true);
  const [materialCounts, setMaterialCounts] = useState<Record<MaterialType, number>>(EMPTY_MATERIAL_COUNTS);

  // Sync tab when modal opens with a new defaultTab
  useEffect(() => {
    if (visible) {
      setActiveTab("inventory");
      if (defaultTab === "tools") setInventoryCategory("tools");
    }
  }, [visible, defaultTab]);
  useEffect(() => {
    setMaterialCounts(EMPTY_MATERIAL_COUNTS);
    setInventoryReady(true);
  }, [visible]);
  // Keep the first modal frame cheap. Users can expand the sections they need;
  // rendering every section on open forces every splash image to decode at once.
  const [expandedSlots, setExpandedSlots] = useState<Set<string>>(new Set());
  const [gearSel, setGearSel] = useState<{ id: string; equipped: boolean } | null>(null);
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<"Category" | "Rarity" | "Tier" | "Name">("Category");
  const [slotSel, setSlotSel] = useState<ItemSlot | null>(null);
  const { width: winW } = useWindowDimensions();
  const [gridW, setGridW] = useState(Math.min(winW, 600) - 40);
  const cellSize = Math.min(100, Math.max(48, Math.floor((gridW - 3 * 8) / 4)));
  const { unequipItem } = useGame();
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());

  const toggleSlot = (slot: string) => {
    setExpandedSlots((prev) => {
      const next = new Set(prev);
      if (next.has(slot)) next.delete(slot);
      else next.add(slot);
      return next;
    });
  };

  const exitMultiSelect = () => { setMultiSelectMode(false); setSelectedItemIds(new Set()); };

  const toggleItemSelect = useCallback((id: string) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const [batchResult, setBatchResult] = useState<{
    open: boolean;
    action: "salvage" | "sell";
    count: number;
    totalGold: number;
    items: { name: string; rarity: string; slot: string; gold?: number; mats?: string }[];
    allMats?: { type: string; rarity: string; tier: number; count: number }[];
    totalXp?: number;
  } | null>(null);

  const handleBatchSalvage = () => {
    const items: { name: string; rarity: string; slot: string }[] = [];
    const matMap = new Map<string, { type: string; rarity: string; tier: number; count: number }>();
    let count = 0;
    let totalXp = 0;
    const salvaged = salvageItems(selectedItemIds);
    salvaged.forEach(({ item, result, xp }) => {
      count++;
      totalXp += xp;
      items.push({ name: item.name, rarity: item.rarity, slot: item.slot });
      result.materials.forEach(m => {
        const key = `${m.type}:${m.rarity}:${m.tier}`;
        const prev = matMap.get(key);
        if (prev) {
          prev.count += m.count;
        } else {
          matMap.set(key, { type: m.type, rarity: m.rarity, tier: m.tier, count: m.count });
        }
      });
    });
    if (count > 0) recordQuestEvent("salvaging", count);
    exitMultiSelect();
    setBatchResult({
      open: true, action: "salvage", count, totalGold: 0,
      items, allMats: Array.from(matMap.values()), totalXp,
    });
  };
  const handleBatchSellNpc = () => {
    const sold = sellItemsToNpc(selectedItemIds);
    const items = sold.map(({ item, gold }) => ({
      name: item.name,
      rarity: item.rarity,
      slot: item.slot,
      gold,
    }));
    const total = items.reduce((sum, item) => sum + item.gold, 0);
    exitMultiSelect();
    setBatchResult({ open: true, action: "sell", count: items.length, totalGold: total, items });
  };

  const selectAll = () => {
    setSelectedItemIds(new Set((char.itemBag ?? []).map(i => i.id)));
  };

  const materials = Array.isArray(char.materials) ? char.materials : [];
  const itemBag = Array.isArray(char.itemBag) ? char.itemBag : [];
  const chestBag = Array.isArray(char.chestBag) ? char.chestBag : [];
  const potionBag = Array.isArray(char.potionBag) ? char.potionBag : [];
  const toolBag = Array.isArray(char.toolBag) ? char.toolBag : [];
  const totalItems = materials.length + chestBag.length + itemBag.length + potionBag.length;
  const inventoryCount = (category: InventoryCategory) => {
    if (category === "equipment") return char.itemBag?.length ?? 0;
    if (category === "potions") return char.potionBag?.length ?? 0;
    if (category === "chests") return char.chestBag?.length ?? 0;
    if (category === "tools") return char.toolBag?.length ?? 0;
    if (category === "mats") return materials.filter((e) => !isStoneType(e.material.type)).reduce((n, e) => n + e.count, 0);
    if (category === "stones") return materials.filter((e) => isStoneType(e.material.type)).reduce((n, e) => n + e.count, 0);
    const materialType: Record<Exclude<InventoryCategory, "equipment" | "potions" | "chests" | "tools" | "stones" | "mats">, MaterialType> = {
      leather: "Leather", ores: "Ore", wood: "Wood", herbs: "Herb", ruby: "RubyShard",
    };
    return materialCounts[materialType[category as keyof typeof materialType]];
  };

  const validItemBag = useMemo(() => {
    if (!inventoryReady) return [];
    return itemBag.filter((item) =>
      item &&
      typeof item.id === "string" &&
      typeof item.name === "string" &&
      isItemRarity(item.rarity) &&
      isItemSlot(item.slot) &&
      isItemTier(item.tier) &&
      isItemQuality(item.quality) &&
      isItemStats(item.stats),
    );
  }, [inventoryReady, itemBag]);
  const equipmentBySlot = useMemo(() => {
    if (!inventoryReady) return new Map<string, GameItem[]>();
    const slots = ["Weapon", "Armor", "Boots", "Helmet", "Amulet", "Ring"];
    const grouped = new Map<string, GameItem[]>(slots.map((slot) => [slot, []]));
    for (const item of validItemBag) grouped.get(item.slot)?.push(item);
    for (const items of grouped.values()) {
      items.sort((a, b) => {
        return compareInventoryRarityTier(a, b);
      });
    }
    return grouped;
  }, [inventoryReady, validItemBag]);
  const openBagItem = useCallback((item: GameItem) => setSelectedBagItem(item), []);
  const groupedInventory = useMemo(() => {
    if (!inventoryReady) {
      return {} as Partial<Record<MaterialType, MaterialEntry[]>>;
    }
    const grouped = Object.fromEntries(
      Object.keys(EMPTY_MATERIAL_COUNTS).map((type) => [type, [] as MaterialEntry[]]),
    ) as Record<MaterialType, MaterialEntry[]>;
    for (const entry of materials) {
      if (
        entry?.material &&
        Object.prototype.hasOwnProperty.call(grouped, entry.material.type) &&
        isItemRarity(entry.material.rarity) &&
        isItemTier(entry.material.version) &&
        typeof entry.key === "string" &&
        typeof entry.count === "number" &&
        Number.isFinite(entry.count)
      ) {
        grouped[entry.material.type].push(entry);
      }
    }
    for (const entries of Object.values(grouped)) {
      entries.sort((a, b) => {
        const rarityDifference = inventoryRarityRank(a.material.rarity) - inventoryRarityRank(b.material.rarity);
        return rarityDifference || a.material.version - b.material.version;
      });
    }
    return grouped;
  }, [inventoryReady, materials]);
  const chestStacks = useMemo(() => {
    if (!inventoryReady) return [];
    const stacks = new Map<string, ChestStack>();
    for (const chest of chestBag) {
      if (!chest || !isItemRarity(chest.rarity) || !isItemTier(chest.tier)) continue;
      const key = `${chest.rewardType ?? "standard"}|${chest.rarity}|${chest.tier}`;
      const existing = stacks.get(key);
      if (existing) existing.count++;
      else stacks.set(key, { rep: chest, count: 1 });
    }
    return Array.from(stacks.values()).sort((a, b) =>
      compareInventoryRarityTier(a.rep, b.rep)
      || String(a.rep.rewardType ?? "standard").localeCompare(String(b.rep.rewardType ?? "standard")),
    );
  }, [chestBag, inventoryReady]);
  const potionStacks = useMemo(() => {
    if (!inventoryReady) return [];
    const stacks = new Map<string, PotionStack>();
    for (const potion of potionBag) {
      if (
        !potion ||
        typeof potion.id !== "string" ||
        !isPotionType(potion.type) ||
        !isPotionRarity(potion.rarity) ||
        !isItemTier(potion.tier) ||
        typeof potion.effectPercent !== "number"
      ) continue;
      const key = `${potion.type}|${potion.rarity}|${potion.tier}`;
      const existing = stacks.get(key);
      if (existing) existing.count++;
      else stacks.set(key, { rep: potion, count: 1 });
    }
    return Array.from(stacks.values()).sort((a, b) =>
      compareInventoryRarityTier(a.rep, b.rep)
      || a.rep.type.localeCompare(b.rep.type),
    );
  }, [inventoryReady, potionBag]);

  // Decode only the art represented by this player's inventory. This runs
  // after interactions have settled and does not delay the modal opening.
  useEffect(() => {
    if (!visible || !inventoryReady) return;
    const sources = [
      ...validItemBag.slice(0, MAX_INVENTORY_PREFETCH).map((item) => getItemImageSource(item.slot, item.rarity)),
      ...(groupedInventory.Ore ?? []).slice(0, MAX_INVENTORY_PREFETCH).map((entry) => getMaterialImageSource(entry.material.type, entry.material.rarity)),
      ...(groupedInventory.Wood ?? []).slice(0, MAX_INVENTORY_PREFETCH).map((entry) => getMaterialImageSource(entry.material.type, entry.material.rarity)),
      ...(groupedInventory.Herb ?? []).slice(0, MAX_INVENTORY_PREFETCH).map((entry) => getMaterialImageSource(entry.material.type, entry.material.rarity)),
      ...(groupedInventory.Leather ?? []).slice(0, MAX_INVENTORY_PREFETCH).map((entry) => getMaterialImageSource(entry.material.type, entry.material.rarity)),
      ...(groupedInventory.RubyShard ?? []).slice(0, MAX_INVENTORY_PREFETCH).map((entry) => getMaterialImageSource(entry.material.type, entry.material.rarity)),
      ...chestStacks.slice(0, MAX_INVENTORY_PREFETCH).map(({ rep }) => getChestImageSource(rep.rarity)),
      ...potionStacks.slice(0, MAX_INVENTORY_PREFETCH).map(({ rep }) => getPotionImageSource(rep.type, rep.rarity)),
      ...toolBag
        .slice(0, MAX_INVENTORY_PREFETCH)
        .filter((tool) => tool && isToolType(tool.type) && isItemRarity(tool.rarity))
        .map((tool) => getToolImageSource(tool.type, tool.rarity)),
    ];
    preloadImageSources(sources);
  }, [chestStacks, groupedInventory, inventoryReady, potionStacks, toolBag, validItemBag, visible]);

  const inventoryCells = useMemo(() => {
    if (!inventoryReady || activeTab !== "inventory") return [];
    const rarityIndex = (rarity: unknown) => {
      const value = typeof rarity === "string" ? rarity : "";
      const itemIndex = ITEM_RARITIES.indexOf(value as typeof ITEM_RARITIES[number]);
      return itemIndex >= 0 ? itemIndex : RARITIES.indexOf(value as typeof RARITIES[number]);
    };
    const insertTop = <T,>(list: T[], value: T, compare: (a: T, b: T) => number) => {
      let index = 0;
      while (index < list.length && compare(value, list[index]) >= 0) index++;
      list.splice(index, 0, value);
      if (list.length > MAX_INVENTORY_CELLS) list.pop();
    };
    const compareRarity = (a: { rarity?: unknown }, b: { rarity?: unknown }) => {
      const rarityDiff = rarityIndex(b.rarity) - rarityIndex(a.rarity);
      return rarityDiff;
    };

    if (inventoryCategory === "equipment") {
      const candidates: GameItem[] = [];
      for (const item of itemBag) {
        if (
          !item ||
          typeof item.id !== "string" ||
          typeof item.name !== "string" ||
          !isItemRarity(item.rarity) ||
          !isItemSlot(item.slot) ||
          !isItemTier(item.tier) ||
          !isItemQuality(item.quality) ||
          !isItemStats(item.stats)
        ) continue;
        candidates.push(item);
        if (candidates.length >= MAX_INVENTORY_CELLS) break;
      }
      return candidates.map((value) => ({ kind: "equipment" as const, key: value.id, value }));
    }
    if (inventoryCategory === "tools") {
      const candidates: GatheringTool[] = [];
      for (const tool of toolBag) {
        if (
          !tool ||
          typeof tool.id !== "string" ||
          !isItemRarity(tool.rarity) ||
          !isToolType(tool.type) ||
          typeof tool.effectChance !== "number"
        ) continue;
        candidates.push(tool);
        if (candidates.length >= MAX_INVENTORY_CELLS) break;
      }
      return candidates.map((value) => ({ kind: "tool" as const, key: value.id, value }));
    }
    if (inventoryCategory === "potions") {
      const stacks = new Map<string, PotionStack>();
      for (const potion of potionBag) {
        if (
          !potion ||
          typeof potion.id !== "string" ||
          !isPotionType(potion.type) ||
          !isPotionRarity(potion.rarity) ||
          !isItemTier(potion.tier) ||
          typeof potion.effectPercent !== "number"
        ) continue;
        const key = `${potion.type}|${potion.rarity}|${potion.tier}`;
        const existing = stacks.get(key);
        if (existing) existing.count++;
        else stacks.set(key, { rep: potion, count: 1 });
      }
      return Array.from(stacks.values())
        .sort((a, b) => compareRarity(a.rep, b.rep) || b.rep.tier - a.rep.tier)
        .slice(0, MAX_INVENTORY_CELLS)
        .map((value) => ({ kind: "potion" as const, key: `${value.rep.type}|${value.rep.rarity}|${value.rep.tier}`, value: value.rep, count: value.count }));
    }
    if (inventoryCategory === "chests") {
      const stacks = new Map<string, ChestStack>();
      for (const chest of chestBag) {
        if (!chest || !isItemRarity(chest.rarity) || !isItemTier(chest.tier)) continue;
        const key = `${chest.rewardType ?? "standard"}|${chest.rarity}|${chest.tier}`;
        const existing = stacks.get(key);
        if (existing) existing.count++;
        else stacks.set(key, { rep: chest, count: 1 });
      }
      return Array.from(stacks.values())
        .sort((a, b) => compareRarity(a.rep, b.rep) || b.rep.tier - a.rep.tier)
        .slice(0, MAX_INVENTORY_CELLS)
        .map((value) => ({ kind: "chest" as const, key: `${value.rep.rewardType ?? "standard"}|${value.rep.rarity}|${value.rep.tier}`, value: value.rep, count: value.count }));
    }
    const materialType: Record<Exclude<InventoryCategory, "equipment" | "potions" | "chests" | "tools" | "stones" | "mats">, MaterialType> = {
      leather: "Leather", ores: "Ore", wood: "Wood", herbs: "Herb", ruby: "RubyShard",
    };
    const type = materialType[inventoryCategory as keyof typeof materialType];
    const sorted: MaterialEntry[] = [];
    for (const entry of materials) {
      if (
        !entry?.material ||
        (inventoryCategory === "stones" ? !isStoneType(entry.material.type) : inventoryCategory === "mats" ? isStoneType(entry.material.type) : entry.material.type !== type) ||
        !isItemRarity(entry.material.rarity) ||
        !isItemTier(entry.material.version) ||
        typeof entry.key !== "string"
      ) continue;
      sorted.push(entry);
      if (sorted.length >= MAX_INVENTORY_CELLS) break;
    }
    return sorted.map((value) => ({ kind: "material" as const, key: value.key, value, count: value.count }));
  }, [activeTab, chestBag, inventoryCategory, inventoryReady, itemBag, materials, potionBag, toolBag]);

  const visibleCells = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nameOf = (c: any) => {
      const v = c.value;
      return (c.kind === "material" ? `${v.material.rarity} ${v.material.type}` : c.kind === "equipment" ? v.name : `${v.rarity} ${v.type ?? "chest"}`).toLowerCase();
    };
    let list = q ? inventoryCells.filter((c) => nameOf(c).includes(q)) : inventoryCells.slice();
    if (inventoryCategory === "equipment") {
      const ri = (c: any) => ITEM_RARITIES.indexOf(c.value.rarity);
      list.sort((a: any, b: any) =>
        sortMode === "Name" ? nameOf(a).localeCompare(nameOf(b))
        : sortMode === "Tier" ? (b.value.tier - a.value.tier) || (ri(b) - ri(a))
        : (ri(b) - ri(a)) || (b.value.tier - a.value.tier));
    }
    return list;
  }, [inventoryCells, query, sortMode, inventoryCategory]);

  const gridRows = useMemo(() => {
    const SLOTS: ItemSlot[] = ["Weapon", "Armor", "Helmet", "Boots", "Amulet", "Ring"];
    const chunk = (cells: any[], key: string) => {
      const out: any[] = [];
      for (let i = 0; i < cells.length; i += 4) out.push({ kind: "row", key: `${key}-${i}`, cells: cells.slice(i, i + 4) });
      return out;
    };
    if (inventoryCategory === "equipment" && sortMode === "Category") {
      const rank = (c: any) => ITEM_RARITIES.indexOf(c.value.rarity) * 10 + c.value.tier;
      return SLOTS.flatMap((slot) => {
        const cells = visibleCells.filter((c: any) => c.value.slot === slot).sort((a: any, b: any) => rank(b) - rank(a));
        return cells.length === 0 ? [] : [{ kind: "header", key: `h-${slot}`, label: slot, count: cells.length }, ...chunk(cells, slot)];
      });
    }
    return chunk(visibleCells as any[], "r");
  }, [visibleCells, inventoryCategory, sortMode]);

  const statScore = (it: GameItem) => it.stats.strength + it.stats.health + it.stats.defence + it.stats.speed;
  const equipBlock = (it: GameItem): string | null =>
    char.inDungeon ? "In dungeon" : char.level < (it.levelRequirement ?? 0) ? `Lv ${it.levelRequirement} needed` : null;
  const slotCandidates = useMemo(() => {
    if (!slotSel) return [];
    return itemBag
      .filter((i) => i.slot === slotSel)
      .map((i) => ({ item: i, block: equipBlock(i), score: statScore(i) }))
      .sort((a, b) => (a.block ? 1 : 0) - (b.block ? 1 : 0) || b.score - a.score);
  }, [slotSel, itemBag, char.level, char.inDungeon]);

  const drawerItem: GameItem | null = useMemo(() => {
    if (!gearSel) return null;
    if (gearSel.equipped) return Object.values(char.equippedItems ?? {}).find((i) => i?.id === gearSel.id) ?? null;
    return itemBag.find((i) => i?.id === gearSel.id) ?? null;
  }, [gearSel, char.equippedItems, itemBag]);

  useEffect(() => {
    if (!visible || defaultTab === "tools") return;
    let firstPopulated: InventoryCategory = "equipment";
    if (itemBag.length > 0) firstPopulated = "equipment";
    else if (potionBag.length > 0) firstPopulated = "potions";
    else if (chestBag.length > 0) firstPopulated = "chests";
    else if (toolBag.length > 0) firstPopulated = "tools";
    else {
      const firstMaterial = materials.find((entry) => entry?.material?.type);
      const materialCategory: Partial<Record<MaterialType, InventoryCategory>> = {
        Leather: "mats",
        Ore: "mats",
        Wood: "mats",
        Herb: "mats",
        RubyShard: "mats",
      };
      if (firstMaterial && isStoneType(firstMaterial.material.type)) materialCategory[firstMaterial.material.type] = "stones";
      firstPopulated = (firstMaterial && materialCategory[firstMaterial.material.type]) ?? "equipment";
    }
    setInventoryCategory(firstPopulated);
  }, [visible, defaultTab, materials, itemBag, chestBag, potionBag, toolBag]);
  const handleListOnAhFromDetail = (entry: MaterialEntry) => {
    setSelectedEntry(null);
    onListOnAh?.(entry);
  };

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <LinearGradient
          colors={Colors.grad.panel}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.sheet}
        >
          <MapBackdrop variant="sheet" />
          <LinearGradient
            colors={[Colors.game.goldDark, Colors.game.goldBright, Colors.game.goldDark]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.sheetTrim}
          />
          <View style={styles.titleRow}>
            <Text style={styles.titleTxt}>INVENTORY</Text>
            <Pressable style={styles.titleClose} onPress={onClose} hitSlop={8} accessibilityLabel="Close inventory">
              <Text style={styles.titleCloseTxt}>✕</Text>
            </Pressable>
          </View>

          {/* ── Equipped slots ─────────────────────────────────────────── */}
          <View style={styles.equipRow}>
            {(["Weapon", "Armor", "Helmet", "Boots", "Amulet", "Ring"] as ItemSlot[]).map((slot) => {
              const it = char.equippedItems?.[slot];
              const sel = false;
              return (
                <View key={slot} style={styles.equipCol}>
                  <Pressable
                    style={[styles.equipSlot, (sel || slotSel === slot) && styles.equipSlotSel]}
                    onPress={() => { setSlotSel(slot); setGearSel(null); exitMultiSelect(); }}
                  >
                    {it ? (
                      <ItemImage slot={it.slot} rarity={it.rarity} quality={it.quality} tier={it.tier} size={52} compact />
                    ) : (
                      <Text style={styles.equipEmpty}>+</Text>
                    )}
                  </Pressable>
                  <Text style={styles.equipLabel}>{slot}</Text>
                </View>
              );
            })}
          </View>

          {/* ── Categories ─────────────────────────────────────────────── */}
          <View style={styles.catRow}>
            {([
              ["equipment", "Gear"], ["potions", "Potions"], ["mats", "Mats"],
              ["stones", "Stones"], ["chests", "Chests"], ["tools", "Tools"],
            ] as [InventoryCategory, string][]).map(([key, label]) => {
              const active = inventoryCategory === key;
              const count = key === "tools" ? toolBag.length : inventoryCount(key);
              return (
                <Pressable key={key} style={[styles.catTab, active && styles.catTabOn]} onPress={() => { setInventoryCategory(key); setGearSel(null); setSlotSel(null); exitMultiSelect(); }}>
                  <Text style={[styles.catLabel, active && styles.catLabelOn]}>{label}</Text>
                  <Text style={[styles.catCount, active && styles.catCountOn]}>{count}</Text>
                </Pressable>
              );
            })}
          </View>

          {inventoryCategory === "tools" ? (
            <View style={{ flex: 1 }}>
              <ToolsTab onListOnAh={onListToolOnAh} />
            </View>
          ) : (
            <>
              {/* ── Search + sort ─────────────────────────────────────── */}
              <View style={styles.searchRow}>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search…"
                  placeholderTextColor={Colors.game.textMuted}
                  style={styles.searchInput}
                />
                {inventoryCategory === "equipment" && (
                  <Pressable
                    style={styles.sortBtn}
                    onPress={() => setSortMode((m) => (m === "Category" ? "Rarity" : m === "Rarity" ? "Tier" : m === "Tier" ? "Name" : "Category"))}
                  >
                    <Text style={styles.sortTxt}>{sortMode} ▾</Text>
                  </Pressable>
                )}
              </View>

              {/* ── Grid ─────────────────────────────────────────────── */}
              {!inventoryReady ? (
                <View style={styles.inventoryLoading}><ActivityIndicator size="small" color={Colors.game.gold} /></View>
              ) : (
                <FlatList
                  onLayout={(e) => setGridW(e.nativeEvent.layout.width)}
                  style={{ flex: 1 }}
                  data={gridRows}
                  keyExtractor={(r: any) => r.key}
                  contentContainerStyle={{ paddingBottom: 8 }}
                  initialNumToRender={8}
                  windowSize={5}
                  showsVerticalScrollIndicator={false}
                  ListEmptyComponent={
                    <View style={styles.emptyInv}>
                      <Text style={styles.emptyInvText}>Nothing here yet.</Text>
                      <Text style={styles.emptyInvSub}>Explore the mountain to find more.</Text>
                    </View>
                  }
                  renderItem={({ item: row }: { item: any }) => {
                    if (row.kind === "header") {
                      return (
                        <View style={styles.secHead}>
                          <Text style={styles.secHeadTxt}>{row.label.toUpperCase()}</Text>
                          <View style={styles.secHeadLine} />
                          <Text style={styles.secHeadCount}>{row.count}</Text>
                        </View>
                      );
                    }
                    return (
                      <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
                        {row.cells.map((cell: any) => {
                          const v = cell.value;
                          const picked = cell.kind === "equipment" && !!gearSel && !gearSel.equipped && gearSel.id === v.id;
                          const checked = cell.kind === "equipment" && selectedItemIds.has(v.id);
                          const open = () => {
                            if (cell.kind === "equipment") {
                              if (multiSelectMode) toggleItemSelect(v.id);
                              else { setGearSel({ id: v.id, equipped: false }); setSlotSel(null); }
                            } else if (cell.kind === "material") setSelectedEntry(v);
                            else if (cell.kind === "potion") setSelectedPotion(v);
                            else if (cell.kind === "chest") setSelectedChest(v);
                          };
                          return (
                            <Pressable
                              key={`${cell.kind}:${cell.key}`}
                              style={{ width: cellSize, height: cellSize }}
                              onPress={open}
                              onLongPress={() => {
                                if (cell.kind !== "equipment") return;
                                setMultiSelectMode(true);
                                toggleItemSelect(v.id);
                              }}
                            >
                              {cell.kind === "equipment" && <ItemImage slot={v.slot} rarity={v.rarity} quality={v.quality} tier={v.tier} size={cellSize} compact />}
                              {cell.kind === "material" && <MaterialImage type={v.material.type} rarity={v.material.rarity} version={v.material.version} size={cellSize} compact />}
                              {cell.kind === "potion" && <PotionImage type={v.type} rarity={v.rarity} tier={v.tier} size={cellSize} />}
                              {cell.kind === "chest" && <ChestImage rarity={v.rarity} tier={v.tier} size={cellSize} />}
                              {(picked || checked) && <View pointerEvents="none" style={[styles.cellRing, { width: cellSize + 4, height: cellSize + 4 }]} />}
                              {checked && <View style={styles.cellCheck}><Text style={styles.cellCheckTxt}>✓</Text></View>}
                              {(cell.count ?? 0) > 1 && (
                                <View style={styles.qtyBadge}><Text style={styles.qtyTxt}>×{cell.count}</Text></View>
                              )}
                            </Pressable>
                          );
                        })}
                      </View>
                    );
                  }}
                />
              )}

              {/* ── Detail drawer ────────────────────────────────────── */}
              <View style={styles.drawer}>
                <LinearGradient
                  colors={[Colors.game.goldDark, Colors.game.goldBright, Colors.game.goldDark]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={styles.drawerTrim}
                />
                {multiSelectMode ? (
                  <View style={{ gap: 10 }}>
                    <Text style={styles.drawerName}>{selectedItemIds.size} selected</Text>
                    <View style={styles.drawerBtns}>
                      <FantasyButton style={{ flex: 1 }} size="md" variant="gold" label="Salvage" onPress={handleBatchSalvage} disabled={selectedItemIds.size === 0} />
                      <FantasyButton style={{ flex: 1 }} size="md" variant="dark" label="Sell" onPress={handleBatchSellNpc} disabled={selectedItemIds.size === 0} />
                      <FantasyButton style={{ flex: 1 }} size="md" variant="dark" label="Cancel" onPress={exitMultiSelect} />
                    </View>
                  </View>
                ) : slotSel && !gearSel ? (
                  <View style={{ gap: 8 }}>
                    {(() => {
                      const cur = char.equippedItems?.[slotSel];
                      return (
                        <View style={styles.drawerHead}>
                          {cur ? (
                            <ItemImage slot={cur.slot} rarity={cur.rarity} quality={cur.quality} tier={cur.tier} size={56} compact />
                          ) : (
                            <View style={[styles.equipSlot, { width: 56, height: 56 }]}><Text style={styles.equipEmpty}>+</Text></View>
                          )}
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.drawerSub, { color: cur ? ITEM_RARITY_COLORS[cur.rarity] : Colors.game.textMuted }]}>
                              {slotSel}{cur ? ` · ${cur.rarity}${cur.tier > 0 ? ` · T${cur.tier}` : ""}` : " · empty"}
                            </Text>
                            <Text style={styles.drawerName} numberOfLines={1}>{cur ? cur.name : "Nothing equipped"}</Text>
                            {cur && <Text style={styles.drawerSub}>Total {statScore(cur).toLocaleString()}</Text>}
                          </View>
                          {cur && (
                            <FantasyButton size="sm" variant="dark" label="Unequip" onPress={() => { unequipItem(slotSel); }} />
                          )}
                        </View>
                      );
                    })()}
                    <Text style={styles.statLab}>{slotCandidates.length > 0 ? "EQUIP INSTEAD · best stats first" : "No other items for this slot."}</Text>
                    <ScrollView style={{ maxHeight: 190 }} showsVerticalScrollIndicator={false}>
                      {slotCandidates.map(({ item: c, block, score }) => {
                        const cur = char.equippedItems?.[slotSel];
                        const delta = score - (cur ? statScore(cur) : 0);
                        return (
                          <View key={c.id} style={[styles.candRow, !!block && { opacity: 0.5 }]}>
                            <ItemImage slot={c.slot} rarity={c.rarity} quality={c.quality} tier={c.tier} size={46} compact />
                            <View style={{ flex: 1 }}>
                              <Text style={styles.candName} numberOfLines={1}>{c.name}</Text>
                              <Text style={styles.statLab}>{c.rarity}{c.tier > 0 ? ` · T${c.tier}` : ""} · Total {score.toLocaleString()}</Text>
                            </View>
                            <Text style={[styles.candDelta, { color: delta >= 0 ? "#6FE08A" : "#EE5A45" }]}>{delta >= 0 ? "+" : ""}{delta.toLocaleString()}</Text>
                            {block ? (
                              <Text style={styles.candBlock}>{block}</Text>
                            ) : (
                              <FantasyButton size="sm" variant="gold" label="Equip" onPress={() => { equipItem(c); }} />
                            )}
                          </View>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : drawerItem ? (
                  <View style={{ gap: 8 }}>
                    <View style={styles.drawerHead}>
                      <ItemImage slot={drawerItem.slot} rarity={drawerItem.rarity} quality={drawerItem.quality} tier={drawerItem.tier} size={68} compact />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.drawerSub, { color: ITEM_RARITY_COLORS[drawerItem.rarity] }]}>
                          {drawerItem.slot} · {drawerItem.rarity}{drawerItem.tier > 0 ? ` · T${drawerItem.tier}` : ""}
                        </Text>
                        <Text style={styles.drawerName} numberOfLines={1}>{drawerItem.name}</Text>
                      </View>
                    </View>
                    <View style={styles.dStatGrid}>
                      {([["STR", "strength"], ["HP", "health"], ["DEF", "defence"], ["SPD", "speed"]] as const).map(([lab, key]) => (
                        <View key={key} style={styles.statCell}>
                          <Text style={styles.statLab}>{lab}</Text>
                          <Text style={styles.dStatVal}>{statText(drawerItem, key)}</Text>
                        </View>
                      ))}
                    </View>
                    <View>
                      <View style={styles.progRow}>
                        <Text style={styles.statLab}>Upgrade progress</Text>
                        <Text style={styles.statLab}>{(drawerItem.upgradeProgress ?? 0).toFixed(1)}%</Text>
                      </View>
                      <View style={styles.progTrack}>
                        <View style={[styles.progFill, { width: `${Math.min(100, drawerItem.upgradeProgress ?? 0)}%` }]} />
                      </View>
                    </View>
                    <View style={styles.drawerBtns}>
                      {(
                        <>
                          <FantasyButton style={{ flex: 1 }} size="md" variant="gold" label="Equip" disabled={char.inDungeon}
                            onPress={() => { equipItem(drawerItem); removeItemFromBag(drawerItem.id); setGearSel(null); }} />
                          <FantasyButton style={{ flex: 1 }} size="md" variant="dark" label="Salvage" disabled={!!drawerItem.noSalvage}
                            onPress={() => setSelectedBagItem(drawerItem)} />
                          <FantasyButton style={{ flex: 1 }} size="md" variant="dark" label="Sell"
                            onPress={() => setSelectedBagItem(drawerItem)} />
                        </>
                      )}
                    </View>
                  </View>
                ) : (
                  <Text style={styles.drawerHint}>Tap an item to inspect · tap a slot to change gear · hold to multi-select</Text>
                )}
              </View>
              {batchResult?.open && <BatchResultModal result={batchResult!} onClose={() => setBatchResult(null)} />}
            </>
          )}

        </LinearGradient>
      </View>

      {selectedEntry && (
        <ItemDetailModal
          entry={selectedEntry}
          onClose={() => setSelectedEntry(null)}
          onListOnAh={onListOnAh ? handleListOnAhFromDetail : undefined}
        />
      )}

      {selectedChest && (
        <ChestOpenModal
          chest={selectedChest}
          onClaim={(drop) => {
            if ("passiveChance" in drop) {
              addToolToBag(drop as any);
            } else if ("slot" in drop) {
              addItemToBag(drop);
            } else {
              addPotionToBag(drop as any);
            }
            removeChestFromBag(selectedChest.id);
            setSelectedChest(null);
          }}
          onClose={() => setSelectedChest(null)}
          onSellRevealedOnAh={(onListItemOnAh || onListPotionOnAh) ? (drop) => {
            removeChestFromBag(selectedChest!.id);
            setSelectedChest(null);
            if ("slot" in drop) {
              onListItemOnAh?.(drop as GameItem);
            } else {
              onListPotionOnAh?.(drop as Potion);
            }
          } : undefined}
          onEquipItem={char.inDungeon ? undefined : (item) => {
            addItemToBag(item);
            equipItem(item);
            removeItemFromBag(item.id);
            removeChestFromBag(selectedChest!.id);
            setSelectedChest(null);
          }}
          onSalvageItem={(item) => {
            const result = salvageItem(item.id, item);
            if (result) recordQuestEvent("salvaging", 1);
            return result;
            removeChestFromBag(selectedChest!.id);
            // Keep modal open so ChestOpenModal can show the salvage preview
          }}
          onSellItemToNpc={(item) => {
            sellItemToNpc(item.id, item);
            removeChestFromBag(selectedChest!.id);
            setSelectedChest(null);
          }}
          onConsumePotion={(potion) => {
            addPotionToBag(potion as any);
            consumePotion(potion);
            removeChestFromBag(selectedChest!.id);
            setSelectedChest(null);
          }}
          onQuickSellChest={(order) => {
            fillBuyOrder(order.id, 1, selectedChest!.tier, undefined, selectedChest!.id);
            removeChestFromBag(selectedChest!.id);
            setSelectedChest(null);
          }}
        />
      )}

      {selectedBagItem && (
        <ItemBagModal
          item={selectedBagItem}
          onClose={() => setSelectedBagItem(null)}
          onEquip={char.inDungeon ? undefined : () => {
            equipItem(selectedBagItem);
            removeItemFromBag(selectedBagItem.id);
            setSelectedBagItem(null);
          }}
          onSellOnAh={onListItemOnAh ? () => {
            const item = selectedBagItem;
            setSelectedBagItem(null);
            onListItemOnAh(item);
          } : undefined}
          onSalvage={() => {
            setSelectedBagItem(null);
          }}
          onSellToNpc={() => {
            sellItemToNpc(selectedBagItem.id);
            setSelectedBagItem(null);
          }}
          onQuickSell={(order) => {
            fillBuyOrder(order.id, 1, selectedBagItem.tier, selectedBagItem.id);
            removeItemFromBag(selectedBagItem.id);
            setSelectedBagItem(null);
          }}
        />
      )}

      {selectedPotion && (
        <PotionBagModal
          potion={selectedPotion}
          onClose={() => setSelectedPotion(null)}
          onConsume={selectedPotion.type !== "Heal" ? () => {
            consumePotion(selectedPotion);
            setSelectedPotion(null);
          } : undefined}
          onSellOnAh={onListPotionOnAh && selectedPotion.tradable ? () => {
            const p = selectedPotion;
            setSelectedPotion(null);
            onListPotionOnAh(p);
          } : undefined}
          onQuickSell={(qty, order) => {
            const matching = char.potionBag.filter(
              (p) => p.type === selectedPotion.type && p.rarity === selectedPotion.rarity && p.tier === selectedPotion.tier
            );
            matching.slice(0, qty).forEach((p) => {
              removePotionFromBag(p.id);
              fillBuyOrder(order.id, 1, selectedPotion.tier, undefined, undefined, p.id);
            });
            setSelectedPotion(null);
          }}
        />
      )}
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  secHead: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, marginBottom: 8 },
  secHeadTxt: { fontSize: 12, fontFamily: "Cinzel_700Bold", color: "#FFB45A", letterSpacing: 1.5 },
  secHeadLine: { flex: 1, height: 2, borderRadius: 1, backgroundColor: Colors.game.goldDark, opacity: 0.6 },
  secHeadCount: { fontSize: 11, color: Colors.game.textMuted, fontFamily: "Inter_600SemiBold" },
  candRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#2B2119" },
  candName: { fontSize: 13, color: Colors.game.goldLight, fontFamily: "Cinzel_700Bold" },
  candDelta: { fontSize: 12, fontFamily: "Inter_700Bold", minWidth: 44, textAlign: "right" },
  candBlock: { fontSize: 10, color: "#EE5A45", fontFamily: "Inter_600SemiBold", maxWidth: 70, textAlign: "center" },
  equipRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  equipCol: { alignItems: "center", gap: 4, width: 56 },
  equipSlot: { width: 56, height: 56, borderRadius: 10, backgroundColor: "#120E0B", borderWidth: 2, borderColor: "#3D2F22", alignItems: "center", justifyContent: "center" },
  equipSlotSel: { borderColor: Colors.game.goldBright },
  equipEmpty: { fontSize: 20, color: "#3D2F22" },
  equipLabel: { fontSize: 9.5, color: Colors.game.textMuted, fontFamily: "Inter_500Medium" },
  catRow: { flexDirection: "row", gap: 5, marginBottom: 10 },
  catTab: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 10, borderWidth: 2, borderColor: "#3D2F22", backgroundColor: "#1A1410" },
  catTabOn: { borderColor: Colors.game.goldBright, backgroundColor: "#B3420F" },
  catLabel: { fontSize: 10.5, color: Colors.game.textMuted, fontFamily: "Cinzel_700Bold" },
  catLabelOn: { color: "#FFF6E0" },
  catCount: { fontSize: 10, color: "#6E6253", fontFamily: "Inter_500Medium" },
  catCountOn: { color: "#FFE7B0" },
  searchRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  searchInput: { flex: 1, height: 34, borderRadius: 17, borderWidth: 2, borderColor: Colors.game.goldDark, backgroundColor: "#15110E", paddingHorizontal: 14, color: Colors.game.text, fontSize: 12, fontFamily: "Inter_400Regular" },
  sortBtn: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 2, borderColor: Colors.game.goldDark, backgroundColor: "#15110E", alignItems: "center", justifyContent: "center" },
  sortTxt: { fontSize: 11, color: Colors.game.goldLight, fontFamily: "Cinzel_700Bold" },
  cellRing: { position: "absolute", top: -2, left: -2, borderRadius: 12, borderWidth: 3, borderColor: Colors.game.goldBright },
  cellCheck: { position: "absolute", top: 4, right: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: Colors.game.goldBright, alignItems: "center", justifyContent: "center" },
  cellCheckTxt: { color: "#2A1303", fontWeight: "700", fontSize: 12 },
  qtyBadge: { position: "absolute", top: 4, right: 4, backgroundColor: "#0B0A12E6", borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1, borderWidth: 1, borderColor: Colors.game.goldDark },
  qtyTxt: { fontSize: 10, color: Colors.game.goldLight, fontFamily: "Inter_600SemiBold" },
  drawer: { marginHorizontal: -20, marginBottom: -20, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 22, backgroundColor: "#1A1410", minHeight: 150, maxHeight: "52%" },
  drawerTrim: { position: "absolute", top: 0, left: 0, right: 0, height: 3 },
  drawerHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  drawerSub: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  drawerName: { fontSize: 18, color: Colors.game.goldLight, fontFamily: "Cinzel_700Bold" },
  drawerHint: { textAlign: "center", color: "#6E6253", fontSize: 12, fontFamily: "Inter_400Regular", paddingVertical: 40 },
  dStatGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statCell: { width: "48.5%", flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 2, borderColor: Colors.game.goldDark, backgroundColor: "#120E0B" },
  statLab: { fontSize: 11, color: Colors.game.textMuted, fontFamily: "Inter_500Medium" },
  dStatVal: { fontSize: 13, color: Colors.game.goldLight, fontFamily: "Cinzel_700Bold" },
  progRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  progTrack: { height: 8, borderRadius: 4, backgroundColor: "#0A0807", borderWidth: 1, borderColor: "#3D2F22", overflow: "hidden" },
  progFill: { height: "100%", backgroundColor: "#E0902F" },
  drawerBtns: { flexDirection: "row", gap: 8 },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(5,4,3,0.8)",
    justifyContent: "flex-end",
  },
  sheet: {
    overflow: "hidden",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "90%",
    flex: 1,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.game.gold + "55",
  },
  sheetTrim: { position: "absolute", top: 0, left: 0, right: 0, height: 3 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingTop: 6, paddingBottom: 12 },
  titleTxt: { fontSize: 20, fontFamily: "Cinzel_700Bold", color: Colors.game.goldLight, letterSpacing: 3 },
  titleClose: {
    position: "absolute", right: 0, width: 38, height: 34, borderRadius: 10,
    alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: Colors.game.goldDark,
    backgroundColor: "#1A1410",
  },
  titleCloseTxt: { fontSize: 16, color: Colors.game.goldLight, fontFamily: "Cinzel_700Bold" },
  handle: {
    width: 44, height: 4,
    backgroundColor: Colors.game.gold + "66",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 12,
  },

  // Tabs
  tabBar: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 14,
  },
  tabFlex: {
    flex: 1,
  },
  tabTxt: {
    fontSize: 10,
    letterSpacing: 0.5,
  },
  tabContent: {
    flex: 1,
    minHeight: 300,
  },
  virtualInventory: {
    flex: 1,
    minHeight: 0,
  },
  categoryRail: {
    gap: 7,
    paddingHorizontal: 2,
    paddingBottom: 10,
  },
  categoryChip: {
    minWidth: 78,
    minHeight: 58,
    paddingHorizontal: 7,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.game.border,
    backgroundColor: Colors.game.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  categoryIcon: { fontSize: 17, lineHeight: 20 },
  categoryLabel: {
    fontSize: 9,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
  },
  categoryCount: {
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    color: Colors.game.textDim,
  },
  virtualBatchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingBottom: 8,
  },
  virtualList: { flex: 1, minHeight: 0 },
  virtualGrid: { paddingBottom: 14, gap: 8 },
  virtualRows: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  virtualRow: { gap: 8 },
  virtualCell: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    padding: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.game.border,
    backgroundColor: Colors.game.surface,
  },
  virtualGlyph: {
    width: 52,
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.24)",
  },
  virtualGlyphText: {
    fontSize: 28,
    lineHeight: 34,
  },
  virtualSelected: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  virtualName: {
    width: "100%",
    minHeight: 24,
    marginTop: 4,
    fontSize: 9,
    lineHeight: 11,
    textAlign: "center",
    fontFamily: "Cinzel_700Bold",
  },
  virtualDetails: {
    width: "100%",
    minHeight: 22,
    fontSize: 8,
    lineHeight: 10,
    textAlign: "center",
    color: Colors.game.textMuted,
    fontFamily: "Inter_500Medium",
  },
  virtualStats: {
    width: "100%",
    minHeight: 11,
    fontSize: 8,
    textAlign: "center",
    fontFamily: "Cinzel_700Bold",
  },
  profileContent: {
    paddingBottom: 24,
  },

  // Profile
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  onlineRow: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginBottom: 12, paddingVertical: 8,
    paddingHorizontal: 12, borderRadius: 12,
    backgroundColor: Colors.game.surface,
    borderWidth: 1, borderColor: Colors.game.gold + "22",
  },
  onlineDot: { width: 8, height: 8, borderRadius: 4 },
  onlineStatus: { fontSize: 11, fontFamily: "Inter_500Medium", color: Colors.game.textDim },
  onlineActionBtn: {
    borderRadius: 8, borderWidth: 1,
    borderColor: Colors.game.border,
    paddingHorizontal: 9, paddingVertical: 5,
  },
  onlineActionTxt: { fontSize: 10, fontFamily: "Cinzel_700Bold", color: Colors.game.textDim },
  lifetimeRow: {
    flexDirection: "row", alignItems: "center",
    marginBottom: 12, borderRadius: 12,
    backgroundColor: Colors.game.surface,
    borderWidth: 1, borderColor: Colors.game.gold + "22",
    overflow: "hidden",
  },
  lifetimeStat: { flex: 1, alignItems: "center", paddingVertical: 12, gap: 3 },
  lifetimeDivider: { width: 1, height: "100%", backgroundColor: Colors.game.border },
  lifetimeVal: { fontSize: 22, fontFamily: "Cinzel_700Bold", color: Colors.game.gold },
  lifetimeLabel: { fontSize: 10, fontFamily: "Inter_500Medium", color: Colors.game.textMuted, letterSpacing: 0.5 },
  nameLabel: {
    fontSize: 10, fontFamily: "Inter_600SemiBold",
    color: Colors.game.textMuted, letterSpacing: 2,
  },
  levelRow: { flexDirection: "row", alignItems: "baseline" },
  lvLabel: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.game.textDim },
  lvValue: { fontSize: 34, fontFamily: "Cinzel_700Bold", color: Colors.game.gold, lineHeight: 38 },
  goldBlock: { flexDirection: "row", alignItems: "center", gap: 7 },
  goldCoin: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: Colors.game.gold,
    alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: "#94501A",
  },
  goldCoinText: { fontSize: 10, fontFamily: "Cinzel_700Bold", color: "#3D1D08" },
  goldVal: { fontSize: 20, fontFamily: "Cinzel_700Bold", color: Colors.game.gold },
  xpRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  xpGem: {
    width: 18, height: 18, borderRadius: 4,
    backgroundColor: Colors.game.purple,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1.5, borderColor: "#6b21a8",
  },
  xpGemText: { fontSize: 8, fontFamily: "Cinzel_700Bold", color: "#e9d5ff" },
  xpTrack: {
    flex: 1,
  },
  nameBanner: { marginBottom: 6, alignSelf: "flex-start" },
  chevronIcon: { marginLeft: 4 },
  xpNums: { fontSize: 10, fontFamily: "Inter_500Medium", color: Colors.game.textMuted },
  pendingBanner: {
    backgroundColor: "rgba(128,96,192,0.15)",
    borderRadius: 12, padding: 10,
    borderWidth: 1, borderColor: Colors.game.purple,
    alignItems: "center", marginBottom: 6,
  },
  buffBadge: {
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  buffText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
  },
  pendingText: { fontSize: 13, fontFamily: "Cinzel_700Bold", color: Colors.game.purpleLight },
  divider: { height: 1, backgroundColor: Colors.game.border, marginVertical: 8 },
  statGrid: { gap: 10, marginBottom: 16 },
  statCard: {
    backgroundColor: Colors.game.surface,
    borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: Colors.game.gold + "22", gap: 8,
  },
  statCardTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  statIcon: { fontSize: 20 },
  statInfo: { flex: 1 },
  statName: { fontSize: 13, fontFamily: "Cinzel_700Bold" },
  statDesc: { fontSize: 11, fontFamily: "Inter_400Regular", color: Colors.game.textMuted },
  statDerived: { fontSize: 10, fontFamily: "Inter_500Medium", opacity: 0.75, marginTop: 2 },
  statVal: { fontSize: 26, fontFamily: "Cinzel_700Bold" },
  allocBtn: {
    borderWidth: 1, borderRadius: 8,
    paddingVertical: 7, alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  allocBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },

  // Inventory empty state
  emptyInv: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingVertical: 60,
  },
  inventoryLoading: {
    flex: 1,
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  inventoryLoadingText: {
    color: Colors.game.gold,
    fontFamily: "Cinzel_700Bold",
    fontSize: 11,
    letterSpacing: 1.2,
  },
  inventoryLoadingSub: {
    color: Colors.game.textMuted,
    fontFamily: "Inter_400Regular",
    fontSize: 10,
  },
  emptyInvText: {
    fontSize: 15,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
  },
  emptyInvSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },

  // Type sections
  typeSection: {
    marginBottom: 18,
    gap: 10,
  },
  // Multi-select batch action UI
  batchBar: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: Colors.game.surfaceAlt,
    borderBottomWidth: 1, borderBottomColor: Colors.game.border,
  },
  batchCount: { fontSize: 11, fontFamily: "Cinzel_700Bold", color: Colors.game.textDim },
  batchBtn: {
    borderRadius: 8, borderWidth: 1.5,
    paddingHorizontal: 10, paddingVertical: 6,
    alignItems: "center",
  },
  batchBtnDisabled: { opacity: 0.35 },
  batchBtnTxt: { fontSize: 10, fontFamily: "Cinzel_700Bold" },
  selectToggleBtn: {
    marginTop: 10,
  },
  selectToggleTxt: { fontSize: 10, letterSpacing: 0.8 },
  batchMsgBar: {
    backgroundColor: "rgba(34,197,94,0.12)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(34,197,94,0.25)",
    alignItems: "center",
  },
  batchMsgText: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.green,
  },
  invSlotWrapSelected: { opacity: 0.9 },
  checkOverlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  checkOverlayActive: { backgroundColor: "rgba(0,0,0,0.45)" },
  checkMark: { fontSize: 24, color: Colors.game.green, fontFamily: "Cinzel_700Bold" },

  typeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: Colors.game.surface,
  },
  typeHeaderIcon: { fontSize: 16 },
  typeHeaderName: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
    letterSpacing: 1.5,
    flex: 1,
  },
  typeHeaderBadge: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    minWidth: 24,
    alignItems: "center",
  },
  typeHeaderBadgeText: {
    fontSize: 9,
    fontFamily: "Cinzel_700Bold",
    color: "#000",
  },
  inventoryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  invSlotWrap: { alignItems: "center", gap: 4 },
  countBadge: {
    borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2,
    minWidth: 24, alignItems: "center",
  },
  countText: { fontSize: 9, fontFamily: "Cinzel_700Bold", color: "#000" },
  typeLabel: { alignItems: "center", width: 72 },
  typeLabelText: {
    fontSize: 9, fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted, letterSpacing: 0.5, textAlign: "center",
  },

  // Equipment slot sections
  equipSlotSection: { marginBottom: 10, gap: 6 },
  equipSlotHeader: {
    flexDirection: "row", alignItems: "center",
    gap: 8, paddingHorizontal: 4, paddingVertical: 6,
  },
  equipSlotIcon: { fontSize: 14 },
  equipSlotName: {
    fontSize: 10, fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted, letterSpacing: 1.5, flex: 1,
  },
  equipSlotCount: {
    fontSize: 10, fontFamily: "Inter_500Medium",
    color: Colors.game.textDim,
  },
  equipSlotChevron: {
    fontSize: 10, color: Colors.game.textDim,
    marginLeft: 4,
  },
  equipRarityGroup: { marginBottom: 6 },
  equipRarityHeader: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 4, paddingHorizontal: 6,
    borderBottomWidth: 1, marginBottom: 4,
  },
  equipRarityHeaderText: {
    fontSize: 9, fontFamily: "Cinzel_700Bold",
    letterSpacing: 1.2,
  },
  equipCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: Colors.game.surface,
    borderRadius: 14, borderWidth: 1,
    paddingVertical: 8, paddingHorizontal: 10, gap: 12,
  },
  equipCardImg: { alignItems: "center", justifyContent: "center" },
  equipCardRight: { flex: 1, gap: 5 },
  equipTagRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  equipTag: {
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 5, borderWidth: 1,
  },
  equipTagText: { fontSize: 8, fontFamily: "Cinzel_700Bold", letterSpacing: 0.8 },
  equipCardName: {
    fontSize: 13, fontFamily: "Cinzel_700Bold",
    letterSpacing: 0.2,
  },
  equipStatRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  equipStatText: { fontSize: 10, fontFamily: "Inter_500Medium" },

  // Section-based inventory grid
  sectionBlock: {
    marginBottom: 12,
    gap: 8,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: Colors.game.surface,
  },
  sectionIcon: { fontSize: 16 },
  sectionName: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
    letterSpacing: 1.5,
    flex: 1,
  },
  sectionCount: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    color: Colors.game.textDim,
  },
  sectionChevron: {
    fontSize: 10,
    color: Colors.game.textDim,
    marginLeft: 4,
  },
  sectionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  equipSubSection: {
    marginBottom: 8,
    gap: 6,
  },
  equipSubHeader: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 1.2,
    paddingHorizontal: 4,
  },
  compactCell: {
    width: "30%",
    flexGrow: 1,
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.game.surface,
    borderRadius: 12,
    padding: 6,
    borderWidth: 1,
    borderColor: Colors.game.border,
  },
  compactCellImg: {
    width: 52,
    height: 52,
    borderRadius: 10,
    borderWidth: 2,
    overflow: "visible",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.game.surfaceAlt,
  },
  compactCellLabel: {
    fontSize: 9,
    fontFamily: "Cinzel_700Bold",
    textAlign: "center",
    letterSpacing: 0.5,
  },
  compactCellSub: {
    fontSize: 8,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
  },
  compactCellBadge: {
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: "center",
  },
  compactCellBadgeText: {
    fontSize: 7,
    fontFamily: "Cinzel_700Bold",
    color: "#000",
    textAlign: "center",
  },

  closeBtn: {
    marginTop: 10,
  },

  // Item detail
  detailOverlay: {
    flex: 1, backgroundColor: "rgba(5,4,3,0.8)",
    justifyContent: "center", alignItems: "center",
    padding: 24,
  },
  detailCardWrap: {
    width: "100%", maxWidth: 340,
  },
  detailPanel: { gap: 12 },
  detailBtnStack: { alignItems: "center", gap: 3 },
  detailImgWrap: { alignItems: "center", marginBottom: 4 },
  detailInfo: { gap: 8 },
  detailName: { fontSize: 15, fontFamily: "Cinzel_700Bold" },
  detailTagRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  detailTag: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 6, borderWidth: 1,
  },
  detailTagTxt: { fontSize: 9, fontFamily: "Cinzel_700Bold", letterSpacing: 1.2 },
  detailDesc: {
    fontSize: 12, fontFamily: "Inter_400Regular",
    color: Colors.game.textDim, lineHeight: 18,
  },
  detailCountRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingTop: 8, borderTopWidth: 1, borderTopColor: Colors.game.border,
  },
  detailCountLabel: {
    fontSize: 10, fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted, letterSpacing: 2,
  },
  detailCount: { fontSize: 22, fontFamily: "Cinzel_700Bold" },
  quickSellBtn: {
    backgroundColor: "rgba(34,197,94,0.10)", borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 14, gap: 3,
    borderWidth: 1, borderColor: Colors.game.green,
    alignItems: "center",
  },
  quickSellTxt: {
    fontSize: 12, fontFamily: "Cinzel_700Bold",
    color: "#E6FFEE", letterSpacing: 1, textAlign: "center",
  },
  quickSellSub: {
    fontSize: 10, fontFamily: "Inter_400Regular",
    color: "#C8E8D2", textAlign: "center",
  },
  qtyBtn: {
    width: 32, height: 32,
    borderRadius: 16,
    backgroundColor: Colors.game.surfaceAlt,
    borderWidth: 1, borderColor: Colors.game.border,
    alignItems: "center", justifyContent: "center",
  },
  qtyBtnDisabled: { opacity: 0.35 },
  qtyBtnTxt: { fontSize: 16, fontFamily: "Cinzel_700Bold", color: Colors.game.text },
  qtyValue: { fontSize: 15, fontFamily: "Cinzel_700Bold", color: Colors.game.text, minWidth: 36, textAlign: "center" },
  listAhBtn: {
    backgroundColor: "rgba(224,138,46,0.10)", borderRadius: 12,
    paddingVertical: 11, alignItems: "center",
    borderWidth: 1, borderColor: Colors.game.gold,
  },
  listAhTxt: {
    fontSize: 11, fontFamily: "Cinzel_700Bold",
    color: Colors.game.gold, letterSpacing: 1.5,
  },
  detailClose: {
    backgroundColor: Colors.game.surface, borderRadius: 12,
    paddingVertical: 12, alignItems: "center",
    borderWidth: 1, borderColor: Colors.game.border,
  },
  detailCloseTxt: { fontSize: 12, fontFamily: "Cinzel_700Bold", color: Colors.game.textMuted, letterSpacing: 2 },
});
