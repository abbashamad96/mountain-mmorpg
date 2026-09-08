import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { GemBar, OrnatePanel, FantasyButton } from "@/components/ui";
import { Quest, QuestReward, QuestState } from "@/context/MultiplayerContext";
import { RARITY_COLORS, RarityName } from "@/context/GameContext";
import { ChestImage } from "@/components/ChestImage";
import { RubyShardSplash } from "@/components/RubyShardSplash";

interface Props {
  visible: boolean;
  state: QuestState | null;
  loading: boolean;
  error: string | null;
  claimed: QuestReward | null;
  onClose: () => void;
  onRefresh: () => void;
  onRefreshQuest: (id: string) => void;
  onAddQuest: () => void;
  onClaim: (id: string) => void;
  onClearError: () => void;
  onClearClaimed: () => void;
}

const formatCountdown = (time: number | null, now: number) => {
  if (!time) return "Ready";
  const seconds = Math.max(0, Math.ceil((time - now) / 1000));
  return `${Math.floor(seconds / 3600)}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
};

const rarityColor = (rarity: string) =>
  RARITY_COLORS[rarity as RarityName] ?? Colors.game.gold;

function groupedChests(reward: QuestReward | undefined) {
  return (reward?.chests ?? []).reduce((parts, chest) => {
    const count = chest.count ?? 1;
    const existing = parts.find(
      (entry) => entry.rarity === chest.rarity && entry.tier === chest.tier,
    );
    if (existing) existing.count += count;
    else parts.push({ rarity: chest.rarity, tier: chest.tier, count });
    return parts;
  }, [] as Array<{ rarity: string; tier: number; count: number }>);
}

function rewardText(reward: QuestReward | undefined) {
  if (!reward) return "No reward details available";
  const chests = groupedChests(reward);
  return [
    reward.xp ? `${reward.xp} XP` : "",
    reward.rubies ? `${reward.rubies} rubies` : "",
    reward.rubyShards ? `${reward.rubyShards} ruby shards` : "",
    ...chests.map(
      (chest) =>
        `${chest.count} ${chest.rarity} T${chest.tier} chest${chest.count === 1 ? "" : "s"}`,
    ),
  ].filter(Boolean).join(" · ") || "Server-selected reward";
}

export function QuestModal(props: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [confirmRefresh, setConfirmRefresh] = useState<string | null>(null);

  useEffect(() => {
    if (!props.visible) return;
    props.onRefresh();
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [props.visible]);

  const state = props.state;
  const active = useMemo(
    () => (state?.quests ?? []).filter((quest) => !quest.completed),
    [state],
  );
  const completed = useMemo(
    () => (state?.quests ?? []).filter((quest) => quest.completed),
    [state],
  );
  const slots = state?.slots ?? 4;
  const pointCap = Math.max(1, state?.pointCap ?? 1);
  const questCount = state?.quests.length ?? 0;

  return (
    <>
      <Modal transparent visible={props.visible} animationType="fade" onRequestClose={props.onClose}>
        <View style={styles.overlay}>
          <OrnatePanel
            accent={Colors.game.gold}
            glow
            padding={14}
            style={styles.panel}
            contentStyle={styles.content}
          >
            <View style={styles.titleRow}>
              <View>
                <Text style={styles.eyebrow}>HEROIC BOARD</Text>
                <Text style={styles.title}>QUESTS</Text>
              </View>
            </View>

            <View style={styles.points}>
              <View style={styles.pointRow}>
                <Text style={styles.pointLabel}>QUEST POINTS</Text>
                <Text style={styles.pointValue}>
                  {state?.points ?? 0} / {pointCap}
                </Text>
              </View>
              <GemBar
                gem="gold"
                height={10}
                progress={(state?.points ?? 0) / pointCap}
              />
              <Text style={styles.timer}>
                {(state?.points ?? 0) >= pointCap
                  ? "Points: Full"
                  : `Next point: ${formatCountdown(state?.nextPointAt ?? null, now)}`}
              </Text>
              <Text style={styles.timer}>
                {questCount >= slots && !state?.nextSlotAt
                  ? "Next quest: Waiting for an empty slot"
                  : `Next quest: ${formatCountdown(state?.nextSlotAt ?? null, now)}`}
              </Text>
            </View>

            {props.error ? (
              <Pressable onPress={props.onClearError} style={styles.error}>
                <Text style={styles.errorText}>{props.error}</Text>
              </Pressable>
            ) : null}

            <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
              <Text style={styles.section}>ACTIVE QUESTS</Text>
              {active.map((quest) => (
                <QuestCard
                  key={quest.id}
                  quest={quest}
                  action="REFRESH"
                   canRefresh={(state?.points ?? 0) >= 1 && !props.loading}
                  onAction={() => setConfirmRefresh(quest.id)}
                />
              ))}
              {Array.from({
                length: Math.max(0, slots - active.length - completed.length),
              }).map((_, index) => (
                <View key={`empty-${index}`} style={styles.empty}>
                  <Text style={styles.emptyText}>EMPTY QUEST SLOT</Text>
                  <Text style={styles.emptyTimer}>
                    {formatCountdown(state?.nextSlotAt ?? null, now)}
                  </Text>
                   {index === 0 && (
                     <Pressable
                       testID="quest-add-button"
                       style={[
                         styles.cardButton,
                         styles.emptyButton,
                         { backgroundColor: Colors.game.gold },
                          ((state?.points ?? 0) < 2 || props.loading) && styles.cardButtonDisabled,
                       ]}
                       onPress={props.onAddQuest}
                        disabled={(state?.points ?? 0) < 2 || props.loading}
                     >
                       <Text style={styles.cardButtonText}>ADD QUEST · 2 POINTS</Text>
                     </Pressable>
                   )}
                </View>
              ))}
              {completed.length > 0 && <Text style={styles.section}>COMPLETED</Text>}
              {completed.map((quest) => (
                <QuestCard
                  key={quest.id}
                  quest={quest}
                  action="COLLECT"
                  canRefresh={!props.loading}
                  onAction={() => props.onClaim(quest.id)}
                />
              ))}
              {props.loading && (
                <Text style={styles.loading}>CONTACTING QUEST BOARD…</Text>
              )}
            </ScrollView>

            <FantasyButton
              testID="quest-close-button"
              style={styles.closeButton}
              size="md"
              fullWidth
              variant="dark"
              icon="close"
              label="CLOSE"
              onPress={props.onClose}
            />
          </OrnatePanel>
        </View>
      </Modal>

      <Confirm
        visible={!!confirmRefresh}
        title="REFRESH QUEST?"
        copy="This spends 1 quest point and instantly replaces this quest. Rewards cannot be changed after collection."
        confirm="REFRESH"
        testID="quest-refresh-confirm-button"
        onCancel={() => setConfirmRefresh(null)}
        onConfirm={() => {
          if (confirmRefresh) props.onRefreshQuest(confirmRefresh);
          setConfirmRefresh(null);
        }}
      />

      <Modal
        transparent
        visible={!!props.claimed}
        animationType="fade"
        onRequestClose={props.onClearClaimed}
      >
        <View style={styles.overlay}>
          <OrnatePanel
            accent={Colors.game.gold}
            glow
            padding={20}
            style={styles.dialog}
            contentStyle={styles.content}
          >
            <Text style={styles.eyebrow}>REWARD COLLECTED</Text>
            <Text style={styles.title}>QUEST COMPLETE</Text>
            <Text style={styles.reward}>{rewardText(props.claimed ?? undefined)}</Text>
            <RewardGrid reward={props.claimed ?? undefined} />
            <Text style={styles.notice}>
              Rewards went to your main inventory. Regular tradable chests remain unopened.
            </Text>
            <Pressable
              testID="quest-reward-close-button"
              style={styles.confirmButton}
              onPress={props.onClearClaimed}
            >
              <Text style={styles.confirmText}>CONTINUE</Text>
            </Pressable>
          </OrnatePanel>
        </View>
      </Modal>
    </>
  );
}

function QuestCard({
  quest,
  action,
  canRefresh = true,
  onAction,
}: {
  quest: Quest;
  action: "REFRESH" | "COLLECT";
  canRefresh?: boolean;
  onAction: () => void;
}) {
  const target = Math.max(1, quest.requirement);
  const progress = Math.min(target, quest.progress);
  const color = rarityColor(quest.rarity);

  return (
    <View
      style={[
        styles.card,
        { borderColor: `${color}CC`, backgroundColor: `${color}18` },
      ]}
    >
      <View style={styles.questTitleRow}>
        <Text style={[styles.questTitle, { color }]} numberOfLines={2}>
          {quest.rarity.toUpperCase()} · T{quest.tier} — {quest.title}
        </Text>
        <View style={[styles.rarityBadge, { backgroundColor: `${color}30`, borderColor: color }]}>
          <Text style={[styles.rarityBadgeText, { color }]}>T{quest.tier}</Text>
        </View>
      </View>
      <Text style={styles.questDescription}>{quest.description}</Text>
      <Text style={[styles.questMeta, { color }]}>
        {progress} / {target}
      </Text>
      <GemBar progress={progress / target} gem="gold" height={8} />
      <Text style={styles.rewardLine}>Reward: {rewardText(quest.reward)}</Text>
      <Pressable
        testID={action === "COLLECT" ? "quest-collect-button" : "quest-refresh-button"}
        style={[styles.cardButton, { backgroundColor: color }, !canRefresh && styles.cardButtonDisabled]}
        onPress={onAction}
        disabled={!canRefresh}
      >
         <Text style={styles.cardButtonText}>
           {action === "REFRESH" ? "REFRESH · 1 POINT" : action}
         </Text>
      </Pressable>
    </View>
  );
}

function RewardGrid({ reward }: { reward: QuestReward | undefined }) {
  const chests = groupedChests(reward);
  const entries = [
    ...(reward?.xp ? [{ key: "xp", label: "Experience", detail: `+${reward.xp} XP`, icon: "✦" }] : []),
    ...(reward?.rubies ? [{ key: "rubies", label: "Rubies", detail: `+${reward.rubies}`, icon: "◆" }] : []),
    ...(reward?.rubyShards
      ? [{ key: "shards", label: "Ruby Shards", detail: `+${reward.rubyShards}`, rubyShard: true as const }]
      : []),
    ...chests.map((chest) => ({
      key: `chest-${chest.rarity}-${chest.tier}`,
      label: `${chest.rarity} chest`,
      detail: `${chest.count} × Tier ${chest.tier}`,
      chest,
    })),
  ];

  return (
    <View style={styles.rewardGrid}>
      {entries.map((entry) => (
        <View key={entry.key} style={styles.rewardTile}>
          {"chest" in entry ? (
            <ChestImage
              rarity={entry.chest.rarity as any}
              tier={entry.chest.tier as any}
              size={54}
              compact
            />
          ) : (
            "rubyShard" in entry ? (
              <RubyShardSplash style={styles.rewardRubyShardSplash} />
            ) : (
              <Text style={styles.rewardIcon}>{entry.icon}</Text>
            )
          )}
          <Text style={styles.rewardTileLabel} numberOfLines={1}>
            {entry.label}
          </Text>
          <Text style={styles.rewardTileDetail}>{entry.detail}</Text>
        </View>
      ))}
    </View>
  );
}

function Confirm({
  visible,
  title,
  copy,
  confirm,
  testID,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  copy: string;
  confirm: string;
  testID: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={styles.overlay}>
        <OrnatePanel
          accent={Colors.game.gold}
          padding={20}
          style={styles.dialog}
          contentStyle={styles.content}
        >
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.notice}>{copy}</Text>
          <Pressable testID={testID} style={styles.confirmButton} onPress={onConfirm}>
            <Text style={styles.confirmText}>{confirm}</Text>
          </Pressable>
          <Pressable testID="quest-confirm-cancel-button" style={styles.cancelButton} onPress={onCancel}>
            <Text style={styles.close}>CANCEL</Text>
          </Pressable>
        </OrnatePanel>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(4,2,9,0.9)",
    justifyContent: "center",
    padding: 16,
  },
  panel: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    maxHeight: "90%",
  },
  dialog: {
    width: "100%",
    maxWidth: 380,
    alignSelf: "center",
  },
  content: { gap: 10 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  eyebrow: { color: Colors.game.textMuted, fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 2 },
  title: { color: Colors.game.gold, fontFamily: "Inter_700Bold", fontSize: 20, letterSpacing: 1 },
  close: { color: Colors.game.textMuted, fontFamily: "Inter_700Bold", fontSize: 10, letterSpacing: 1 },
  points: { backgroundColor: "rgba(201,168,76,0.12)", padding: 10, borderRadius: 9, borderColor: `${Colors.game.gold}66`, borderWidth: 1 },
  pointRow: { flexDirection: "row", justifyContent: "space-between" },
  pointLabel: { color: Colors.game.gold, fontFamily: "Inter_700Bold", fontSize: 10 },
  pointValue: { color: Colors.game.text, fontFamily: "Inter_700Bold", fontSize: 11 },
  timer: { color: Colors.game.textDim, fontFamily: "Inter_500Medium", fontSize: 10, marginTop: 6 },
  scroll: { flex: 1, minHeight: 120 },
  list: { gap: 8, paddingBottom: 4 },
  section: { color: Colors.game.textMuted, fontFamily: "Inter_700Bold", fontSize: 10, letterSpacing: 1.4, marginTop: 5 },
  card: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 5 },
  questTitleRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  questTitle: { flex: 1, fontFamily: "Inter_700Bold", fontSize: 13 },
  questDescription: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 10 },
  questMeta: { fontFamily: "Inter_600SemiBold", fontSize: 11 },
  rarityBadge: { borderWidth: 1, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2 },
  rarityBadgeText: { fontFamily: "Inter_700Bold", fontSize: 9 },
  rewardLine: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 10 },
  cardButton: { alignSelf: "flex-end", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 7 },
  emptyButton: { marginTop: 8 },
  cardButtonDisabled: { opacity: 0.38 },
  cardButtonText: { color: Colors.game.background, fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 1 },
  empty: { borderWidth: 1, borderStyle: "dashed", borderColor: Colors.game.border, borderRadius: 10, padding: 14, alignItems: "center" },
  emptyText: { color: Colors.game.textMuted, fontFamily: "Inter_700Bold", fontSize: 10, letterSpacing: 1 },
  emptyTimer: { color: Colors.game.gold, fontFamily: "Inter_600SemiBold", fontSize: 10, marginTop: 4 },
  error: { backgroundColor: "rgba(190,55,55,.2)", padding: 8, borderRadius: 7 },
  errorText: { color: Colors.game.red, fontFamily: "Inter_600SemiBold", fontSize: 11 },
  loading: { textAlign: "center", color: Colors.game.textMuted, fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 1 },
  reward: { color: Colors.game.goldLight, fontFamily: "Inter_700Bold", fontSize: 14, textAlign: "center" },
  rewardGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  rewardTile: { width: 92, minHeight: 96, alignItems: "center", justifyContent: "center", padding: 6, borderRadius: 8, borderWidth: 1, borderColor: `${Colors.game.gold}55`, backgroundColor: "rgba(201,168,76,0.09)" },
  rewardRubyShardSplash: { width: 60, height: 54 },
  rewardIcon: { color: Colors.grad.ruby[1], fontSize: 30, height: 54, lineHeight: 50, textAlign: "center" },
  rewardTileLabel: { color: Colors.game.text, fontFamily: "Inter_700Bold", fontSize: 9, textAlign: "center" },
  rewardTileDetail: { color: Colors.game.goldLight, fontFamily: "Inter_600SemiBold", fontSize: 9, textAlign: "center", marginTop: 2 },
  notice: { color: Colors.game.textDim, fontFamily: "Inter_400Regular", fontSize: 11, lineHeight: 17, textAlign: "center" },
  confirmButton: { backgroundColor: Colors.game.gold, borderRadius: 9, padding: 12, alignItems: "center", marginTop: 4 },
  confirmText: { color: Colors.game.background, fontFamily: "Inter_700Bold", fontSize: 11, letterSpacing: 1 },
  cancelButton: { padding: 9, alignItems: "center" },
  closeButton: { marginTop: 10 },
});