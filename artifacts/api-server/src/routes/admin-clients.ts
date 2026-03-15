import { Router, type Request, type Response } from "express";
import { db, pool } from "@workspace/db";
import { workspacesTable, workspaceMembersTable, contactsTable, aiAgentsTable, teamMembersTable, dealsTable, leadsTable, campaignsTable, automationsTable } from "@workspace/db/schema";
import { eq, sql, desc } from "drizzle-orm";

const router = Router();

async function requireAdmin(req: Request, res: Response, next: () => void) {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (req.user?.role === "admin") { next(); return; }
  const { rows } = await pool.query("SELECT role FROM users WHERE id=$1 LIMIT 1", [req.user?.id]);
  if (rows[0]?.role !== "admin") { res.status(403).json({ error: "Forbidden: admin only" }); return; }
  next();
}

router.get("/", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const workspaces = await db.select().from(workspacesTable).orderBy(workspacesTable.createdAt);

    const enriched = await Promise.all(workspaces.map(async (ws) => {
      const [ownerMembership] = await db
        .select({ userId: workspaceMembersTable.userId })
        .from(workspaceMembersTable)
        .where(eq(workspaceMembersTable.workspaceId, ws.id))
        .limit(1);

      let ownerEmail: string | null = null;
      let ownerName: string | null = null;
      if (ownerMembership?.userId) {
        const { rows } = await pool.query(
          "SELECT email, first_name, last_name FROM users WHERE id=$1 LIMIT 1",
          [ownerMembership.userId]
        );
        const u = rows[0];
        if (u) {
          ownerEmail = u.email;
          ownerName = [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email;
        }
      }

      const [[contacts], [agents], [members]] = await Promise.all([
        db.select({ count: sql<number>`count(*)` }).from(contactsTable).where(eq(contactsTable.workspaceId, ws.id)),
        db.select({ count: sql<number>`count(*)` }).from(aiAgentsTable).where(eq(aiAgentsTable.workspaceId, ws.id)),
        db.select({ count: sql<number>`count(*)` }).from(teamMembersTable).where(eq(teamMembersTable.workspaceId, ws.id)),
      ]);

      return {
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        plan: ws.plan,
        planStatus: ws.planStatus,
        stripeCustomerId: ws.stripeCustomerId,
        stripeSubscriptionId: ws.stripeSubscriptionId,
        contactsLimit: ws.contactsLimit,
        teamMembersLimit: ws.teamMembersLimit,
        aiAgentsLimit: ws.aiAgentsLimit,
        messagesLimit: ws.messagesLimit,
        createdAt: ws.createdAt,
        ownerEmail,
        ownerName,
        usage: {
          contacts: Number(contacts?.count ?? 0),
          agents: Number(agents?.count ?? 0),
          members: Number(members?.count ?? 0),
        },
      };
    }));

    res.json({ data: enriched, total: enriched.length });
  } catch (err) {
    console.error("[admin-clients]", err);
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id/overview", requireAdmin, async (req: Request, res: Response) => {
  try {
    const wsId = Number(req.params.id);

    const [ws] = await db.select().from(workspacesTable).where(eq(workspacesTable.id, wsId)).limit(1);
    if (!ws) { res.status(404).json({ error: "Workspace not found" }); return; }

    const [ownerMembership] = await db
      .select({ userId: workspaceMembersTable.userId, role: workspaceMembersTable.role })
      .from(workspaceMembersTable)
      .where(eq(workspaceMembersTable.workspaceId, wsId))
      .limit(1);

    let owner: { email: string; firstName: string; lastName: string; role: string } | null = null;
    if (ownerMembership?.userId) {
      const { rows } = await pool.query(
        "SELECT email, first_name, last_name FROM users WHERE id=$1 LIMIT 1",
        [ownerMembership.userId]
      );
      if (rows[0]) owner = { email: rows[0].email, firstName: rows[0].first_name, lastName: rows[0].last_name, role: ownerMembership.role };
    }

    const [[contactCount], [dealCount], [leadCount], [campaignCount], [agentCount], [autoCount]] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(contactsTable).where(eq(contactsTable.workspaceId, wsId)),
      db.select({ count: sql<number>`count(*)` }).from(dealsTable).where(eq(dealsTable.workspaceId, wsId)),
      db.select({ count: sql<number>`count(*)` }).from(leadsTable).where(eq(leadsTable.workspaceId, wsId)),
      db.select({ count: sql<number>`count(*)` }).from(campaignsTable).where(eq(campaignsTable.workspaceId, wsId)),
      db.select({ count: sql<number>`count(*)` }).from(aiAgentsTable).where(eq(aiAgentsTable.workspaceId, wsId)),
      db.select({ count: sql<number>`count(*)` }).from(automationsTable).where(eq(automationsTable.workspaceId, wsId)),
    ]);

    const [pipelineValue] = await db
      .select({ total: sql<string>`coalesce(sum(value::numeric), 0)` })
      .from(dealsTable).where(eq(dealsTable.workspaceId, wsId));

    const recentContacts = await db.select().from(contactsTable)
      .where(eq(contactsTable.workspaceId, wsId))
      .orderBy(desc(contactsTable.createdAt)).limit(10);

    const recentDeals = await db.select().from(dealsTable)
      .where(eq(dealsTable.workspaceId, wsId))
      .orderBy(desc(dealsTable.createdAt)).limit(10);

    const recentLeads = await db.select().from(leadsTable)
      .where(eq(leadsTable.workspaceId, wsId))
      .orderBy(desc(leadsTable.createdAt)).limit(10);

    const allCampaigns = await db.select().from(campaignsTable)
      .where(eq(campaignsTable.workspaceId, wsId))
      .orderBy(desc(campaignsTable.createdAt)).limit(10);

    const allAgents = await db.select().from(aiAgentsTable)
      .where(eq(aiAgentsTable.workspaceId, wsId))
      .orderBy(desc(aiAgentsTable.createdAt));

    res.json({
      workspace: ws,
      owner,
      stats: {
        contacts: Number(contactCount?.count ?? 0),
        deals: Number(dealCount?.count ?? 0),
        leads: Number(leadCount?.count ?? 0),
        campaigns: Number(campaignCount?.count ?? 0),
        agents: Number(agentCount?.count ?? 0),
        automations: Number(autoCount?.count ?? 0),
        pipelineValue: Number(pipelineValue?.total ?? 0),
      },
      recentContacts,
      recentDeals,
      recentLeads,
      campaigns: allCampaigns,
      agents: allAgents,
    });
  } catch (err) {
    console.error("[admin-clients/:id/overview]", err);
    res.status(500).json({ error: String(err) });
  }
});

const PLAN_LIMITS = {
  free:       { contactsLimit: 100,   teamMembersLimit: 1,   aiAgentsLimit: 1,   messagesLimit: 500 },
  starter:    { contactsLimit: 1000,  teamMembersLimit: 5,   aiAgentsLimit: 3,   messagesLimit: 5000 },
  pro:        { contactsLimit: 10000, teamMembersLimit: 25,  aiAgentsLimit: 10,  messagesLimit: 50000 },
  enterprise: { contactsLimit: 99999, teamMembersLimit: 999, aiAgentsLimit: 99,  messagesLimit: 999999 },
};

router.patch("/:id/plan", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { plan } = req.body as { plan: "free" | "starter" | "pro" | "enterprise" };
    if (!PLAN_LIMITS[plan]) return res.status(400).json({ error: "Plan inválido" });

    const [updated] = await db
      .update(workspacesTable)
      .set({ plan, planStatus: "active", ...PLAN_LIMITS[plan], updatedAt: new Date() })
      .where(eq(workspacesTable.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Workspace not found" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (id === 1) return res.status(400).json({ error: "No puedes eliminar el workspace principal" });
    await db.delete(workspacesTable).where(eq(workspacesTable.id, id));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
