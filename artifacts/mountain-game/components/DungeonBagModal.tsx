import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Colors from "@/constants/colors";
import { useGame, RARITY_COLORS, RARITIES, MaterialEntry, GameItem, Potion } from "@/context/GameContext";
import { ItemChest } from "@/context/GameContext";
import { GatheringTool, TOOL_ICONS, TOOL_RARITY_COLORS, formatToolName } from "@/lib/tools";
import { getDungeonMaxHp } from "@/lib/dungeon";
import {
  formatItemName,
  formatPotionName,
  ITEM_RARITY_COLORS,
  ITEM_QUALITY_COLORS,
  ITEM_SLOT_ICONS,
  HEALING_POTION_VALUES,
} from "@/lib/items";
import { MaterialImage } from "./MaterialImage";
import { ItemImage } from "./ItemImage";
import { ChestImage } from "./ChestImage";
import { PotionImage } from "./PotionImage";
import { ToolImage } from "./ToolImage";

// ─── Tab types ────────────────────────────────────────────────────────────────

type Tab = "materials" | "items" | "chests" | "potions" | "tools";

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "materials", label: "Materials", icon: "⛏" },
  { key: "items",     label: "Items",     icon: "⚔" },
  { key: "chests",    label: "Chests",    icon: "📦" },
  { key: "potions",   label: "Potions",   icon: "🧪" },
  { key: "tools",     label: "Tools",     icon: "🛠" },
];

// ─── Props ────────────────────────────────────────────────────────────────────

interface DungeonBagModalProps {
  onClose: () => void;
}

// ─── Sub-views ────────────────────────────────────────────────────────────────

function MaterialsSection({ materials }: { materials: MaterialEntry[] }) {
  if (materials.length === 0) {
    return <EmptyNote text="No materials collected yet." />;
  }
  return (
    <View style={ss.grid}>
      {materials.map((entry) => (
        <View key={entry.key} style={ss.materialCell}>
          <MaterialImage
            type={entry.material.type}
            rarity={entry.material.rarity}
            version={entry.material.version}
            size={48}
          />
          <Text style={[ss.matCount, { color: RARITY_COLORS[entry.material.rarity] }]}>
            ×{entry.count}
          </Text>
          <Text style={ss.matLabel} numberOfLines={1}>
            {entry.material.rarity} {entry.material.type}
          </Text>
        </View>
      ))}
    </View>
  );
}

