import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, stripeRubyCreditsTable, usersTable } from "@workspace/db";
import type Stripe from "stripe";
import { getUncachableStripeClient } from "../stripeClient";
import { logger } from "../lib/logger";
import { reconcileRubyCredit, runWithAccountStateLock } from "../lib/websocket";

const router: IRouter = Router();

export async function creditRubyPurchase(
  sessionId: string,
  usernameLower: string,
  rubies: number,
): Promise<{ credited: boolean; newRubies: number | null }> {
  if (!sessionId || !usernameLower || !Number.isSafeInteger(rubies) || rubies <= 0) {
    throw new Error("Invalid ruby purchase.");
  }

  return runWithAccountStateLock(usernameLower, async () => {
    const result = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(stripeRubyCreditsTable)
        .values({ sessionId, usernameLower, rubies })
        .onConflictDoNothing()
        .returning({ sessionId: stripeRubyCreditsTable.sessionId });

      if (inserted.length === 0) {
        return { credited: false, newRubies: null };
      }

      const userRows = await tx
        .select({ gameState: usersTable.gameState })
        .from(usersTable)
        .where(eq(usersTable.usernameLower, usernameLower))
        .for("update");
      const gameState = userRows[0]?.gameState as {
        character?: { rubies?: number };
        [key: string]: unknown;
      } | null | undefined;

      if (!gameState) {
        throw new Error("Player game state not found.");
      }

      const currentRubies = Number(gameState.character?.rubies ?? 0);
      const newRubies = currentRubies + rubies;
      const nextGameState = {
        ...gameState,
        character: { ...gameState.character, rubies: newRubies },
      };

      await tx
        .update(usersTable)
        .set({ gameState: nextGameState })
        .where(eq(usersTable.usernameLower, usernameLower));

      return { credited: true, newRubies };
    });

    if (result.credited && result.newRubies !== null) {
      reconcileRubyCredit(usernameLower, result.newRubies);
    }
    return result;
  });
}

type RubyCheckoutClient = Pick<Stripe, "checkout" | "products">;

export type RubyFulfillmentResult =
  | { status: "credited"; usernameLower: string; rubies: number; newRubies: number }
  | { status: "duplicate"; usernameLower: string; rubies: number }
  | { status: "unpaid" }
  | { status: "invalid"; reason: string };

export async function fulfillRubyCheckoutSession(
  sessionId: string,
  expectedUsername?: string,
  client?: RubyCheckoutClient,
): Promise<RubyFulfillmentResult> {
  if (!sessionId) return { status: "invalid", reason: "Missing Checkout session ID." };

  const stripe = client ?? (await getUncachableStripeClient());
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["line_items.data.price.product"],
  });

  if (session.payment_status !== "paid") return { status: "unpaid" };

  const usernameLower = session.metadata?.username?.trim().toLowerCase();
  if (!usernameLower) {
    return { status: "invalid", reason: "Checkout session has no player username." };
  }
  if (
    expectedUsername &&
    usernameLower !== expectedUsername.trim().toLowerCase()
  ) {
    return { status: "invalid", reason: "Checkout session username mismatch." };
  }

  const productReference = session.line_items?.data?.[0]?.price?.product;
  let rubies = 0;
  if (
    productReference &&
    typeof productReference !== "string" &&
    (!("deleted" in productReference) || !productReference.deleted)
  ) {
    rubies = Number(productReference.metadata?.rubies ?? 0);
  } else if (typeof productReference === "string") {
    const product = await stripe.products.retrieve(productReference);
    if (!("deleted" in product) || !product.deleted) {
      rubies = Number(product.metadata?.rubies ?? 0);
    }
  }

  if (!Number.isSafeInteger(rubies) || rubies <= 0) {
    return { status: "invalid", reason: "Checkout product has no valid ruby reward." };
  }

  const result = await creditRubyPurchase(session.id, usernameLower, rubies);
  if (!result.credited) {
    return { status: "duplicate", usernameLower, rubies };
  }
  return {
    status: "credited",
    usernameLower,
    rubies,
    newRubies: result.newRubies!,
  };
}

