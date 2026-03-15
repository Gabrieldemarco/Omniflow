import { db, pool } from "@workspace/db";
import { conversationsTable, messagesTable, contactsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { tryAiEmailResponse } from "./ai-email-agent.js";

export type ChannelType = "whatsapp" | "instagram" | "facebook" | "telegram" | "webchat" | "tiktok" | "email";

export interface IncomingMessage {
  channel: ChannelType;
  senderId: string;
  senderName: string;
  senderPhone?: string;
  content: string;
  messageId?: string;
  timestamp?: Date;
  mediaUrl?: string;
  mediaType?: "image" | "audio" | "video" | "file";
}

function channelEmail(channel: ChannelType, senderId: string): string {
  return `${channel}_${senderId.replace(/[^a-zA-Z0-9_-]/g, "_")}@channel.omniflow`;
}

async function isDuplicate(channel: ChannelType, messageId: string): Promise<boolean> {
  if (!messageId) return false;
  const key = `${channel}:${messageId}`;
  const { rows } = await pool.query(
    `SELECT 1 FROM processed_emails WHERE message_id = $1 LIMIT 1`,
    [key]
  );
  if (rows.length > 0) return true;
  await pool.query(
    `INSERT INTO processed_emails (message_id, sender_email, processed_at)
     VALUES ($1, $2, NOW()) ON CONFLICT DO NOTHING`,
    [key, channel]
  );
  return false;
}

async function resolveWorkspaceId(channel: ChannelType): Promise<number> {
  try {
    const { rows } = await pool.query(
      `SELECT workspace_id FROM channel_settings WHERE channel = $1 AND is_enabled = true ORDER BY workspace_id LIMIT 1`,
      [channel]
    );
    return rows[0]?.workspace_id ?? 1;
  } catch {
    return 1;
  }
}

async function findOrCreateContact(msg: IncomingMessage, workspaceId: number) {
  const email = channelEmail(msg.channel, msg.senderId);
  const nameParts = msg.senderName.trim().split(" ");
  const firstName = nameParts[0] || msg.channel;
  const lastName = nameParts.slice(1).join(" ") || msg.senderId;

  const [existing] = await db.select().from(contactsTable)
    .where(and(eq(contactsTable.email, email), eq(contactsTable.workspaceId, workspaceId)));
  if (existing) return existing;

  const [created] = await db.insert(contactsTable).values({
    firstName,
    lastName,
    email,
    phone: msg.senderPhone ?? msg.senderId,
    channel: msg.channel as any,
    status: "active",
    workspaceId,
  }).returning();
  return created;
}

async function findOrCreateConversation(contactId: number, channel: ChannelType, workspaceId: number) {
  const [existing] = await db.select().from(conversationsTable)
    .where(and(
      eq(conversationsTable.contactId, contactId),
      eq(conversationsTable.channel, channel),
      eq(conversationsTable.status, "open"),
      eq(conversationsTable.workspaceId, workspaceId),
    ));
  if (existing) return existing;

  const [created] = await db.insert(conversationsTable).values({
    contactId,
    channel,
    status: "open",
    unreadCount: 0,
    workspaceId,
  }).returning();
  return created;
}

export async function handleIncomingMessage(msg: IncomingMessage): Promise<{ conversationId: number; contactId: number } | null> {
  try {
    if (msg.messageId) {
      const dup = await isDuplicate(msg.channel, msg.messageId);
      if (dup) {
        console.log(`[webhook:${msg.channel}] Duplicate message ${msg.messageId}, skipping`);
        return null;
      }
    }

    const workspaceId = await resolveWorkspaceId(msg.channel);
    const contact = await findOrCreateContact(msg, workspaceId);
    const conversation = await findOrCreateConversation(contact.id, msg.channel, workspaceId);

    const type = msg.mediaType ?? "text";
    await db.insert(messagesTable).values({
      conversationId: conversation.id,
      content: msg.content,
      type: type as any,
      direction: "inbound",
      senderName: msg.senderName,
      senderType: "contact",
      isRead: false,
    });

    await db.update(conversationsTable).set({
      lastMessage: msg.content.slice(0, 200),
      lastMessageAt: msg.timestamp ?? new Date(),
      updatedAt: new Date(),
      unreadCount: (conversation.unreadCount ?? 0) + 1,
    }).where(eq(conversationsTable.id, conversation.id));

    console.log(`[webhook:${msg.channel}] Message from ${msg.senderName} (${msg.senderId}) → conv ${conversation.id}`);

    const senderEmail = channelEmail(msg.channel, msg.senderId);
    setImmediate(() => {
      tryAiChannelResponse(conversation.id, msg.channel, msg.senderId, contact.email)
        .then(handled => {
          if (handled) console.log(`[ai-agent] ✅ Auto-responded on ${msg.channel} to conv ${conversation.id}`);
        })
        .catch(err => console.error(`[ai-agent] Error on ${msg.channel}:`, err instanceof Error ? err.message : err));
    });

    return { conversationId: conversation.id, contactId: contact.id };
  } catch (err) {
    console.error(`[webhook:${msg.channel}] Error handling message:`, err instanceof Error ? err.message : err);
    return null;
  }
}

async function tryAiChannelResponse(conversationId: number, channel: ChannelType, senderId: string, contactEmail: string): Promise<boolean> {
  if (channel === "email") {
    return tryAiEmailResponse(conversationId, contactEmail);
  }

  try {
    const openai = await getOpenAI();
    if (!openai) return false;

    const { aiAgentsTable } = await import("@workspace/db/schema");
    const { sql } = await import("drizzle-orm");

    const agents = await db.select().from(aiAgentsTable).where(
      sql`${aiAgentsTable.status} = 'active' AND ${channel}::text = ANY(${aiAgentsTable.channels})`
    );
    if (agents.length === 0) return false;

    const agent = agents[0];
    const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, conversationId));
    if (!conv) return false;

    if (conv.status === "pending") {
      console.log(`[ai-agent:${channel}] Conv ${conversationId} is pending human — AI skipping`);
      return false;
    }

    const messages = await db.select().from(messagesTable)
      .where(eq(messagesTable.conversationId, conversationId))
      .orderBy(messagesTable.createdAt)
      .limit(10);

    const lastInbound = [...messages].reverse().find(m => m.direction === "inbound");
    if (lastInbound) {
      const { detectEscalationIntent, escalateToHuman } = await import("./ai-escalation.js");
      if (detectEscalationIntent(lastInbound.content)) {
        console.log(`[ai-agent:${channel}] ⚠ Escalation detected in conv ${conversationId}`);
        const agentName = agent.name.split(" - ")[0] || "IA";
        const { sendChannelMessage } = await import("./channel-senders.js");
        await escalateToHuman({
          conversationId,
          agentName,
          channel,
          sendFn: (id, text) => sendChannelMessage(channel, id, text),
          recipientId: senderId,
        });
        return true;
      }
    }

    const chatMessages = [
      {
        role: "system" as const,
        content: `${agent.persona}

Sos un agente de IA respondiendo mensajes de ${channel} en nombre de OmniFlow CRM.
- Sé muy conciso (máximo 2-3 oraciones para ${channel}).
- No uses Markdown.
- Respondé en el idioma del usuario.
- Firmá con tu nombre: ${agent.name.split(" - ")[0]}.`,
      },
      ...messages.map(m => ({
        role: (m.direction === "inbound" ? "user" : "assistant") as "user" | "assistant",
        content: m.content,
      })),
    ];

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 250,
      messages: chatMessages,
    });

    const reply = completion.choices[0]?.message?.content?.trim();
    if (!reply) return false;

    // Check and track message quota before sending
    const { trackMessageSent } = await import("../middleware/quotaGuard.js");
    const quota = await trackMessageSent(conv.workspaceId);
    if (!quota.allowed) {
      console.warn(`[ai-agent:${channel}] 🚫 Message quota exceeded for workspace ${conv.workspaceId} — skipping send`);
      return false;
    }

    const { sendChannelMessage } = await import("./channel-senders.js");
    const sent = await sendChannelMessage(channel, senderId, reply);
    if (!sent) return false;

    const agentName = agent.name.split(" - ")[0] || "IA";
    await db.insert(messagesTable).values({
      conversationId,
      content: reply,
      type: "text" as any,
      direction: "outbound",
      senderName: agentName,
      senderType: "ai",
      isRead: true,
    });

    await db.update(conversationsTable).set({
      aiHandled: true,
      lastMessage: reply.slice(0, 200),
      lastMessageAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(conversationsTable.id, conversationId));

    await db.update(aiAgentsTable).set({
      conversationsHandled: (agent.conversationsHandled ?? 0) + 1,
      updatedAt: new Date(),
    }).where(eq(aiAgentsTable.id, agent.id));

    return true;
  } catch (err) {
    console.error(`[ai-agent:${channel}] Error:`, err instanceof Error ? err.message : err);
    return false;
  }
}

async function getOpenAI() {
  if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) return null;
  try {
    const { openai } = await import("@workspace/integrations-openai-ai-server");
    return openai as any;
  } catch {
    return null;
  }
}
