import { Router } from "express";
import { db } from "@workspace/db";
import { contactsTable, dealsTable, conversationsTable } from "@workspace/db/schema";
import { and, eq, ilike, or, sql } from "drizzle-orm";
import { requireWorkspace } from "../middleware/workspace.js";

const router = Router();

router.use(requireWorkspace);

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const q = (req.query.q as string ?? "").trim();
    if (!q || q.length < 2) {
      return res.json({ contacts: [], deals: [], conversations: [] });
    }

    const term = `%${q}%`;

    const [contacts, deals, conversations] = await Promise.all([
      db.select({
        id: contactsTable.id,
        firstName: contactsTable.firstName,
        lastName: contactsTable.lastName,
        email: contactsTable.email,
        company: contactsTable.company,
        channel: contactsTable.channel,
      })
        .from(contactsTable)
        .where(and(
          eq(contactsTable.workspaceId, wsId),
          or(
            ilike(contactsTable.firstName, term),
            ilike(contactsTable.lastName, term),
            ilike(contactsTable.email, term),
            ilike(contactsTable.company, term),
          )
        ))
        .limit(8),

      db.select({
        id: dealsTable.id,
        title: dealsTable.title,
        stage: dealsTable.stage,
        value: dealsTable.value,
        currency: dealsTable.currency,
      })
        .from(dealsTable)
        .where(and(
          eq(dealsTable.workspaceId, wsId),
          ilike(dealsTable.title, term),
        ))
        .limit(6),

      db.select({
        id: conversationsTable.id,
        contactId: conversationsTable.contactId,
        channel: conversationsTable.channel,
        subject: conversationsTable.subject,
        lastMessage: conversationsTable.lastMessage,
        status: conversationsTable.status,
      })
        .from(conversationsTable)
        .where(and(
          eq(conversationsTable.workspaceId, wsId),
          or(
            ilike(conversationsTable.subject, term),
            ilike(conversationsTable.lastMessage, term),
          )
        ))
        .limit(6),
    ]);

    const total = contacts.length + deals.length + conversations.length;
    res.json({ contacts, deals, conversations, total });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
