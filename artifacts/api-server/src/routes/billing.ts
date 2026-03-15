import { Router } from "express";
import { stripeStorage } from "../stripeStorage";
import { getUncachableStripeClient } from "../stripeClient";
import { db } from "@workspace/db";
import { workspacesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

import { getLimitsForPlan, type PlanKey } from "../lib/plan-config.js";

const router = Router();

const PLAN_LIMITS = {
  free:       getLimitsForPlan("free"),
  starter:    getLimitsForPlan("starter"),
  pro:        getLimitsForPlan("pro"),
  enterprise: getLimitsForPlan("enterprise"),
};

router.get("/plans", async (_req, res) => {
  try {
    const plans = await stripeStorage.listPlansWithPrices();
    res.json({ data: plans });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/billing/usage — current workspace usage stats + plan features
router.get("/usage", async (req: any, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(401).json({ error: "No workspace" });

    const { pool } = await import("@workspace/db");
    const { rows } = await pool.query(`
      SELECT
        w.plan, w.plan_status, w.trial_ends_at,
        w.contacts_limit, w.team_members_limit, w.ai_agents_limit, w.channels_limit, w.messages_limit,
        w.messages_sent_this_month, w.messages_reset_at,
        (SELECT COUNT(*) FROM contacts c WHERE c.workspace_id = w.id) AS contacts_count,
        (SELECT COUNT(*) FROM ai_agents a WHERE a.workspace_id = w.id) AS ai_agents_count,
        (SELECT COUNT(*) FROM channel_settings cs WHERE cs.workspace_id = w.id AND cs.is_enabled = true) AS channels_count,
        (SELECT COUNT(*) FROM team_members tm WHERE tm.workspace_id = w.id) AS team_members_count
      FROM workspaces w WHERE w.id = $1 LIMIT 1
    `, [workspaceId]);
    const ws = rows[0];
    if (!ws) return res.status(404).json({ error: "Workspace not found" });

    const plan: PlanKey = (ws.plan ?? "free") as PlanKey;
    const { getPlanFeatures } = await import("../lib/plan-config.js");
    const features = getPlanFeatures(plan);

    res.json({
      plan: ws.plan,
      planStatus: ws.plan_status,
      trialEndsAt: ws.trial_ends_at,
      usage: {
        contacts:     { used: Number(ws.contacts_count),     limit: ws.contacts_limit },
        teamMembers:  { used: Number(ws.team_members_count), limit: ws.team_members_limit },
        aiAgents:     { used: Number(ws.ai_agents_count),    limit: ws.ai_agents_limit },
        channels:     { used: Number(ws.channels_count),     limit: ws.channels_limit },
        messages:     { used: Number(ws.messages_sent_this_month), limit: ws.messages_limit, resetAt: ws.messages_reset_at },
      },
      features,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/workspace", async (req: any, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(401).json({ error: "No workspace" });
    const [ws] = await db.select().from(workspacesTable).where(eq(workspacesTable.id, workspaceId));
    if (!ws) return res.status(404).json({ error: "Workspace not found" });
    res.json(ws);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/workspace", async (req: any, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(401).json({ error: "No workspace" });
    const { name } = req.body;
    const [ws] = await db.update(workspacesTable)
      .set({ name, updatedAt: new Date() })
      .where(eq(workspacesTable.id, workspaceId))
      .returning();
    res.json(ws);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/subscription", async (req: any, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(401).json({ error: "No workspace" });
    const subscription = await stripeStorage.getWorkspaceSubscription(workspaceId);
    res.json({ subscription });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/checkout", async (req: any, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(401).json({ error: "No workspace" });

    const { priceId } = req.body;
    const [ws] = await db.select().from(workspacesTable).where(eq(workspacesTable.id, workspaceId));

    const stripe = await getUncachableStripeClient();

    let customerId = ws.stripeCustomerId ?? undefined;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: (req as any).user?.email ?? undefined,
        metadata: { workspaceId: String(workspaceId), userId: (req as any).user?.id },
      });
      customerId = customer.id;
      await stripeStorage.updateWorkspaceStripe(workspaceId, { stripeCustomerId: customerId });
    }

    const domain = `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}`;
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      success_url: `${domain}/billing?success=1`,
      cancel_url: `${domain}/billing?canceled=1`,
      metadata: { workspaceId: String(workspaceId) },
    });

    res.json({ url: session.url });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/portal", async (req: any, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(401).json({ error: "No workspace" });

    const [ws] = await db.select().from(workspacesTable).where(eq(workspacesTable.id, workspaceId));
    if (!ws?.stripeCustomerId) return res.status(400).json({ error: "No billing account" });

    const stripe = await getUncachableStripeClient();
    const domain = `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}`;
    const portal = await stripe.billingPortal.sessions.create({
      customer: ws.stripeCustomerId,
      return_url: `${domain}/billing`,
    });

    res.json({ url: portal.url });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/webhook-handle", async (req: any, res) => {
  try {
    const event = req.body;
    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.created") {
      const sub = event.data.object;
      const workspaceId = Number(sub.metadata?.workspaceId);
      if (workspaceId) {
        const priceId = sub.items?.data?.[0]?.price?.id;
        const planName = sub.items?.data?.[0]?.price?.product?.metadata?.plan || "starter";
        const planKey = (["free","starter","pro","enterprise"].includes(planName) ? planName : "starter") as keyof typeof PLAN_LIMITS;
        await stripeStorage.updateWorkspaceStripe(workspaceId, {
          stripeSubscriptionId: sub.id,
          stripePriceId: priceId,
          plan: planKey,
          planStatus: sub.status as any,
          ...PLAN_LIMITS[planKey],
        });
      }
    }
    if (event.type === "customer.subscription.deleted") {
      const sub = event.data.object;
      const workspaceId = Number(sub.metadata?.workspaceId);
      if (workspaceId) {
        await stripeStorage.updateWorkspaceStripe(workspaceId, {
          plan: "free",
          planStatus: "canceled",
          ...PLAN_LIMITS.free,
        });
      }
    }
    res.json({ received: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
