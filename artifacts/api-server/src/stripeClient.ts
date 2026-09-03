import Stripe from "stripe";
import { StripeSync } from "stripe-replit-sync";

const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
const xReplitToken = process.env.REPL_IDENTITY
  ? "repl " + process.env.REPL_IDENTITY
  : process.env.WEB_REPL_RENEWAL
    ? "depl " + process.env.WEB_REPL_RENEWAL
    : null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getStripeSettings(
  value: unknown,
): { secret: string; webhookSecret?: string } | undefined {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    return undefined;
  }

  const firstItem = value.items[0];
  if (
    !isRecord(firstItem) ||
    !isRecord(firstItem.settings) ||
    typeof firstItem.settings.secret !== "string"
  ) {
    return undefined;
  }

  return {
    secret: firstItem.settings.secret,
    webhookSecret:
      typeof firstItem.settings.webhook_secret === "string"
        ? firstItem.settings.webhook_secret
        : undefined,
  };
}

async function getStripeCredentials(): Promise<{
  secretKey: string;
  webhookSecret?: string;
}> {
  // 1. Render Fallback
  if (process.env.STRIPE_SECRET_KEY) {
    return {
      secretKey: process.env.STRIPE_SECRET_KEY,
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || ""
    };
  }

  // 2. Production Fallback (Bypass checks on Render)
  if (!hostname || !xReplitToken) {
    console.warn("⚠️ Production mode outside of Replit. Stripe disabled.");
    return { secretKey: "mock_key", webhookSecret: "" };
  }

  try {
    const resp = await fetch(
      `https://${hostname}/api/v2/connection?include_secrets=true&connector_names=stripe`,
      {
        headers: { Accept: "application/json", "X-Replit-Token": xReplitToken },
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!resp.ok) {
      return { secretKey: "mock_key", webhookSecret: "" };
    }

    const settings = getStripeSettings(await resp.json());
    if (!settings) {
      return { secretKey: "mock_key", webhookSecret: "" };
    }

    return {
      secretKey: settings.secret,
      webhookSecret: settings.webhookSecret,
    };
  } catch {
    return { secretKey: "mock_key", webhookSecret: "" };
  }
}

export async function getUncachableStripeClient(): Promise<Stripe> {
  const { secretKey } = await getStripeCredentials();
  return new Stripe(secretKey);
}

export async function getStripeSync(): Promise<StripeSync> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is required");
  }
  const { secretKey, webhookSecret } = await getStripeCredentials();
  return new StripeSync({
    poolConfig: { connectionString: databaseUrl },
    stripeSecretKey: secretKey,
    stripeWebhookSecret: webhookSecret ?? "",
  });
}
