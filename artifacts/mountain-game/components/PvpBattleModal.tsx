import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { FantasyButton, OrnatePanel } from "@/components/ui";
import type { PvpBattleLog, PvpBattleResult, PvpBattleState } from "@/context/MultiplayerContext";

export function PvpBattleModal({
  battle,
  logs,
  onAction,
  potionLabels,
}: {
  battle: PvpBattleState | null;
  logs: PvpBattleLog[];
  onAction: (action: "attack" | "heal", potionId?: string) => void;
  potionLabels: Record<string, string>;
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
          <Text style={styles.subtitle}>Level {battle.opponentLevel} · server timer 1.5s</Text>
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
                {line.automatic ? " (auto)" : ""}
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
            {battle.yourPotionIds.map((id) => (
              <FantasyButton
                key={id}
                label={`HEAL · ${potionLabels[id] ?? "POTION"}`}
                variant="emerald"
                size="sm"
                fullWidth
                disabled={!battle.yourTurn}
                onPress={() => onAction("heal", id)}
              />
            ))}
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
              ? "The defeated player's lost dungeon loot was transferred to your run. Your next 10 explores heal for 2% of max HP."
              : "You were ejected from the dungeon. Half of your remaining dungeon loot was recovered; the other half went to the winner."}
          </Text>
          {!victory && mortem && (
            <Text style={styles.detailText}>
              Lost: {Number(mortem.lostGold ?? 0).toLocaleString()} dungeon gold ·{" "}
              {Array.isArray(mortem.lostMaterials)
                ? mortem.lostMaterials.reduce((sum: number, entry: any) => sum + Number(entry.count ?? 0), 0)
                : 0} materials · {mortem.lostItems ?? 0} equipment · {mortem.lostChests ?? 0} chests
            </Text>
          )}
          <FantasyButton label="CONTINUE" variant={victory ? "gold" : "dark"} size="md" fullWidth onPress={onClose} />
        </OrnatePanel>
      </View>
    </Modal>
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
});