import * as XLSX from "xlsx";
import * as fs from "fs";
import * as path from "path";

/* ─── DATA EXTRACTED FROM SOURCE CODE ─────────────────────────────────────── */

// Event type weights from GameContext.tsx line 432-438
const eventTypes = [
  { event: "Gold / XP", chance: 60 },
  { event: "Gather (materials)", chance: 25 },
  { event: "Battle (NPC)", chance: 10 },
  { event: "Item Chest", chance: 5 },
];

// NPC rarity weights from GameContext.tsx line 200-209
const npcRarityWeights = [
  { rarity: "Common",    weight: 60,    chance: "60.00%" },
  { rarity: "Uncommon",  weight: 25,    chance: "25.00%" },
  { rarity: "Rare",      weight: 10,    chance: "10.00%" },
  { rarity: "Epic",      weight: 5.9,   chance: "5.90%" },
  { rarity: "Elite",     weight: 2.9,   chance: "2.90%" },
  { rarity: "Legendary", weight: 0.98,  chance: "0.98%" },
  { rarity: "Superior",  weight: 0.2,   chance: "0.20%" },
  { rarity: "Cosmic",    weight: 0.02,  chance: "0.02%" },
];

// NPC version/tier weights from GameContext.tsx line 212-218
const npcVersionWeights = [
  { tier: "T0", weight: "84%", chance: "84.00%", description: "Base version" },
  { tier: "T1", weight: "15%", chance: "15.00%", description: "+10% stronger" },
  { tier: "T2", weight: "5%",  chance: "5.00%",  description: "+20% stronger" },
  { tier: "T3", weight: "1%",  chance: "1.00%",  description: "+35% stronger" },
];

// NPC drop chances from GameContext.tsx line 305-344
const npcDropChances = [
  { result: "Equipment item", chance: "8.80%", subChance: "10% drop roll, then 88% of that for equipment" },
  { result: "Potion (Gold/XP/Exploration)", chance: "1.00%", subChance: "10% drop roll, then 10% potion" },
  { result: "Gathering Tool", chance: "0.10%", subChance: "10% drop roll, then 1% tool" },
  { result: "Energy Stone", chance: "0.10%", subChance: "10% drop roll, then 1% energy stone" },
  { result: "Item Chest", chance: "1.00%", subChance: "1% chest drop" },
  { result: "Material (Ore/Wood/Herb/Leather)", chance: "40%", subChance: "40% material (T0/T1/T2 base, T3 gets 45%)" },
  { result: "Nothing", chance: "49.00%", subChance: "Remaining chance" },
];

// Item drop table from items.ts line 376-385
// [monsterRarity][monsterTier][itemRarityChance...]
const itemRarities = ["Common", "Uncommon", "Rare", "Epic", "Elite", "Legendary", "Superior", "Cosmic"];
const itemDropTable: Record<string, number[][]> = {
  Common:    [[64.39,21,10,3,1,0.4,0.2,0.007], [60.36,22,12,3.6,1.2,0.48,0.24,0.009], [56.42,23,14,4.2,1.4,0.56,0.28,0.011], [52.48,24,16,4.8,1.6,0.64,0.32,0.013]],
  Uncommon:  [[42.28,28,16,8,3.5,1.5,0.7,0.02], [34.336,30,19.2,9.6,4.2,1.8,0.84,0.024], [26.392,32,22.4,11.2,4.9,2.1,0.98,0.028], [18.448,34,25.6,12.8,5.6,2.4,1.12,0.032]],
  Rare:      [[22.05,22,28,16,7,3,1.9,0.05], [18.46,17,31,19.2,8.4,3.6,2.28,0.06], [13.87,13,34,22.4,9.8,4.2,2.66,0.07], [9.28,9,37,25.6,11.2,4.8,3.04,0.08]],
  Epic:      [[10,12,22,30,16,7,2.9,0.1], [8.4,8,23,32,17,8,3.48,0.12], [5.8,5,24,34,18,9,4.06,0.14], [3.2,2,25,36,19,10,4.64,0.16]],
  Elite:     [[6.1,7,12,22,30,18,4.7,0.2], [5.62,6,11.5,20,32,19,5.64,0.24], [5.14,5,11,18,34,20,6.58,0.28], [4.66,4,10.5,16,36,21,7.52,0.32]],
  Legendary: [[1,1.5,9.3,15,25.1,32.4,15,0.7], [0,0,8.3,15,25.6,34.2,16,0.9], [0,0,6.4,13.5,26,36,17,1.1], [0,0,3.2,13,26.5,38,18,1.3]],
  Superior:  [[0,0,1,10,16,28,41,4], [0,0,0,8.7,14,29,44,4.3], [0,0,0,6.4,12,30,47,4.6], [0,0,0,4.1,10,31,50,4.9]],
  Cosmic:    [[0,0,0,1,9.8,10,25,54.2], [0,0,0,0,7.5,12,23.5,57], [0,0,0,0,4,14,22,60], [0,0,0,0,0.5,16,20.5,63]],
};