router.get("/stripe/products", async (req, res) => {
  try {
    const stripe = await getUncachableStripeClient();
    const [productsResp, pricesResp] = await Promise.all([
      stripe.products.list({ active: true, limit: 20 }),
      stripe.prices.list({ active: true, limit: 20 }),
    ]);

    const pricesByProduct = new Map<string, (typeof pricesResp.data)[0]>();
    for (const price of pricesResp.data) {
      const productId =
        typeof price.product === "string" ? price.product : price.product.id;
      if (!pricesByProduct.has(productId)) {
        pricesByProduct.set(productId, price);
      }
    }

    const products = productsResp.data
      .filter((p) => {
        const rubies = Number(p.metadata?.rubies ?? 0);
        return rubies > 0 && pricesByProduct.has(p.id);
      })
      .map((p) => {
        const price = pricesByProduct.get(p.id)!;
        return {
          productId: p.id,
          name: p.name,
          description: p.description ?? "",
          rubies: Number(p.metadata?.rubies ?? 0),
          priceId: price.id,
          unitAmount: price.unit_amount ?? 0,
          currency: price.currency,
        };
      })
      .sort((a, b) => a.unitAmount - b.unitAmount);

    res.json({ products });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch ruby products");
    res.status(500).json({ error: "Failed to fetch products" });
  }
});

router.post("/stripe/checkout", async (req, res) => {
  try {
    const { priceId, username } = req.body as {
      priceId: string;
      username: string;
    };

    if (!priceId || !username) {
      return res.status(400).json({ error: "priceId and username required" });
    }

    const stripe = await getUncachableStripeClient();
    const usernameLower = username.toLowerCase();

    const existing = await db.execute(
      sql`SELECT stripe_customer_id FROM users WHERE username_lower = ${usernameLower}`,
    );

    let customerId: string | undefined =
      (existing.rows[0] as any)?.stripe_customer_id ?? undefined;

    if (!customerId) {
      const customer = await stripe.customers.create({
        metadata: { username: usernameLower },
      });
      customerId = customer.id;
      await db.execute(
        sql`UPDATE users SET stripe_customer_id = ${customerId} WHERE username_lower = ${usernameLower}`,
      );
    }

    const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}`;

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "payment",
      success_url: `${baseUrl}/api/stripe/success?session_id={CHECKOUT_SESSION_ID}&username=${encodeURIComponent(usernameLower)}`,
      cancel_url: `${baseUrl}/`,
      metadata: { username: usernameLower },
    });

    return res.json({ url: session.url });
  } catch (err) {
    req.log.error({ err }, "Failed to create checkout session");
    return res.status(500).json({ error: "Failed to create checkout session" });
  }
});

router.get("/stripe/success", async (req, res) => {
  try {
    const { session_id, username } = req.query as {
      session_id: string;
      username: string;
    };

    if (!session_id || !username) {
      return res.redirect("/");
    }

    const result = await fulfillRubyCheckoutSession(session_id, username);
    if (result.status === "credited") {
      logger.info(
        {
          sessionId: session_id,
          username: result.usernameLower,
          rubies: result.rubies,
          newRubies: result.newRubies,
        },
        "Ruby purchase credited from success page",
      );
    } else if (result.status === "duplicate") {
      logger.info(
        { sessionId: session_id, username: result.usernameLower },
        "Ruby purchase already credited; ignoring duplicate success request",
      );
    } else if (result.status === "invalid") {
      logger.warn({ sessionId: session_id, reason: result.reason }, "Invalid ruby purchase");
      return res.redirect("/");
    }

    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Purchase Complete</title>
          <meta charset="utf-8" />
          <style>
            body { background: #0d0d14; color: #e0e0e0; font-family: sans-serif;
                   display: flex; flex-direction: column; align-items: center;
                   justify-content: center; height: 100vh; margin: 0; gap: 16px; }
            h1 { color: #E91E8C; font-size: 28px; margin: 0; }
            p { color: #aaa; margin: 0; font-size: 15px; }
            a { color: #E91E8C; text-decoration: none; font-size: 14px; margin-top: 8px; }
          </style>
          <script>
            setTimeout(() => { window.location.href = '/'; }, 4000);
          </script>
        </head>
        <body>
          <h1>◆ Rubies Added!</h1>
          <p>Your rubies have been credited to your account.</p>
          <p>Returning to the game in a few seconds…</p>
          <a href="/">Go back now</a>
        </body>
      </html>
    `);
  } catch (err) {
    logger.error({ err }, "Failed to process purchase success");
    res.redirect("/");
  }
});

export default router;
