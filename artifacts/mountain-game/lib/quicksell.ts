import { BuyOrder } from "@/context/MultiplayerContext";

// ─── Quick Sell matching ───────────────────────────────────────────────────
//
// Mirrors the buy-order matching rules used in AuctionHouseModal's
// handleFillOrder/handleQuickSell, generalized for any sellable item type
// (materials, equipment, chests, potions, tools). Optional fields on the
// order (slot/quality/statPref/potionType/toolType) are only enforced when
// present on the order — matching the server-side bo_fill validation.

export interface QuickSellCriteria {
  type: string;
  rarity: string;
  version: number | null;
  slot?: string;
  quality?: string;
  statPref?: string;
  potionType?: string;
  toolType?: string;
}

export function findMatchingBuyOrders(
  buyOrders: BuyOrder[],
  yourId: string | null,
  criteria: QuickSellCriteria
): BuyOrder[] {
  return buyOrders.filter((o) => {
    if (o.count - o.filled <= 0) return false;
    if (o.buyerId === yourId) return false;
    if (o.material.type !== criteria.type) return false;
    if (o.material.rarity !== criteria.rarity) return false;
    if (o.material.version !== null && o.material.version !== undefined && o.material.version !== criteria.version) return false;
    if (o.material.slot && o.material.slot !== criteria.slot) return false;
    if (o.material.quality && o.material.quality !== criteria.quality) return false;
    if (o.material.statPref && o.material.statPref !== criteria.statPref) return false;
    if (o.material.potionType && o.material.potionType !== criteria.potionType) return false;
    if ((o.material as any).toolType && (o.material as any).toolType !== criteria.toolType) return false;
    return true;
  });
}

export function getBestBuyOrder(
  buyOrders: BuyOrder[],
  yourId: string | null,
  criteria: QuickSellCriteria
): BuyOrder | null {
  const matches = findMatchingBuyOrders(buyOrders, yourId, criteria);
  if (matches.length === 0) return null;
  return matches.reduce((best, o) => (o.pricePerUnit > best.pricePerUnit ? o : best));
}

/** Computes the equipment stat key with the highest value, used for statPref matching. */
export function highestStatKey(stats: { strength: number; health: number; defence: number; speed: number }): string {
  const highest = Math.max(stats.strength, stats.health, stats.defence, stats.speed);
  if (stats.strength === highest) return "strength";
  if (stats.health === highest) return "health";
  if (stats.defence === highest) return "defence";
  return "speed";
}