// Item tier drop weights from items.ts line 388-393
const itemTierDropWeights = [
  { monsterTier: "T0", t0: 90, t1: 6, t2: 3, t3: 1 },
  { monsterTier: "T1", t0: 50, t1: 40, t2: 6, t3: 4 },
  { monsterTier: "T2", t0: 30, t1: 40, t2: 21, t3: 9 },
  { monsterTier: "T3", t0: 15, t1: 30, t2: 40, t3: 15 },
];

// Item quality weights from items.ts line 397
const itemQualityWeights = [
  { quality: "Basic", chance: "65%" },
  { quality: "Good", chance: "25%" },
  { quality: "Excellent", chance: "10%" },
];

// Chest open drop chances from items.ts line 452-468
const chestOpenChances = [
  { result: "Potion (Gold/XP/Exploration)", chance: "10/99 = ~10.1%" },
  { result: "Energy Stone", chance: "1/99 = ~1.01%" },
  { result: "Equipment", chance: "88/99 = ~88.89%" },
];

// Crafting result chances from crafting.ts line 136-143
const craftingResultChances = [
  { rarity: "Common", equipment: "74%", potion: "25%", tool: "1%" },
  { rarity: "Uncommon", equipment: "74%", potion: "25%", tool: "1%" },
  { rarity: "Rare", equipment: "74%", potion: "25%", tool: "1%" },
  { rarity: "Epic", equipment: "74%", potion: "25%", tool: "1%" },
  { rarity: "Elite", equipment: "74%", potion: "25%", tool: "1%" },
  { rarity: "Legendary", equipment: "74%", potion: "25%", tool: "1%" },
  { rarity: "Superior", equipment: "99%", potion: "0%", tool: "1%" },
  { rarity: "Cosmic", equipment: "99%", potion: "0%", tool: "1%" },
];

// Ruby shard event chance from GameContext.tsx line 465-466
const rubyShardChance = [{ chance: "5%", note: "Only during Ore gathering attempts (replaces normal material)" }];

// Gathering material type distribution from GameContext.tsx line 470
const gatherMaterialTypes = [
  { type: "Ore", chance: "25%" },
  { type: "Wood", chance: "25%" },
  { type: "Herb", chance: "25%" },
  { type: "Leather", chance: "25%" },
];

// Tool stats from tools.ts line 22-34
const toolStatsByRarity = [
  { rarity: "Common",    effectChance: "10%", minBonus: 1, maxBonus: 3, passiveChance: "1%" },
  { rarity: "Uncommon",  effectChance: "50%", minBonus: 1, maxBonus: 3, passiveChance: "2%" },
  { rarity: "Rare",      effectChance: "20%", minBonus: 2, maxBonus: 4, passiveChance: "3%" },
  { rarity: "Epic",      effectChance: "60%", minBonus: 2, maxBonus: 4, passiveChance: "5%" },
  { rarity: "Elite",     effectChance: "25%", minBonus: 3, maxBonus: 6, passiveChance: "7%" },
  { rarity: "Legendary", effectChance: "70%", minBonus: 3, maxBonus: 6, passiveChance: "9%" },
  { rarity: "Superior",  effectChance: "50%", minBonus: 4, maxBonus: 7, passiveChance: "12%" },
  { rarity: "Cosmic",    effectChance: "50%", minBonus: 5, maxBonus: 8, passiveChance: "15%" },
];

