import { Router } from "express";
import { db, pool } from "@workspace/db";
import { dealsTable, contactsTable, pipelinesTable, teamMembersTable } from "@workspace/db/schema";
import { broadcast } from "../lib/ws.js";
import { and, eq, sql } from "drizzle-orm";
import { requireWorkspace } from "../middleware/workspace.js";

const router = Router();

router.use(requireWorkspace);

async function enrichDeal(deal: typeof dealsTable.$inferSelect) {
  const [contact] = deal.contactId ? await db.select().from(contactsTable).where(eq(contactsTable.id, deal.contactId)) : [null];
  const [pipeline] = await db.select().from(pipelinesTable).where(eq(pipelinesTable.id, deal.pipelineId));
  let assignedToName: string | null = null;
  if (deal.assignedToId) {
    const [member] = await db.select().from(teamMembersTable).where(eq(teamMembersTable.id, deal.assignedToId));
    assignedToName = member?.name ?? null;
  }
  return {
    ...deal,
    value: Number(deal.value),
    contactName: contact ? `${contact.firstName} ${contact.lastName}` : (deal as any).contactName ?? "—",
    pipelineName: pipeline?.name ?? "Unknown",
    tags: deal.tags ?? [],
    assignedToName,
  };
}

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const pipelineId = req.query.pipelineId ? Number(req.query.pipelineId) : undefined;

    const wsFilter = eq(dealsTable.workspaceId, wsId);
    const whereClause = pipelineId ? and(wsFilter, eq(dealsTable.pipelineId, pipelineId)) : wsFilter;

    const deals = await db.select().from(dealsTable).where(whereClause).orderBy(dealsTable.createdAt).limit(limit).offset(offset);
    const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(dealsTable).where(wsFilter);
    const enriched = await Promise.all(deals.map(enrichDeal));
    res.json({ data: enriched, total: Number(countResult?.count ?? 0), page, limit });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { contactName, tags, ...rest } = req.body;
    const parsedTags = typeof tags === "string"
      ? tags.split(",").map((t: string) => t.trim()).filter(Boolean)
      : (tags ?? []);

    let contactId = rest.contactId ?? null;

    if (!contactId && contactName) {
      const nameParts = (contactName as string).trim().split(" ");
      const firstName = nameParts[0] ?? "Unknown";
      const lastName = nameParts.slice(1).join(" ") || "";
      const [newContact] = await db.insert(contactsTable).values({
        firstName,
        lastName,
        email: `${firstName.toLowerCase()}.${Date.now()}@omniflow.crm`,
        channel: "email",
        status: "active",
        workspaceId: wsId,
      }).returning();
      contactId = newContact.id;
    }

    const dealData: any = {
      ...rest,
      contactId,
      tags: parsedTags,
      workspaceId: wsId,
      value: Number(rest.value ?? 0),
      probability: Number(rest.probability ?? 50),
    };

    if (rest.expectedCloseDate) {
      dealData.expectedCloseDate = new Date(rest.expectedCloseDate);
    }

    const [deal] = await db.insert(dealsTable).values(dealData).returning();
    res.status(201).json(await enrichDeal(deal));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/export", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const deals = await db.select().from(dealsTable)
      .where(eq(dealsTable.workspaceId, wsId))
      .orderBy(dealsTable.createdAt);
    const enriched = await Promise.all(deals.map(enrichDeal));
    const headers = ["ID", "Título", "Etapa", "Valor", "Contacto", "Pipeline", "Asignado a", "Estado", "Creado"];
    const rows = enriched.map(d => [
      d.id, d.title ?? "", d.stage, Number(d.value), d.contactName ?? "", d.pipelineName ?? "",
      d.assignedToName ?? "", d.status ?? "", new Date(d.createdAt).toISOString().split("T")[0],
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=\"deals.csv\"");
    res.send("\uFEFF" + csv);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [deal] = await db.select().from(dealsTable)
      .where(and(eq(dealsTable.id, Number(req.params.id)), eq(dealsTable.workspaceId, wsId)));
    if (!deal) return res.status(404).json({ error: "Not found" });
    res.json(await enrichDeal(deal));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { tags, ...rest } = req.body;
    const parsedTags = typeof tags === "string"
      ? tags.split(",").map((t: string) => t.trim()).filter(Boolean)
      : tags;
    const updateData: any = { ...rest, updatedAt: new Date() };
    if (parsedTags !== undefined) updateData.tags = parsedTags;
    const [deal] = await db.update(dealsTable).set(updateData)
      .where(and(eq(dealsTable.id, Number(req.params.id)), eq(dealsTable.workspaceId, wsId)))
      .returning();
    if (!deal) return res.status(404).json({ error: "Not found" });
    const enriched = await enrichDeal(deal);
    broadcast("deal_update", enriched);
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    await db.delete(dealsTable)
      .where(and(eq(dealsTable.id, Number(req.params.id)), eq(dealsTable.workspaceId, wsId)));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

/* ── Deal Notes ────────────────────────────────────────────── */
router.get("/:id/notes", async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, content, author_name, created_at FROM deal_notes WHERE deal_id = $1 ORDER BY created_at DESC`,
      [Number(req.params.id)]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/notes", async (req, res) => {
  try {
    const { content, authorName } = req.body;
    if (!content?.trim()) return res.status(400).json({ error: "content is required" });
    const { rows } = await pool.query(
      `INSERT INTO deal_notes (deal_id, content, author_name) VALUES ($1, $2, $3) RETURNING *`,
      [Number(req.params.id), content.trim(), authorName || "Agente"]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id/notes/:noteId", async (req, res) => {
  try {
    await pool.query(`DELETE FROM deal_notes WHERE id = $1 AND deal_id = $2`, [Number(req.params.noteId), Number(req.params.id)]);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
