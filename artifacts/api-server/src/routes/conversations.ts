import { Router } from "express";
import { db } from "@workspace/db";
import { conversationsTable, messagesTable, contactsTable, teamMembersTable } from "@workspace/db/schema";
import { pool } from "@workspace/db";
import { eq, sql, desc, and } from "drizzle-orm";
import nodemailer from "nodemailer";
import { tryAiEmailResponse } from "../lib/ai-email-agent.js";
import { sendChannelMessage } from "../lib/channel-senders.js";
import { broadcast } from "../lib/ws.js";
import { requireWorkspace } from "../middleware/workspace.js";
import { trackMessageSent, checkWorkspaceActive, checkTrialAccess } from "../middleware/quotaGuard.js";

async function sendEmailReply(opts: {
  toEmail: string;
  toName: string;
  fromEmail: string;
  fromName: string;
  subject: string;
  text: string;
  smtpConfig: Record<string, string>;
}) {
  const { smtpConfig, toEmail, toName, fromEmail, fromName, subject, text } = opts;
  const port = Number(smtpConfig.smtpPort ?? 587);
  const secure = smtpConfig.encryption === "ssl" || port === 465;
  const cleanPassword = String(smtpConfig.smtpPassword ?? "").replace(/\s/g, "");

  const transporter = nodemailer.createTransport({
    host: smtpConfig.smtpHost ?? "smtp.gmail.com",
    port,
    secure,
    auth: { user: smtpConfig.smtpUsername, pass: cleanPassword },
    tls: { rejectUnauthorized: false },
    connectionTimeout: 15_000,
    socketTimeout: 15_000,
  });

  const htmlBody = text.replace(/\n/g, "<br>");
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f4f4f7;font-family:Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:32px 0">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08)">
        <tr>
          <td style="background:#6d28d9;padding:24px 32px">
            <span style="color:#ffffff;font-size:20px;font-weight:bold;letter-spacing:0.5px">OmniFlow AI</span>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;color:#1a1a2e;font-size:15px;line-height:1.7">
            <p style="margin:0 0 16px 0">Hola <strong>${toName}</strong>,</p>
            <p style="margin:0 0 24px 0">${htmlBody}</p>
            <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
            <p style="margin:0;font-size:13px;color:#6b7280">
              Este mensaje fue enviado desde <strong>${fromName}</strong> vía OmniFlow AI CRM.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:16px 32px;text-align:center;font-size:12px;color:#9ca3af">
            OmniFlow AI · Plataforma CRM
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: `"${toName}" <${toEmail}>`,
    subject,
    text,
    html,
  });
}

const router = Router();

router.use(requireWorkspace);
router.use(checkWorkspaceActive);

