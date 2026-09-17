import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { FantasyButton, OrnatePanel } from "@/components/ui";
import type { PvpBattleLog, PvpBattleResult, PvpBattleState } from "@/context/MultiplayerContext";

export function PvpBattleModal({
  battle,
  logs,
  onAction,
}: {
  battle: PvpBattleState | null;
  logs: PvpBattleLog[];
  onAction: (action: "attack" | "heal", potionId?: string) => void;
}) {
  if (!battle) return null;
  const hpPct = Math.max(0, Math.min(1, battle.hp / Math.max(1, battle.maxHp)));
  const opponentPct = Math.max(0, Math.min(1, battle.opponentHp / Math.max(1, battle.opponentMaxHp)));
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
              <Bar pct={hpPct} color={Colors.game.green} />
              <Text style={styles.hp}>{battle.hp}/{battle.maxHp}</Text>
            </View>
            <Text style={styles.vs}>VS</Text>
            <View style={styles.fighter}>
              <Text style={styles.name}>{battle.opponentName}</Text>
              <Bar pct={opponentPct} color={Colors.game.red} />
              <Text style={styles.hp}>{battle.opponentHp}/{battle.opponentMaxHp}</Text>
            </View>
          </View>
          <View style={styles.turn}>
            <Text style={styles.turnText}>{battle.yourTurn ? "YOUR TURN" : "OPPONENT TURN"}</Text>
          </View>
          <ScrollView style={styles.log} contentContainerStyle={styles.logContent}>
            {logs.map((line, index) => (
              <Text key={`${index}-${line.attacker}`} style={styles.logLine}>
                {line.attacker === battle.opponentName.toLowerCase() ? "Opponent" : line.attacker === battle.opponentName ? line.attacker : "You"}
                {line.blocked ? " was blocked" : ` dealt ${line.damage} damage`}
              </Text>
            ))}
          </ScrollView>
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
              label="HEAL"
              variant="emerald"
              size="sm"
              fullWidth
              disabled={!battle.yourTurn || battle.yourPotionIds.length === 0}
              onPress={() => onAction("heal")}
            />
          </View>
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
  const recoveredLoot = mortem?.recoveredLoot;
  const lostLoot = mortem?.lostLoot;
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
              : "You were ejected from the dungeon. Half of your remaining dungeon loot was recovered; the other half went to the winner."}
          </Text>
          {victory && wonLoot && (
            <LootSummary title="WON LOOT" summary={wonLoot} color={Colors.game.gold} />
          )}
          {!victory && mortem && (
            <View style={styles.summaryStack}>
              <LootSummary title="RECOVERED" summary={recoveredLoot} color={Colors.game.green} goldOverride={mortem.goldKept} />
              <LootSummary title="LOST" summary={lostLoot} color={Colors.game.red} goldOverride={mortem.goldLost ?? mortem.lostGold} />
            </View>
          )}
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
  overlay: { flex: 1, backgroundColor: "rgba(7,4,9,0.88)", justifyContent: "center", padding: 18 },
  panel: { width: "100%", maxWidth: 520, alignSelf: "center" },
  content: { gap: 10 },
  kicker: { color: Colors.game.gold, fontFamily: "Inter_700Bold", fontSize: 12, letterSpacing: 2, textAlign: "center" },
  title: { color: Colors.game.text, fontFamily: "Inter_700Bold", fontSize: 20, textAlign: "center" },
  subtitle: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 11, textAlign: "center" },
  fighters: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  fighter: { flex: 1, gap: 4 },
  name: { color: Colors.game.text, fontFamily: "Inter_700Bold", fontSize: 11, textAlign: "center" },
  vs: { color: Colors.game.gold, fontFamily: "Inter_700Bold", fontSize: 12 },
  barTrack: { backgroundColor: Colors.game.surface, borderRadius: 5, height: 10, overflow: "hidden" },
  barFill: { borderRadius: 5, height: "100%" },
  hp: { color: Colors.game.textDim, fontFamily: "Inter_500Medium", fontSize: 10, textAlign: "center" },
  turn: { backgroundColor: Colors.game.surfaceAlt, borderRadius: 8, padding: 8 },
  turnText: { color: Colors.game.goldLight, fontFamily: "Inter_700Bold", fontSize: 11, textAlign: "center", letterSpacing: 1 },
  log: { backgroundColor: Colors.game.backgroundDeep, borderRadius: 8, maxHeight: 110 },
  logContent: { padding: 8, gap: 3 },
  logLine: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 10 },
  actions: { gap: 8 },
  outcomeText: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 12, lineHeight: 18, textAlign: "center", marginVertical: 8 },
  detailText: { color: Colors.game.goldLight, fontFamily: "Inter_500Medium", fontSize: 11, lineHeight: 17, textAlign: "center" },
  summaryStack: { gap: 8, width: "100%" },
  summaryCard: { backgroundColor: Colors.game.surfaceAlt, borderRadius: 8, padding: 9, gap: 3 },
  summaryTitle: { fontFamily: "Inter_700Bold", fontSize: 10, letterSpacing: 1, textAlign: "center" },
  summaryLine: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 10, lineHeight: 15, textAlign: "center" },
});