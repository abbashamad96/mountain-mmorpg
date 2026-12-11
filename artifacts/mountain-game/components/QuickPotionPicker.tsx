import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Colors from "@/constants/colors";
import { OrnatePanel, FantasyButton } from "@/components/ui";
import { Potion, PotionType, POTION_ICONS, POTION_NAMES } from "@/lib/items";
import { PotionImage } from "./PotionImage";

// ─── Sort helpers ─────────────────────────────────────────────────────────────

const TYPE_ORDER: PotionType[] = ["Gold", "XP", "Exploration", "Energy"];
const RARITY_ORDER = ["Common", "Uncommon", "Rare", "Epic", "Elite", "Legendary"];

const TYPE_COLORS: Record<PotionType, string> = {
  Gold:        "#E08A2E",
  XP:          "#A855F7",
  Exploration: "#22C55E",
  Energy:      "#3B82F6",
  Heal:        "#EF4444",
};

type FantasyVariant = "gold" | "amethyst" | "emerald" | "sapphire" | "ruby";
const TYPE_VARIANTS: Record<PotionType, FantasyVariant> = {
  Gold:        "gold",
  XP:          "amethyst",
  Exploration: "emerald",
  Energy:      "sapphire",
  Heal:        "ruby",
};

// ─── Stacking ─────────────────────────────────────────────────────────────────

interface PotionStack {
  rep: Potion;
  count: number;
}

