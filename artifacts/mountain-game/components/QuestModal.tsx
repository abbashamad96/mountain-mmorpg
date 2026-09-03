import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import { GemBar, OrnatePanel } from "@/components/ui";
import { Quest, QuestReward, QuestState } from "@/context/MultiplayerContext";

interface Props {
  visible: boolean;
  state: QuestState | null;
  loading: boolean;
  error: string | null;
  claimed: QuestReward | null;
  onClose: () => void;
  onRefresh: () => void;
  onRefreshQuest: (id: string) => void;
  onClaim: (id: string) => void;
  onUpgrade: (upgrade: "points" | "slots") => void;
  onClearError: () => void;
  onClearClaimed: () => void;
}

const countdown = (time: number | null) => {
  if (!time) return "Ready";
  const s = Math.max(0, Math.ceil((time - Date.now()) / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
const questName = (q: Quest) => q.title;
const questTarget = (q: Quest) => q.requirement;
const questProgress = (q: Quest) => q.progress;
function rewardText(reward: QuestReward | undefined) {
  if (!reward) return "No reward details available";
  const chests = reward.chests.reduce((parts, chest) => {
    const count = chest.count ?? 1;
    const existing = parts.find((entry) => entry.rarity === chest.rarity && entry.tier === chest.tier);
    if (existing) existing.count += count;
    else parts.push({ rarity: chest.rarity, tier: chest.tier, count });
    return parts;
  }, [] as Array<{ rarity: string; tier: number; count: number }>);
  return [
    reward.xp ? `${reward.xp} XP` : "",
    reward.rubies ? `${reward.rubies} rubies` : "",
    reward.rubyShards ? `${reward.rubyShards} ruby shards` : "",
    ...chests.map(chest => `${chest.count} ${chest.rarity} T${chest.tier} chest${chest.count === 1 ? "" : "s"}`),
  ].filter(Boolean).join(" · ") || "Server-selected reward";
}

export function QuestModal(props: Props) {
  const [, setTick] = useState(0);
  const [confirmRefresh, setConfirmRefresh] = useState<string | null>(null);
  const [confirmUpgrade, setConfirmUpgrade] = useState<"points" | "slots" | null>(null);
  useEffect(() => { if (props.visible) { props.onRefresh(); const id = setInterval(() => setTick(x => x + 1), 1000); return () => clearInterval(id); } }, [props.visible]);
  const state = props.state;
  const active = useMemo(() => (state?.quests ?? []).filter(q => !q.completed), [state]);
  const completed = useMemo(() => (state?.quests ?? []).filter(q => q.completed), [state]);
  const slots = state?.slots ?? 3;
  const pointCap = Math.max(1, state?.pointCap ?? 1);
  return <>
    <Modal transparent visible={props.visible} animationType="fade" onRequestClose={props.onClose}>
      <View style={styles.overlay}><OrnatePanel accent={Colors.game.gold} glow padding={14} style={styles.panel} contentStyle={styles.content}>
        <View style={styles.titleRow}><View><Text style={styles.eyebrow}>HEROIC BOARD</Text><Text style={styles.title}>QUESTS</Text></View><Pressable testID="quest-close-button" onPress={props.onClose}><Text style={styles.close}>CLOSE</Text></Pressable></View>
        <View style={styles.points}><View style={styles.pointRow}><Text style={styles.pointLabel}>QUEST POINTS</Text><Text style={styles.pointValue}>{state?.points ?? 0} / {pointCap}</Text></View><GemBar gem="gold" height={10} progress={(state?.points ?? 0) / pointCap}/><Text style={styles.timer}>{(state?.points ?? 0) >= pointCap ? "Points: Full" : `Next point: ${countdown(state?.nextPointAt ?? null)}`}</Text><Text style={styles.timer}>{(state?.quests.length ?? 0) >= slots ? "Slots: All slots filled" : `Next quest slot: ${countdown(state?.nextSlotAt ?? null)}`}</Text></View>
        {props.error ? <Pressable onPress={props.onClearError} style={styles.error}><Text style={styles.errorText}>{props.error}</Text></Pressable> : null}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
          <Text style={styles.section}>ACTIVE QUESTS</Text>
          {active.map(q => <QuestCard key={q.id} quest={q} action="REFRESH" onAction={() => setConfirmRefresh(q.id)} />)}
          {Array.from({ length: Math.max(0, slots - active.length - completed.length) }).map((_, i) => <View key={`empty-${i}`} style={styles.empty}><Text style={styles.emptyText}>EMPTY QUEST SLOT</Text></View>)}
          {completed.length > 0 && <Text style={styles.section}>COMPLETED</Text>}
          {completed.map(q => <QuestCard key={q.id} quest={q} action="COLLECT" onAction={() => props.onClaim(q.id)} />)}
          <Text style={styles.section}>UPGRADES</Text>
          <Pressable testID="quest-points-upgrade-button" style={styles.upgrade} onPress={() => setConfirmUpgrade("points")}><Text style={styles.upgradeTitle}>POINT CAPACITY</Text><Text style={styles.upgradeCopy}>Increase available quest points</Text><Text style={styles.cost}>60 RUBIES</Text></Pressable>
          <Pressable testID="quest-slots-upgrade-button" style={styles.upgrade} onPress={() => setConfirmUpgrade("slots")} disabled={slots >= 6}><Text style={styles.upgradeTitle}>QUEST SLOTS {slots >= 6 ? "(MAX 6)" : ""}</Text><Text style={styles.upgradeCopy}>Unlock another active quest slot</Text><Text style={styles.cost}>{slots >= 6 ? "MAXIMUM REACHED" : "500 RUBIES"}</Text></Pressable>
        </ScrollView>
        {props.loading && <Text style={styles.loading}>CONTACTING QUEST BOARD…</Text>}
      </OrnatePanel></View>
    </Modal>
    <Confirm visible={!!confirmRefresh} title="REFRESH QUEST?" copy="This spends a quest point and replaces this quest. Rewards cannot be changed after collection." confirm="REFRESH" testID="quest-refresh-confirm-button" onCancel={() => setConfirmRefresh(null)} onConfirm={() => { if (confirmRefresh) props.onRefreshQuest(confirmRefresh); setConfirmRefresh(null); }} />
    <Confirm visible={!!confirmUpgrade} title="CONFIRM UPGRADE" copy={confirmUpgrade === "points" ? "Increase quest point capacity for 60 rubies?" : "Unlock a quest slot for 500 rubies? Slots are capped at 6."} confirm="UPGRADE" testID="quest-upgrade-confirm-button" onCancel={() => setConfirmUpgrade(null)} onConfirm={() => { if (confirmUpgrade) props.onUpgrade(confirmUpgrade); setConfirmUpgrade(null); }} />
    <Modal transparent visible={!!props.claimed} animationType="fade" onRequestClose={props.onClearClaimed}><View style={styles.overlay}><OrnatePanel accent={Colors.game.gold} glow padding={20} style={styles.dialog} contentStyle={styles.content}><Text style={styles.eyebrow}>REWARD COLLECTED</Text><Text style={styles.title}>QUEST COMPLETE</Text><Text style={styles.reward}>{rewardText(props.claimed ?? undefined)}</Text><Text style={styles.notice}>Rewards went to your main inventory. Regular tradable chests remain unopened.</Text><Pressable testID="quest-reward-close-button" style={styles.confirmButton} onPress={props.onClearClaimed}><Text style={styles.confirmText}>CONTINUE</Text></Pressable></OrnatePanel></View></Modal>
  </>;
}
function QuestCard({ quest, action, onAction }: { quest: Quest; action: string; onAction: () => void }) {
  const target = Math.max(1, questTarget(quest)), progress = Math.min(target, questProgress(quest));
  return <View style={styles.card}><Text style={styles.questTitle}>{questName(quest)}</Text><Text style={styles.questMeta}>{progress} / {target}</Text><GemBar progress={progress / target} gem="gold" height={8}/><Text style={styles.rewardLine}>Reward: {rewardText(quest.reward)}</Text><Pressable testID={action === "COLLECT" ? "quest-collect-button" : "quest-refresh-button"} style={styles.cardButton} onPress={onAction}><Text style={styles.cardButtonText}>{action}</Text></Pressable></View>;
}
function Confirm({ visible, title, copy, confirm, testID, onCancel, onConfirm }: { visible:boolean; title:string; copy:string; confirm:string; testID:string; onCancel:()=>void; onConfirm:()=>void }) {
 return <Modal transparent visible={visible} animationType="fade"><View style={styles.overlay}><OrnatePanel accent={Colors.game.gold} padding={20} style={styles.dialog} contentStyle={styles.content}><Text style={styles.title}>{title}</Text><Text style={styles.notice}>{copy}</Text><Pressable testID={testID} style={styles.confirmButton} onPress={onConfirm}><Text style={styles.confirmText}>{confirm}</Text></Pressable><Pressable testID="quest-confirm-cancel-button" style={styles.cancelButton} onPress={onCancel}><Text style={styles.close}>CANCEL</Text></Pressable></OrnatePanel></View></Modal>;
}
const styles = StyleSheet.create({
 overlay:{flex:1,backgroundColor:"rgba(4,2,9,0.9)",justifyContent:"center",padding:16}, panel:{width:"100%",maxWidth:480,alignSelf:"center",maxHeight:"90%"}, dialog:{width:"100%",maxWidth:350,alignSelf:"center"}, content:{gap:10}, titleRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}, eyebrow:{color:Colors.game.textMuted,fontFamily:"Inter_700Bold",fontSize:9,letterSpacing:2}, title:{color:Colors.game.gold,fontFamily:"Inter_700Bold",fontSize:20,letterSpacing:1}, close:{color:Colors.game.textMuted,fontFamily:"Inter_700Bold",fontSize:10,letterSpacing:1}, points:{backgroundColor:"rgba(201,168,76,0.12)",padding:10,borderRadius:9,borderColor:Colors.game.gold+"66",borderWidth:1}, pointRow:{flexDirection:"row",justifyContent:"space-between"}, pointLabel:{color:Colors.game.gold,fontFamily:"Inter_700Bold",fontSize:10}, pointValue:{color:Colors.game.text,fontFamily:"Inter_700Bold",fontSize:11}, timer:{color:Colors.game.textDim,fontFamily:"Inter_500Medium",fontSize:10,marginTop:6}, scroll:{flexGrow:0}, list:{gap:8,paddingBottom:4}, section:{color:Colors.game.textMuted,fontFamily:"Inter_700Bold",fontSize:10,letterSpacing:1.4,marginTop:5}, card:{backgroundColor:Colors.game.surface,borderWidth:1,borderColor:Colors.game.border,borderRadius:10,padding:10,gap:5}, questTitle:{color:Colors.game.text,fontFamily:"Inter_700Bold",fontSize:13}, questMeta:{color:Colors.game.gold,fontFamily:"Inter_600SemiBold",fontSize:11}, rewardLine:{color:Colors.game.textDim,fontFamily:"Inter_400Regular",fontSize:10}, cardButton:{alignSelf:"flex-end",paddingHorizontal:12,paddingVertical:7,borderRadius:7,backgroundColor:Colors.game.gold}, cardButtonText:{color:Colors.game.background,fontFamily:"Inter_700Bold",fontSize:9,letterSpacing:1}, empty:{borderWidth:1,borderStyle:"dashed",borderColor:Colors.game.border,borderRadius:10,padding:14,alignItems:"center"}, emptyText:{color:Colors.game.textMuted,fontFamily:"Inter_700Bold",fontSize:10,letterSpacing:1}, upgrade:{borderRadius:10,padding:10,borderWidth:1,borderColor:Colors.game.purpleLight+"88",backgroundColor:"rgba(104,63,150,0.16)"}, upgradeTitle:{color:Colors.game.purpleLight,fontFamily:"Inter_700Bold",fontSize:12}, upgradeCopy:{color:Colors.game.textDim,fontFamily:"Inter_400Regular",fontSize:10,marginTop:3}, cost:{color:Colors.game.gold,fontFamily:"Inter_700Bold",fontSize:10,marginTop:6}, error:{backgroundColor:"rgba(190,55,55,.2)",padding:8,borderRadius:7}, errorText:{color:Colors.game.red,fontFamily:"Inter_600SemiBold",fontSize:11}, loading:{textAlign:"center",color:Colors.game.textMuted,fontFamily:"Inter_700Bold",fontSize:9,letterSpacing:1}, reward:{color:Colors.game.goldLight,fontFamily:"Inter_700Bold",fontSize:14,textAlign:"center"}, notice:{color:Colors.game.textDim,fontFamily:"Inter_400Regular",fontSize:11,lineHeight:17,textAlign:"center"}, confirmButton:{backgroundColor:Colors.game.gold,borderRadius:9,padding:12,alignItems:"center",marginTop:4}, confirmText:{color:Colors.game.background,fontFamily:"Inter_700Bold",fontSize:11,letterSpacing:1}, cancelButton:{padding:9,alignItems:"center"}
});