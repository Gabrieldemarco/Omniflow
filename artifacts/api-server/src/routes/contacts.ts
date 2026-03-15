import { Router } from "express";
import { db } from "@workspace/db";
import { contactsTable, workspacesTable } from "@workspace/db/schema";
import { and, eq, ilike, or, sql } from "drizzle-orm";
import { fireAutomations } from "../lib/automation-engine";
import { requireWorkspace } from "../middleware/workspace.js";

const router = Router();

router.use(requireWorkspace);

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const search = req.query.search as string | undefined;
    const offset = (page - 1) * limit;

    const wsFilter = eq(contactsTable.workspaceId, wsId);
    const whereClause = search
      ? and(wsFilter, or(
          ilike(contactsTable.firstName, `%${search}%`),
          ilike(contactsTable.lastName, `%${search}%`),
          ilike(contactsTable.email, `%${search}%`),
          ilike(contactsTable.company, `%${search}%`)
        ))
      : wsFilter;

    const [data, countResult] = await Promise.all([
      db.select().from(contactsTable).where(whereClause).limit(limit).offset(offset).orderBy(contactsTable.createdAt),
      db.select({ count: sql<number>`count(*)` }).from(contactsTable).where(whereClause),
    ]);

    const mapped = data.map((c) => ({ ...c, tags: c.tags ?? [] }));
    res.json({ data: mapped, total: Number(countResult[0]?.count ?? 0), page, limit });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;

    const [ws] = await db.select({ contactsLimit: workspacesTable.contactsLimit })
      .from(workspacesTable).where(eq(workspacesTable.id, wsId));
    if (ws) {
      const [{ count }] = await db.select({ count: sql<number>`count(*)` })
        .from(contactsTable).where(eq(contactsTable.workspaceId, wsId));
      if (Number(count) >= ws.contactsLimit) {
        return res.status(403).json({
          error: `Límite de ${ws.contactsLimit} contactos alcanzado para tu plan actual. Mejora tu plan para continuar.`,
          code: "PLAN_LIMIT_EXCEEDED",
        });
      }
    }

    const [contact] = await db.insert(contactsTable).values({ ...req.body, workspaceId: wsId }).returning();
    res.status(201).json({ ...contact, tags: contact.tags ?? [] });
    fireAutomations("new_contact", {
      contactId: contact.id,
      workspaceId: wsId,
      contactEmail: contact.email,
      name: `${contact.firstName} ${contact.lastName}`,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/export", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const data = await db.select().from(contactsTable)
      .where(eq(contactsTable.workspaceId, wsId))
      .orderBy(contactsTable.createdAt);
    const headers = ["ID", "Nombre", "Apellido", "Email", "Teléfono", "Empresa", "Cargo", "Canal", "Score", "Estado", "Creado"];
    const rows = data.map(c => [
      c.id, c.firstName, c.lastName, c.email, c.phone ?? "", c.company ?? "", c.jobTitle ?? "",
      c.channel, c.leadScore, c.status, c.createdAt.toISOString().split("T")[0],
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=\"contacts.csv\"");
    res.send("\uFEFF" + csv);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [contact] = await db.select().from(contactsTable)
      .where(and(eq(contactsTable.id, Number(req.params.id)), eq(contactsTable.workspaceId, wsId)));
    if (!contact) return res.status(404).json({ error: "Not found" });
    res.json({ ...contact, tags: contact.tags ?? [] });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const VALID_STATUSES = ["active", "inactive", "blocked"] as const;
    const VALID_CHANNELS = ["whatsapp", "instagram", "facebook", "telegram", "email", "sms", "webchat", "tiktok"] as const;

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (req.body.firstName !== undefined) updates.firstName = req.body.firstName;
    if (req.body.lastName !== undefined) updates.lastName = req.body.lastName;
    if (req.body.email !== undefined) updates.email = req.body.email;
    if (req.body.phone !== undefined) updates.phone = req.body.phone || null;
    if (req.body.company !== undefined) updates.company = req.body.company || null;
    if (req.body.jobTitle !== undefined) updates.jobTitle = req.body.jobTitle || null;
    if (req.body.tags !== undefined) updates.tags = Array.isArray(req.body.tags) ? req.body.tags : [];
    if (req.body.leadScore !== undefined) updates.leadScore = Number(req.body.leadScore);
    if (req.body.avatarUrl !== undefined) updates.avatarUrl = req.body.avatarUrl || null;
    if (req.body.status !== undefined) {
      if (!VALID_STATUSES.includes(req.body.status)) {
        return res.status(400).json({ error: `Estado inválido. Valores permitidos: ${VALID_STATUSES.join(", ")}` });
      }
      updates.status = req.body.status;
    }
    if (req.body.channel !== undefined) {
      if (!VALID_CHANNELS.includes(req.body.channel)) {
        return res.status(400).json({ error: `Canal inválido. Valores permitidos: ${VALID_CHANNELS.join(", ")}` });
      }
      updates.channel = req.body.channel;
    }

    const [contact] = await db.update(contactsTable)
      .set(updates as any)
      .where(and(eq(contactsTable.id, Number(req.params.id)), eq(contactsTable.workspaceId, wsId)))
      .returning();
    if (!contact) return res.status(404).json({ error: "Not found" });
    res.json({ ...contact, tags: contact.tags ?? [] });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    await db.delete(contactsTable)
      .where(and(eq(contactsTable.id, Number(req.params.id)), eq(contactsTable.workspaceId, wsId)));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