function buildStacks(potionBag: Potion[]): Record<PotionType, PotionStack[]> {
  const map = new Map<string, PotionStack>();
  for (const p of potionBag) {
    if (!("effectPercent" in p)) continue;
    const key = `${p.type}|${p.rarity}|${p.tier}`;
    if (!map.has(key)) map.set(key, { rep: p, count: 0 });
    map.get(key)!.count++;
  }
  const result: Record<PotionType, PotionStack[]> = { Gold: [], XP: [], Exploration: [], Energy: [], Heal: [] };
  for (const stack of map.values()) {
    result[stack.rep.type as PotionType]?.push(stack);
  }
  for (const type of TYPE_ORDER) {
    result[type].sort((a, b) => {
      const ri = RARITY_ORDER.indexOf(a.rep.rarity) - RARITY_ORDER.indexOf(b.rep.rarity);
      return ri !== 0 ? ri : a.rep.tier - b.rep.tier;
    });
  }
  return result;
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface QuickPotionPickerProps {
  potionBag: Potion[];
  onUse: (potion: Potion) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function QuickPotionPicker({ potionBag, onUse }: QuickPotionPickerProps) {
  const [open, setOpen] = useState(false);

  const validBag = useMemo(
    () => potionBag.filter((p) => "effectPercent" in p && p.type !== "Heal"),
    [potionBag]
  );
  const stacks = useMemo(() => buildStacks(potionBag), [potionBag]);
  const total = validBag.length;

  const handleUse = (stack: PotionStack) => {
    onUse(stack.rep);
    // If this was the last of its kind, close if bag now empty
    if (total <= 1) setOpen(false);
  };

  if (total === 0 && !open) {
    return (
      <View style={ss.anchor} pointerEvents="none">
        <View style={[ss.triggerBtn, ss.triggerDisabled]}>
          <Text style={ss.triggerIcon}>🧪</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={ss.anchor} pointerEvents="box-none">

      {/* ── Picker panel (rendered above button) ── */}
      {open && (
        <OrnatePanel style={ss.panel} padding={8} corners={false}>
          <Pressable style={ss.closeBtn} onPress={() => setOpen(false)}>
            <Text style={ss.closeText}>✕</Text>
          </Pressable>
          <ScrollView
            style={ss.scroll}
            contentContainerStyle={ss.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {TYPE_ORDER.map((type) => {
              const group = stacks[type];
              if (group.length === 0) return null;
              const tc = TYPE_COLORS[type];
              return (
                <View key={type} style={ss.section}>
                  {/* Section header */}
                  <View style={[ss.sectionHeader, { borderLeftColor: tc }]}>
                    <Text style={ss.sectionIcon}>{POTION_ICONS[type]}</Text>
                    <Text style={[ss.sectionLabel, { color: tc }]}>{POTION_NAMES[type]}</Text>
                  </View>

                  {/* Stacks */}
                  {group.map((stack) => {
                    const p = stack.rep;
                    return (
                      <View
                        key={`${p.type}|${p.rarity}|${p.tier}`}
                        style={[ss.row, { borderColor: tc + "33" }]}
                      >
                        {/* Potion image with count badge */}
                        <View style={ss.imgWrap}>
                          <PotionImage type={p.type as any} rarity={p.rarity as any} tier={p.tier as any} size={36} compact />
                          {stack.count > 1 && (
                            <View style={ss.countBadge}>
                              <Text style={ss.countText}>×{stack.count}</Text>
                            </View>
                          )}
                        </View>

                        {/* Info */}
                        <View style={ss.rowInfo}>
                          <Text style={ss.rowRarity} numberOfLines={1}>{p.rarity}</Text>
                          <Text style={ss.rowDetail} numberOfLines={1}>
                            {p.type === "Energy"
                              ? `T${p.tier} · +${p.effectPercent} energy`
                              : `T${p.tier} · +${p.effectPercent}% · ${Math.floor(p.durationSeconds / 60)}m`}
                          </Text>
                        </View>

                        {/* USE */}
                        <FantasyButton
                          label="USE"
                          variant={TYPE_VARIANTS[type]}
                          size="sm"
                          onPress={() => handleUse(stack)}
                        />
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>
        </OrnatePanel>
      )}

      {/* ── Trigger button ── */}
      <Pressable
        style={[ss.triggerBtn, open && ss.triggerActive]}
        onPress={() => setOpen((v) => !v)}
      >
        <Text style={ss.triggerIcon}>🧪</Text>
      </Pressable>

    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const PANEL_WIDTH = 260;

const ss = StyleSheet.create({
  // Anchor — absolutely positioned in parent
  anchor: {
    position: "relative",
    alignItems: "flex-start",
    zIndex: 20,
  },

  // Floating trigger button
  triggerBtn: {
    width: 44, height: 44,
    borderRadius: 22,
    backgroundColor: Colors.game.surface,
    borderWidth: 1.5,
    borderColor: Colors.game.gold + "55",
    alignItems: "center",
    justifyContent: "center",
  },
  triggerActive: {
    borderColor: Colors.game.gold,
    backgroundColor: Colors.game.gold + "22",
  },
  triggerDisabled: {
    opacity: 0.35,
  },
  triggerIcon: { fontSize: 22, lineHeight: 26 },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: Colors.game.purple,
    borderRadius: 8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.game.purple + "88",
  },
  badgeText: { fontSize: 9, fontFamily: "Cinzel_700Bold", color: "#fff" },

  // Picker panel
  panel: {
    position: "absolute",
    bottom: "100%",
    left: 0,
    width: PANEL_WIDTH,
    height: 380,
    marginBottom: 10,
    zIndex: 30,
  },
  closeBtn: {
    position: "absolute",
    top: 6,
    right: 6,
    zIndex: 40,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.game.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.game.gold + "55",
  },
  closeText: { fontSize: 11, color: Colors.game.text },
  scroll: { flex: 1 },
  scrollContent: { gap: 8, paddingBottom: 12 },

  // Section
  section: { gap: 4 },
  sectionHeader: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingLeft: 6, borderLeftWidth: 2, marginBottom: 2,
  },
  sectionIcon: { fontSize: 13 },
  sectionLabel: { fontSize: 11, fontFamily: "Cinzel_700Bold", letterSpacing: 0.4 },

  // Stack row
  row: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingVertical: 6, paddingHorizontal: 6,
    backgroundColor: Colors.game.surface,
    borderRadius: 10,
    borderWidth: 1,
  },
  imgWrap: { position: "relative" },
  countBadge: {
    position: "absolute", bottom: -3, right: -4,
    backgroundColor: Colors.game.surfaceAlt,
    borderRadius: 6, paddingHorizontal: 3, paddingVertical: 1,
    borderWidth: 1, borderColor: Colors.game.gold + "55",
  },
  countText: { fontSize: 8, fontFamily: "Cinzel_700Bold", color: Colors.game.text },
  rowInfo: { flex: 1, gap: 1 },
  rowRarity: { fontSize: 11, fontFamily: "Cinzel_700Bold", color: Colors.game.text },
  rowDetail: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.game.textDim },
});
