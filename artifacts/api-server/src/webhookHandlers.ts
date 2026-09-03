import { getStripeSync } from "./stripeClient";
import type { StripeSync } from "stripe-replit-sync";
import type Stripe from "stripe";
import {
  fulfillRubyCheckoutSession,
  type RubyFulfillmentResult,
} from "./routes/stripe";

type WebhookDependencies = {
  sync?: Pick<StripeSync, "processWebhook">;
  fulfillRubyCheckout?: (sessionId: string) => Promise<RubyFulfillmentResult>;
};

export class WebhookHandlers {
  static async processWebhook(
    payload: Buffer,
    signature: string,
    dependencies: WebhookDependencies = {},
  ): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        "STRIPE WEBHOOK ERROR: Payload must be a Buffer. " +
          "Received type: " +
          typeof payload +
          ". " +
          "This usually means express.json() parsed the body before reaching this handler. " +
          "FIX: Ensure webhook route is registered BEFORE app.use(express.json()).",
      );
    }

    const sync = dependencies.sync ?? (await getStripeSync());
    await sync.processWebhook(payload, signature);

    const event = JSON.parse(payload.toString("utf8")) as Stripe.Event;
    if (event.type !== "checkout.session.completed") return;

    const session = event.data.object as Stripe.Checkout.Session;
    const fulfill = dependencies.fulfillRubyCheckout ?? fulfillRubyCheckoutSession;
    await fulfill(session.id);
  }
}