// Gathering tool drop uses the same item rarity table (rollItemRarityFromMonster)
// Tool drop from chest also uses same table

// Material version upgrade chance from GameContext.tsx line 338
const materialVersionUpgrade = [{ chance: "4%", note: "Material tier upgrades by 1 (e.g. T0->T1) if current < T3" }];

/* ─── BUILD EXCEL ───────────────────────────────────────────────────────── */

const wb = XLSX.utils.book_new();

// 1. Event Type Chances
const ws1 = XLSX.utils.json_to_sheet(eventTypes);
XLSX.utils.book_append_sheet(wb, ws1, "Event Types");

// 2. NPC Rarity Spawn Chances
const ws2 = XLSX.utils.json_to_sheet(npcRarityWeights);
XLSX.utils.book_append_sheet(wb, ws2, "NPC Rarity Spawn");

// 3. NPC Tier Spawn Chances
const ws3 = XLSX.utils.json_to_sheet(npcVersionWeights);
XLSX.utils.book_append_sheet(wb, ws3, "NPC Tier Spawn");

// 4. NPC Drop Chances
const ws4 = XLSX.utils.json_to_sheet(npcDropChances);
XLSX.utils.book_append_sheet(wb, ws4, "NPC Drop Chances");

// 5. Item Rarity Drop Table (expanded per monster rarity & tier)
const dropTableRows: any[] = [];
for (const monsterRarity of Object.keys(itemDropTable)) {
  for (let tier = 0; tier < 4; tier++) {
    const row: Record<string, any> = {
      MonsterRarity: monsterRarity,
      MonsterTier: `T${tier}`,
    };
    const weights = itemDropTable[monsterRarity][tier];
    for (let i = 0; i < itemRarities.length; i++) {
      row[itemRarities[i]] = weights[i];
    }
    dropTableRows.push(row);
  }
}
const ws5 = XLSX.utils.json_to_sheet(dropTableRows);
XLSX.utils.book_append_sheet(wb, ws5, "Item Rarity Drops");

// 6. Item Tier Drop Weights
const ws6 = XLSX.utils.json_to_sheet(itemTierDropWeights);
XLSX.utils.book_append_sheet(wb, ws6, "Item Tier Drops");

// 7. Item Quality Weights
const ws7 = XLSX.utils.json_to_sheet(itemQualityWeights);
XLSX.utils.book_append_sheet(wb, ws7, "Item Quality");

// 8. Chest Open Drops
const ws8 = XLSX.utils.json_to_sheet(chestOpenChances);
XLSX.utils.book_append_sheet(wb, ws8, "Chest Open Drops");

// 9. Crafting Result Chances
const ws9 = XLSX.utils.json_to_sheet(craftingResultChances);
XLSX.utils.book_append_sheet(wb, ws9, "Crafting Results");

// 10. Ruby Shard
const ws10 = XLSX.utils.json_to_sheet(rubyShardChance);
XLSX.utils.book_append_sheet(wb, ws10, "Ruby Shard Event");

// 11. Gathering Material Types
const ws11 = XLSX.utils.json_to_sheet(gatherMaterialTypes);
XLSX.utils.book_append_sheet(wb, ws11, "Gather Types");

// 12. Tool Stats
const ws12 = XLSX.utils.json_to_sheet(toolStatsByRarity);
XLSX.utils.book_append_sheet(wb, ws12, "Tool Stats");

// 13. Material Version Upgrade
const ws13 = XLSX.utils.json_to_sheet(materialVersionUpgrade);
XLSX.utils.book_append_sheet(wb, ws13, "Material Tier Up");

const outDir = path.resolve("exports");
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "Mountain_of_Supremacy_Drop_Chances.xlsx");
XLSX.writeFile(wb, outFile);

console.log("✅ Excel file written to:", outFile);
console.log("📊 Sheets:", wb.SheetNames.join(", "));
