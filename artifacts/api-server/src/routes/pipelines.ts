import { Router } from "express";
import { db } from "@workspace/db";
import { pipelinesTable, dealsTable } from "@workspace/db/schema";
import { eq, sql, and } from "drizzle-orm";
import { requireWorkspace } from "../middleware/workspace.js";

const router = Router();

router.use(requireWorkspace);

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const pipelines = await db.select().from(pipelinesTable)
      .where(eq(pipelinesTable.workspaceId, wsId))
      .orderBy(pipelinesTable.createdAt);
    const enriched = await Promise.all(pipelines.map(async (p) => {
      const [stats] = await db.select({
        count: sql<number>`count(*)`,
        total: sql<number>`coalesce(sum(value::numeric), 0)`,
      }).from(dealsTable).where(and(eq(dealsTable.pipelineId, p.id), eq(dealsTable.workspaceId, wsId)));
      return {
        ...p,
        stages: p.stages as any[],
        dealCount: Number(stats?.count ?? 0),
        totalValue: Number(stats?.total ?? 0),
      };
    }));
    res.json({ data: enriched, total: enriched.length });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [pipeline] = await db.insert(pipelinesTable)
      .values({ ...req.body, workspaceId: wsId })
      .returning();
    res.status(201).json({ ...pipeline, stages: pipeline.stages as any[], dealCount: 0, totalValue: 0 });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [pipeline] = await db.update(pipelinesTable)
      .set({ ...req.body, workspaceId: wsId, updatedAt: new Date() })
      .where(and(eq(pipelinesTable.id, Number(req.params.id)), eq(pipelinesTable.workspaceId, wsId)))
      .returning();
    if (!pipeline) return res.status(404).json({ error: "Not found" });
    res.json({ ...pipeline, stages: pipeline.stages as any[] });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [pipeline] = await db.delete(pipelinesTable)
      .where(and(eq(pipelinesTable.id, Number(req.params.id)), eq(pipelinesTable.workspaceId, wsId)))
      .returning();
    if (!pipeline) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
