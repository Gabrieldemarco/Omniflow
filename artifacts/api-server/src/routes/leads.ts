import { Router } from "express";
import { db } from "@workspace/db";
import { leadsTable, contactsTable, teamMembersTable } from "@workspace/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { fireAutomations } from "../lib/automation-engine";
import { requireWorkspace } from "../middleware/workspace.js";

const router = Router();

router.use(requireWorkspace);

async function enrichLead(lead: typeof leadsTable.$inferSelect) {
  const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, lead.contactId));
  let assignedToName: string | null = null;
  if (lead.assignedToId) {
    const [member] = await db.select().from(teamMembersTable).where(eq(teamMembersTable.id, lead.assignedToId));
    assignedToName = member?.name ?? null;
  }
  return {
    ...lead,
    contactName: contact ? `${contact.firstName} ${contact.lastName}` : "Unknown",
    contactEmail: contact?.email ?? "",
    assignedToName,
  };
}

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const status = req.query.status as string | undefined;
    const offset = (page - 1) * limit;

    const wsFilter = eq(leadsTable.workspaceId, wsId);
    const whereClause = status ? and(wsFilter, eq(leadsTable.status, status as any)) : wsFilter;

    const leads = await db.select().from(leadsTable).where(whereClause).orderBy(leadsTable.createdAt).limit(limit).offset(offset);
    const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(leadsTable).where(wsFilter);

    const enriched = await Promise.all(leads.map(enrichLead));
    res.json({ data: enriched, total: Number(countResult?.count ?? 0), page, limit });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { contactName, contactEmail, contactId: providedContactId, ...rest } = req.body;
    let contactId = providedContactId;

    if (!contactId && contactName) {
      const nameParts = (contactName as string).trim().split(" ");
      const firstName = nameParts[0] ?? contactName;
      const lastName = nameParts.slice(1).join(" ") || "";
      const [newContact] = await db.insert(contactsTable).values({
        firstName,
        lastName,
        email: contactEmail ?? `${firstName.toLowerCase()}@omniflow.crm`,
        channel: "email",
        status: "active",
        leadScore: rest.score ?? 50,
        workspaceId: wsId,
      }).returning();
      contactId = newContact.id;
    }

    if (!contactId) return res.status(400).json({ error: "contactId or contactName is required" });

    const [lead] = await db.insert(leadsTable).values({ ...rest, contactId, workspaceId: wsId }).returning();
    const enriched = await enrichLead(lead);
    res.status(201).json(enriched);
    fireAutomations("new_lead", {
      leadId: lead.id,
      contactId,
      workspaceId: wsId,
      contactEmail: contactEmail ?? enriched.contactEmail,
      name: contactName ?? enriched.contactName,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/export", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const leads = await db.select().from(leadsTable)
      .where(eq(leadsTable.workspaceId, wsId))
      .orderBy(leadsTable.createdAt);
    const enriched = await Promise.all(leads.map(enrichLead));
    const headers = ["ID", "Contacto", "Email", "Estado", "Puntuación", "Origen", "Asignado a", "Notas", "Creado"];
    const rows = enriched.map(l => [
      l.id, l.contactName, l.contactEmail, l.status, l.score ?? 0,
      l.source ?? "", l.assignedToName ?? "", l.notes ?? "", l.createdAt.toISOString().split("T")[0],
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=\"leads.csv\"");
    res.send("\uFEFF" + csv);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [lead] = await db.select().from(leadsTable)
      .where(and(eq(leadsTable.id, Number(req.params.id)), eq(leadsTable.workspaceId, wsId)));
    if (!lead) return res.status(404).json({ error: "Not found" });
    res.json(await enrichLead(lead));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [lead] = await db.update(leadsTable)
      .set({ ...req.body, updatedAt: new Date() })
      .where(and(eq(leadsTable.id, Number(req.params.id)), eq(leadsTable.workspaceId, wsId)))
      .returning();
    if (!lead) return res.status(404).json({ error: "Not found" });
    res.json(await enrichLead(lead));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [lead] = await db.delete(leadsTable)
      .where(and(eq(leadsTable.id, Number(req.params.id)), eq(leadsTable.workspaceId, wsId)))
      .returning();
    if (!lead) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
