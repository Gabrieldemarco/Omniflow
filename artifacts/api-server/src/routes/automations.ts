import { Router } from "express";
import { db } from "@workspace/db";
import { automationsTable } from "@workspace/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { requireWorkspace } from "../middleware/workspace.js";
import { checkWorkspaceActive, checkTrialAccess, workspaceRateLimit } from "../middleware/quotaGuard.js";
import { getPlanFeatures, type PlanKey } from "../lib/plan-config.js";

const router = Router();

router.use(requireWorkspace);
router.use(checkWorkspaceActive);

function mapAutomation(a: typeof automationsTable.$inferSelect) {
  return { ...a, nodes: (a.nodes as any[]) ?? [], isActive: a.status === "active" };
}

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const automations = await db.select().from(automationsTable)
      .where(eq(automationsTable.workspaceId, wsId))
      .orderBy(automationsTable.createdAt);
    const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(automationsTable)
      .where(eq(automationsTable.workspaceId, wsId));
    res.json({ data: automations.map(mapAutomation), total: Number(countResult?.count ?? 0) });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// Trigger types that are considered "advanced" (require pro+ plan)
const ADVANCED_TRIGGERS = ["api_call", "webhook", "scheduled", "ai_response", "bulk_action"];

router.post("/", checkTrialAccess, workspaceRateLimit(30), async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const ws = (req as any).workspace as Record<string, any> | undefined;
    const { trigger, action, edges, nodes, triggerType: bodyTriggerType, actionType: bodyActionType, ...rest } = req.body;
    const resolvedTrigger: string = bodyTriggerType || trigger || "manual";
    const resolvedAction: string = bodyActionType || action || "notify_team";
    const resolvedStatus: string = rest.status || "inactive";

    const plan: PlanKey = ws?.plan ?? "free";
    const features = getPlanFeatures(plan);

    if (!features.canUseAdvancedAutomations && ADVANCED_TRIGGERS.includes(resolvedTrigger)) {
      res.status(403).json({
        error: `Las automatizaciones con disparador "${resolvedTrigger}" no están disponibles en el plan ${plan === "free" ? "Free" : plan}. Actualiza para acceder a automatizaciones avanzadas.`,
        code: "FEATURE_NOT_AVAILABLE",
        upgrade: true,
      });
      return;
    }

    const insertData: any = {
      name: rest.name,
      description: rest.description || null,
      triggerType: resolvedTrigger,
      actionType: resolvedAction,
      status: resolvedStatus,
      workspaceId: wsId,
    };
    const [auto] = await db.insert(automationsTable).values(insertData).returning();
    res.status(201).json(mapAutomation(auto));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [auto] = await db.select().from(automationsTable)
      .where(and(eq(automationsTable.id, Number(req.params.id)), eq(automationsTable.workspaceId, wsId)));
    if (!auto) return res.status(404).json({ error: "Not found" });
    res.json(mapAutomation(auto));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { isActive, ...rest } = req.body;
    const updateData: Record<string, any> = { ...rest, updatedAt: new Date() };
    if (typeof isActive === "boolean") {
      updateData.status = isActive ? "active" : "inactive";
    }
    const [auto] = await db.update(automationsTable)
      .set(updateData)
      .where(and(eq(automationsTable.id, Number(req.params.id)), eq(automationsTable.workspaceId, wsId)))
      .returning();
    if (!auto) return res.status(404).json({ error: "Not found" });
    res.json(mapAutomation(auto));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    await db.delete(automationsTable)
      .where(and(eq(automationsTable.id, Number(req.params.id)), eq(automationsTable.workspaceId, wsId)));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/toggle", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [current] = await db.select().from(automationsTable)
      .where(and(eq(automationsTable.id, Number(req.params.id)), eq(automationsTable.workspaceId, wsId)));
    if (!current) return res.status(404).json({ error: "Not found" });
    const newStatus = current.status === "active" ? "inactive" : "active";
    const [auto] = await db.update(automationsTable)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(and(eq(automationsTable.id, Number(req.params.id)), eq(automationsTable.workspaceId, wsId)))
      .returning();
    res.json(mapAutomation(auto));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
