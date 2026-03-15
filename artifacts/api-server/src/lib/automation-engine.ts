import { db } from "@workspace/db";
import { automationsTable, notificationsTable, workspaceMembersTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { pool } from "@workspace/db";
import { broadcast } from "./ws.js";

async function getWorkspaceMembers(workspaceId: number): Promise<string[]> {
  try {
    const members = await db
      .select({ userId: workspaceMembersTable.userId })
      .from(workspaceMembersTable)
      .where(eq(workspaceMembersTable.workspaceId, workspaceId));
    return members.map(m => m.userId);
  } catch {
    return [];
  }
}

async function notifyTeam(
  workspaceId: number,
  title: string,
  body: string,
  link?: string,
) {
  const memberIds = await getWorkspaceMembers(workspaceId);
  if (memberIds.length === 0) return;
  for (const userId of memberIds) {
    try {
      const [notif] = await db.insert(notificationsTable).values({
        userId,
        type: "new_lead",
        title,
        body,
        link: link ?? null,
      }).returning();
      broadcast("notification", notif);
    } catch (err) {
      console.error("[automation] Failed to insert notification for user", userId, err);
    }
  }
}

async function sendAutomationEmail(to: string, subject: string, html: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`[automation] RESEND_API_KEY not set — would send email to ${to}: "${subject}"`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        from: "OmniFlow AI <onboarding@resend.dev>",
        to: [to],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error("[automation] Resend error:", text);
    } else {
      console.log(`[automation] Email sent to ${to}: "${subject}"`);
    }
  } catch (err) {
    console.error("[automation] Email send error:", err);
  }
}

async function assignAgent(leadId?: number, dealId?: number) {
  try {
    const { rows } = await pool.query(
      `SELECT id FROM team_members WHERE status = 'active' ORDER BY id LIMIT 1`
    );
    if (!rows[0]) return;
    const agentId = rows[0].id;
    if (leadId) {
      await pool.query(
        `UPDATE leads SET assigned_to_id = $1, updated_at = NOW() WHERE id = $2`,
        [agentId, leadId]
      );
    }
    if (dealId) {
      await pool.query(
        `UPDATE deals SET assigned_to_id = $1, updated_at = NOW() WHERE id = $2`,
        [agentId, dealId]
      );
    }
    console.log(`[automation] Assigned agent ${agentId} to lead=${leadId} deal=${dealId}`);
  } catch (err) {
    console.error("[automation] assign_agent error:", err);
  }
}

async function tagContact(contactId: number, tag: string) {
  try {
    await pool.query(
      `UPDATE contacts SET tags = array_append(COALESCE(tags, ARRAY[]::text[]), $1), updated_at = NOW()
       WHERE id = $2 AND NOT ($1 = ANY(COALESCE(tags, ARRAY[]::text[])))`,
      [tag, contactId]
    );
    console.log(`[automation] Tagged contact ${contactId} with "${tag}"`);
  } catch (err) {
    console.error("[automation] tag_contact error:", err);
  }
}

