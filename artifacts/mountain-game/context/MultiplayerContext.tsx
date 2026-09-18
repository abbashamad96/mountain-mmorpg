import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { ItemChest, Material, RARITY_COLORS, useGame } from "./GameContext";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderUsername?: string | null;
  text: string;
  ts: number;
  type: "chat" | "system";
}

export interface DmMessage {
  id: string;
  fromName: string;
  fromUsername: string;
  toUsername: string;
  text: string;
  ts: number;
  echo: boolean;
}

export interface AuctionMaterial {
  type: string;
  rarity: string;
  version: number | null;
  slot?: string;
  quality?: string;
  statPref?: string;
}

export interface AuctionListing {
  id: string;
  sellerId: string;
  sellerName: string;
  material: AuctionMaterial;
  count: number;
  price: number;
  listedAt: number;
  item?: unknown;
}

export interface BuyOrder {
  id: string;
  buyerId: string;
  buyerName: string;
  material: { type: string; rarity: string; version: number | null; slot?: string; quality?: string; statPref?: string; potionType?: string };
  count: number;
  filled: number;
  pricePerUnit: number;
  createdAt: number;
}

export type AhEvent =
  | { id: string; kind: "sale"; listing: AuctionListing; buyerName?: string }
  | { id: string; kind: "bought"; listing: AuctionListing }
  | { id: string; kind: "cancelled"; listing: AuctionListing }
  | { id: string; kind: "bo_sold"; boOrderId: string; boCount: number; boGoldEarned: number }
  | { id: string; kind: "bo_received"; boOrderId: string; boCount: number; boMaterial: AuctionListing["material"] }
  | { id: string; kind: "bo_cancelled"; boOrderId: string; boGoldReturn: number };

export interface NotificationEntry {
  id: string;
  kind: AhEvent["kind"] | "trade_request" | "trade_update" | "trade_confirmation" | "trade_completed" | "friend_request" | "dm";
  title: string;
  body: string;
  ts: number;
  read: boolean;
  partnerUsername?: string;
  relatedId?: string;
}

export interface PlayerProfile {
  username: string;
  online: boolean;
  level: number;
  equippedItems: Record<string, unknown>;
  equippedTools: Record<string, unknown>;
  bestDungeonDepth: number;
  craftingSkillLevel: number;
  salvagingSkillLevel: number;
}

export interface TradeOffer {
  items: unknown[];
  gold: number;
}

export interface Trade {
  id: string;
  initiator: string;
  recipient: string;
  status: "pending" | "active" | "completed" | "cancelled" | "rejected";
  initiatorOffer: TradeOffer;
  recipientOffer: TradeOffer;
  initiatorConfirmed: boolean;
  recipientConfirmed: boolean;
  createdAt: number;
  updatedAt: number;
  initiatorOnline?: boolean;
  recipientOnline?: boolean;
}

export interface IncomingTradeRequest {
  trade: Trade;
  fromUsername: string;
}

export interface CompletedTradeSummary {
  trade: Trade;
  partnerUsername: string;
  giveOffer: TradeOffer;
  receiveOffer: TradeOffer;
}

export type LoginRewardKind = "daily" | "weekly" | "monthly";

export interface LoginRewardStatus {
  resetTimeZone: "America/New_York";
  daily: { available: boolean; period: string };
  weekly: { available: boolean; period: string };
  monthly: { available: boolean; period: string };
}

export interface LoginRewardClaim {
  kind: LoginRewardKind;
  chest: ItemChest;
  rubies: number;
  rubyShards: number;
}

export type QuestEventType = "materials" | "monsters" | "crafting" | "salvaging" | "chests_opened" | "energy_spent" | "explores";
export type QuestUpgrade = "points" | "slots";
export type QuestCategory = "map_materials" | "map_monsters" | "all_materials" | "all_monsters" | "crafting" | "salvaging" | "chests_opened" | "energy_spent" | "map_explores" | "all_explores";

/** Server-authoritative quest state. Fields are intentionally permissive so
 * newly-issued quest templates can be displayed without a client migration. */
export interface Quest {
  id: string;
  category: QuestCategory;
  mapId?: string;
  rarity: string;
  tier: number;
  requirement: number;
  progress: number;
  completed: boolean;
  reward: QuestReward;
  title: string;
  description: string;
}

export interface QuestReward {
  xp: number;
  rubies: number;
  rubyShards: number;
  chests: Array<{ rarity: string; tier: number; count?: number }>;
}

export interface QuestState {
  points: number;
  pointCap: number;
  slots: number;
  nextPointAt: number;
  nextSlotAt: number;
  quests: Quest[];
}

export interface Friend {
  id: number;
  user1: string;
  user2: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: number;
  updatedAt: number;
  online?: boolean;
}

export interface FriendRequest {
  friend: Friend;
  fromUsername: string;
}

export interface PvpStatus {
  active: boolean;
  activeUntil: number;
  gatherPressCount: number;
  failedMatchCount: number;
  upperBound: number;
  matchId: string | null;
  battleActive: boolean;
  waiting: boolean;
  waitingUntil: number;
}

export interface PvpBattleState {
  battleId: string;
  yourTurn: boolean;
  hp: number;
  maxHp: number;
  opponentHp: number;
  opponentMaxHp: number;
  opponentName: string;
  opponentLevel: number;
  opponentStats: { strength: number; defence: number; speed: number };
  yourPotionIds: string[];
  yourPotions: Array<{ id: string; effectPercent: number; rarity: string; tier: number }>;
  healUsed: boolean;
  actionDeadline: number;
  actionDuration: number;
}

export interface PvpBattleLog {
  eventId: string;
  attacker: string;
  damage: number;
  blocked: boolean;
  automatic: boolean;
}

export interface PvpLootSummary {
  gold: number;
  materials: unknown[];
  items: unknown[];
  chests: unknown[];
  potions: unknown[];
  tools: unknown[];
}

export interface PvpBattleResult {
  outcome: "victory" | "defeat";
  opponent: string;
  healingExplores?: number;
  lootSummary?: PvpLootSummary;
  postMortem?: unknown;
}

interface MultiplayerContextType {
  status: ConnectionStatus;
  isOnline: boolean;
  yourId: string | null;
  playerName: string;
  setPlayerName: (name: string) => void;
  messages: ChatMessage[];
  sendChat: (text: string) => void;
  listings: AuctionListing[];
  listAhItem: (material: Material, count: number, price: number) => void;
  listAhEquipItem: (item: unknown, price: number) => void;
  listAhChestItem: (chest: ItemChest, price: number) => void;
  listAhPotion: (potion: unknown, price: number, count?: number) => void;
  listAhTool: (tool: unknown, price: number) => void;
  buyAhItem: (listingId: string) => void;
  cancelAhListing: (listingId: string) => void;
  refreshListings: () => void;
  buyOrders: BuyOrder[];
  createBuyOrder: (material: BuyOrder["material"], count: number, pricePerUnit: number) => void;
  cancelBuyOrder: (orderId: string) => void;
  fillBuyOrder: (orderId: string, count: number, version: number, itemId?: string, chestId?: string, potionId?: string, toolId?: string) => void;
  ahEvents: AhEvent[];
  consumeAhEvent: (id: string) => void;
  notifications: NotificationEntry[];
  unreadCount: number;
  markNotificationsRead: () => void;
  isAuthenticated: boolean;
  authUsername: string | null;
  authError: string | null;
  authPending: boolean;
  serverGameState: unknown | null;
  clearServerGameState: () => void;
  accountSwitched: boolean;
  consumeAccountSwitch: () => void;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  kicked: boolean;
  clearKicked: () => void;
  forgotPasswordSent: boolean;
  forgotPasswordError: string | null;
  register: (username: string, password: string, gameState: unknown, email: string) => void;
  login: (username: string, password: string) => void;
  logout: () => void;
  saveGameState: (state: unknown, expectedUsername?: string) => void;
  stateRevision: number;
  forgotPassword: (email: string) => Promise<void>;
  clearForgotState: () => void;
  playerProfile: PlayerProfile | null;
  playerProfileLoading: boolean;
  playerProfileError: string | null;
  requestPlayerProfile: (username: string) => void;
  clearPlayerProfile: () => void;
  dmMessages: Record<string, DmMessage[]>;
  onlineByUsername: Record<string, boolean>;
  sendDm: (toUsername: string, text: string) => void;
  markDmRead: (username?: string) => void;
  activeTrades: Trade[];
  incomingTradeRequest: IncomingTradeRequest | null;
  clearIncomingTradeRequest: () => void;
  tradeError: string | null;
  clearTradeError: () => void;
  requestTrade: (toUsername: string) => void;
  respondTrade: (tradeId: string, accept: boolean) => void;
  updateTradeOffer: (tradeId: string, offer: TradeOffer) => void;
  confirmTrade: (tradeId: string) => void;
  cancelTrade: (tradeId: string) => void;
  refreshTrades: () => void;
  tradeHistoryByUser: Record<string, Trade[]>;
  getTradeHistory: (withUsername?: string) => void;
  completedTradeSummary: CompletedTradeSummary | null;
  clearCompletedTradeSummary: () => void;
  markNotificationRead: (id: string) => void;
  loginRewards: LoginRewardStatus | null;
  loginRewardClaiming: LoginRewardKind | null;
  loginRewardError: string | null;
  loginRewardClaimed: LoginRewardClaim | null;
  clearLoginRewardClaimed: () => void;
  claimLoginReward: (kind: LoginRewardKind) => void;
  friends: Friend[];
  friendRequests: Friend[];
  incomingFriendRequest: FriendRequest | null;
  friendError: string | null;
  clearFriendError: () => void;
  sendFriendRequest: (toUsername: string) => void;
  respondFriendRequest: (friendId: number, accept: boolean) => void;
  removeFriend: (friendId: number) => void;
  refreshFriends: () => void;
  questState: QuestState | null;
  questLoading: boolean;
  questError: string | null;
  questClaimed: QuestReward | null;
  clearQuestClaimed: () => void;
  clearQuestError: () => void;
  refreshQuests: () => void;
  recordQuestEvent: (eventType: QuestEventType, amount: number, mapId?: string) => void;
  completeDungeonQuestEvents: (mapId: string) => void;
  refreshQuest: (questId: string) => void;
  addQuest: () => void;
  claimQuest: (questId: string) => void;
  upgradeQuest: (upgrade: QuestUpgrade) => void;
  pvpStatus: PvpStatus;
  pvpBattleState: PvpBattleState | null;
  pvpBattleLogs: PvpBattleLog[];
  pvpBattleResult: PvpBattleResult | null;
  requestPvpExplore: () => Promise<{ allow: boolean; waiting?: boolean }>;
  recordPvpGatherPress: () => void;
  sendPvpBattleAction: (action: "attack" | "heal", potionId?: string) => void;
  resetPvpSession: () => void;
  clearPvpBattle: () => void;
}

