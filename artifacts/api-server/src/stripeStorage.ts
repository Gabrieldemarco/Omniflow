import { db } from "@workspace/db";
import { workspacesTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { getUncachableStripeClient } from "./stripeClient";

export class StripeStorage {
  async listPlansWithPrices() {
    try {
      const stripe = await getUncachableStripeClient();
      const products = await stripe.products.list({ active: true, expand: ["data.default_price"] });

      const planOrder = ["starter", "pro", "enterprise"];
      const result = [];

      for (const product of products.data) {
        const planKey = product.metadata?.plan;
        if (!planKey || !planOrder.includes(planKey)) continue;

        const prices = await stripe.prices.list({ product: product.id, active: true });

        result.push({
          id: product.id,
          name: product.name,
          description: product.description,
          metadata: product.metadata,
          prices: prices.data.map((p) => ({
            id: p.id,
            unit_amount: p.unit_amount,
            currency: p.currency,
            recurring: p.recurring,
            active: p.active,
          })),
        });
      }

      result.sort((a, b) => planOrder.indexOf(a.metadata?.plan) - planOrder.indexOf(b.metadata?.plan));
      return result;
    } catch {
      return [];
    }
  }

  async getWorkspaceSubscription(workspaceId: number) {
    try {
      const [ws] = await db.select().from(workspacesTable).where(eq(workspacesTable.id, workspaceId));
      if (!ws?.stripeSubscriptionId) return null;

      const stripe = await getUncachableStripeClient();
      const subscription = await stripe.subscriptions.retrieve(ws.stripeSubscriptionId);
      return subscription;
    } catch {
      return null;
    }
  }

  async updateWorkspaceStripe(workspaceId: number, data: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    stripePriceId?: string;
    plan?: "free" | "starter" | "pro" | "enterprise";
    planStatus?: "active" | "trialing" | "canceled" | "past_due" | "incomplete";
    contactsLimit?: number;
    teamMembersLimit?: number;
    aiAgentsLimit?: number;
    channelsLimit?: number;
    messagesLimit?: number;
  }) {
    const [ws] = await db.update(workspacesTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(workspacesTable.id, workspaceId))
      .returning();
    return ws;
  }
}

export const stripeStorage = new StripeStorage();
