import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { pool } from "@workspace/db";
import { db } from "@workspace/db";
import { conversationsTable, messagesTable, contactsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { tryAiEmailResponse } from "./ai-email-agent.js";

let pollerTimer: ReturnType<typeof setInterval> | null = null;
let isPolling = false;
let consecutiveFailures = 0;
let backoffTimer: ReturnType<typeof setTimeout> | null = null;

const BASE_INTERVAL_MS = 60_000;
const MAX_BACKOFF_MS = 30 * 60 * 1000;
const BACKOFF_THRESHOLD = 3;

export function startEmailPoller() {
  if (pollerTimer) return;
  console.log("[email-poller] Starting — polling every 60s");
  pollNow();
  pollerTimer = setInterval(pollNow, BASE_INTERVAL_MS);
}

export function stopEmailPoller() {
  if (pollerTimer) {
    clearInterval(pollerTimer);
    pollerTimer = null;
  }
  if (backoffTimer) {
    clearTimeout(backoffTimer);
    backoffTimer = null;
  }
  console.log("[email-poller] Stopped");
}

async function getEmailConfig() {
  const { rows } = await pool.query(
    `SELECT config, is_enabled FROM channel_settings WHERE channel = 'email'`
  );
  if (!rows[0] || !rows[0].is_enabled) return null;
  const cfg = rows[0].config as Record<string, string>;
  if (!cfg.imapHost || !cfg.smtpUsername || !cfg.smtpPassword) return null;
  return cfg;
}

async function pollNow() {
  if (isPolling) return;
  if (backoffTimer) return;

  isPolling = true;
  try {
    const cfg = await getEmailConfig();
    if (!cfg) return;
    console.log(`[email-poller] Connecting to IMAP: ${cfg.imapHost}`);
    await fetchNewEmails(cfg);
    if (consecutiveFailures > 0) {
      console.log("[email-poller] Connection restored — resetting backoff");
    }
    consecutiveFailures = 0;
  } catch (err) {
    consecutiveFailures++;
    console.error(
      `[email-poller] Error during poll (failure #${consecutiveFailures}):`,
      err instanceof Error ? err.message : err
    );

    if (consecutiveFailures >= BACKOFF_THRESHOLD) {
      const backoffMs = Math.min(
        BASE_INTERVAL_MS * Math.pow(2, consecutiveFailures - BACKOFF_THRESHOLD + 1),
        MAX_BACKOFF_MS
      );
      const backoffMin = Math.round(backoffMs / 60000);
      console.warn(
        `[email-poller] ${consecutiveFailures} consecutive failures — pausing for ${backoffMin}min`
      );
      if (pollerTimer) {
        clearInterval(pollerTimer);
        pollerTimer = null;
      }
      backoffTimer = setTimeout(() => {
        backoffTimer = null;
        consecutiveFailures = 0;
        console.log("[email-poller] Backoff complete — resuming polling");
        pollerTimer = setInterval(pollNow, BASE_INTERVAL_MS);
        pollNow();
      }, backoffMs);
    }
  } finally {
    isPolling = false;
  }
}

async function isAlreadyProcessed(messageId: string): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM processed_emails WHERE message_id = $1`,
    [messageId]
  );
  return rows.length > 0;
}

async function markProcessed(messageId: string) {
  await pool.query(
    `INSERT INTO processed_emails (message_id) VALUES ($1) ON CONFLICT DO NOTHING`,
    [messageId]
  );
}

async function fetchNewEmails(cfg: Record<string, string>) {
  const port = Number(cfg.imapPort ?? 993);
  const client = new ImapFlow({
    host: cfg.imapHost,
    port,
    secure: port === 993,
    auth: {
      user: cfg.smtpUsername,
      pass: String(cfg.smtpPassword).replace(/\s/g, ""),
    },
    logger: false,
    tls: { rejectUnauthorized: false },
    connectionTimeout: 20000,
  });

  client.on("error", (err: Error) => {
    console.error("[email-poller] IMAP connection error (ignored):", err.message);
  });

  await client.connect();

  const lock = await client.getMailboxLock("INBOX");
  let newCount = 0;
  let skipped = 0;

  try {
    const since = new Date();
    since.setDate(since.getDate() - 7);

    const uids = await client.search({ since }, { uid: true });
    console.log(`[email-poller] Found ${uids.length} emails in last 7 days`);

    if (uids.length === 0) {
      console.log("[email-poller] No emails to process");
      return;
    }

    for await (const msg of client.fetch(
      { uid: uids as any },
      { source: true, uid: true, envelope: true }
    )) {
      try {
        const envelope = msg.envelope;
        const msgId = envelope?.messageId;
        if (!msgId) {
          console.log("[email-poller] Skipping email without message-id");
          continue;
        }

        const already = await isAlreadyProcessed(msgId);
        if (already) {
          skipped++;
          continue;
        }

        const parsed = await simpleParser(msg.source);
        await processEmail(parsed, cfg);
        await markProcessed(msgId);
        newCount++;
      } catch (err) {
        console.error("[email-poller] Failed to process message:", err instanceof Error ? err.message : err);
      }
    }

    console.log(`[email-poller] Done — ${newCount} new, ${skipped} already imported`);
  } finally {
    lock.release();
  }

  await client.logout();
}

function cleanBody(parsed: Awaited<ReturnType<typeof simpleParser>>): string {
  if (parsed.text) {
    return parsed.text
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, 5000);
  }
  if (parsed.html) {
    return parsed.html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<p[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, 5000);
  }
  return parsed.subject ?? "(sin contenido)";
}

async function processEmail(
  parsed: Awaited<ReturnType<typeof simpleParser>>,
  cfg: Record<string, string>
) {
  const fromAddr = parsed.from?.value?.[0];
  if (!fromAddr) return;

  const fromEmail = (fromAddr.address ?? "").toLowerCase().trim();
  const fromName = fromAddr.name || fromEmail;
  const subject = parsed.subject ?? "(sin asunto)";

  if (!fromEmail || fromEmail === (cfg.smtpUsername ?? "").toLowerCase().trim()) {
    return;
  }

  const body = cleanBody(parsed);

  const contact = await findOrCreateContact(fromEmail, fromName);
  const conversation = await findOrCreateConversation(contact.id, subject);

  await db.insert(messagesTable).values({
    conversationId: conversation.id,
    content: body,
    type: "text",
    direction: "inbound",
    senderName: fromName,
    senderType: "contact",
    isRead: false,
  });

  await db.update(conversationsTable).set({
    lastMessage: body.slice(0, 200),
    lastMessageAt: new Date(),
    updatedAt: new Date(),
    unreadCount: (conversation.unreadCount ?? 0) + 1,
  }).where(eq(conversationsTable.id, conversation.id));

  console.log(`[email-poller] ✉ Imported: "${subject}" from ${fromEmail}`);

  setImmediate(() => {
    tryAiEmailResponse(conversation.id, fromEmail).then(handled => {
      if (handled) console.log(`[ai-agent] ✅ Auto-responded to conv ${conversation.id} (${fromEmail})`);
    }).catch(err => console.error("[ai-agent] Background error:", err instanceof Error ? err.message : err));
  });
}

async function findOrCreateContact(email: string, name: string) {
  const [existing] = await db
    .select()
    .from(contactsTable)
    .where(eq(contactsTable.email, email));
  if (existing) return existing;

  const parts = name.split(" ");
  const firstName = parts[0] || email.split("@")[0];
  const lastName = parts.slice(1).join(" ") || "-";

  const [created] = await db.insert(contactsTable).values({
    firstName,
    lastName,
    email,
    channel: "email",
    status: "active",
    tags: [],
    leadScore: 0,
  }).returning();
  console.log(`[email-poller] 👤 New contact: ${email}`);
  return created;
}

async function findOrCreateConversation(contactId: number, subject: string) {
  const [existing] = await db
    .select()
    .from(conversationsTable)
    .where(
      and(
        eq(conversationsTable.contactId, contactId),
        eq(conversationsTable.channel, "email"),
        eq(conversationsTable.status, "open")
      )
    );
  if (existing) return existing;

  const [created] = await db.insert(conversationsTable).values({
    contactId,
    channel: "email",
    status: "open",
    subject,
    lastMessage: subject,
    lastMessageAt: new Date(),
    unreadCount: 0,
    tags: [],
    aiHandled: false,
  }).returning();
  console.log(`[email-poller] 💬 New conversation for contact ${contactId}`);
  return created;
}

export async function triggerPollNow(): Promise<{ checked: boolean; error?: string }> {
  try {
    const cfg = await getEmailConfig();
    if (!cfg) return { checked: false, error: "Canal de email no configurado o deshabilitado" };
    await fetchNewEmails(cfg);
    return { checked: true };
  } catch (err) {
    return { checked: false, error: err instanceof Error ? err.message : String(err) };
  }
}
