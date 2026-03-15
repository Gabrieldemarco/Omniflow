import { Router } from "express";
import { db } from "@workspace/db";
import { pool } from "@workspace/db";
import { campaignsTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { requireWorkspace } from "../middleware/workspace.js";
import { checkFeature, checkWorkspaceActive, checkTrialAccess, workspaceRateLimit } from "../middleware/quotaGuard.js";

const router = Router();

router.use(requireWorkspace);
router.use(checkWorkspaceActive);

function mapCampaign(c: typeof campaignsTable.$inferSelect) {
  return {
    ...c,
    openRate: Number(c.openRate),
    clickRate: Number(c.clickRate),
    conversionRate: Number(c.conversionRate),
  };
}

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const campaigns = await db.select().from(campaignsTable)
      .where(eq(campaignsTable.workspaceId, wsId))
      .orderBy(campaignsTable.createdAt).limit(limit).offset(offset);
    const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(campaignsTable)
      .where(eq(campaignsTable.workspaceId, wsId));
    res.json({ data: campaigns.map(mapCampaign), total: Number(countResult?.count ?? 0), page, limit });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/",
  checkFeature("canUseCampaigns"),
  checkTrialAccess,
  workspaceRateLimit(20),
  async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [campaign] = await db.insert(campaignsTable).values({ ...req.body, workspaceId: wsId }).returning();
    res.status(201).json(mapCampaign(campaign));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [campaign] = await db.select().from(campaignsTable)
      .where(and(eq(campaignsTable.id, Number(req.params.id)), eq(campaignsTable.workspaceId, wsId)));
    if (!campaign) return res.status(404).json({ error: "Not found" });
    res.json(mapCampaign(campaign));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [campaign] = await db.update(campaignsTable)
      .set({ ...req.body, updatedAt: new Date() })
      .where(and(eq(campaignsTable.id, Number(req.params.id)), eq(campaignsTable.workspaceId, wsId)))
      .returning();
    if (!campaign) return res.status(404).json({ error: "Not found" });
    res.json(mapCampaign(campaign));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    await db.delete(campaignsTable)
      .where(and(eq(campaignsTable.id, Number(req.params.id)), eq(campaignsTable.workspaceId, wsId)));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/send", async (req: any, res) => {
  try {
    const [campaign] = await db.select().from(campaignsTable).where(eq(campaignsTable.id, Number(req.params.id)));
    if (!campaign) return res.status(404).json({ error: "Not found" });

    const workspaceId = req.workspaceId!;

    // Get contacts with emails
    const contactsResult = await pool.query(
      `SELECT id, first_name || ' ' || last_name AS name, email FROM contacts WHERE workspace_id = $1 AND email IS NOT NULL AND email != '' LIMIT 500`,
      [workspaceId]
    );
    const contacts = contactsResult.rows;

    let sentCount = 0;
    let failCount = 0;
    const resendKey = process.env.RESEND_API_KEY;

    if (resendKey && contacts.length > 0) {
      const { Resend } = await import("resend");
      const resend = new Resend(resendKey);

      for (const contact of contacts) {
        try {
          const personalizedContent = (campaign.content ?? "")
            .replace(/\{nombre\}/gi, contact.name ?? "")
            .replace(/\{name\}/gi, contact.name ?? "")
            .replace(/\{email\}/gi, contact.email ?? "");

          await resend.emails.send({
            from: "OmniFlow AI <noreply@omniflowai.com>",
            to: contact.email,
            subject: campaign.subject ?? campaign.name,
            html: `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px">
              <div style="background:#6d28d9;padding:20px;border-radius:8px 8px 0 0">
                <h2 style="color:white;margin:0">OmniFlow AI</h2>
              </div>
              <div style="background:#fff;padding:24px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
                <p style="color:#374151;line-height:1.7">${personalizedContent.replace(/\n/g, "<br>")}</p>
                <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0">
                <p style="color:#9ca3af;font-size:12px">Enviado por OmniFlow AI CRM</p>
              </div>
            </body></html>`,
          });
          sentCount++;
        } catch {
          failCount++;
        }
      }
    }

    const [updated] = await db.update(campaignsTable).set({
      status: "active",
      sentAt: new Date(),
      sentCount: contacts.length,
      updatedAt: new Date(),
    }).where(eq(campaignsTable.id, Number(req.params.id))).returning();

    res.json({
      ...mapCampaign(updated),
      sendResult: resendKey
        ? { sent: sentCount, failed: failCount, total: contacts.length }
        : { demo: true, total: contacts.length, message: "Configura RESEND_API_KEY para envíos reales" },
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
