import { getUncachableStripeClient } from "./stripeClient";
import { stripeStorage } from "./stripeStorage";

const PLAN_LIMITS = {
  free:       { contactsLimit: 100,   teamMembersLimit: 1,   aiAgentsLimit: 1,   messagesLimit: 500 },
  starter:    { contactsLimit: 1000,  teamMembersLimit: 5,   aiAgentsLimit: 3,   messagesLimit: 5000 },
  pro:        { contactsLimit: 10000, teamMembersLimit: 25,  aiAgentsLimit: 10,  messagesLimit: 50000 },
  enterprise: { contactsLimit: 99999, teamMembersLimit: 999, aiAgentsLimit: 99,  messagesLimit: 999999 },
};

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new Error("STRIPE_WEBHOOK_SECRET not configured.");
    }
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        "STRIPE WEBHOOK ERROR: Payload must be a Buffer. " +
        "This usually means express.json() parsed the body before reaching this handler."
      );
    }

    const stripe = await getUncachableStripeClient();
    const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);

    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.created") {
      const sub = event.data.object as any;
      const workspaceId = Number(sub.metadata?.workspaceId);
      if (workspaceId) {
        const priceMetadata = sub.items?.data?.[0]?.price?.metadata ?? {};
        const planName = priceMetadata.plan ?? sub.metadata?.plan ?? "starter";
        const planKey = (["free","starter","pro","enterprise"].includes(planName) ? planName : "starter") as keyof typeof PLAN_LIMITS;
        await stripeStorage.updateWorkspaceStripe(workspaceId, {
          stripeSubscriptionId: sub.id,
          stripePriceId: sub.items?.data?.[0]?.price?.id,
          plan: planKey,
          planStatus: sub.status,
          ...PLAN_LIMITS[planKey],
        });
      }
    }

    if (event.type === "customer.subscription.deleted") {
      const sub = event.data.object as any;
      const workspaceId = Number(sub.metadata?.workspaceId);
      if (workspaceId) {
        await stripeStorage.updateWorkspaceStripe(workspaceId, {
          plan: "free",
          planStatus: "canceled",
          ...PLAN_LIMITS.free,
        });
      }
    }
  }
}
