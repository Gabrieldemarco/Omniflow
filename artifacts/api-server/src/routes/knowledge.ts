import { Router } from "express";
import { db } from "@workspace/db";
import { knowledgeTable } from "@workspace/db/schema";
import { and, eq, ilike, sql } from "drizzle-orm";
import { requireWorkspace } from "../middleware/workspace.js";

const router = Router();

router.use(requireWorkspace);

function mapEntry(e: typeof knowledgeTable.$inferSelect) {
  return { ...e, tags: e.tags ?? [] };
}

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const entries = await db.select().from(knowledgeTable)
      .where(eq(knowledgeTable.workspaceId, wsId))
      .orderBy(knowledgeTable.createdAt).limit(limit).offset(offset);
    const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(knowledgeTable)
      .where(eq(knowledgeTable.workspaceId, wsId));
    res.json({ data: entries.map(mapEntry), total: Number(countResult?.count ?? 0), page, limit });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [entry] = await db.insert(knowledgeTable).values({ ...req.body, workspaceId: wsId }).returning();
    res.status(201).json(mapEntry(entry));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { id: _id, createdAt: _c, ...rest } = req.body;
    const [entry] = await db.update(knowledgeTable)
      .set({ ...rest, updatedAt: new Date() })
      .where(and(eq(knowledgeTable.id, Number(req.params.id)), eq(knowledgeTable.workspaceId, wsId)))
      .returning();
    if (!entry) return res.status(404).json({ error: "Not found" });
    res.json(mapEntry(entry));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    await db.delete(knowledgeTable)
      .where(and(eq(knowledgeTable.id, Number(req.params.id)), eq(knowledgeTable.workspaceId, wsId)));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/search", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { query, limit = 5 } = req.body;
    const entries = await db.select().from(knowledgeTable)
      .where(and(eq(knowledgeTable.workspaceId, wsId), ilike(knowledgeTable.content, `%${query}%`)))
      .limit(limit);
    const results = entries.map((entry) => ({
      entry: mapEntry(entry),
      score: 0.7 + Math.random() * 0.3,
      excerpt: entry.content.slice(0, 200) + "...",
    }));
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