const MultiplayerContext = createContext<MultiplayerContextType | null>(null);

const NAME_KEY = "@mountain_player_name";
const AUTH_TOKEN_KEY = "@mountain_auth_token_v1";
const AUTH_USER_KEY = "@mountain_auth_user_v1";
const NOTIFICATIONS_KEY_PREFIX = "@mountain_notifications_v1:";
const MAX_NOTIFICATION_HISTORY = 20;

function stableNotificationHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

// ─── Provider ───────────────────────────────────────────────────────────────────

export function MultiplayerProvider({ children }: { children: React.ReactNode }) {
  const game = useGame();
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [isOnline, setIsOnline] = useState(true);
  const [yourId, setYourId] = useState<string | null>(null);
  const [playerName, setPlayerNameState] = useState("...");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [listings, setListings] = useState<AuctionListing[]>([]);
  const [buyOrders, setBuyOrders] = useState<BuyOrder[]>([]);
  const [ahEvents, setAhEvents] = useState<AhEvent[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authUsername, setAuthUsername] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authPending, setAuthPending] = useState(false);
  const [serverGameState, setServerGameState] = useState<unknown | null>(null);
  const [stateRevision, setStateRevision] = useState(0);
  const [accountSwitched, setAccountSwitched] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [kicked, setKicked] = useState(false);
  const [forgotPasswordSent, setForgotPasswordSent] = useState(false);
  const [forgotPasswordError, setForgotPasswordError] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<NotificationEntry[]>([]);
  const hydratedNotificationsUserRef = useRef<string | null>(null);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null);
  const [playerProfileLoading, setPlayerProfileLoading] = useState(false);
  const [playerProfileError, setPlayerProfileError] = useState<string | null>(null);
  const profileRequestRef = useRef<string | null>(null);
  const [dmMessages, setDmMessages] = useState<Record<string, DmMessage[]>>({});
  const [onlineByUsername, setOnlineByUsername] = useState<Record<string, boolean>>({});
  const [activeTrades, setActiveTrades] = useState<Trade[]>([]);
  const [tradeHistoryByUser, setTradeHistoryByUser] = useState<Record<string, Trade[]>>({});
  const [incomingTradeRequest, setIncomingTradeRequest] = useState<IncomingTradeRequest | null>(null);
  const [completedTradeSummary, setCompletedTradeSummary] = useState<CompletedTradeSummary | null>(null);
  const [tradeError, setTradeError] = useState<string | null>(null);
  const tradeNotificationStateRef = useRef<Record<string, string>>({});
  const [loginRewards, setLoginRewards] = useState<LoginRewardStatus | null>(null);
  const [loginRewardClaiming, setLoginRewardClaiming] = useState<LoginRewardKind | null>(null);
  const [loginRewardError, setLoginRewardError] = useState<string | null>(null);
  const [loginRewardClaimed, setLoginRewardClaimed] = useState<LoginRewardClaim | null>(null);

  const [friends, setFriends] = useState<Friend[]>([]);
  const [friendRequests, setFriendRequests] = useState<Friend[]>([]);
  const [incomingFriendRequest, setIncomingFriendRequest] = useState<FriendRequest | null>(null);
  const [friendError, setFriendError] = useState<string | null>(null);
  const [questState, setQuestState] = useState<QuestState | null>(null);
  const [questLoading, setQuestLoading] = useState(false);
  const [questError, setQuestError] = useState<string | null>(null);
  const [questClaimed, setQuestClaimed] = useState<QuestReward | null>(null);
  const questClaimPendingRef = useRef<string | null>(null);
  const [pvpStatus, setPvpStatus] = useState<PvpStatus>({
    active: false,
    activeUntil: 0,
    gatherPressCount: 0,
    failedMatchCount: 0,
    upperBound: 5,
    matchId: null,
    battleActive: false,
    waiting: false,
    waitingUntil: 0,
  });
  const [pvpBattleState, setPvpBattleState] = useState<PvpBattleState | null>(null);
  const [pvpBattleLogs, setPvpBattleLogs] = useState<PvpBattleLog[]>([]);
  const [pvpBattleResult, setPvpBattleResult] = useState<PvpBattleResult | null>(null);
  const pvpExploreRequestsRef = useRef(new Map<string, (result: { allow: boolean; waiting?: boolean }) => void>());

  const wsRef = useRef<WebSocket | null>(null);
  const authReadyRef = useRef(false);
  const nameRef = useRef(playerName);
  nameRef.current = playerName;
  const authUsernameRef = useRef<string | null>(null);
  authUsernameRef.current = authUsername;
  const stateRevisionRef = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const authTokenRef = useRef<string | null>(null);
  const connectRef = useRef<() => void>(() => {});
  const prevAuthUsernameRef = useRef<string | null>(null);
  const restoringSessionRef = useRef(false);
  // Last gold amount the server confirmed in a state_saved ack.
  const lastConfirmedGoldRef = useRef<number>(0);
  const normalizeNotification = useCallback((notification: NotificationEntry): NotificationEntry => {
    // Older clients could persist a friend request with the trade notification
    // label. Normalize those entries so a friend action can never be presented
    // as a trade request after reconnecting or switching devices.
    const combined = `${notification.title} ${notification.body}`.toLowerCase();
    if (
      notification.kind === "trade_request" &&
      combined.includes("friend request")
    ) {
      return {
        ...notification,
        kind: "friend_request",
        title: "Friend Request",
      };
    }
    return notification;
  }, []);
  const addNotification = useCallback((notification: NotificationEntry) => {
    const normalized = normalizeNotification(notification);
    setNotifications((prev) => {
      if (prev.some((entry) => entry.id === normalized.id)) return prev;
      return [...prev, normalized]
        .sort((a, b) => a.ts - b.ts)
        .slice(-MAX_NOTIFICATION_HISTORY);
    });
  }, [normalizeNotification]);

  // ── Load from storage, then connect ────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [savedName, savedToken, savedUser] = await Promise.all([
        AsyncStorage.getItem(NAME_KEY),
        AsyncStorage.getItem(AUTH_TOKEN_KEY),
        AsyncStorage.getItem(AUTH_USER_KEY),
      ]);
      if (cancelled) return;

      // Track the last known authenticated user for account-switch detection
      if (savedUser) prevAuthUsernameRef.current = savedUser.toLowerCase();

      // Resolve player name
      const usable = savedName && savedName !== "Wanderer" ? savedName : null;
      const name = usable ?? "Traveler";
      setPlayerNameState(name);
      nameRef.current = name;

      if (savedToken) authTokenRef.current = savedToken;

      connectRef.current();
    }
    init();
    return () => {
      cancelled = true;
      mountedRef.current = false;
    };
  }, []);

  // Notifications are account-scoped so a reconnect or app restart restores
  // the user's history without leaking it into another account.
  useEffect(() => {
    const username = authUsername?.trim().toLowerCase();
    if (!username) {
      hydratedNotificationsUserRef.current = null;
      return;
    }

    hydratedNotificationsUserRef.current = null;
    let cancelled = false;
    AsyncStorage.getItem(`${NOTIFICATIONS_KEY_PREFIX}${username}`).then((raw) => {
      if (cancelled || authUsername?.trim().toLowerCase() !== username) return;
      try {
        const parsed = raw ? JSON.parse(raw) : [];
        const restored = Array.isArray(parsed)
          ? parsed.filter((entry): entry is NotificationEntry =>
              !!entry &&
              typeof entry.id === "string" &&
              typeof entry.kind === "string" &&
              typeof entry.title === "string" &&
              typeof entry.body === "string" &&
              typeof entry.ts === "number" &&
              typeof entry.read === "boolean",
            ).map(normalizeNotification).slice(-MAX_NOTIFICATION_HISTORY)
          : [];
        setNotifications((current) => {
          const byId = new Map(restored.map((entry) => [entry.id, entry]));
          for (const entry of current) byId.set(entry.id, entry);
          return Array.from(byId.values())
            .sort((a, b) => a.ts - b.ts)
            .slice(-MAX_NOTIFICATION_HISTORY);
        });
      } catch {
        setNotifications([]);
      }
      hydratedNotificationsUserRef.current = username;
    }).catch(() => {
      if (!cancelled) hydratedNotificationsUserRef.current = username;
    });
    return () => {
      cancelled = true;
    };
  }, [authUsername, normalizeNotification]);

  useEffect(() => {
    const username = authUsername?.trim().toLowerCase();
    if (!username || hydratedNotificationsUserRef.current !== username) return;
    const history = notifications.slice(-MAX_NOTIFICATION_HISTORY);
    AsyncStorage.setItem(`${NOTIFICATIONS_KEY_PREFIX}${username}`, JSON.stringify(history)).catch(() => {});
  }, [authUsername, notifications]);

  const pendingMessagesRef = useRef<object[]>([]);
  const authRequiredTypes = new Set([
    "chat", "dm", "get_player_profile", "trade_request", "trade_respond",
    "trade_update_offer", "trade_confirm", "trade_cancel", "trade_list", "trade_get_history",
    "friend_request", "friend_respond", "friend_remove", "friend_list",
    "save_state", "login_reward_claim", "quest_get", "quest_event", "quest_dungeon_exit", "quest_refresh", "quest_add", "quest_claim", "quest_upgrade",
    "pvp_explore", "pvp_gather_press", "pvp_battle_action", "pvp_dungeon_exit",
  ]);

  const sendWs = useCallback((data: object) => {
    const ws = wsRef.current;
    const type = (data as { type?: string }).type;
    const needsAuth = !!type && authRequiredTypes.has(type);
    if (ws && ws.readyState === WebSocket.OPEN && (!needsAuth || authReadyRef.current)) {
      ws.send(JSON.stringify(data));
    } else {
      pendingMessagesRef.current.push(data);
    }
  }, []);

  const requestPvpExplore = useCallback(() => {
    const requestId = `pvp-explore-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return new Promise<{ allow: boolean; waiting?: boolean }>((resolve) => {
      pvpExploreRequestsRef.current.set(requestId, resolve);
      sendWs({
        type: "pvp_explore",
        requestId,
        depth: Number(game.gameState.character.dungeonLevel ?? 0),
      });
      setTimeout(() => {
        const pending = pvpExploreRequestsRef.current.get(requestId);
        if (!pending) return;
        pvpExploreRequestsRef.current.delete(requestId);
        resolve({ allow: true });
      }, 2500);
    });
  }, [game.gameState.character.dungeonLevel, sendWs]);

  const recordPvpGatherPress = useCallback(() => {
    sendWs({ type: "pvp_gather_press" });
  }, [sendWs]);

  const sendPvpBattleAction = useCallback((action: "attack" | "heal", potionId?: string) => {
    if (!pvpBattleState?.battleId) return;
    sendWs({ type: "pvp_battle_action", battleId: pvpBattleState.battleId, action, potionId });
  }, [pvpBattleState?.battleId, sendWs]);

  const resetPvpSession = useCallback(() => {
    sendWs({ type: "pvp_dungeon_exit" });
    setPvpStatus((prev) => ({ ...prev, active: false, waiting: false, waitingUntil: 0, matchId: null, battleActive: false }));
  }, [sendWs]);

  const clearPvpBattle = useCallback(() => {
    setPvpBattleState(null);
    setPvpBattleLogs([]);
    setPvpBattleResult(null);
  }, []);

  type PendingGameSave = {
    state: unknown;
    username?: string;
  };
  const saveInFlightRef = useRef(false);
  const pendingGameSaveRef = useRef<PendingGameSave | null>(null);

  const sendGameSaveNow = useCallback((request: PendingGameSave) => {
    saveInFlightRef.current = true;
    sendWs({
      type: "save_state",
      gameState: request.state,
      baselineGold: lastConfirmedGoldRef.current,
      stateRevision: stateRevisionRef.current,
      clientUsername: request.username ?? authUsernameRef.current ?? undefined,
    });
  }, [sendWs]);

  const finishGameSave = useCallback(() => {
    saveInFlightRef.current = false;
    const pending = pendingGameSaveRef.current;
    pendingGameSaveRef.current = null;
    if (pending) sendGameSaveNow(pending);
  }, [sendGameSaveNow]);

  const connect = useCallback(() => {
    const configuredWsUrl = process.env.EXPO_PUBLIC_API_WS_URL?.trim();
    const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
    const configuredApiDomain = process.env.EXPO_PUBLIC_API_DOMAIN?.trim();

    // Render commonly hosts the static Expo frontend and the WebSocket API as
    // separate services. Prefer an explicit API endpoint when one is supplied
    // so the client does not accidentally connect to the frontend service.
    const configuredEndpoint = configuredWsUrl || configuredApiUrl;
    if (configuredEndpoint) {
      const existing = wsRef.current;
      if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) return;
      if (existing) wsRef.current = null;
      setStatus("connecting");
      let wsUrl = configuredEndpoint;
      try {
        const parsed = new URL(configuredEndpoint);
        if (parsed.protocol === "http:") parsed.protocol = "ws:";
        if (parsed.protocol === "https:") parsed.protocol = "wss:";
        if (parsed.protocol === "ws:" || parsed.protocol === "wss:") {
          parsed.pathname = parsed.pathname.endsWith("/api/ws")
            ? parsed.pathname
            : `${parsed.pathname.replace(/\/+$/, "").replace(/\/api$/, "")}/api/ws`;
          wsUrl = parsed.toString();
        }
      } catch {
        wsUrl = `wss://${configuredEndpoint.replace(/^https?:\/\//, "").replace(/\/+$/, "")}/api/ws`;
      }
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      attachSocketHandlers(ws);
      return;
    }

    // Domain selection for WebSocket:
    // - In the Replit dev preview the Expo server runs on a *.expo.* subdomain
    //   which does NOT serve /api/ws. Use the baked-in EXPO_PUBLIC_DOMAIN in
    //   that case.
    // - In production (custom domain or replit.dev) the API is served on the
    //   same domain as the page, so always use window.location.host there.
    // - On native mobile, fall back to the baked-in EXPO_PUBLIC_DOMAIN.
    let domain: string;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const currentHost = window.location.host;
      const bakedIn = process.env.EXPO_PUBLIC_DOMAIN ?? "";
      if (bakedIn && currentHost.includes(".expo.") && bakedIn !== currentHost) {
        // Dev/preview: Expo subdomain does not serve /api/ws
        domain = bakedIn;
      } else {
        // Production: use the dedicated Render API service when configured;
        // otherwise preserve the same-domain deployment behavior.
        domain = configuredApiDomain || currentHost;
      }
    } else {
      domain = configuredApiDomain || process.env.EXPO_PUBLIC_DOMAIN || "";
    }
    if (!domain) return;
    const existing = wsRef.current;
    if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) return;
    // Dead socket blocking reconnection — clear it
    if (existing) wsRef.current = null;
    setStatus("connecting");
    const ws = new WebSocket(`wss://${domain.replace(/^https?:\/\//, "").replace(/\/+$/, "")}/api/ws`);
    wsRef.current = ws;

    attachSocketHandlers(ws);
  }, []);

  const attachSocketHandlers = useCallback((ws: WebSocket) => {
    ws.onopen = () => {
      if (!mountedRef.current) return;
      setStatus("connected");
      ws.send(JSON.stringify({ type: "join", name: nameRef.current }));
      if (authTokenRef.current) {
        restoringSessionRef.current = true;
        ws.send(JSON.stringify({ type: "auth", token: authTokenRef.current }));
      }
      // Unauthenticated messages (login/register) can be sent immediately.
      // Authenticated actions stay queued until auth_ok arrives.
      const pending = pendingMessagesRef.current;
      const unauthenticatedPending = pending.filter((data) => {
        const type = (data as { type?: string }).type;
        return !type || !authRequiredTypes.has(type);
      });
      pendingMessagesRef.current = pending.filter((data) => {
        const type = (data as { type?: string }).type;
        return !!type && authRequiredTypes.has(type);
      });
      for (const data of unauthenticatedPending) ws.send(JSON.stringify(data));
    };

    ws.onmessage = (e) => {
      if (!mountedRef.current) return;
      let msg: any;
      try { msg = JSON.parse(e.data); } catch { return; }

      if (msg.type === "joined") {
        setYourId(msg.yourId);
      } else if (msg.type === "chat" || msg.type === "system") {
        setMessages((prev) => [...prev, {
          id: msg.id,
          senderId: msg.senderId ?? "system",
          senderName: msg.senderName ?? "",
          senderUsername: msg.senderUsername ?? null,
          text: msg.text,
          ts: msg.ts,
          type: msg.type,
        }].slice(-200));
      } else if (msg.type === "chat_history") {
        setMessages((msg.messages ?? []).map((entry: any) => ({
          id: entry.id,
          senderId: entry.senderId ?? "system",
          senderName: entry.senderName ?? "",
          senderUsername: entry.senderUsername ?? null,
          text: entry.text ?? "",
          ts: Number(entry.ts ?? Date.now()),
          type: "chat" as const,
        })).slice(-200));
      } else if (msg.type === "dm_history") {
        const next: Record<string, DmMessage[]> = {};
        for (const entry of (msg.messages ?? []) as any[]) {
          const fromUsername = String(entry.fromUsername ?? entry.senderUsername ?? "").toLowerCase();
          const toUsername = String(entry.toUsername ?? "").toLowerCase();
          const partnerKey = fromUsername === nameRef.current.toLowerCase() ? toUsername : fromUsername;
          if (!partnerKey) continue;
          const dm: DmMessage = {
            id: entry.id,
            fromName: entry.fromName ?? entry.senderName ?? fromUsername,
            fromUsername,
            toUsername,
            text: entry.text ?? "",
            ts: Number(entry.ts ?? Date.now()),
            echo: fromUsername === nameRef.current.toLowerCase(),
          };
          next[partnerKey] = [...(next[partnerKey] ?? []), dm];
        }
        setDmMessages((prev) => {
          const merged = { ...prev };
          for (const [partner, history] of Object.entries(next)) {
            const existing = merged[partner] ?? [];
            const byId = new Map(existing.map((message) => [message.id, message]));
            for (const message of history) byId.set(message.id, message);
            merged[partner] = Array.from(byId.values()).sort((a, b) => a.ts - b.ts).slice(-100);
          }
          return merged;
        });
      } else if (msg.type === "ah_update") {
        setListings(msg.listings ?? []);
      } else if (msg.type === "ah_delta") {
        setListings((current) => {
          if (msg.removeId) {
            return current.filter((listing) => listing.id !== msg.removeId);
          }
          if (!msg.upsert) return current;
          const index = current.findIndex((listing) => listing.id === msg.upsert.id);
          if (index < 0) return [...current, msg.upsert];
          const next = [...current];
          next[index] = msg.upsert;
          return next;
        });
      } else if (msg.type === "bo_update") {
        setBuyOrders(msg.orders ?? []);
      } else if (msg.type === "bo_delta") {
        setBuyOrders((current) => {
          if (msg.removeId) {
            return current.filter((order) => order.id !== msg.removeId);
          }
          if (!msg.upsert) return current;
          const index = current.findIndex((order) => order.id === msg.upsert.id);
          if (index < 0) return [...current, msg.upsert];
          const next = [...current];
          next[index] = msg.upsert;
          return next;
        });
      } else if (msg.type === "ah_bought" && msg.listing) {
        const matType = msg.listing.material?.type;
        const isEquip = matType === "Equipment";
        const isChest = matType === "Chest";
        const isPotion = matType === "Potion";
        const isTool = matType === "Tool";
        if (isEquip && msg.listing.item) {
          game.addItemToBag(msg.listing.item as any);
        } else if (isChest && msg.listing.item) {
          game.addChestToBag(msg.listing.item as any);
        } else if (isPotion && msg.listing.item) {
          const potionCount = Math.max(1, msg.listing.count ?? 1);
          for (let i = 0; i < potionCount; i++) {
            const potionItem = i === 0
              ? (msg.listing.item as any)
              : { ...(msg.listing.item as any), id: `${(msg.listing.item as any).id}-x${i}-${Date.now()}` };
            game.addPotionToBag(potionItem);
          }
        } else if (isTool && msg.listing.item) {
          game.addToolToBag(msg.listing.item as any);
        }
        const boughtItem = msg.listing.item as any;
        const boughtBody = isEquip
          ? `Bought T${boughtItem?.tier ?? 0} ${msg.listing.material.rarity} ${boughtItem?.name ?? boughtItem?.slot ?? "Equipment"}${boughtItem?.quality && boughtItem.quality !== "Basic" ? ` [${boughtItem.quality}]` : ""}`
          : isChest
          ? `Bought T${msg.listing.material.version ?? 0} ${msg.listing.material.rarity} Chest`
          : isPotion
          ? `Bought ${boughtItem?.name ?? msg.listing.material.rarity + " Potion"}`
          : `Bought \u00d7${msg.listing.count} ${msg.listing.material.rarity} ${msg.listing.material.type}`;
        const entry = { id: `ahev-${Date.now()}-${Math.random()}`, kind: "bought" as const, listing: msg.listing };
        setAhEvents((prev) => [...prev, entry]);
        addNotification({
          id: entry.id, kind: "bought",
          title: "Auction Purchase",
          body: boughtBody,
          ts: Date.now(), read: false,
        });
      } else if (msg.type === "ah_sale" && msg.listing) {
        const matType = msg.listing.material?.type;
        const isEquip = matType === "Equipment";
        const isChest = matType === "Chest";
        const isPotion = matType === "Potion";
        const soldItem = msg.listing.item as any;
        const soldBody = isEquip
          ? `Your T${soldItem?.tier ?? 0} ${msg.listing.material.rarity} ${soldItem?.name ?? soldItem?.slot ?? "Equipment"}${soldItem?.quality && soldItem.quality !== "Basic" ? ` [${soldItem.quality}]` : ""} sold for ${msg.listing.price.toLocaleString()}G${msg.buyerName ? ` to ${msg.buyerName}` : ""}`
          : isChest
          ? `Your T${msg.listing.material.version ?? 0} ${msg.listing.material.rarity} Chest sold for ${msg.listing.price.toLocaleString()}G${msg.buyerName ? ` to ${msg.buyerName}` : ""}`
          : isPotion
          ? `Your ${soldItem?.name ?? msg.listing.material.rarity + " Potion"} sold for ${msg.listing.price.toLocaleString()}G${msg.buyerName ? ` to ${msg.buyerName}` : ""}`
          : `Your ${msg.listing.material.rarity} ${msg.listing.material.type} sold for ${msg.listing.price.toLocaleString()}G${msg.buyerName ? ` to ${msg.buyerName}` : ""}`;
        const entry = { id: `ahev-${Date.now()}-${Math.random()}`, kind: "sale" as const, listing: msg.listing, buyerName: msg.buyerName };
        setAhEvents((prev) => [...prev, entry]);
        addNotification({
          id: entry.id, kind: "sale",
          title: "Listing Sold",
          body: soldBody,
          ts: Date.now(), read: false,
        });
      } else if (msg.type === "ah_cancelled" && msg.listing) {
        const matType = msg.listing.material?.type;
        const isEquip = matType === "Equipment";
        const isChest = matType === "Chest";
        const isPotion = matType === "Potion";
        const isTool = matType === "Tool";
        if (isEquip && msg.listing.item) {
          game.addItemToBag(msg.listing.item as any);
        } else if (isChest && msg.listing.item) {
          game.addChestToBag(msg.listing.item as any);
        } else if (isPotion && msg.listing.item) {
          const potionCount = Math.max(1, msg.listing.count ?? 1);
          for (let i = 0; i < potionCount; i++) {
            const potionItem = i === 0
              ? (msg.listing.item as any)
              : { ...(msg.listing.item as any), id: `${(msg.listing.item as any).id}-x${i}-${Date.now()}` };
            game.addPotionToBag(potionItem);
          }
        } else if (isTool && msg.listing.item) {
          game.addToolToBag(msg.listing.item as any);
        }
        const retItem = msg.listing.item as any;
        const retBody = isEquip
          ? `Returned T${retItem?.tier ?? 0} ${msg.listing.material.rarity} ${retItem?.name ?? retItem?.slot ?? "Equipment"}${retItem?.quality && retItem.quality !== "Basic" ? ` [${retItem.quality}]` : ""} to inventory`
          : isChest
          ? `Returned T${msg.listing.material.version ?? 0} ${msg.listing.material.rarity} Chest to inventory`
          : isPotion
          ? `Returned ${retItem?.name ?? msg.listing.material.rarity + " Potion"} to inventory`
          : `Returned \u00d7${msg.listing.count} ${msg.listing.material.rarity} ${msg.listing.material.type} to inventory`;
        const entry = { id: `ahev-${Date.now()}-${Math.random()}`, kind: "cancelled" as const, listing: msg.listing };
        setAhEvents((prev) => [...prev, entry]);
        addNotification({
          id: entry.id, kind: "cancelled",
          title: "Listing Cancelled",
          body: retBody,
          ts: Date.now(), read: false,
        });
      } else if (msg.type === "bo_sold") {
        const mType = msg.material?.type;
        if (mType === "Equipment" && msg.item) {
          game.removeItemFromBag((msg.item as any).id);
        } else if (mType === "Chest" && msg.chest) {
          game.removeChestFromBag((msg.chest as any).id);
        } else if (mType === "Potion" && msg.potion) {
          game.removePotionFromBag((msg.potion as any).id);
        } else if (mType === "Tool" && msg.tool) {
          game.removeToolFromBag((msg.tool as any).id);
        } else if (msg.material && msg.count > 0) {
          const key = `${msg.material.type}|${msg.material.rarity}|${msg.material.version}`;
          const existing = game.gameState.character.materials.find((e) => e.key === key);
          if (existing && existing.count >= msg.count) {
            game.removeMaterial(key, msg.count);
          }
        }
        const entry = { id: `ahev-${Date.now()}-${Math.random()}`, kind: "bo_sold" as const, boOrderId: msg.orderId, boCount: msg.count, boGoldEarned: msg.goldEarned };
        setAhEvents((prev) => [...prev, entry]);
        addNotification({
          id: entry.id, kind: "bo_sold",
          title: "Buy Order Filled",
          body: `Earned ${msg.goldEarned.toLocaleString()}G for filling a buy order`,
          ts: Date.now(), read: false,
        });
      } else if (msg.type === "bo_received") {
        const mType = msg.material?.type;
        const rcvName = (msg.item as any)?.name ?? (msg.chest as any)?.name ?? (msg.potion as any)?.type ?? (msg.tool as any)?.type ?? `${msg.material.rarity} ${msg.material.type}`;
        if (mType === "Equipment" && msg.item) {
          game.addItemToBag(msg.item as any);
        } else if (mType === "Chest" && msg.chest) {
          game.addChestToBag(msg.chest as any);
        } else if (mType === "Potion" && msg.potion) {
          game.addPotionToBag(msg.potion as any);
        } else if (mType === "Tool" && msg.tool) {
          game.addToolToBag(msg.tool as any);
        } else if (msg.material && msg.count > 0) {
          game.addMaterialCount(msg.material, msg.count);
        }
        const entry = { id: `ahev-${Date.now()}-${Math.random()}`, kind: "bo_received" as const, boOrderId: msg.orderId, boCount: msg.count, boMaterial: msg.material };
        setAhEvents((prev) => [...prev, entry]);
        addNotification({
          id: entry.id, kind: "bo_received",
          title: "Buy Order Received",
          body: mType === "Potion"
            ? `Received ${rcvName} from your buy order`
            : `Received \u00d7${msg.count} ${msg.material.rarity} ${msg.material.type} from your buy order`,
          ts: Date.now(), read: false,
        });
      } else if (msg.type === "bo_cancelled") {
        const entry = { id: `ahev-${Date.now()}-${Math.random()}`, kind: "bo_cancelled" as const, boOrderId: msg.orderId, boGoldReturn: msg.goldReturn };
        setAhEvents((prev) => [...prev, entry]);
        addNotification({
          id: entry.id, kind: "bo_cancelled",
          title: "Buy Order Cancelled",
          body: `${msg.goldReturn.toLocaleString()}G refunded from cancelled buy order`,
          ts: Date.now(), read: false,
        });
      } else if (msg.type === "login_rewards") {
        setLoginRewards(msg.status as LoginRewardStatus);
        setLoginRewardError(null);
      } else if (msg.type === "login_reward_claimed") {
        setLoginRewards(msg.status as LoginRewardStatus);
        setLoginRewardClaiming(null);
        setLoginRewardError(null);
        setLoginRewardClaimed({
          kind: msg.kind as LoginRewardKind,
          chest: msg.chest as ItemChest,
          rubies: Number(msg.rubies ?? 0),
          rubyShards: Number(msg.rubyShards ?? 0),
        });
        const rewardRevision = Number(msg.stateRevision);
        if (Number.isFinite(rewardRevision)) {
          stateRevisionRef.current = rewardRevision;
          setStateRevision(rewardRevision);
        }
        if (msg.gameState && typeof msg.gameState === "object") {
          game.loadState(msg.gameState as any);
          const serverGold = (msg.gameState as any)?.character?.gold;
          if (serverGold !== undefined) lastConfirmedGoldRef.current = Number(serverGold);
        }
      } else if (msg.type === "login_reward_error") {
        if (msg.status) setLoginRewards(msg.status as LoginRewardStatus);
        setLoginRewardClaiming(null);
        setLoginRewardError(msg.reason ?? "Could not claim reward.");
      } else if (msg.type === "quest_state") {
        setQuestState(msg.state as QuestState);
        setQuestLoading(false);
        setQuestError(null);
      } else if (msg.type === "quest_delta") {
        setQuestState((current) => {
          if (!current) return current;
          const removed = new Set<string>(msg.removedQuestIds ?? []);
          const changed = new Map<string, Quest>(
            (msg.quests ?? []).map((quest: Quest) => [quest.id, quest]),
          );
          const quests = current.quests
            .filter((quest) => !removed.has(quest.id))
            .map((quest) => changed.get(quest.id) ?? quest);
          for (const quest of changed.values()) {
            if (!quests.some((existing) => existing.id === quest.id)) quests.push(quest);
          }
          return {
            ...current,
            points: Number(msg.points ?? current.points),
            pointCap: Number(msg.pointCap ?? current.pointCap),
            slots: Number(msg.slots ?? current.slots),
            nextPointAt: Number(msg.nextPointAt ?? current.nextPointAt),
            nextSlotAt: Number(msg.nextSlotAt ?? current.nextSlotAt),
            quests,
          };
        });
        setQuestLoading(false);
        setQuestError(null);
      } else if (msg.type === "quest_reward_claimed") {
        questClaimPendingRef.current = null;
        setQuestState(msg.state as QuestState);
        setQuestClaimed(msg.reward ? msg.reward as QuestReward : null);
        setQuestLoading(false);
        setQuestError(null);
        const revision = Number(msg.stateRevision);
        if (Number.isFinite(revision)) {
          stateRevisionRef.current = revision;
          setStateRevision(revision);
        }
        if (msg.gameState && typeof msg.gameState === "object") {
          game.loadState(msg.gameState as any);
          const serverGold = (msg.gameState as any)?.character?.gold;
          if (serverGold !== undefined) lastConfirmedGoldRef.current = Number(serverGold);
        }
      } else if (msg.type === "quest_error") {
        questClaimPendingRef.current = null;
        setQuestLoading(false);
        setQuestError(msg.reason ?? "Quest request could not be completed.");
      } else if (msg.type === "state_saved") {
        // Server confirmed the save and echoes back the gold it actually stored.
        // Record this as the new baseline for the next save's delta check.
        if (msg.confirmedGold !== undefined) {
          lastConfirmedGoldRef.current = Number(msg.confirmedGold);
        }
        if (msg.stateRevision !== undefined) {
          const revision = Number(msg.stateRevision);
          if (Number.isFinite(revision)) {
            stateRevisionRef.current = revision;
            setStateRevision(revision);
          }
        }
        // Only one save may be in flight. If gameplay changed while this save
        // was pending, send the newest coalesced snapshot with the new revision.
        finishGameSave();
      } else if (msg.type === "state_conflict") {
        // A real authoritative conflict invalidates both the active save and
        // any snapshot queued behind it.
        saveInFlightRef.current = false;
        pendingGameSaveRef.current = null;
        // A stale autosave must never overwrite the authoritative account state.
        // Replace the local snapshot and revision so the next save starts fresh.
        if (msg.stateRevision !== undefined) {
          const revision = Number(msg.stateRevision);
          if (Number.isFinite(revision)) {
            stateRevisionRef.current = revision;
            setStateRevision(revision);
          }
        }
        if (msg.gameState && typeof msg.gameState === "object") {
          game.loadState(msg.gameState as any);
          const serverGold = (msg.gameState as any)?.character?.gold;
          if (serverGold !== undefined) lastConfirmedGoldRef.current = Number(serverGold);
        }
      } else if (msg.type === "ruby_balance_updated") {
        // Payment credits are server-authoritative. Apply the full reconciled
        // snapshot immediately so the next autosave uses the new revision.
        const revision = Number(msg.stateRevision);
        if (Number.isFinite(revision)) {
          stateRevisionRef.current = revision;
          setStateRevision(revision);
        }
        if (msg.gameState && typeof msg.gameState === "object") {
          game.loadState(msg.gameState as any);
          const serverGold = (msg.gameState as any)?.character?.gold;
          if (serverGold !== undefined) lastConfirmedGoldRef.current = Number(serverGold);
        }
      } else if (msg.type === "auth_ok") {
        saveInFlightRef.current = false;
        pendingGameSaveRef.current = null;
        const newUserLower = msg.username.toLowerCase();
        const switched = prevAuthUsernameRef.current !== null &&
                         prevAuthUsernameRef.current !== newUserLower;
        prevAuthUsernameRef.current = newUserLower;

        restoringSessionRef.current = false;
        authReadyRef.current = true;
        setSessionExpired(false);
        setIsAuthenticated(true);
        setAuthUsername(msg.username);
        setAuthError(null);
        setAuthPending(false);
        setPlayerNameState(msg.username);
        nameRef.current = msg.username;
        authUsernameRef.current = msg.username;
        AsyncStorage.setItem(AUTH_TOKEN_KEY, msg.token);
        AsyncStorage.setItem(AUTH_USER_KEY, msg.username);
        authTokenRef.current = msg.token;
        if (msg.yourId) setYourId(msg.yourId);

        if (switched) setAccountSwitched(true);
        if (switched) {
           // Stop the persistence effect from treating the account transition
           // cleanup as a real change to the previous user's history.
           hydratedNotificationsUserRef.current = null;
          setPlayerProfile(null);
           setMessages([]);
          setDmMessages({});
          setActiveTrades([]);
           setTradeHistoryByUser({});
          setCompletedTradeSummary(null);
          setNotifications([]);
          tradeNotificationStateRef.current = {};
          setLoginRewards(null);
          setLoginRewardClaiming(null);
          setLoginRewardError(null);
          setLoginRewardClaimed(null);
          setIncomingTradeRequest(null);
          setTradeError(null);
          setFriends([]);
          setFriendRequests([]);
          setIncomingFriendRequest(null);
          setFriendError(null);
        }

        // Seed lastConfirmedGold from the server state received at login
        // so the very first save has a correct baseline.
        const loginGold = (msg.gameState as Record<string,unknown> | null)?.character;
        if (loginGold && typeof loginGold === "object") {
          lastConfirmedGoldRef.current = Math.max(0, Number((loginGold as Record<string,unknown>).gold ?? 0));
        }
        const loginRevision = Number(msg.stateRevision ?? 0);
        stateRevisionRef.current = Number.isFinite(loginRevision) ? loginRevision : 0;
        setStateRevision(stateRevisionRef.current);

        // Always push server state — overwrites any stale local data
        console.log("[CLIENT auth_ok] setting serverGameState");
        setServerGameState(msg.gameState ?? {});
        const pending = pendingMessagesRef.current;
        pendingMessagesRef.current = [];
        for (const data of pending) {
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(data));
          }
        }
      } else if (msg.type === "pvp_ominous_state") {
        setPvpStatus((prev) => ({
          ...prev,
          active: !!msg.active,
          activeUntil: Number(msg.activeUntil ?? 0),
          gatherPressCount: Number(msg.gatherPressCount ?? 0),
          failedMatchCount: Number(msg.failedMatchCount ?? 0),
          upperBound: Number(msg.upperBound ?? 5),
          matchId: msg.matchId ? String(msg.matchId) : null,
          battleActive: !!msg.battleActive,
          waitingUntil: prev.waiting ? prev.waitingUntil : 0,
        }));
      } else if (msg.type === "pvp_explore_result") {
        const resolve = pvpExploreRequestsRef.current.get(String(msg.requestId ?? ""));
        if (resolve) {
          pvpExploreRequestsRef.current.delete(String(msg.requestId));
          resolve({ allow: !!msg.allow });
        }
      } else if (msg.type === "pvp_waiting") {
        setPvpStatus((prev) => ({
          ...prev,
          waiting: true,
          waitingUntil: Number(msg.waitingUntil ?? Date.now() + 10_000),
          matchId: String(msg.battleId ?? prev.matchId ?? ""),
        }));
        const resolve = pvpExploreRequestsRef.current.get(String(msg.requestId ?? ""));
        if (resolve) {
          pvpExploreRequestsRef.current.delete(String(msg.requestId));
          resolve({ allow: false, waiting: true });
        }
      } else if (msg.type === "pvp_battle_state") {
        setPvpStatus((prev) => ({ ...prev, waiting: false, waitingUntil: 0, battleActive: true, matchId: String(msg.battleId) }));
        setPvpBattleState({
          battleId: String(msg.battleId),
          yourTurn: !!msg.yourTurn,
          hp: Number(msg.hp ?? 0),
          maxHp: Number(msg.maxHp ?? 1),
          opponentHp: Number(msg.opponentHp ?? 0),
          opponentMaxHp: Number(msg.opponentMaxHp ?? 1),
          opponentName: String(msg.opponentName ?? "Opponent"),
          opponentLevel: Number(msg.opponentLevel ?? 0),
          opponentStats: msg.opponentStats ?? { strength: 0, defence: 0, speed: 0 },
          yourPotionIds: Array.isArray(msg.yourPotionIds) ? msg.yourPotionIds.map(String) : [],
          yourPotions: Array.isArray(msg.yourPotions) ? msg.yourPotions : [],
          healUsed: !!msg.healUsed,
          actionDeadline: Number(msg.actionDeadline ?? Date.now() + 3500),
          actionDuration: Number(msg.actionDuration ?? 3500),
        });
      } else if (msg.type === "pvp_battle_log") {
        setPvpBattleLogs((prev) => [...prev, {
          eventId: String(msg.eventId ?? `${msg.battleId ?? "pvp"}-${Date.now()}`),
          attacker: String(msg.attacker ?? ""),
          damage: Number(msg.damage ?? 0),
          blocked: !!msg.blocked,
          automatic: !!msg.automatic,
        }].slice(-8));
      } else if (msg.type === "pvp_battle_result") {
        setPvpBattleState(null);
        setPvpStatus((prev) => ({ ...prev, active: false, waiting: false, waitingUntil: 0, battleActive: false, matchId: null }));
        setPvpBattleResult({
          outcome: msg.outcome === "victory" ? "victory" : "defeat",
          opponent: String(msg.opponent ?? "Opponent"),
          healingExplores: Number(msg.healingExplores ?? 0),
          lootSummary: msg.lootSummary,
          postMortem: msg.postMortem,
        });
        if (msg.gameState) setServerGameState(msg.gameState);
      } else if (msg.type === "pvp_prebattle_timeout") {
        setPvpStatus((prev) => ({ ...prev, active: false, waiting: false, waitingUntil: 0, battleActive: false, matchId: null }));
        if (msg.gameState) setServerGameState(msg.gameState);
      } else if (msg.type === "auth_fail") {
        const wasRestoring = restoringSessionRef.current;
        restoringSessionRef.current = false;
        setIsAuthenticated(false);
        setAuthUsername(null);
        setAuthError(msg.reason ?? "Authentication failed.");
        setAuthPending(false);
        authReadyRef.current = false;
        setLoginRewards(null);
        setLoginRewardClaiming(null);
        setLoginRewardClaimed(null);
        setQuestState(null);
        setQuestClaimed(null);
        setQuestLoading(false);
        authTokenRef.current = null;
        AsyncStorage.removeItem(AUTH_TOKEN_KEY);
        AsyncStorage.removeItem("@mountain_auth_user_v1");
        if (wasRestoring) setSessionExpired(true);
      } else if (msg.type === "kicked") {
        setIsAuthenticated(false);
        setAuthUsername(null);
        authTokenRef.current = null;
        authReadyRef.current = false;
        setLoginRewards(null);
        setLoginRewardClaiming(null);
        setLoginRewardClaimed(null);
        setQuestState(null);
        setQuestClaimed(null);
        AsyncStorage.removeItem(AUTH_TOKEN_KEY);
        AsyncStorage.removeItem("@mountain_auth_user_v1");
        setKicked(true);
      } else if (msg.type === "player_profile") {
        if (
          profileRequestRef.current &&
          String(msg.username ?? "").toLowerCase() !== profileRequestRef.current
        ) {
          return;
        }
        setPlayerProfile({
          username: msg.username,
          online: !!msg.online,
          level: Number(msg.level ?? 0),
          equippedItems: msg.equippedItems ?? {},
          equippedTools: msg.equippedTools ?? {},
          bestDungeonDepth: Number(msg.bestDungeonDepth ?? 0),
          craftingSkillLevel: Number(msg.craftingSkillLevel ?? 0),
          salvagingSkillLevel: Number(msg.salvagingSkillLevel ?? 0),
        });
        setPlayerProfileLoading(false);
        setPlayerProfileError(null);
      } else if (msg.type === "player_profile_fail") {
        if (
          profileRequestRef.current &&
          String(msg.username ?? "").toLowerCase() !== profileRequestRef.current
        ) {
          return;
        }
        setPlayerProfile(null);
        setPlayerProfileLoading(false);
        setPlayerProfileError(msg.reason ?? "Could not load profile.");
      } else if (msg.type === "dm") {
        const dm: DmMessage = {
          id: msg.id,
          fromName: msg.fromName,
          fromUsername: msg.fromUsername,
          toUsername: msg.toUsername,
          text: msg.text,
          ts: msg.ts,
          echo: !!msg.echo,
        };
        // Key the conversation by the other party
          const partnerKey = (dm.echo ? dm.toUsername : dm.fromUsername).toLowerCase();
        setDmMessages((prev) => {
          const existing = prev[partnerKey] ?? [];
          if (existing.some((m) => m.id === dm.id)) return prev;
          return { ...prev, [partnerKey]: [...existing, dm].slice(-100) };
        });
        if (!dm.echo) {
          addNotification({
            id: `dm-${dm.id}`,
            kind: "dm" as const,
            title: `Message from ${dm.fromName}`,
            body: dm.text,
            ts: dm.ts,
            read: false,
            partnerUsername: dm.fromUsername.toLowerCase(),
          });
        }
      } else if (msg.type === "trade_state") {
        const trade = msg.trade as Trade;
        const tradeSignature = [
          trade.status,
          trade.initiatorConfirmed ? "i1" : "i0",
          trade.recipientConfirmed ? "r1" : "r0",
          JSON.stringify(trade.initiatorOffer ?? {}),
          JSON.stringify(trade.recipientOffer ?? {}),
        ].join("|");
        const previousSignature = tradeNotificationStateRef.current[trade.id];
        tradeNotificationStateRef.current[trade.id] = tradeSignature;
        if (
          incomingTradeRequest?.trade.id === trade.id &&
          trade.status !== "pending"
        ) {
          setIncomingTradeRequest(null);
        }
        setActiveTrades((prev) => {
          const idx = prev.findIndex((t) => t.id === trade.id);
          if (idx >= 0) {
            const next = [...prev];
            if (trade.status === "pending" || trade.status === "active") {
              next[idx] = trade;
            } else {
              next.splice(idx, 1);
            }
            return next;
          }
          if (trade.status === "pending" || trade.status === "active") {
            return [...prev, trade];
          }
          return prev;
        });
        if (previousSignature && previousSignature !== tradeSignature) {
          const previousParts = previousSignature.split("|");
          const previousStatus = previousParts[0];
          const confirmationsChanged =
            previousParts[1] !== (trade.initiatorConfirmed ? "i1" : "i0") ||
            previousParts[2] !== (trade.recipientConfirmed ? "r1" : "r0");
          const me = nameRef.current.toLowerCase();
          const partner = trade.initiator === me ? trade.recipient : trade.initiator;
          const title = confirmationsChanged
            ? "Trade Confirmation Updated"
            : "Trade Updated";
          const body = confirmationsChanged
            ? `${partner} ${trade.initiatorConfirmed && trade.recipientConfirmed ? "confirmed the trade" : "updated their confirmation"}`
            : trade.status === "active" && previousStatus === "pending"
              ? `${partner} accepted the trade request`
              : `${partner} updated the trade offer`;
          addNotification({
            id: `trade-update-${trade.id}-${stableNotificationHash(tradeSignature)}`,
            kind: confirmationsChanged ? "trade_confirmation" : "trade_update",
            title,
            body,
            ts: trade.updatedAt ?? Date.now(),
            read: false,
            partnerUsername: partner,
            relatedId: trade.id,
          });
        }
      } else if (msg.type === "trade_list") {
        const me = nameRef.current.toLowerCase();
        for (const trade of (msg.trades ?? []) as Trade[]) {
          const partner = trade.initiator === me ? trade.recipient : trade.initiator;
          const partnerOnline = trade.initiator === me ? trade.recipientOnline : trade.initiatorOnline;
          if (partner && partnerOnline !== undefined) {
            setOnlineByUsername((prev) => ({ ...prev, [partner.toLowerCase()]: !!partnerOnline }));
          }
        }
        setActiveTrades(
          ((msg.trades ?? []) as Trade[]).filter(
            (trade) => trade.status === "pending" || trade.status === "active",
          ),
        );
        const pendingIncoming = ((msg.trades ?? []) as Trade[]).find(
          (trade) => trade.status === "pending" && trade.recipient === me,
        );
        setIncomingTradeRequest(
          pendingIncoming
            ? { trade: pendingIncoming, fromUsername: pendingIncoming.initiator }
            : null,
        );
      } else if (msg.type === "trade_history") {
        const historyKey = String(msg.withUsername ?? "__all__").toLowerCase();
        setTradeHistoryByUser((prev) => ({
          ...prev,
          [historyKey]: (msg.trades ?? []) as Trade[],
        }));
      } else if (msg.type === "trade_request_received") {
        const incoming: IncomingTradeRequest = { trade: msg.trade as Trade, fromUsername: msg.fromUsername };
        tradeNotificationStateRef.current[incoming.trade.id] = [
          incoming.trade.status,
          incoming.trade.initiatorConfirmed ? "i1" : "i0",
          incoming.trade.recipientConfirmed ? "r1" : "r0",
          JSON.stringify(incoming.trade.initiatorOffer ?? {}),
          JSON.stringify(incoming.trade.recipientOffer ?? {}),
        ].join("|");
        setIncomingTradeRequest(incoming);
        setOnlineByUsername((prev) => ({ ...prev, [String(msg.fromUsername).toLowerCase()]: true }));
        setActiveTrades((prev) => {
          if (prev.find((t) => t.id === (msg.trade as Trade).id)) return prev;
          return [...prev, msg.trade as Trade];
        });
        addNotification({
          id: `trade-request-${incoming.trade.id}`,
          kind: "trade_request" as const,
          title: "Trade Request",
          body: `${incoming.fromUsername} is requesting a trade`,
          ts: Date.now(),
          read: false,
          partnerUsername: incoming.fromUsername.toLowerCase(),
          relatedId: incoming.trade.id,
        });
      } else if (msg.type === "trade_completed") {
        const completedTrade = msg.trade as Trade;
        setActiveTrades((prev) => prev.filter((t) => t.id !== completedTrade.id));
        const me = nameRef.current.toLowerCase();
        const partner = completedTrade.initiator === me ? completedTrade.recipient : completedTrade.initiator;
        const giveOffer = completedTrade.initiator === me
          ? completedTrade.initiatorOffer
          : completedTrade.recipientOffer;
        const receiveOffer = completedTrade.initiator === me
          ? completedTrade.recipientOffer
          : completedTrade.initiatorOffer;
        setCompletedTradeSummary({
          trade: completedTrade,
          partnerUsername: partner,
          giveOffer,
          receiveOffer,
        });
        setTradeHistoryByUser((prev) => ({
          ...prev,
          [partner]: [
            completedTrade,
            ...(prev[partner] ?? []).filter((trade) => trade.id !== completedTrade.id),
          ].sort((a, b) => b.updatedAt - a.updatedAt),
        }));
        const receivedOffer = receiveOffer;
        const receivedItems = receivedOffer.items?.length ?? 0;
        const receivedGold = Number(receivedOffer.gold ?? 0);
        addNotification({
          id: `trade-${completedTrade.id}`,
          kind: "trade_completed" as const,
          title: "Trade Completed",
          body: `Trade with ${partner} completed${receivedItems ? ` · received ${receivedItems} item${receivedItems === 1 ? "" : "s"}` : ""}${receivedGold ? ` · received ${receivedGold.toLocaleString()}G` : ""}`,
          ts: completedTrade.updatedAt ?? Date.now(),
          read: false,
          partnerUsername: partner,
          relatedId: completedTrade.id,
        });
        // The server has already removed the outgoing offer, added the
        // incoming offer, recalculated gold, and persisted both players.
        // Replace the local state with that authoritative snapshot instead of
        // replaying deltas through several asynchronous GameContext updates.
        if (msg.gameState && typeof msg.gameState === "object") {
          const tradeRevision = Number(msg.stateRevision);
          if (Number.isFinite(tradeRevision)) {
            stateRevisionRef.current = tradeRevision;
            setStateRevision(tradeRevision);
          }
          game.loadState(msg.gameState as any);
          const serverGold = (msg.gameState as any)?.character?.gold;
          if (serverGold !== undefined) lastConfirmedGoldRef.current = Number(serverGold);
        }
      } else if (msg.type === "trade_error") {
        setTradeError(msg.reason ?? "Trade error.");
      } else if (msg.type === "friend_list") {
        const me = nameRef.current.toLowerCase();
        for (const friend of [...(msg.friends ?? []), ...(msg.requests ?? [])] as Friend[]) {
          const other = friend.user1 === me ? friend.user2 : friend.user1;
          if (other && friend.online !== undefined) {
            setOnlineByUsername((prev) => ({ ...prev, [other.toLowerCase()]: !!friend.online }));
          }
        }
        setFriends(
          ((msg.friends ?? []) as Friend[]).filter((friend) => friend.status === "accepted"),
        );
        setFriendRequests(
          ((msg.requests ?? []) as Friend[]).filter((friend) => friend.status === "pending"),
        );
        const pendingIncoming = ((msg.requests ?? []) as Friend[]).find(
          (friend) => friend.user2 === me,
        );
        setIncomingFriendRequest(
          pendingIncoming
            ? { friend: pendingIncoming, fromUsername: pendingIncoming.user1 }
            : null,
        );
      } else if (msg.type === "friend_state") {
        const friend = msg.friend as Friend;
        const me = nameRef.current.toLowerCase();
        const other = friend.user1 === me ? friend.user2 : friend.user1;
        if (other && friend.online !== undefined) {
          setOnlineByUsername((prev) => ({ ...prev, [other.toLowerCase()]: !!friend.online }));
        }
        if (friend.status === "accepted") {
          setFriends((prev) => {
            const idx = prev.findIndex((f) => f.id === friend.id);
            if (idx >= 0) { const n = [...prev]; n[idx] = friend; return n; }
            return [...prev, friend];
          });
          setFriendRequests((prev) => prev.filter((f) => f.id !== friend.id));
          setIncomingFriendRequest((prev) => prev?.friend.id === friend.id ? null : prev);
          setNotifications((prev) => prev.map((notification) =>
            notification.relatedId === String(friend.id) ? { ...notification, read: true } : notification
          ));
        } else if (friend.status === "pending") {
          setFriendRequests((prev) => {
            const idx = prev.findIndex((f) => f.id === friend.id);
            if (idx >= 0) { const n = [...prev]; n[idx] = friend; return n; }
            return [...prev, friend];
          });
        } else if (friend.status === "rejected") {
          setFriendRequests((prev) => prev.filter((f) => f.id !== friend.id));
          setIncomingFriendRequest((prev) => prev?.friend.id === friend.id ? null : prev);
          setNotifications((prev) => prev.map((notification) =>
            notification.relatedId === String(friend.id) ? { ...notification, read: true } : notification
          ));
        }
      } else if (msg.type === "friend_request_received") {
        const req: FriendRequest = { friend: msg.friend as Friend, fromUsername: msg.fromUsername };
        setIncomingFriendRequest(req);
        setOnlineByUsername((prev) => ({ ...prev, [String(req.fromUsername).toLowerCase()]: true }));
        setFriendRequests((prev) => {
          if (prev.find((f) => f.id === req.friend.id)) return prev;
          return [...prev, req.friend];
        });
        addNotification({
          id: `friend-req-${req.friend.id}`,
          kind: "friend_request" as const,
          title: "Friend Request",
          body: `${req.fromUsername} sent you a friend request!`,
          ts: Date.now(),
          read: false,
          partnerUsername: req.fromUsername.toLowerCase(),
          relatedId: String(req.friend.id),
        });
      } else if (msg.type === "friend_removed") {
        const fid = Number(msg.friendId);
        setFriends((prev) => prev.filter((f) => f.id !== fid));
        setFriendRequests((prev) => prev.filter((f) => f.id !== fid));
      } else if (msg.type === "friend_error") {
        setFriendError(msg.reason ?? "Friend request error.");
      }
    };

    ws.onclose = () => {
      if (!mountedRef.current) return;
      // Race-guard: only clear wsRef if this ws is still the current one.
      // An older ws's onclose may fire after a newer ws has already been assigned.
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      authReadyRef.current = false;
      saveInFlightRef.current = false;
      pendingGameSaveRef.current = null;
      setStatus("disconnected");
      // If we were waiting for auth and got disconnected, clear the spinner
      if (authPending) {
        setAuthPending(false);
        setAuthError("Connection lost. Please try again.");
      }
      reconnectTimer.current = setTimeout(() => { if (mountedRef.current) connect(); }, 3000);
    };

    ws.onerror = () => { ws.close(); };
  }, [finishGameSave, sendWs]);

  connectRef.current = connect;

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (!mountedRef.current) return;
      setIsOnline(state.isConnected !== false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, []);

  const setPlayerName = useCallback((name: string) => {
    const trimmed = name.trim().slice(0, 20) || "Traveler";
    setPlayerNameState(trimmed);
    nameRef.current = trimmed;
    AsyncStorage.setItem(NAME_KEY, trimmed);
    sendWs({ type: "join", name: trimmed });
  }, [sendWs]);

  const sendChat = useCallback((text: string) => { sendWs({ type: "chat", text }); }, [sendWs]);
  const sendDm = useCallback((toUsername: string, text: string) => { sendWs({ type: "dm", to: toUsername, text }); }, [sendWs]);

  const listAhItem = useCallback((material: Material, count: number, price: number) => {
    sendWs({ type: "ah_list", material, count, price });
  }, [sendWs]);

  const listAhEquipItem = useCallback((item: unknown, price: number) => {
    sendWs({ type: "ah_list", item, price });
  }, [sendWs]);

  const listAhChestItem = useCallback((chest: ItemChest, price: number) => {
    sendWs({ type: "ah_list", chest, price });
  }, [sendWs]);

  const listAhPotion = useCallback((potion: unknown, price: number, count: number = 1) => {
    sendWs({ type: "ah_list", potion, price, count });
  }, [sendWs]);

  const listAhTool = useCallback((tool: unknown, price: number) => {
    sendWs({ type: "ah_list", tool, price });
  }, [sendWs]);

  const buyAhItem = useCallback((listingId: string) => { sendWs({ type: "ah_buy", listingId }); }, [sendWs]);
  const cancelAhListing = useCallback((listingId: string) => { sendWs({ type: "ah_cancel", listingId }); }, [sendWs]);
  const refreshListings = useCallback(() => { sendWs({ type: "ah_get" }); }, [sendWs]);

  const createBuyOrder = useCallback((material: BuyOrder["material"], count: number, pricePerUnit: number) => {
    sendWs({ type: "bo_create", material, count, pricePerUnit });
  }, [sendWs]);

  const cancelBuyOrder = useCallback((orderId: string) => { sendWs({ type: "bo_cancel", orderId }); }, [sendWs]);

  const fillBuyOrder = useCallback((orderId: string, count: number, version: number, itemId?: string, chestId?: string, potionId?: string, toolId?: string) => {
    const payload: Record<string, unknown> = { type: "bo_fill", orderId, count, version };
    if (itemId) payload.itemId = itemId;
    if (chestId) payload.chestId = chestId;
    if (potionId) payload.potionId = potionId;
    if (toolId) payload.toolId = toolId;
    sendWs(payload);
  }, [sendWs]);

  const consumeAhEvent = useCallback((id: string) => {
    setAhEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const requestPlayerProfile = useCallback((username: string) => {
    const normalized = username.trim().toLowerCase();
    if (!normalized) return;
    profileRequestRef.current = normalized;
    setPlayerProfileLoading(true);
    setPlayerProfileError(null);
    setPlayerProfile(null);
    sendWs({ type: "get_player_profile", username: normalized });
  }, [sendWs]);

  const clearPlayerProfile = useCallback(() => {
    profileRequestRef.current = null;
    setPlayerProfile(null);
    setPlayerProfileLoading(false);
    setPlayerProfileError(null);
  }, []);

  const clearIncomingTradeRequest = useCallback(() => setIncomingTradeRequest(null), []);
  const clearTradeError = useCallback(() => setTradeError(null), []);
  const requestTrade = useCallback((toUsername: string) => sendWs({ type: "trade_request", to: toUsername }), [sendWs]);
  const respondTrade = useCallback((tradeId: string, accept: boolean) => sendWs({ type: "trade_respond", tradeId, accept }), [sendWs]);
  const updateTradeOffer = useCallback((tradeId: string, offer: TradeOffer) => sendWs({ type: "trade_update_offer", tradeId, offer }), [sendWs]);
  const confirmTrade = useCallback((tradeId: string) => sendWs({ type: "trade_confirm", tradeId }), [sendWs]);
  const cancelTrade = useCallback((tradeId: string) => sendWs({ type: "trade_cancel", tradeId }), [sendWs]);
  const refreshTrades = useCallback(() => sendWs({ type: "trade_list" }), [sendWs]);
  const getTradeHistory = useCallback((withUsername?: string) => {
    const normalized = withUsername?.trim().toLowerCase();
    sendWs({
      type: "trade_get_history",
      ...(normalized ? { withUsername: normalized } : {}),
    });
  }, [sendWs]);

  const sendFriendRequest = useCallback((toUsername: string) => sendWs({ type: "friend_request", to: toUsername }), [sendWs]);
  const respondFriendRequest = useCallback((friendId: number, accept: boolean) => {
    setFriendRequests((prev) => prev.filter((friend) => friend.id !== friendId));
    setIncomingFriendRequest((prev) => prev?.friend.id === friendId ? null : prev);
    setNotifications((prev) => prev.map((notification) =>
      notification.relatedId === String(friendId) ? { ...notification, read: true } : notification
    ));
    sendWs({ type: "friend_respond", friendId, accept });
  }, [sendWs]);
  const removeFriend = useCallback((friendId: number) => sendWs({ type: "friend_remove", friendId }), [sendWs]);
  const refreshFriends = useCallback(() => sendWs({ type: "friend_list" }), [sendWs]);
  const clearFriendError = useCallback(() => setFriendError(null), []);
  const markDmRead = useCallback((username?: string) => {
    const partner = username?.trim().toLowerCase();
    setNotifications((prev) => prev.map((notification) => {
      if (notification.kind !== "dm" || notification.partnerUsername === undefined) return notification;
      if (!partner || notification.partnerUsername === partner) {
        return { ...notification, read: true };
      }
      return notification;
    }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((notification) =>
      notification.id === id ? { ...notification, read: true } : notification
    ));
  }, []);

  const clearCompletedTradeSummary = useCallback(() => {
    setCompletedTradeSummary(null);
  }, []);

  const claimLoginReward = useCallback((kind: LoginRewardKind) => {
    if (!authReadyRef.current || loginRewardClaiming) return;
    setLoginRewardClaiming(kind);
    setLoginRewardError(null);
    sendWs({ type: "login_reward_claim", kind });
  }, [loginRewardClaiming, sendWs]);

  const clearLoginRewardClaimed = useCallback(() => {
    setLoginRewardClaimed(null);
    setQuestState(null);
    setQuestClaimed(null);
    setQuestLoading(false);
  }, []);

  const markNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const consumeAccountSwitch = useCallback(() => {
    setAccountSwitched(false);
  }, []);

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  const clearKicked = useCallback(() => {
    setKicked(false);
  }, []);

  const register = useCallback((username: string, password: string, gameState: unknown, email: string) => {
    setAuthPending(true);
    setAuthError(null);
    sendWs({ type: "register", username, password, email, gameState });
  }, [sendWs]);

  const login = useCallback((username: string, password: string) => {
    console.log("[LOGIN] sending login for", username, "ws open=", wsRef.current?.readyState === WebSocket.OPEN);
    setAuthPending(true);
    setAuthError(null);
    sendWs({ type: "login", username, password });
  }, [sendWs]);

  const logout = useCallback(() => {
    hydratedNotificationsUserRef.current = null;
    setIsAuthenticated(false);
    setAuthUsername(null);
    authUsernameRef.current = null;
    authTokenRef.current = null;
    authReadyRef.current = false;
    stateRevisionRef.current = 0;
    setStateRevision(0);
    saveInFlightRef.current = false;
    pendingGameSaveRef.current = null;
    AsyncStorage.removeItem(AUTH_TOKEN_KEY);
    AsyncStorage.removeItem(AUTH_USER_KEY);
    // Wipe local game state immediately so the next login sees a clean slate
    game.resetGameState();
    setServerGameState(null);
    // Keep public and direct message history in memory across logout. It is
    // restored from the server after the next authentication as well.
    setFriends([]);
    setFriendRequests([]);
    setIncomingFriendRequest(null);
    setFriendError(null);
    setTradeHistoryByUser({});
    setCompletedTradeSummary(null);
    setNotifications([]);
    tradeNotificationStateRef.current = {};
    setLoginRewards(null);
    setLoginRewardClaiming(null);
    setLoginRewardError(null);
    setLoginRewardClaimed(null);
  }, [game, addNotification]);

  const saveGameState = useCallback((
    state: unknown,
    expectedUsername = authUsernameRef.current ?? undefined,
  ) => {
    const request = { state, username: expectedUsername };
    if (saveInFlightRef.current) {
      // Coalesce all changes made while a save is active. Inventory and depth
      // must move forward together rather than replaying intermediate runs.
      pendingGameSaveRef.current = request;
      return;
    }
    sendGameSaveNow(request);
  }, [sendGameSaveNow]);

  const clearServerGameState = useCallback(() => {
    setServerGameState(null);
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    setForgotPasswordSent(false);
    setForgotPasswordError(null);
    try {
      let domain: string;
      if (Platform.OS === "web" && typeof window !== "undefined") {
        domain = window.location.host;
      } else {
        domain = process.env.EXPO_PUBLIC_DOMAIN ?? "localhost";
      }
      const protocol = Platform.OS === "web" ? window.location.protocol : "https:";
      const res = await fetch(`${protocol}//${domain}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (data.ok) {
        setForgotPasswordSent(true);
      } else {
        setForgotPasswordError(data.reason ?? "Failed to send reset email.");
      }
    } catch {
      setForgotPasswordError("Network error. Please try again.");
    }
  }, []);

  const clearForgotState = useCallback(() => {
    setForgotPasswordSent(false);
    setForgotPasswordError(null);
    setAuthError(null);
  }, []);

  const refreshQuests = useCallback(() => {
    if (!authReadyRef.current) return;
    setQuestLoading(true);
    setQuestError(null);
    sendWs({ type: "quest_get" });
  }, [sendWs]);
  const recordQuestEvent = useCallback((eventType: QuestEventType, amount: number, mapId?: string) => {
    if (!authReadyRef.current || !Number.isFinite(amount) || amount <= 0) return;
    sendWs({ type: "quest_event", eventType, amount: Math.floor(amount), ...(mapId ? { mapId } : {}) });
  }, [sendWs]);
  const completeDungeonQuestEvents = useCallback((mapId: string) => {
    if (!authReadyRef.current || !mapId) return;
    sendWs({ type: "quest_dungeon_exit", mapId });
  }, [sendWs]);
  const refreshQuest = useCallback((questId: string) => {
    setQuestLoading(true); setQuestError(null); sendWs({ type: "quest_refresh", questId });
  }, [sendWs]);
  const addQuest = useCallback(() => {
    setQuestLoading(true); setQuestError(null); sendWs({ type: "quest_add" });
  }, [sendWs]);
  const claimQuest = useCallback((questId: string) => {
    if (questClaimPendingRef.current) return;
    questClaimPendingRef.current = questId;
    setQuestLoading(true); setQuestError(null); sendWs({ type: "quest_claim", questId });
  }, [sendWs]);
  const upgradeQuest = useCallback((upgrade: QuestUpgrade) => {
    setQuestLoading(true); setQuestError(null); sendWs({ type: "quest_upgrade", upgrade });
  }, [sendWs]);
  const clearQuestClaimed = useCallback(() => setQuestClaimed(null), []);
  const clearQuestError = useCallback(() => setQuestError(null), []);

  return (
    <MultiplayerContext.Provider value={{
      status, isOnline, yourId, playerName, setPlayerName,
      messages, sendChat,
      listings, listAhItem, listAhEquipItem, listAhChestItem, listAhPotion, listAhTool, buyAhItem, cancelAhListing, refreshListings,
      buyOrders, createBuyOrder, cancelBuyOrder, fillBuyOrder,
      ahEvents, consumeAhEvent,
       notifications,
       unreadCount: notifications.filter((n) => !n.read).length,
       markNotificationsRead,
        markNotificationRead,
      isAuthenticated, authUsername, authError, authPending,
       serverGameState, stateRevision, clearServerGameState,
      accountSwitched, consumeAccountSwitch,
      sessionExpired, clearSessionExpired,
      kicked, clearKicked,
      forgotPasswordSent, forgotPasswordError,
      register, login, logout, saveGameState,
      forgotPassword, clearForgotState,
      playerProfile, playerProfileLoading, playerProfileError, requestPlayerProfile, clearPlayerProfile,
       dmMessages, onlineByUsername, sendDm, markDmRead,
      activeTrades, incomingTradeRequest, clearIncomingTradeRequest,
      tradeError, clearTradeError,
       requestTrade, respondTrade, updateTradeOffer, confirmTrade, cancelTrade, refreshTrades,
       tradeHistoryByUser, getTradeHistory,
       completedTradeSummary, clearCompletedTradeSummary,
      loginRewards, loginRewardClaiming, loginRewardError, claimLoginReward,
       loginRewardClaimed, clearLoginRewardClaimed,
      friends, friendRequests, incomingFriendRequest,
      friendError, clearFriendError,
      sendFriendRequest, respondFriendRequest, removeFriend, refreshFriends,
       questState, questLoading, questError, questClaimed, clearQuestClaimed, clearQuestError,
          refreshQuests, recordQuestEvent, completeDungeonQuestEvents, refreshQuest, addQuest, claimQuest, upgradeQuest,
       pvpStatus, pvpBattleState, pvpBattleLogs, pvpBattleResult,
       requestPvpExplore, recordPvpGatherPress, sendPvpBattleAction, resetPvpSession, clearPvpBattle,
    }}>
      {children}
    </MultiplayerContext.Provider>
  );
}

export function useMultiplayer(): MultiplayerContextType {
  const ctx = useContext(MultiplayerContext);
  if (!ctx) throw new Error("useMultiplayer must be used within MultiplayerProvider");
  return ctx;
}