export async function fireAutomations(
  triggerType: string,
  context: Record<string, any> = {},
) {
  try {
    const active = await db
      .select()
      .from(automationsTable)
      .where(eq(automationsTable.status, "active"))
      .then(rows => rows.filter(r => r.triggerType === triggerType));

    if (active.length === 0) return;

    const workspaceId: number = context.workspaceId ?? 1;
    const contactEmail: string | undefined = context.contactEmail;
    const contactName: string = context.name ?? "Unknown";
    const contactId: number | undefined = context.contactId;
    const leadId: number | undefined = context.leadId;
    const dealId: number | undefined = context.dealId;

    for (const automation of active) {
      await db
        .update(automationsTable)
        .set({
          executionCount: sql`${automationsTable.executionCount} + 1`,
          lastExecutedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(automationsTable.id, automation.id));

      const action = automation.actionType ?? "notify_team";
      const cfg: Record<string, any> = (automation as any).actionConfig ?? {};

      console.log(`[automation] Executing "${automation.name}" — trigger: ${triggerType}, action: ${action}`);

      switch (action) {
        case "notify_team": {
          const title = cfg.title ?? buildNotifyTitle(triggerType, contactName);
          const body = cfg.body ?? buildNotifyBody(triggerType, contactName);
          const link = cfg.link ?? buildLink(triggerType, contactId, leadId, dealId);
          await notifyTeam(workspaceId, title, body, link);
          break;
        }

        case "send_email": {
          const to = contactEmail ?? cfg.to;
          if (!to) {
            console.log("[automation] send_email: no recipient email in context, skipping");
            break;
          }
          const subject = cfg.subject ?? buildEmailSubject(triggerType, contactName);
          const html = cfg.html ?? buildEmailHtml(triggerType, contactName);
          await sendAutomationEmail(to, subject, html);
          break;
        }

        case "assign_agent": {
          await assignAgent(leadId, dealId);
          break;
        }

        case "tag_contact": {
          if (contactId) {
            const tag = cfg.tag ?? "auto-tagged";
            await tagContact(contactId, tag);
          }
          break;
        }

        case "webhook": {
          const webhookUrl = cfg.url;
          if (webhookUrl) {
            try {
              await fetch(webhookUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ trigger: triggerType, ...context }),
              });
              console.log(`[automation] Webhook sent to ${webhookUrl}`);
            } catch (err) {
              console.error("[automation] Webhook error:", err);
            }
          }
          break;
        }

        default:
          console.log(`[automation] Unknown action type: ${action}`);
      }
    }
  } catch (err) {
    console.error("[automation] Error firing automations:", err);
  }
}

function buildNotifyTitle(trigger: string, name: string): string {
  switch (trigger) {
    case "new_contact": return `Nuevo contacto: ${name}`;
    case "new_lead": return `Nuevo lead: ${name}`;
    case "new_deal": return `Nuevo deal: ${name}`;
    case "deal_won": return `Deal ganado: ${name}`;
    case "new_message": return `Nuevo mensaje de ${name}`;
    default: return `Automatización activada: ${trigger}`;
  }
}

function buildNotifyBody(trigger: string, name: string): string {
  switch (trigger) {
    case "new_contact": return `Se agregó ${name} como nuevo contacto.`;
    case "new_lead": return `${name} ingresó al pipeline de leads.`;
    case "new_deal": return `Se creó un nuevo deal para ${name}.`;
    case "deal_won": return `¡El deal con ${name} fue ganado!`;
    case "new_message": return `${name} envió un mensaje nuevo.`;
    default: return `Evento: ${trigger} para ${name}.`;
  }
}

function buildEmailSubject(trigger: string, name: string): string {
  switch (trigger) {
    case "new_contact": return `Bienvenido/a, ${name}`;
    case "new_lead": return `Gracias por tu interés, ${name}`;
    default: return `Notificación de OmniFlow para ${name}`;
  }
}

function buildEmailHtml(trigger: string, name: string): string {
  const greeting = trigger === "new_contact"
    ? `¡Bienvenido/a, ${name}! Nos alegra tenerte con nosotros.`
    : `Hola ${name}, gracias por ponerte en contacto con nosotros.`;
  return `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;">
      <h2 style="color:#7c3aed;">OmniFlow AI</h2>
      <p style="font-size:16px;color:#374151;">${greeting}</p>
      <p style="font-size:14px;color:#6b7280;">Nuestro equipo se pondrá en contacto contigo a la brevedad.</p>
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;"/>
      <p style="font-size:12px;color:#9ca3af;">OmniFlow AI — CRM de próxima generación</p>
    </div>
  `;
}

function buildLink(
  trigger: string,
  contactId?: number,
  leadId?: number,
  dealId?: number,
): string | undefined {
  if (trigger === "new_contact" && contactId) return `/contacts`;
  if (trigger === "new_lead" && leadId) return `/leads`;
  if (trigger === "new_deal" && dealId) return `/pipeline`;
  return undefined;
}
