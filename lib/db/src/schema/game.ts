import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  usernameLower: text("username_lower").primaryKey(),
  username: text("username").notNull(),
  passwordHash: text("password_hash").notNull(),
  email: text("email").unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  verificationToken: text("verification_token"),
  verificationTokenExpires: bigint("verification_token_expires", { mode: "number" }),
  resetToken: text("reset_token"),
  resetTokenExpires: bigint("reset_token_expires", { mode: "number" }),
  gameState: jsonb("game_state"),
  stripeCustomerId: text("stripe_customer_id"),
  lastSeenAt: bigint("last_seen_at", { mode: "number" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const loginRewardsTable = pgTable("login_rewards", {
  usernameLower: text("username_lower")
    .primaryKey()
    .references(() => usersTable.usernameLower, { onDelete: "cascade" }),
  dailyPeriod: text("daily_period"),
  weeklyPeriod: text("weekly_period"),
  monthlyPeriod: text("monthly_period"),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull().default(0),
});

/** Server-authoritative quest inventory and timers. */
export const questStateTable = pgTable("quest_state", {
  usernameLower: text("username_lower").primaryKey()
    .references(() => usersTable.usernameLower, { onDelete: "cascade" }),
  quests: jsonb("quests").$type<unknown[]>().notNull().default([]),
  points: integer("points").notNull().default(3),
  pointCap: integer("point_cap").notNull().default(3),
  slots: integer("slots").notNull().default(3),
  nextPointAt: bigint("next_point_at", { mode: "number" }).notNull().default(0),
  nextSlotAt: bigint("next_slot_at", { mode: "number" }).notNull().default(0),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull().default(0),
});

/** One-time ruby purchase claims, keyed by Stripe Checkout session. */
export const stripeRubyCreditsTable = pgTable("stripe_ruby_credits", {
  sessionId: text("session_id").primaryKey(),
  usernameLower: text("username_lower")
    .notNull()
    .references(() => usersTable.usernameLower, { onDelete: "cascade" }),
  rubies: integer("rubies").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const sessionsTable = pgTable("sessions", {
  token: text("token").primaryKey(),
  usernameLower: text("username_lower").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const auctionListingsTable = pgTable("auction_listings", {
  id: text("id").primaryKey(),
  sellerId: text("seller_id").notNull(),
  sellerName: text("seller_name").notNull(),
  material: jsonb("material")
    .$type<{ type: string; rarity: string; version: number }>()
    .notNull(),
  count: integer("count").notNull(),
  price: integer("price").notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const buyOrdersTable = pgTable("buy_orders", {
  id: text("id").primaryKey(),
  buyerId: text("buyer_id").notNull(),
  buyerName: text("buyer_name").notNull(),
  material: jsonb("material")
    .$type<{ type: string; rarity: string; version: number | null }>()
    .notNull(),
  count: integer("count").notNull(),
  filled: integer("filled").notNull().default(0),
  pricePerUnit: integer("price_per_unit").notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const pendingDeliveriesTable = pgTable("pending_deliveries", {
  id: serial("id").primaryKey(),
  usernameLower: text("username_lower").notNull(),
  deliveryType: text("delivery_type").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const chatMessagesTable = pgTable("chat_messages", {
  id: text("id").primaryKey(),
  channel: text("channel").notNull(),
  senderId: text("sender_id").notNull(),
  senderUsername: text("sender_username"),
  senderName: text("sender_name").notNull(),
  recipientUsername: text("recipient_username"),
  text: text("text").notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const tradesTable = pgTable("trades", {
  id: text("id").primaryKey(),
  initiator: text("initiator").notNull(),
  recipient: text("recipient").notNull(),
  status: text("status").notNull().default("pending"),
  initiatorOffer: jsonb("initiator_offer").$type<Record<string, unknown>>().notNull().default({}),
  recipientOffer: jsonb("recipient_offer").$type<Record<string, unknown>>().notNull().default({}),
  initiatorConfirmed: boolean("initiator_confirmed").notNull().default(false),
  recipientConfirmed: boolean("recipient_confirmed").notNull().default(false),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
});

export const friendsTable = pgTable("friends", {
  id: serial("id").primaryKey(),
  user1: text("user1").notNull(),
  user2: text("user2").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
});
