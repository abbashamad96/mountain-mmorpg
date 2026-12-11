import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { FantasyButton, OrnatePanel } from "@/components/ui";
import type { PvpBattleLog, PvpBattleResult, PvpBattleState, PvpLootSummary } from "@/context/MultiplayerContext";
import type { GameItem, ItemChest, MaterialEntry, Potion } from "@/context/GameContext";
import type { GatheringTool } from "@/lib/tools";
import { LootGrid } from "@/components/DungeonExitModal";

export function PvpBattleModal({
  battle,
  logs,
  waitingUntil,
  onAction,
}: {
  battle: PvpBattleState | null;
  logs: PvpBattleLog[];
  waitingUntil?: number;
  onAction: (action: "attack" | "heal", potionId?: string) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [showPotionPicker, setShowPotionPicker] = useState(false);
  const floatingOpacity = useRef(new Animated.Value(0)).current;
  const floatingY = useRef(new Animated.Value(0)).current;
  const latestLog = logs[logs.length - 1];

  useEffect(() => {
    if (!battle && !waitingUntil) return;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [battle?.battleId, waitingUntil]);

  useEffect(() => {
    setShowPotionPicker(false);
  }, [battle?.battleId, battle?.actionDeadline]);

  useEffect(() => {
    if (!latestLog) return;
    floatingOpacity.stopAnimation();
    floatingY.stopAnimation();
    floatingOpacity.setValue(1);
    floatingY.setValue(0);
    Animated.parallel([
      Animated.timing(floatingOpacity, {
        toValue: 0,
        duration: 900,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(floatingY, {
        toValue: -24,
        duration: 900,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [floatingOpacity, floatingY, latestLog?.eventId]);

  if (!battle) {
    if (!waitingUntil) return null;
    const remaining = Math.max(0, waitingUntil - now);
    const progress = Math.max(0, Math.min(1, remaining / 10_000));
    return (
      <Modal transparent visible animationType="fade">
        <View style={styles.overlay}>
          <OrnatePanel style={styles.panel} contentStyle={styles.content} padding={22} glow>
            <Text style={styles.kicker}>OMINOUS DUEL</Text>
            <Text style={styles.title}>Waiting for the other player</Text>
            <Text style={styles.outcomeText}>
              You entered the matched dungeon encounter first. The duel begins when your opponent joins.
            </Text>
            <View style={styles.timerBlock}>
              <View style={styles.timerTrack}>
                <View style={[styles.timerFill, { width: `${progress * 100}%` }]} />
              </View>
              <Text style={styles.timerText}>{Math.ceil(remaining / 1000)}s remaining</Text>
            </View>
          </OrnatePanel>
        </View>
      </Modal>
    );
  }

  const hpPct = Math.max(0, Math.min(1, battle.hp / Math.max(1, battle.maxHp)));
  const opponentPct = Math.max(0, Math.min(1, battle.opponentHp / Math.max(1, battle.opponentMaxHp)));
  const actionRemaining = Math.max(0, battle.actionDeadline - now);
  const actionProgress = Math.max(0, Math.min(1, actionRemaining / Math.max(1, battle.actionDuration)));
  const canHeal = battle.yourTurn && !battle.healUsed && battle.yourPotions.length > 0;
  const isOpponentAttack = latestLog
    ? latestLog.attacker.trim().toLowerCase() === battle.opponentName.trim().toLowerCase()
    : false;
  const logColor = isOpponentAttack ? Colors.game.redLight : Colors.game.greenLight;
  const floatingColor = latestLog?.blocked ? Colors.game.blueLight : Colors.game.redLight;
  const damageLabel = latestLog?.blocked ? "BLOCKED" : `-${latestLog?.damage ?? 0} HP`;
  return (
    <Modal transparent visible animationType="fade">
      <View style={styles.overlay}>
        <OrnatePanel style={styles.panel} contentStyle={styles.content} padding={18} glow>
          <Text style={styles.kicker}>LIVE PVP DUEL</Text>
          <Text style={styles.title}>Against {battle.opponentName}</Text>
          <Text style={styles.subtitle}>Level {battle.opponentLevel} · server timer 3.5s</Text>
          <View style={styles.fighters}>
            <View style={styles.fighter}>
              <Text style={styles.name}>YOU</Text>
              <View style={styles.barZone}>
                {latestLog && isOpponentAttack && (
                  <Animated.Text style={[styles.floatingDamage, { color: floatingColor, opacity: floatingOpacity, transform: [{ translateY: floatingY }] }]}>
                    {damageLabel}
                  </Animated.Text>
                )}
                <Bar pct={hpPct} color={Colors.game.green} />
              </View>
              <Text style={styles.hp}>{battle.hp.toLocaleString()} / {battle.maxHp.toLocaleString()} HP</Text>
            </View>
            <Text style={styles.vs}>VS</Text>
            <View style={styles.fighter}>
              <Text style={styles.name}>{battle.opponentName}</Text>
              <View style={styles.barZone}>
                {latestLog && !isOpponentAttack && (
                  <Animated.Text style={[styles.floatingDamage, { color: floatingColor, opacity: floatingOpacity, transform: [{ translateY: floatingY }] }]}>
                    {damageLabel}
                  </Animated.Text>
                )}
                <Bar pct={opponentPct} color={Colors.game.red} />
              </View>
              <Text style={styles.hp}>{battle.opponentHp.toLocaleString()} / {battle.opponentMaxHp.toLocaleString()} HP</Text>
            </View>
          </View>
          <View style={styles.turn}>
            <Text style={styles.turnText}>{battle.yourTurn ? "YOUR TURN" : "OPPONENT TURN"}</Text>
          </View>
          <View style={styles.timerBlock}>
            <View style={styles.timerTrack}>
              <View style={[styles.timerFill, { width: `${actionProgress * 100}%` }]} />
            </View>
            <Text style={styles.timerText}>
              {Math.ceil(actionRemaining / 1000)}s to {battle.yourTurn ? "act" : "opponent action"}
            </Text>
          </View>
          <View style={styles.log}>
            {logs.map((line) => {
              const lineIsOpponentAttack = line.attacker.trim().toLowerCase() === battle.opponentName.trim().toLowerCase();
              return (
                <Text key={line.eventId} style={[styles.logLine, { color: lineIsOpponentAttack ? Colors.game.redLight : Colors.game.greenLight }]}>
                  {lineIsOpponentAttack ? "OPPONENT" : "YOU"}
                  {line.blocked ? " was blocked" : ` dealt ${line.damage} damage`}
                </Text>
              );
            })}
          </View>
          {!showPotionPicker ? (
            <View style={styles.actions}>
              <FantasyButton
                label="ATTACK"
                variant="ruby"
                size="md"
                fullWidth
                disabled={!battle.yourTurn}
                onPress={() => onAction("attack")}
              />
              <FantasyButton
                label={battle.healUsed ? "HEAL USED" : "HEAL"}
                variant="emerald"
                size="sm"
                fullWidth
                disabled={!canHeal}
                onPress={() => setShowPotionPicker(true)}
              />
            </View>
          ) : (
            <View style={styles.potionPicker}>
              <Text style={styles.pickerTitle}>SELECT A POTION</Text>
              {battle.yourPotions.map((potion) => (
                <Pressable
                  key={potion.id}
                  onPress={() => {
                    setShowPotionPicker(false);
                    onAction("heal", potion.id);
                  }}
                  style={({ pressed }) => [styles.potionRow, pressed && styles.potionRowPressed]}
                >
                  <Text style={styles.potionIcon}>💊</Text>
                  <View style={styles.potionCopy}>
                    <Text style={styles.potionName}>{potion.rarity} T{potion.tier}</Text>
                    <Text style={styles.potionEffect}>Restores {potion.effectPercent}% HP</Text>
                  </View>
                </Pressable>
              ))}
              <FantasyButton label="CANCEL" variant="dark" size="sm" fullWidth onPress={() => setShowPotionPicker(false)} />
            </View>
          )}
        </OrnatePanel>
      </View>
    </Modal>
  );
}

export function PvpOutcomeModal({
  result,
  onClose,
}: {
  result: PvpBattleResult | null;
  onClose: () => void;
}) {
  if (!result) return null;
  const victory = result.outcome === "victory";
  const mortem = result.postMortem as any;
  const wonLoot = result.lootSummary;
  const lostLoot = mortem?.lostLoot;
  const recoveredLoot = mortem?.recoveredLoot;
  const gridData = (summary?: PvpLootSummary) => ({
    materials: (summary?.materials ?? []) as MaterialEntry[],
    items: (summary?.items ?? []) as GameItem[],
    chests: (summary?.chests ?? []) as ItemChest[],
    potions: (summary?.potions ?? []) as Potion[],
    tools: (summary?.tools ?? []) as GatheringTool[],
  });
  return (
    <Modal transparent visible animationType="fade">
      <View style={styles.overlay}>
        <OrnatePanel style={styles.panel} contentStyle={styles.content} padding={22} glow>
          <Text style={[styles.kicker, { color: victory ? Colors.game.gold : Colors.game.red }]}>
            {victory ? "DUEL VICTORY" : "DUEL DEFEAT"}
          </Text>
          <Text style={styles.title}>{victory ? `You defeated ${result.opponent}` : `Defeated by ${result.opponent}`}</Text>
          <Text style={styles.outcomeText}>
            {victory
              ? "The defeated player's lost dungeon loot was transferred to your run."
              : "You were ejected from the dungeon. The summary shows what was lost and what you managed to bring out."}
          </Text>
          <ScrollView style={styles.outcomeScroll} showsVerticalScrollIndicator={false}>
            {victory && wonLoot && (
              <>
                <LootSummary title="WON LOOT" summary={wonLoot} color={Colors.game.gold} />
                <LootGrid {...gridData(wonLoot)} label="WON LOOT" />
              </>
            )}
            {!victory && mortem && (
              <>
                <LootSummary
                  title="LOST LOOT"
                  summary={lostLoot}
                  color={Colors.game.red}
                  goldOverride={mortem.goldLost ?? mortem.lostGold}
                />
                <LootGrid {...gridData(lostLoot)} label="LOST LOOT" />
                <LootSummary title="RECOVERED LOOT" summary={recoveredLoot} color={Colors.game.greenLight} />
                <LootGrid {...gridData(recoveredLoot)} label="RECOVERED LOOT" />
              </>
            )}
          </ScrollView>
          <FantasyButton label="CONTINUE" variant={victory ? "gold" : "dark"} size="md" fullWidth onPress={onClose} />
        </OrnatePanel>
      </View>
    </Modal>
  );
}

function LootSummary({
  title,
  summary,
  color,
  goldOverride,
}: {
  title: string;
  summary?: any;
  color: string;
  goldOverride?: number;
}) {
  const materials = Array.isArray(summary?.materials)
    ? summary.materials.reduce((sum: number, entry: any) => sum + Number(entry?.count ?? 0), 0)
    : 0;
  const items = Array.isArray(summary?.items) ? summary.items.length : 0;
  const chests = Array.isArray(summary?.chests) ? summary.chests.length : 0;
  const potions = Array.isArray(summary?.potions) ? summary.potions.length : 0;
  const tools = Array.isArray(summary?.tools) ? summary.tools.length : 0;
  return (
    <View style={styles.summaryCard}>
      <Text style={[styles.summaryTitle, { color }]}>{title}</Text>
      <Text style={styles.summaryLine}>
        {Number(goldOverride ?? summary?.gold ?? 0).toLocaleString()} dungeon gold ·{" "}
        {materials} materials · {items} equipment · {chests} chests · {potions} potions · {tools} tools
      </Text>
    </View>
  );
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(5,4,3,0.88)", justifyContent: "center", padding: 18 },
  panel: { width: "100%", maxWidth: 520, alignSelf: "center" },
  content: { gap: 10 },
  kicker: { color: Colors.game.gold, fontFamily: "Cinzel_700Bold", fontSize: 12, letterSpacing: 2, textAlign: "center" },
  title: { color: Colors.game.text, fontFamily: "Cinzel_700Bold", fontSize: 20, textAlign: "center" },
  subtitle: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 11, textAlign: "center" },
  fighters: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  fighter: { flex: 1, gap: 4 },
  barZone: { position: "relative" },
  name: { color: Colors.game.text, fontFamily: "Cinzel_700Bold", fontSize: 11, textAlign: "center" },
  vs: { color: Colors.game.gold, fontFamily: "Cinzel_700Bold", fontSize: 12 },
  barTrack: { backgroundColor: Colors.game.surface, borderRadius: 5, height: 10, overflow: "hidden" },
  barFill: { borderRadius: 5, height: "100%" },
  hp: { color: Colors.game.text, fontFamily: "Cinzel_700Bold", fontSize: 10, textAlign: "center" },
  floatingDamage: { position: "absolute", left: 0, right: 0, top: -18, zIndex: 2, fontFamily: "Cinzel_700Bold", fontSize: 13, textAlign: "center", textShadowColor: Colors.game.backgroundDeep, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  turn: { backgroundColor: Colors.game.surfaceAlt, borderRadius: 8, padding: 8 },
  turnText: { color: Colors.game.goldLight, fontFamily: "Cinzel_700Bold", fontSize: 11, textAlign: "center", letterSpacing: 1 },
  log: { backgroundColor: Colors.game.backgroundDeep, borderRadius: 8, height: 154, padding: 8, gap: 3, overflow: "hidden" },
  logLine: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 10 },
  actions: { gap: 8 },
  timerBlock: { gap: 4, marginTop: 2 },
  timerTrack: { height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: Colors.game.surface },
  timerFill: { height: "100%", borderRadius: 3, backgroundColor: Colors.game.gold },
  timerText: { color: Colors.game.textDim, fontFamily: "Inter_500Medium", fontSize: 10, textAlign: "right" },
  potionPicker: { gap: 7 },
  pickerTitle: { color: Colors.game.gold, fontFamily: "Cinzel_700Bold", fontSize: 11, letterSpacing: 1, textAlign: "center" },
  potionRow: { flexDirection: "row", alignItems: "center", gap: 9, padding: 9, borderRadius: 8, backgroundColor: Colors.game.surfaceAlt, borderWidth: 1, borderColor: Colors.game.green + "55" },
  potionRowPressed: { backgroundColor: Colors.game.green + "22" },
  potionIcon: { fontSize: 20 },
  potionCopy: { flex: 1, gap: 2 },
  potionName: { color: Colors.game.text, fontFamily: "Cinzel_700Bold", fontSize: 11 },
  potionEffect: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 10 },
  outcomeText: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 12, lineHeight: 18, textAlign: "center", marginVertical: 8 },
  detailText: { color: Colors.game.goldLight, fontFamily: "Inter_500Medium", fontSize: 11, lineHeight: 17, textAlign: "center" },
  summaryStack: { gap: 8, width: "100%" },
  outcomeScroll: { maxHeight: 360, width: "100%" },
  summaryCard: { backgroundColor: Colors.game.surfaceAlt, borderRadius: 8, padding: 9, gap: 3 },
  summaryTitle: { fontFamily: "Cinzel_700Bold", fontSize: 10, letterSpacing: 1, textAlign: "center" },
  summaryLine: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 10, lineHeight: 15, textAlign: "center" },
});