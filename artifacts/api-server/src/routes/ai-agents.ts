import { Router } from "express";
import { db } from "@workspace/db";
import { aiAgentsTable, workspacesTable } from "@workspace/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { requireWorkspace } from "../middleware/workspace.js";

const router = Router();

router.use(requireWorkspace);

function mapAgent(a: typeof aiAgentsTable.$inferSelect) {
  return {
    ...a,
    successRate: Number(a.successRate),
    capabilities: a.capabilities ?? [],
    channels: a.channels ?? [],
    knowledgeBaseIds: a.knowledgeBaseIds ?? [],
  };
}

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const agents = await db.select().from(aiAgentsTable)
      .where(eq(aiAgentsTable.workspaceId, wsId))
      .orderBy(aiAgentsTable.createdAt);
    const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(aiAgentsTable)
      .where(eq(aiAgentsTable.workspaceId, wsId));
    res.json({ data: agents.map(mapAgent), total: Number(countResult?.count ?? 0) });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;

    const [ws] = await db.select({ aiAgentsLimit: workspacesTable.aiAgentsLimit })
      .from(workspacesTable).where(eq(workspacesTable.id, wsId));
    if (ws) {
      const [{ count }] = await db.select({ count: sql<number>`count(*)` })
        .from(aiAgentsTable).where(eq(aiAgentsTable.workspaceId, wsId));
      if (Number(count) >= ws.aiAgentsLimit) {
        return res.status(403).json({
          error: `Límite de ${ws.aiAgentsLimit} agentes de IA alcanzado para tu plan actual. Mejora tu plan para agregar más agentes.`,
          code: "PLAN_LIMIT_EXCEEDED",
        });
      }
    }

    const [agent] = await db.insert(aiAgentsTable).values({ ...req.body, workspaceId: wsId }).returning();
    res.status(201).json(mapAgent(agent));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [agent] = await db.select().from(aiAgentsTable)
      .where(and(eq(aiAgentsTable.id, Number(req.params.id)), eq(aiAgentsTable.workspaceId, wsId)));
    if (!agent) return res.status(404).json({ error: "Not found" });
    res.json(mapAgent(agent));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [agent] = await db.update(aiAgentsTable)
      .set({ ...req.body, updatedAt: new Date() })
      .where(and(eq(aiAgentsTable.id, Number(req.params.id)), eq(aiAgentsTable.workspaceId, wsId)))
      .returning();
    if (!agent) return res.status(404).json({ error: "Not found" });
    res.json(mapAgent(agent));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    await db.delete(aiAgentsTable)
      .where(and(eq(aiAgentsTable.id, Number(req.params.id)), eq(aiAgentsTable.workspaceId, wsId)));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/refresh-metrics", async (req, res) => {
  try {
    const agentId = Number(req.params.id);
    const { calculateAgentMetrics, refreshAllAgentMetrics } = await import("../lib/ai-metrics.js");
    if (agentId === 0) {
      await refreshAllAgentMetrics();
      const all = await db.select().from(aiAgentsTable);
      return res.json({ ok: true, agents: all.map(mapAgent) });
    }
    const metrics = await calculateAgentMetrics(agentId);
    const { aiAgentsTable: tbl } = await import("@workspace/db/schema");
    const { eq: eqOp } = await import("drizzle-orm");
    if (metrics.realHandled >= 1) {
      await db.update(tbl).set({
        successRate: String(metrics.realSuccessRate) as any,
        updatedAt: new Date(),
      }).where(eqOp(tbl.id, agentId));
    }
    const [updated] = await db.select().from(aiAgentsTable).where(eq(aiAgentsTable.id, agentId));
    res.json({ ok: true, metrics, agent: mapAgent(updated) });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
