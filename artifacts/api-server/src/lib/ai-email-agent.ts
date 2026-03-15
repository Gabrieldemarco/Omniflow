import nodemailer from "nodemailer";
import { db } from "@workspace/db";
import { pool } from "@workspace/db";
import { aiAgentsTable, conversationsTable, messagesTable, contactsTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";

type OpenAIClient = {
  chat: {
    completions: {
      create: (params: {
        model: string;
        max_completion_tokens: number;
        messages: { role: "system" | "user" | "assistant"; content: string }[];
      }) => Promise<{ choices: { message: { content: string | null } }[] }>;
    };
  };
};

const AUTOMATED_EMAIL_PATTERNS = [
  /no.?reply/i, /noreply/i, /newsletter/i, /notification/i, /digest/i,
  /mailer.daemon/i, /alert/i, /automated/i, /donotreply/i, /do.not.reply/i,
  /unsubscribe/i, /bounce/i, /postmaster/i, /support@.*\.(edu|gov)/i,
  /jobalerts/i, /marketing/i, /info@.*market/i, /email@.*email\./i,
];

function isAutomatedEmail(fromEmail: string): boolean {
  return AUTOMATED_EMAIL_PATTERNS.some(p => p.test(fromEmail));
}

async function getOpenAIClient(): Promise<OpenAIClient | null> {
  if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
    return null;
  }
  try {
    const { openai } = await import("@workspace/integrations-openai-ai-server");
    return openai as unknown as OpenAIClient;
  } catch {
    return null;
  }
}

async function sendSmtpEmail(opts: {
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
          <td style="background:#6d28d9;padding:24px 32px;display:flex;align-items:center;gap:12px">
            <span style="color:#ffffff;font-size:20px;font-weight:bold;letter-spacing:0.5px">OmniFlow AI</span>
            <span style="color:#c4b5fd;font-size:13px;margin-left:8px">· Agente IA</span>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;color:#1a1a2e;font-size:15px;line-height:1.7">
            <p style="margin:0 0 16px 0">Hola <strong>${toName}</strong>,</p>
            <p style="margin:0 0 24px 0">${htmlBody}</p>
            <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
            <p style="margin:0;font-size:13px;color:#6b7280">
              Mensaje enviado por <strong>${fromName}</strong> (Agente IA) · OmniFlow AI CRM<br>
              <em>Podés responder directamente a este email para continuar la conversación.</em>
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:16px 32px;text-align:center;font-size:12px;color:#9ca3af">
            OmniFlow AI · Plataforma CRM con Inteligencia Artificial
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

export async function tryAiEmailResponse(conversationId: number, fromEmail: string): Promise<boolean> {
  try {
    if (isAutomatedEmail(fromEmail)) {
      return false;
    }

    const openai = await getOpenAIClient();
    if (!openai) {
      console.warn("[ai-agent] OpenAI integration not configured, skipping AI response");
      return false;
    }

    const emailAgents = await db.select().from(aiAgentsTable).where(
      sql`${aiAgentsTable.status} = 'active' AND 'email' = ANY(${aiAgentsTable.channels})`
    );

    if (emailAgents.length === 0) {
      console.log("[ai-agent] No active email agents found");
      return false;
    }

    const agent = emailAgents[0];

    const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, conversationId));
    if (!conv) return false;

    const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, conv.contactId));
    if (!contact?.email) return false;

    if (conv.status === "pending") {
      console.log(`[ai-agent] Conv ${conversationId} is pending human — AI skipping response`);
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
        console.log(`[ai-agent] ⚠ Escalation detected in conv ${conversationId}`);
        const agentName = agent.name.split(" - ")[0] || "IA";
        await escalateToHuman({ conversationId, agentName, channel: "email" });
        return true;
      }
    }

    const chatMessages: OpenAI.ChatCompletionMessageParam[] = [
      {
        role: "system",
        content: `${agent.persona}

Sos un agente de inteligencia artificial respondiendo emails en nombre de OmniFlow CRM.
Instrucciones:
- Sé profesional, amable y conciso (máximo 3 párrafos).
- Respondé en el mismo idioma del email del usuario.
- No uses formato Markdown (sin asteriscos, sin listas con guiones) — es un email de texto plano.
- Si el email es una newsletter o no requiere respuesta, indicalo brevemente.
- Firmá siempre con tu nombre: ${agent.name.split(" - ")[0]}.
- No inventes información sobre productos, precios o citas — si no sabés, ofrecé coordinar con un asesor.`,
      },
      ...messages.map(m => ({
        role: (m.direction === "inbound" ? "user" : "assistant") as "user" | "assistant",
        content: m.content,
      })),
    ];

    console.log(`[ai-agent] Generating response for conv ${conversationId} using agent: ${agent.name}`);
    console.log(`[ai-agent] Context messages: ${chatMessages.length}, contact: ${contact.email}`);

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 500,
      messages: chatMessages,
    });

    const firstChoice = completion.choices[0];
    console.log(`[ai-agent] Model response - finish_reason: ${firstChoice?.finish_reason}, content length: ${firstChoice?.message?.content?.length ?? 0}`);

    const aiReply = firstChoice?.message?.content?.trim();
    if (!aiReply) {
      console.warn("[ai-agent] Empty AI response, skipping. Full response:", JSON.stringify(completion.choices[0]));
      return false;
    }

    const { rows } = await pool.query(
      `SELECT config FROM channel_settings WHERE channel = 'email' AND is_enabled = true LIMIT 1`
    );
    if (!rows[0]?.config) {
      console.warn("[ai-agent] No email channel config found, skipping SMTP send");
      return false;
    }
    const cfg = rows[0].config as Record<string, string>;

    const agentFirstName = agent.name.split(" - ")[0] || "Agente";
    const originalSubject = conv.subject
      ? conv.subject.replace(/^(Re:\s*)+/i, "").trim()
      : `Tu consulta, ${contact.firstName}`;
    const emailSubject = `Re: ${originalSubject}`;

    await sendSmtpEmail({
      toEmail: contact.email,
      toName: `${contact.firstName} ${contact.lastName}`.trim(),
      fromEmail: cfg.fromEmail ?? cfg.smtpUsername,
      fromName: agentFirstName,
      subject: emailSubject,
      text: aiReply,
      smtpConfig: cfg,
    });

    console.log(`[ai-agent] ✉ Reply sent to ${contact.email} by agent ${agent.name}`);

    await db.insert(messagesTable).values({
      conversationId,
      content: aiReply,
      type: "text" as any,
      direction: "outbound",
      senderName: agentFirstName,
      senderType: "ai",
      isRead: true,
    });

    await db.update(conversationsTable).set({
      aiHandled: true,
      lastMessage: aiReply.slice(0, 200),
      lastMessageAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(conversationsTable.id, conversationId));

    await db.update(aiAgentsTable).set({
      conversationsHandled: (agent.conversationsHandled ?? 0) + 1,
      updatedAt: new Date(),
    }).where(eq(aiAgentsTable.id, agent.id));

    return true;
  } catch (err) {
    console.error("[ai-agent] Error generating AI email response:", err instanceof Error ? err.message : err);
    return false;
  }
}
