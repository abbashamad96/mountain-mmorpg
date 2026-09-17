# Feature Spec: Ominous Status & Live PvP Duels

Implement the following system. All percentages are exact — do not round or approximate.

---

## 1. Ominous Status — Trigger Roll

Ominous is a passive background status rolled on every **Explore** action, independent of the normal event system.

**Critical:** this roll is NOT part of the event pool. It does not consume an event slot, does not replace an event, and does not alter any existing event probabilities. Roll it separately. The player's normal event for that explore resolves as usual.

### Eligibility
- Only rolls once the player has reached **depth 10** in the current dungeon run.

### Chance formula
```
ominousChance = 0.5%
              + (0.0025% × depthLevelsAbove10)
              + (0.0001% × gatherPressCount)
              + (1.0% × failedMatchCount)     // capped, see below
```

- **Depth bonus:** +0.0025% per depth level past 10. (Depth 20 → +0.025%)
- **Gather bonus:** +0.0001% per Gather button press. **Sweep presses are excluded.**
- **Failed-match bonus:** +1.0 percentage point per failed match, **hard capped at 5 increases** (max +5.0pp). This is a flat percentage-point addition: 0.5% → 1.5% → 2.5% → 3.5% → 4.5% → 5.5% (cap).

### Duration
- On trigger, the player gains **Ominous** for **45 seconds**.
- The player keeps exploring normally during this window. Nothing visible changes except the status indicator. Matchmaking runs in the background.

### Counter resets
| Counter | Resets on successful match | Resets on dungeon exit / death |
|---|---|---|
| `gatherPressCount` | Yes | Yes |
| `failedMatchCount` (N) | Yes | Yes |
| `depthLevelsAbove10` | No — derived from current depth | Yes (new run) |

After a successful match, chance returns to `0.5% + depth bonus` only.

---

## 2. Matchmaking

While Ominous is active, the server searches for another player who **also currently has Ominous active**.

### Search rules
- **Scope:** server-wide. Depth does not need to match.
- **Level range:** `playerLevel × 0.95` to `playerLevel × (1 + upperBound)` where `upperBound` starts at 5% and widens with failed matches (section 5). The **lower bound is always −5% and never changes.**
- **Order:** first-come, first-served.
- **Exclusivity is mandatory:** a player must never be matched to two opponents simultaneously. Lock the player record atomically at the moment of match so no second match can claim them. This is the highest-risk bug in this feature — write it defensively.
- Both players must be mutually within each other's range? **No** — the searching player's range governs. If A's widened range reaches B but B's range doesn't reach A, the match is still valid.

### Match handoff
- On match, both players are flagged `matched`. Nothing changes on screen yet; they keep exploring.
- On each matched player's **next Explore press**, they are moved to the battle screen instead of receiving a normal explore result.
- The first player to press Explore lands on a **waiting screen** until the opponent presses theirs.

---

## 3. Waiting-Screen Timeout (pre-battle AFK)

Applies only **after matching and before the battle begins**.

If a matched player does not press Explore for **10 seconds** while their opponent is already on the waiting screen:

**The player who waited (pressed Explore):**
- Returned to the dungeon.
- Receives **10 materials**, each of random rarity and tier, using the exact same roll table as a normal Gathering event at their current depth.
- This attempt is a **freebie — it does NOT increment their N (`failedMatchCount`).**
- **No Ominous re-grant.** Their Ominous status simply ends. They resume exploring and roll for it again normally.

**The player who did not press Explore (the AFK one):**
- Match is cancelled.
- This attempt **DOES count as a failed match — increment their N.**
- They are **re-granted Ominous for a fresh 45 seconds**, applied on their return (their next Explore press), with their accumulated chance values carried over unchanged — the N increment above applies, but no other bonuses or reductions.

---

## 4. The Battle

Identical mechanics to the existing player-vs-NPC combat system, with the NPC replaced by the live opponent using their real stats, equipment, and potions.

- **State snapshot:** each player enters with exactly the HP, equipment, and potion inventory they had at the moment they pressed the Explore button that pulled them in.
- **Turn timer:** each player has **1.5 seconds** to act per turn. If the timer expires with no input, the player **auto-attacks** and the turn advances. This repeats every turn for the whole fight.
- **Disconnection mid-battle is not a special case.** A disconnected player simply auto-attacks every turn via the 1.5s timer until the fight resolves. Do not abort, forfeit, or void the battle.
- If a disconnected player loses, then on next login they are shown a **post-mortem summary screen**: that they were defeated in a PvP duel, by whom, what loot was lost, and the resulting state.

### Victory
- Winner returns to the dungeon with their **remaining HP** from the fight and continues the run normally.

### Defeat
- Loser is **ejected from the dungeon**.
- The standard dungeon-death penalty applies: **50% of their dungeon loot is lost.**
- That lost 50% is transferred to the winner and deposited into the winner's **dungeon inventory — not their main inventory.**

### Victor's healing buff
- For the winner's **next 10 explores**, per-explore healing is **2% of max HP** instead of the normal 0.5%.
- After 10 explores, healing reverts to normal.

---

## 5. Failed Match (45s expires with no opponent found)

Increment `failedMatchCount` (N), then apply both effects:

### A. Ominous chance
+1.0 percentage point, hard capped at 5 total increases (max +5.0pp).

### B. Matchmaking upper bound widens — cumulatively
The upper bound **accumulates on top of its previous value**. Each failure adds `5% + N`:

```
upperBound(0) = 5%
upperBound(N) = upperBound(N-1) + 5% + N
```

Worked example, level 200 player (lower bound stays 190 always):

| N | Added this failure | Cumulative upper bound | Search range |
|---|---|---|---|
| 0 | — | +5% | 190 – 210 |
| 1 | 5% + 1% = 6% | +11% | 190 – 222 |
| 2 | 5% + 2% = 7% | +18% | 190 – 236 |
| 3 | 5% + 3% = 8% | +26% | 190 – 252 |
| 4 | 5% + 4% = 9% | +35% | 190 – 270 |
| 5 | 5% + 5% = 10% | +45% | 190 – 290 |

**The widening is only upward. The lower bound is permanently −5%.**

### N reset
N resets to 0 on: a successful match, leaving the dungeon, or dying. It persists across explores within a run.

---

## 6. Implementation Notes

- The Ominous roll, the 45s timer, and matchmaking must all be **server-authoritative**. Do not trust the client for status state, timers, or match assignment.
- The 1.5s turn timer must also be server-side so a disconnected client still auto-attacks on schedule.
- Loot transfer on death must be atomic — the loser's 50% and the winner's gain are a single transaction.
- Log every match attempt, timeout, and N increment for balance tuning.