function ItemsSection({ items }: { items: GameItem[] }) {
  if (items.length === 0) {
    return <EmptyNote text="No equipment found yet." />;
  }
  return (
    <View style={ss.list}>
      {items.map((item) => {
        const rc = ITEM_RARITY_COLORS[item.rarity];
        const qc = ITEM_QUALITY_COLORS[item.quality];
        return (
          <View key={item.id} style={[ss.itemRow, { borderColor: rc + "55" }]}>
            <ItemImage
              slot={item.slot}
              rarity={item.rarity}
              quality={item.quality}
              size={40}
            />
            <View style={ss.itemInfo}>
              <Text style={[ss.itemName, { color: rc }]} numberOfLines={1}>
                {ITEM_SLOT_ICONS[item.slot]} {formatItemName(item)}
              </Text>
              <Text style={[ss.itemSub, { color: qc }]}>
                T{item.tier} · {item.quality} · {item.rarity}
              </Text>
            </View>
            <View style={[ss.readOnlyBadge, { borderColor: Colors.game.border }]}>
              <Text style={ss.readOnlyText}>IN BAG</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function ToolsSection({ tools }: { tools: GatheringTool[] }) {
  if (tools.length === 0) {
    return <EmptyNote text="No tools collected yet." />;
  }
  return (
    <View style={ss.list}>
      {tools.map((tool) => {
        const rc = TOOL_RARITY_COLORS[tool.rarity];
        return (
          <View key={tool.id} style={[ss.itemRow, { borderColor: rc + "55" }]}>
            <ToolImage type={tool.type} rarity={tool.rarity} size={40} compact />
            <View style={ss.itemInfo}>
              <Text style={[ss.itemName, { color: rc }]} numberOfLines={1}>
                {TOOL_ICONS[tool.type]} {formatToolName(tool)}
              </Text>
              <Text style={ss.itemSub}>
                {tool.effectChance}% chance · +{tool.effectMinBonus}–{tool.effectMaxBonus} bonus
              </Text>
            </View>
            <View style={[ss.readOnlyBadge, { borderColor: Colors.game.border }]}>
              <Text style={ss.readOnlyText}>IN BAG</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function ChestsSection({ chests }: { chests: ItemChest[] }) {
  if (chests.length === 0) {
    return <EmptyNote text="No chests collected yet." />;
  }
  return (
    <View style={ss.list}>
      {chests.map((chest) => {
        const rc = RARITY_COLORS[chest.rarity] ?? "#9CA3AF";
        return (
          <View key={chest.id} style={[ss.itemRow, { borderColor: rc + "55" }]}>
            <ChestImage rarity={chest.rarity} tier={chest.tier} size={40} />
            <View style={ss.itemInfo}>
              <Text style={[ss.itemName, { color: rc }]} numberOfLines={1}>
                T{chest.tier} {chest.rarity} Chest
              </Text>
              <Text style={ss.itemSub}>Open after leaving dungeon</Text>
            </View>
            <View style={[ss.readOnlyBadge, { borderColor: Colors.game.border }]}>
              <Text style={ss.readOnlyText}>IN BAG</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

interface PotionsSectionProps {
  potions: Potion[];
  currentHp: number;
  maxHp: number;
  onConsumeHeal: (potion: Potion) => void;
}

function PotionsSection({ potions, currentHp, maxHp, onConsumeHeal }: PotionsSectionProps) {
  if (potions.length === 0) {
    return <EmptyNote text="No potions collected yet." />;
  }
  return (
    <View style={ss.list}>
      {potions.map((potion) => {
        const rc = ITEM_RARITY_COLORS[potion.rarity];
        const isHeal = potion.type === "Heal";
        const healAmount = isHeal
          ? Math.round(maxHp * (potion.effectPercent / 100))
          : 0;
        const alreadyFull = currentHp >= maxHp;

        return (
          <View key={potion.id} style={[ss.itemRow, { borderColor: rc + "55" }]}>
            <PotionImage type={potion.type} rarity={potion.rarity} tier={potion.tier} size={40} />
            <View style={ss.itemInfo}>
              <Text style={[ss.itemName, { color: rc }]} numberOfLines={1}>
                {formatPotionName(potion)}
              </Text>
              {isHeal ? (
                <Text style={[ss.itemSub, { color: Colors.game.green }]}>
                  Heals +{healAmount} HP ({potion.effectPercent}% of max)
                </Text>
              ) : (
                <Text style={ss.itemSub}>Available after leaving dungeon</Text>
              )}
            </View>
            {isHeal ? (
              <Pressable
                style={({ pressed }) => [
                  ss.consumeBtn,
                  { borderColor: alreadyFull ? Colors.game.border : Colors.game.green },
                  pressed && { opacity: 0.7 },
                  alreadyFull && ss.consumeBtnDisabled,
                ]}
                onPress={() => !alreadyFull && onConsumeHeal(potion)}
                disabled={alreadyFull}
                hitSlop={4}
              >
                <Text style={[
                  ss.consumeBtnText,
                  { color: alreadyFull ? Colors.game.textMuted : Colors.game.green },
                ]}>
                  {alreadyFull ? "FULL" : "USE"}
                </Text>
              </Pressable>
            ) : (
              <View style={[ss.readOnlyBadge, { borderColor: Colors.game.border }]}>
                <Text style={ss.readOnlyText}>IN BAG</Text>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

function EmptyNote({ text }: { text: string }) {
  return (
    <View style={ss.emptyWrap}>
      <Text style={ss.emptyText}>{text}</Text>
    </View>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function DungeonBagModal({ onClose }: DungeonBagModalProps) {
  const { gameState, consumeDungeonPotion, setDungeonHp } = useGame();
  const char = gameState.character;

  const [tab, setTab] = useState<Tab>("materials");

  const rarityRank = (r: string) => RARITIES.indexOf(r as (typeof RARITIES)[number]);

  const materials = [...(char.dungeonMaterials ?? [])].sort(
    (a, b) => rarityRank(b.material.rarity) - rarityRank(a.material.rarity)
  );
  const items = [...(char.dungeonItemBag ?? [])].sort((a, b) => {
    const rd = rarityRank(b.rarity) - rarityRank(a.rarity);
    return rd !== 0 ? rd : b.tier - a.tier;
  });
  const chests = [...(char.dungeonChestBag ?? [])].sort((a, b) => {
    const rd = rarityRank(b.rarity) - rarityRank(a.rarity);
    return rd !== 0 ? rd : b.tier - a.tier;
  });
  const potions = [...(char.dungeonPotionBag ?? [])].sort((a, b) => {
    const rd = rarityRank(b.rarity) - rarityRank(a.rarity);
    return rd !== 0 ? rd : b.tier - a.tier;
  });
  const tools = [...(char.dungeonToolBag ?? [])].sort((a, b) => {
    const rd = rarityRank(b.rarity) - rarityRank(a.rarity);
    return rd !== 0 ? rd : b.levelRequirement - a.levelRequirement;
  });

  const maxHp     = getDungeonMaxHp(char);
  const currentHp = char.dungeonCurrentHp ?? 0;

  const tabCounts: Record<Tab, number> = {
    materials: materials.reduce((s, e) => s + e.count, 0),
    items:     items.length,
    chests:    chests.length,
    potions:   potions.length,
    tools:     tools.length,
  };

  function handleConsumeHeal(potion: Potion) {
    const healAmount = Math.round(maxHp * (potion.effectPercent / 100));
    const newHp = Math.min(maxHp, currentHp + healAmount);
    setDungeonHp(newHp);
    consumeDungeonPotion(potion);
  }

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={ss.overlay} onPress={onClose}>
        <Pressable style={ss.sheet} onPress={(e) => e.stopPropagation()}>

          {/* Header */}
          <View style={ss.header}>
            <Text style={ss.title}>🎒 Dungeon Loot</Text>
            <Text style={ss.subtitle}>Read-only · Items saved on exit</Text>
          </View>

          {/* Tabs */}
          <View style={ss.tabRow}>
            {TABS.map(({ key, label, icon }) => {
              const active = tab === key;
              const count = tabCounts[key];
              return (
                <Pressable
                  key={key}
                  style={[ss.tabBtn, active && ss.tabBtnActive]}
                  onPress={() => setTab(key)}
                  hitSlop={4}
                >
                  <Text style={[ss.tabIcon]}>{icon}</Text>
                  <Text style={[ss.tabLabel, active && ss.tabLabelActive]} numberOfLines={1}>
                    {label}
                  </Text>
                  {count > 0 && (
                    <View style={[ss.tabBadge, active && ss.tabBadgeActive]}>
                      <Text style={ss.tabBadgeText}>{count}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

          <View style={ss.divider} />

          {/* Content */}
          <ScrollView
            style={ss.body}
            contentContainerStyle={ss.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {tab === "materials" && <MaterialsSection materials={materials} />}
            {tab === "items"     && <ItemsSection items={items} />}
            {tab === "chests"    && <ChestsSection chests={chests} />}
            {tab === "potions"   && (
              <PotionsSection
                potions={potions}
                currentHp={currentHp}
                maxHp={maxHp}
                onConsumeHeal={handleConsumeHeal}
              />
            )}
            {tab === "tools"     && <ToolsSection tools={tools} />}
          </ScrollView>

          {/* Footer */}
          <View style={ss.footer}>
            {tab === "potions" && (
              <View style={ss.hpInfo}>
                <Text style={ss.hpInfoText}>
                  HP: <Text style={{ color: currentHp / maxHp < 0.35 ? "#EF4444" : Colors.game.green }}>
                    {currentHp}
                  </Text>/{maxHp}
                </Text>
              </View>
            )}
            <Pressable style={ss.closeBtn} onPress={onClose}>
              <Text style={ss.closeBtnText}>CLOSE</Text>
            </Pressable>
          </View>

        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const ss = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Colors.game.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#6D28D9" + "66",
    maxHeight: "80%",
    paddingBottom: 16,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
    alignItems: "center",
    gap: 2,
  },
  title: {
    fontSize: 18,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  subtitle: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
  },
  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 12,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.game.border,
    backgroundColor: Colors.game.background,
    gap: 2,
  },
  tabBtnActive: {
    borderColor: "#6D28D9" + "99",
    backgroundColor: "#6D28D9" + "22",
  },
  tabIcon: {
    fontSize: 14,
  },
  tabLabel: {
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    color: Colors.game.textMuted,
    letterSpacing: 0.3,
  },
  tabLabelActive: {
    color: "#A78BFA",
  },
  tabBadge: {
    backgroundColor: Colors.game.border,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: "center",
  },
  tabBadgeActive: {
    backgroundColor: "#6D28D9" + "55",
  },
  tabBadgeText: {
    fontSize: 9,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.text,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.game.border,
    marginTop: 10,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 12,
    paddingBottom: 4,
  },

  // Materials grid
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  materialCell: {
    width: "22%",
    alignItems: "center",
    gap: 3,
  },
  matCount: {
    fontSize: 13,
    fontFamily: "Cinzel_700Bold",
  },
  matLabel: {
    fontSize: 8,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
    textAlign: "center",
  },

  // Items / Chests / Potions list
  list: {
    gap: 7,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.game.surfaceAlt,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 10,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
  },
  itemSub: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textDim,
  },
  readOnlyBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: Colors.game.background,
  },
  readOnlyText: {
    fontSize: 8,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 0.5,
  },
  consumeBtn: {
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
    minWidth: 44,
  },
  consumeBtnDisabled: {
    opacity: 0.5,
  },
  consumeBtnText: {
    fontSize: 10,
    fontFamily: "Cinzel_700Bold",
    letterSpacing: 1,
  },

  // Footer
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 8,
  },
  hpInfo: {
    alignItems: "center",
  },
  hpInfoText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.game.textDim,
  },
  closeBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.game.border,
    backgroundColor: Colors.game.background,
  },
  closeBtnText: {
    fontSize: 12,
    fontFamily: "Cinzel_700Bold",
    color: Colors.game.textMuted,
    letterSpacing: 2,
  },

  // Empty state
  emptyWrap: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.game.textMuted,
    textAlign: "center",
  },
});
