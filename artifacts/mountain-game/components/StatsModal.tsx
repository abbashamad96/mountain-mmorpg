import { statText } from "@/lib/items";
import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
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
  | "stones";

const INVENTORY_CATEGORIES: { key: InventoryCategory; label: string; icon: string; color: string }[] = [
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

const MAX_INVENTORY_CELLS = 36;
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
    if (visible && defaultTab) setActiveTab(defaultTab);
  }, [visible, defaultTab]);
  useEffect(() => {
    setMaterialCounts(EMPTY_MATERIAL_COUNTS);
    setInventoryReady(true);
  }, [visible]);
  // Keep the first modal frame cheap. Users can expand the sections they need;
  // rendering every section on open forces every splash image to decode at once.
  const [expandedSlots, setExpandedSlots] = useState<Set<string>>(new Set());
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
    if (category === "stones") return materials.filter((e) => isStoneType(e.material.type)).reduce((n, e) => n + e.count, 0);
    const materialType: Record<Exclude<InventoryCategory, "equipment" | "potions" | "chests" | "tools" | "stones">, MaterialType> = {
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
    const materialType: Record<Exclude<InventoryCategory, "equipment" | "potions" | "chests" | "tools" | "stones">, MaterialType> = {
      leather: "Leather", ores: "Ore", wood: "Wood", herbs: "Herb", ruby: "RubyShard",
    };
    const type = materialType[inventoryCategory as keyof typeof materialType];
    const sorted: MaterialEntry[] = [];
    for (const entry of materials) {
      if (
        !entry?.material ||
        (inventoryCategory === "stones" ? !isStoneType(entry.material.type) : entry.material.type !== type) ||
        !isItemRarity(entry.material.rarity) ||
        !isItemTier(entry.material.version) ||
        typeof entry.key !== "string"
      ) continue;
      sorted.push(entry);
      if (sorted.length >= MAX_INVENTORY_CELLS) break;
    }
    return sorted.map((value) => ({ kind: "material" as const, key: value.key, value, count: value.count }));
  }, [activeTab, chestBag, inventoryCategory, inventoryReady, itemBag, materials, potionBag, toolBag]);

  useEffect(() => {
    if (!visible || defaultTab !== "inventory") return;
    let firstPopulated: InventoryCategory = "equipment";
    if (itemBag.length > 0) firstPopulated = "equipment";
    else if (potionBag.length > 0) firstPopulated = "potions";
    else if (chestBag.length > 0) firstPopulated = "chests";
    else if (toolBag.length > 0) firstPopulated = "tools";
    else {
      const firstMaterial = materials.find((entry) => entry?.material?.type);
      const materialCategory: Partial<Record<MaterialType, InventoryCategory>> = {
        Leather: "leather",
        Ore: "ores",
        Wood: "wood",
        Herb: "herbs",
        RubyShard: "ruby",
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

          {/* ── Tabs ────────────────────────────────────────────────────── */}
          <View style={styles.tabBar}>
            <FantasyButton
              style={styles.tabFlex}
              textStyle={styles.tabTxt}
              size="sm"
              variant={activeTab === "inventory" ? "gold" : "dark"}
              label={`ITEMS ${totalItems > 0 ? `(${totalItems})` : ""}`}
              onPress={() => setActiveTab("inventory")}
            />
            <FantasyButton
              style={styles.tabFlex}
              textStyle={styles.tabTxt}
              size="sm"
              variant={activeTab === "equipment" ? "gold" : "dark"}
              label={`GEAR ${Object.keys(char.equippedItems ?? {}).length > 0 ? `(${Object.keys(char.equippedItems ?? {}).length})` : ""}`}
              onPress={() => setActiveTab("equipment")}
            />
            <FantasyButton
              style={styles.tabFlex}
              textStyle={styles.tabTxt}
              size="sm"
              variant={activeTab === "tools" ? "gold" : "dark"}
              label={`TOOLS ${((char.toolBag?.length ?? 0) + Object.keys(char.equippedTools ?? {}).length) > 0 ? `(${(char.toolBag?.length ?? 0) + Object.keys(char.equippedTools ?? {}).length})` : ""}`}
              onPress={() => setActiveTab("tools")}
            />
          </View>

          {/* ── Equipment tab ───────────────────────────────────────────── */}
          {activeTab === "equipment" && (
            <View style={styles.tabContent}>
              <EquipmentTab />
            </View>
          )}

          {/* ── Inventory tab ───────────────────────────────────────────── */}
          {false && activeTab === "inventory" && (
            <View style={styles.virtualInventory}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryRail}
              >
                {INVENTORY_CATEGORIES.map((category) => {
                  const count = inventoryCount(category.key);
                  const active = inventoryCategory === category.key;
                  return (
                    <Pressable
                      key={category.key}
                      style={[
                        styles.categoryChip,
                        active && { borderColor: category.color, backgroundColor: category.color + "18" },
                      ]}
                      onPress={() => setInventoryCategory(category.key)}
                    >
                      <Text style={[styles.categoryIcon, { color: active ? category.color : Colors.game.textMuted }]}>
                        {category.icon}
                      </Text>
                      <Text style={[styles.categoryLabel, active && { color: category.color }]}>
                        {category.label}
                      </Text>
                      <Text style={[styles.categoryCount, active && { color: category.color }]}>
                        {count}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              {multiSelectMode && (
                <View style={styles.virtualBatchBar}>
                  <Text style={styles.batchCount}>{selectedItemIds.size} selected</Text>
                  <View style={{ flex: 1 }} />
                  <FantasyButton
                    size="sm"
                    variant="sapphire"
                    icon="construct"
                    label="SALVAGE"
                    onPress={handleBatchSalvage}
                    disabled={selectedItemIds.size === 0}
                  />
                  <FantasyButton
                    size="sm"
                    variant="ember"
                    icon="cash"
                    label="SELL"
                    onPress={handleBatchSellNpc}
                    disabled={selectedItemIds.size === 0}
                  />
                  <FantasyButton size="sm" variant="dark" icon="close" onPress={exitMultiSelect} />
                </View>
              )}
              <ScrollView
                style={styles.virtualList}
                contentContainerStyle={styles.virtualGrid}
                showsVerticalScrollIndicator={false}
                scrollEnabled={inventoryCells.length > 0}
              >
                {inventoryCells.length === 0 ? (
                  <View style={styles.emptyInv}>
                    <Text style={styles.emptyInvText}>Nothing in this category.</Text>
                    <Text style={styles.emptyInvSub}>Explore the mountain to find more.</Text>
                  </View>
                ) : (
                  <View style={styles.virtualRows}>
                    {inventoryCells.map((cell) => {
                  const value = cell.value as any;
                  const rarity = value.rarity ?? value.material?.rarity ?? "Common";
                  const quality = value.quality as keyof typeof ITEM_QUALITY_COLORS | undefined;
                  const color = ITEM_RARITY_COLORS[rarity as keyof typeof ITEM_RARITY_COLORS]
                    ?? RARITY_COLORS[rarity as keyof typeof RARITY_COLORS]
                    ?? Colors.game.gold;
                  const selected = cell.kind === "equipment" && selectedItemIds.has(value.id);
                  const selectEquipment = () => {
                    if (multiSelectMode && cell.kind === "equipment") {
                      toggleItemSelect(value.id);
                    } else if (cell.kind === "equipment") {
                      setSelectedBagItem(value);
                    } else if (cell.kind === "material") {
                      setSelectedEntry(value);
                    } else if (cell.kind === "potion") {
                      setSelectedPotion(value);
                    } else if (cell.kind === "chest") {
                      setSelectedChest(value);
                    } else if (cell.kind === "tool") {
                      // Tool details are displayed directly on the tile.
                    }
                  };
                  return (
                    <Pressable
                      key={cell.key}
                      style={[styles.virtualCell, selected && styles.invSlotWrapSelected]}
                      onPress={selectEquipment}
                    >
                      <RivetFrame color={selected ? Colors.game.green : color}>
                        {selected && <View style={styles.virtualSelected}><Text style={styles.checkMark}>✓</Text></View>}
                      </RivetFrame>
                      <Text style={[styles.virtualName, { color }]} numberOfLines={2}>
                        {cell.kind === "material"
                          ? `${value.material.rarity} ${value.material.type}`
                          : cell.kind === "chest"
                            ? `${value.rarity} Chest`
                            : cell.kind === "potion"
                              ? `${value.rarity} ${value.type}`
                              : cell.kind === "tool"
                                ? `${value.rarity} ${value.type}`
                                : value.name}
                      </Text>
                      <Text style={styles.virtualDetails} numberOfLines={2}>
                        {cell.kind === "material"
                          ? `T${value.material.version} · ×${cell.count}`
                          : cell.kind === "chest"
                            ? `T${value.tier} · ×${cell.count}`
                            : cell.kind === "potion"
                              ? `T${value.tier} · ${value.effectPercent}% · ×${cell.count}`
                              : cell.kind === "tool"
                                ? `${value.effectMinBonus}–${value.effectMaxBonus} nodes · ${value.effectChance}%`
                                : `T${value.tier} · ${value.quality} · ${value.slot}`}
                      </Text>
                      {cell.kind === "equipment" && (
                        <Text style={[styles.virtualStats, { color: quality ? ITEM_QUALITY_COLORS[quality] : Colors.game.textMuted }]} numberOfLines={1}>
                          {(value.stats?.strength ?? 0) > 0 && `⚔${statText(value, "strength")} `}
                          {(value.stats?.health ?? 0) > 0 && `♥${statText(value, "health")} `}
                          {(value.stats?.defence ?? 0) > 0 && `🛡${statText(value, "defence")} `}
                          {(value.stats?.speed ?? 0) > 0 && `⚡${statText(value, "speed")}`}
                        </Text>
                      )}
                    </Pressable>
                  );
                    })}
                  </View>
                )}
              </ScrollView>
              {(char.itemBag?.length ?? 0) > 0 && (
                <FantasyButton
                  style={styles.selectToggleBtn}
                  textStyle={styles.selectToggleTxt}
                  size="sm"
                  fullWidth
                  variant={multiSelectMode ? "emerald" : "dark"}
                  icon={multiSelectMode ? "checkmark-done" : "checkbox-outline"}
                  label={multiSelectMode ? "EXIT MULTI-SELECT" : "SELECT EQUIPMENT"}
                  onPress={() => multiSelectMode ? exitMultiSelect() : setMultiSelectMode(true)}
                />
              )}
              {batchResult?.open && (
                <BatchResultModal
                  result={batchResult!}
                  onClose={() => setBatchResult(null)}
                />
              )}
            </View>
          )}
          {activeTab === "inventory" && (
            <View style={{ flex: 1 }}>

            {/* ── Batch action bar (multi-select mode) ── */}
            {multiSelectMode && (
              <View style={styles.batchBar}>
                <Pressable onPress={selectedItemIds.size === (char.itemBag?.length ?? 0) ? exitMultiSelect : selectAll}>
                  <Text style={styles.batchCount}>
                    {selectedItemIds.size > 0 ? `${selectedItemIds.size} selected` : "Tap items to select"}
                  </Text>
                </Pressable>
                <View style={{ flex: 1 }} />
                <FantasyButton
                  size="sm"
                  variant="sapphire"
                  icon="construct"
                  label="SALVAGE"
                  onPress={handleBatchSalvage}
                  disabled={selectedItemIds.size === 0}
                />
                <FantasyButton
                  size="sm"
                  variant="ember"
                  icon="cash"
                  label="SELL NPC"
                  onPress={handleBatchSellNpc}
                  disabled={selectedItemIds.size === 0}
                />
                <FantasyButton
                  size="sm"
                  variant="dark"
                  icon="close"
                  onPress={exitMultiSelect}
                />
              </View>
            )}

            {/* ── Batch result modal ── */}
            {batchResult?.open && (
              <BatchResultModal
                result={batchResult!}
                onClose={() => setBatchResult(null)}
              />
            )}

            <ScrollView style={styles.tabContent} contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
              {!inventoryReady ? (
                <View style={styles.inventoryLoading}>
                  <ActivityIndicator size="small" color={Colors.game.gold} />
                  <Text style={styles.inventoryLoadingText}>OPENING INVENTORY v2…</Text>
                  <Text style={styles.inventoryLoadingSub}>Preparing your mountain supplies</Text>
                </View>
              ) : totalItems === 0 ? (
                <View style={styles.emptyInv}>
                  <Text style={styles.emptyInvText}>Your inventory is empty.</Text>
                  <Text style={styles.emptyInvSub}>Gather materials by exploring the mountain.</Text>
                </View>
              ) : (
                <View style={{ flexDirection: "column", gap: 0 }}>
                  {/* ── Materials ── */}
                  {[...(Object.keys(EMPTY_MATERIAL_COUNTS) as MaterialType[]).filter((t) => !isStoneType(t)), "Upgrade Stones" as const].map((type) => {
                    const entries = type === "Upgrade Stones"
                      ? STONE_TYPES.flatMap((t) => groupedInventory[t] ?? [])
                      : groupedInventory[type] ?? [];
                    if (entries.length === 0) return null;
                    const typeColor = type === "Upgrade Stones" ? "#38BDF8" : TYPE_COLORS[type];
                    return (
                      <View key={type} style={styles.typeSection}>
                        <Pressable style={[styles.typeHeader, { borderColor: Colors.game.goldDark }]} onPress={() => toggleSlot(type)}>
                          <Text style={[styles.typeHeaderIcon, { color: typeColor }]}>{type === "Upgrade Stones" ? "🔷" : TYPE_ICONS[type]}</Text>
                          <Text style={[styles.typeHeaderName, { color: typeColor }]}>{type.toUpperCase()}</Text>
                          <View style={[styles.typeHeaderBadge, { backgroundColor: typeColor }]}>
                            <Text style={styles.typeHeaderBadgeText}>×{entries.reduce((s, e) => s + e.count, 0)}</Text>
                          </View>
                          <Ionicons name={expandedSlots.has(type) ? "chevron-down" : "chevron-forward"} size={13} color={Colors.game.textDim} style={styles.chevronIcon} />
                        </Pressable>
                        {expandedSlots.has(type) && (
                        <View style={styles.inventoryGrid}>
                          {entries.map((entry) => {
                            const rc = RARITY_COLORS[entry.material.rarity];
                            return (
                              <Pressable key={entry.key} style={styles.invSlotWrap} onPress={() => setSelectedEntry(entry)}>
                                <RivetFrame color={rc}>
                                  <MaterialImage type={entry.material.type} rarity={entry.material.rarity} version={entry.material.version} size={68} compact animateParticles={false} />
                                </RivetFrame>
                                <View style={[styles.countBadge, { backgroundColor: rc }]}>
                                  <Text style={styles.countText} numberOfLines={1}>×{entry.count}</Text>
                                </View>
                                <View style={styles.typeLabel}>
                                  <Text style={[styles.typeLabelText, { color: rc }]} adjustsFontSizeToFit minimumFontScale={0.7}>
                                    {isStoneType(entry.material.type) ? `${stoneSlot(entry.material.type)} ` : ""}{entry.material.rarity}{entry.material.version > 0 ? ` T${entry.material.version}` : ""}
                                  </Text>
                                </View>
                              </Pressable>
                            );
                          })}
                        </View>)}
                      </View>
                    );
                  })}

                  {/* ── Chests ── */}
                  {chestStacks.length > 0 && (
                    <View style={styles.typeSection}>
                      <Pressable style={[styles.typeHeader, { borderColor: Colors.game.goldDark }]} onPress={() => toggleSlot("Chests")}>
                        <Text style={[styles.typeHeaderIcon, { color: Colors.game.gold }]}>📦</Text>
                        <Text style={[styles.typeHeaderName, { color: Colors.game.gold }]}>CHESTS</Text>
                        <View style={[styles.typeHeaderBadge, { backgroundColor: Colors.game.gold }]}>
                          <Text style={styles.typeHeaderBadgeText}>×{chestStacks.reduce((s, { count }) => s + count, 0)}</Text>
                        </View>
                        <Ionicons name={expandedSlots.has("Chests") ? "chevron-down" : "chevron-forward"} size={13} color={Colors.game.textDim} style={styles.chevronIcon} />
                      </Pressable>
                      {expandedSlots.has("Chests") && (
                      <View style={styles.inventoryGrid}>
                        {chestStacks.map(({ rep, count }) => {
                          const rc = ITEM_RARITY_COLORS[rep.rarity];
                          return (
                            <Pressable key={`${rep.rewardType ?? "standard"}-${rep.rarity}-${rep.tier}`} style={styles.invSlotWrap} onPress={() => setSelectedChest(rep)}>
                              <RivetFrame color={rc}>
                                <ChestImage rarity={rep.rarity} tier={rep.tier} size={68} compact />
                              </RivetFrame>
                              <View style={[styles.countBadge, { backgroundColor: rc }]}>
                                <Text style={styles.countText} numberOfLines={1}>×{count}</Text>
                              </View>
                              <View style={styles.typeLabel}>
                                <Text style={[styles.typeLabelText, { color: rc }]} adjustsFontSizeToFit minimumFontScale={0.7}>
                                  {rep.rewardType ? formatChestName(rep) : `${rep.rarity}\nT${rep.tier}`}
                                </Text>
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>)}
                    </View>
                  )}

                  {/* ── Potions ── */}
                  {potionStacks.length > 0 && (
                    <View style={styles.typeSection}>
                      <Pressable style={[styles.typeHeader, { borderColor: Colors.game.goldDark }]} onPress={() => toggleSlot("Potions")}>
                        <Text style={[styles.typeHeaderIcon, { color: Colors.game.purpleLight }]}>⚗</Text>
                        <Text style={[styles.typeHeaderName, { color: Colors.game.purpleLight }]}>POTIONS</Text>
                        <View style={[styles.typeHeaderBadge, { backgroundColor: Colors.game.purpleLight }]}>
                          <Text style={styles.typeHeaderBadgeText}>×{(char.potionBag?.length ?? 0)}</Text>
                        </View>
                        <Ionicons name={expandedSlots.has("Potions") ? "chevron-down" : "chevron-forward"} size={13} color={Colors.game.textDim} style={styles.chevronIcon} />
                      </Pressable>
                      {expandedSlots.has("Potions") && (
                        <View style={styles.inventoryGrid}>
                          {potionStacks.map(({ rep, count }) => {
                            const rc = ITEM_RARITY_COLORS[rep.rarity];
                            return (
                              <Pressable key={`${rep.type}|${rep.rarity}|${rep.tier}`} style={styles.invSlotWrap} onPress={() => setSelectedPotion(rep)}>
                                <RivetFrame color={rc}>
                                  <PotionImage type={rep.type} rarity={rep.rarity} tier={rep.tier} size={68} compact />
                                </RivetFrame>
                                <View style={[styles.countBadge, { backgroundColor: rc }]}>
                                  <Text style={styles.countText} numberOfLines={1}>×{count}</Text>
                                </View>
                                <View style={styles.typeLabel}>
                                  <Text style={[styles.typeLabelText, { color: rc }]} adjustsFontSizeToFit minimumFontScale={0.7}>
                                    {rep.type}
                                  </Text>
                                  <Text style={[styles.typeLabelText, { color: Colors.game.textDim }]} adjustsFontSizeToFit minimumFontScale={0.7}>
                                    {rep.rarity} · T{rep.tier}
                                  </Text>
                                </View>
                              </Pressable>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  )}

                  {/* ── Equipment ── */}
                  {validItemBag.length > 0 && (() => {
                    const slots = ["Weapon", "Armor", "Boots", "Helmet", "Amulet", "Ring"];
                    const slotIcons: Record<string, string> = { Weapon: "⚔", Armor: "🛡", Boots: "👢", Helmet: "⛑", Amulet: "📿", Ring: "💍" };
                    const slotColors: Record<string, string> = { Weapon: Colors.game.red, Armor: Colors.game.blue, Boots: "#D4A574", Helmet: "#A0A0A0", Amulet: Colors.game.purpleLight, Ring: Colors.game.gold };
                    return (
                      <>
                        {slots.map((slot) => {
                          const items = equipmentBySlot.get(slot) ?? [];
                          if (items.length === 0) return null;
                          const slotColor = slotColors[slot] ?? Colors.game.purpleLight;
                          const isOpen = expandedSlots.has(slot);
                          return (
                            <View key={slot} style={styles.typeSection}>
                              <Pressable style={[styles.typeHeader, { borderColor: Colors.game.goldDark }]} onPress={() => toggleSlot(slot)}>
                                <Text style={[styles.typeHeaderIcon, { color: slotColor }]}>{slotIcons[slot]}</Text>
                                <Text style={[styles.typeHeaderName, { color: slotColor }]}>{slot.toUpperCase()}</Text>
                                <View style={[styles.typeHeaderBadge, { backgroundColor: slotColor }]}>
                                  <Text style={styles.typeHeaderBadgeText}>×{items.length}</Text>
                                </View>
                                <Ionicons name={isOpen ? "chevron-down" : "chevron-forward"} size={13} color={Colors.game.textDim} style={styles.chevronIcon} />
                              </Pressable>
                              {isOpen && (
                                <View style={styles.inventoryGrid}>
                                   {items.map((item) => (
                                     <EquipmentInventoryCell
                                       key={item.id}
                                       item={item}
                                       selected={multiSelectMode && selectedItemIds.has(item.id)}
                                       multiSelectMode={multiSelectMode}
                                       onToggle={toggleItemSelect}
                                       onOpen={openBagItem}
                                     />
                                   ))}
                                </View>
                              )}
                            </View>
                          );
                        })}
                      </>
                    );
                  })()}

                  <View style={{ height: 24 }} />
                </View>
              )}
            </ScrollView>

            {/* ── Select toggle button ── */}
            {validItemBag.length > 0 && (
              <FantasyButton
                style={styles.selectToggleBtn}
                textStyle={styles.selectToggleTxt}
                size="sm"
                fullWidth
                variant={multiSelectMode ? "emerald" : "dark"}
                icon={multiSelectMode ? "checkmark-done" : "checkbox-outline"}
                label={multiSelectMode
                  ? `${selectedItemIds.size} of ${char.itemBag?.length ?? 0} selected — tap to deselect all`
                  : "SELECT ITEMS FOR BATCH ACTION"}
                onPress={() => multiSelectMode ? exitMultiSelect() : setMultiSelectMode(true)}
              />
            )}

            </View>
          )}

          {/* ── Tools tab ─────────────────────────────────────────────── */}
          {activeTab === "tools" && (
            <View style={styles.tabContent}>
              <ToolsTab onListOnAh={onListToolOnAh} />
            </View>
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