async function enrichConversation(conv: typeof conversationsTable.$inferSelect) {
  const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, conv.contactId));
  let assignedToName: string | null = null;
  if (conv.assignedToId) {
    const [user] = await db.select().from(teamMembersTable).where(eq(teamMembersTable.id, conv.assignedToId));
    assignedToName = user?.name ?? null;
  }
  return {
    ...conv,
    contactName: contact ? `${contact.firstName} ${contact.lastName}` : "Unknown",
    contactAvatarUrl: contact?.avatarUrl ?? null,
    tags: conv.tags ?? [],
    assignedToName,
  };
}

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50;
    const status = req.query.status as string | undefined;
    const channel = req.query.channel as string | undefined;
    const offset = (page - 1) * limit;

    const conditions: ReturnType<typeof eq>[] = [eq(conversationsTable.workspaceId, wsId)];
    if (status) conditions.push(eq(conversationsTable.status, status as any));
    if (channel) conditions.push(eq(conversationsTable.channel, channel));

    const conversations = await db.select().from(conversationsTable)
      .where(and(...conditions))
      .orderBy(desc(conversationsTable.updatedAt))
      .limit(limit).offset(offset);

    const [countResult] = await db.select({ count: sql<number>`count(*)` })
      .from(conversationsTable)
      .where(eq(conversationsTable.workspaceId, wsId));

    const enriched = await Promise.all(conversations.map(enrichConversation));
    res.json({ data: enriched, total: Number(countResult?.count ?? 0), page, limit });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [conv] = await db.insert(conversationsTable)
      .values({ ...req.body, workspaceId: wsId })
      .returning();
    res.status(201).json(await enrichConversation(conv));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/unread-count", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [result] = await db
      .select({ total: sql<number>`COALESCE(SUM(unread_count), 0)` })
      .from(conversationsTable)
      .where(eq(conversationsTable.workspaceId, wsId));
    res.json({ unreadCount: Number(result?.total ?? 0) });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.patch("/:id/read", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const id = Number(req.params.id);
    const [conv] = await db.select({ id: conversationsTable.id })
      .from(conversationsTable)
      .where(and(eq(conversationsTable.id, id), eq(conversationsTable.workspaceId, wsId)));
    if (!conv) return res.status(404).json({ error: "Not found" });

    await db.update(conversationsTable)
      .set({ unreadCount: 0, updatedAt: new Date() })
      .where(and(eq(conversationsTable.id, id), eq(conversationsTable.workspaceId, wsId)));
    await db.update(messagesTable)
      .set({ isRead: true })
      .where(eq(messagesTable.conversationId, id));
    broadcast("conversation_update", { id, unreadCount: 0 });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [conv] = await db.select().from(conversationsTable)
      .where(and(eq(conversationsTable.id, Number(req.params.id)), eq(conversationsTable.workspaceId, wsId)));
    if (!conv) return res.status(404).json({ error: "Not found" });
    const messages = await db.select().from(messagesTable)
      .where(eq(messagesTable.conversationId, conv.id))
      .orderBy(messagesTable.createdAt);
    res.json({ conversation: await enrichConversation(conv), messages });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [conv] = await db.update(conversationsTable)
      .set({ ...req.body, workspaceId: wsId, updatedAt: new Date() })
      .where(and(eq(conversationsTable.id, Number(req.params.id)), eq(conversationsTable.workspaceId, wsId)))
      .returning();
    if (!conv) return res.status(404).json({ error: "Not found" });
    const enriched = await enrichConversation(conv);
    broadcast("conversation_update", enriched);
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/messages", checkTrialAccess, async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const convId = Number(req.params.id);
    const content: string = req.body.content;
    const type: string = req.body.type ?? "text";

    const [conv] = await db.select().from(conversationsTable)
      .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.workspaceId, wsId)));
    if (!conv) return res.status(404).json({ error: "Conversation not found" });

    // Check message quota for outbound sends
    if (type === "text") {
      const quota = await trackMessageSent(wsId);
      if (!quota.allowed) {
        return res.status(402).json({
          error: "Has alcanzado el límite de mensajes mensuales de tu plan. Actualiza para seguir enviando.",
          code: "MESSAGE_QUOTA_EXCEEDED",
          upgrade: true,
        });
      }
    }

    const [msg] = await db.insert(messagesTable).values({
      conversationId: convId,
      content,
      type: type as any,
      direction: "outbound",
      senderName: "Agente",
      senderType: "agent",
      isRead: true,
    }).returning();

    await db.update(conversationsTable)
      .set({ lastMessage: content, lastMessageAt: new Date(), updatedAt: new Date() })
      .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.workspaceId, wsId)));

    if (type === "text") {
      try {
        const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, conv.contactId));
        if (conv.channel === "email") {
          const { rows } = await pool.query(
            `SELECT config FROM channel_settings WHERE channel = 'email' AND is_enabled = true AND workspace_id = $1 LIMIT 1`,
            [wsId]
          );
          if (contact?.email && rows[0]?.config) {
            const cfg = rows[0].config as Record<string, string>;
            const contactFirstName = (contact.firstName ?? "").trim() || "cliente";
            const originalSubject = conv.subject
              ? conv.subject.replace(/^(Re:\s*)+/i, "").trim()
              : `Tu consulta, ${contactFirstName}`;
            await sendEmailReply({
              toEmail: contact.email,
              toName: `${contact.firstName} ${contact.lastName}`.trim(),
              fromEmail: cfg.fromEmail ?? cfg.smtpUsername,
              fromName: cfg.fromName ?? "OmniFlow CRM",
              subject: `Re: ${originalSubject}`,
              text: content,
              smtpConfig: cfg,
            });
            console.log(`[email] Reply sent to ${contact.email}`);
          }
        } else {
          const recipientId = contact?.phone ?? contact?.email ?? "";
          if (recipientId) {
            const sent = await sendChannelMessage(conv.channel as any, recipientId, content);
            if (sent) console.log(`[${conv.channel}] Reply sent via channel`);
            else console.warn(`[${conv.channel}] Could not send via channel (check config)`);
          }
        }
      } catch (chErr) {
        console.error(`[${conv.channel}] Failed to send reply:`, chErr instanceof Error ? chErr.message : chErr);
      }
    }

    broadcast("new_message", { conversationId: convId, message: msg });
    res.status(201).json(msg);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const convId = Number(req.params.id);
    const [conv] = await db.select({ id: conversationsTable.id })
      .from(conversationsTable)
      .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.workspaceId, wsId)));
    if (!conv) return res.status(404).json({ error: "Not found" });
    await db.delete(messagesTable).where(eq(messagesTable.conversationId, convId));
    await db.delete(conversationsTable)
      .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.workspaceId, wsId)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id/messages/:msgId", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [conv] = await db.select({ id: conversationsTable.id })
      .from(conversationsTable)
      .where(and(eq(conversationsTable.id, Number(req.params.id)), eq(conversationsTable.workspaceId, wsId)));
    if (!conv) return res.status(404).json({ error: "Not found" });
    const [msg] = await db.delete(messagesTable)
      .where(eq(messagesTable.id, Number(req.params.msgId)))
      .returning();
    if (!msg) return res.status(404).json({ error: "Message not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/trigger-ai", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const convId = Number(req.params.id);
    const [conv] = await db.select().from(conversationsTable)
      .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.workspaceId, wsId)));
    if (!conv) return res.status(404).json({ error: "Conversation not found" });
    const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, conv.contactId));
    const fromEmail = contact?.email ?? "";
    const handled = await tryAiEmailResponse(convId, fromEmail);
    res.json({ handled, message: handled ? "AI response sent successfully" : "AI did not respond (automated email, no agent, or already handled)" });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/ai-reply", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const convId = Number(req.params.id);
    const [conv] = await db.select({ id: conversationsTable.id })
      .from(conversationsTable)
      .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.workspaceId, wsId)));
    if (!conv) return res.status(404).json({ error: "Not found" });
    const messages = await db.select().from(messagesTable)
      .where(eq(messagesTable.conversationId, convId))
      .orderBy(messagesTable.createdAt).limit(5);
    const lastMsg = messages[messages.length - 1];
    const suggestions = [
      "Thank you for reaching out! I'd be happy to help you with that. Could you provide more details about your requirements?",
      "I understand your concern. Let me look into this for you and get back to you shortly.",
      "Great question! Our team specializes in exactly this area. Would you like to schedule a quick call to discuss further?",
      "I can see why that would be important for your business. Let me connect you with the right specialist.",
    ];
    const suggestion = suggestions[Math.floor(Math.random() * suggestions.length)];
    res.json({
      suggestion,
      confidence: 0.87 + Math.random() * 0.1,
      sentiment: "positive",
      intent: "inquiry",
      summary: lastMsg ? `Customer asked about ${lastMsg.content.slice(0, 50)}...` : "New conversation",
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
