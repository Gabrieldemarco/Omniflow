import { db, pool } from "@workspace/db";
import { conversationsTable, messagesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

/* ── Phrases that trigger human escalation (ES / EN / PT / FR) ── */
const ESCALATION_PATTERNS = [
  /* Spanish */
  /\b(quiero|necesito|quisiera|prefiero|puede|puedo)\s+(hablar|habla|comunicarme|hablar)\s+(con)?\s*(un\s+)?(asesor|agente|humano|persona|humana|representante|ejecutivo|vendedor|soporte|encargado)\b/i,
  /\b(conéctame|conectame|pasame|derivame|transfiereme|llevame)\s+(con)?\s*(un\s+)?(asesor|agente|humano|persona|representante)\b/i,
  /\bhablar\s+con\s+(alguien|un\s+agente|un\s+asesor|una\s+persona|un\s+humano)\b/i,
  /\bno\s+(quiero|me\s+gusta)\s+(hablar|tratar)\s+(con)?\s*(un\s+)?(bot|robot|ia|inteligencia\s+artificial)\b/i,
  /\b(asesor|agente|humano|persona)\s+(humana?|real|de\s+verdad)\b/i,
  /\baten.i.n\s+(humana?|personal|de\s+un\s+agente)\b/i,
  /\b(me\s+puede\s+)?(atender|ayudar)\s+una?\s+persona\b/i,
  /\bnecesito\s+hablar\s+con\s+alguien\b/i,
  /\bescalar\s+(mi\s+caso|el\s+problema|esto)\b/i,
  /\bquiero\s+(una?\s+)?(persona|agente|asesor)\s+real\b/i,

  /* English */
  /\b(speak|talk|chat|connect|transfer)\s+(to|with)\s+(a\s+)?(human|agent|person|representative|advisor|manager|supervisor|real\s+person)\b/i,
  /\b(i\s+)?(want|need|would\s+like)\s+(to\s+)?(speak|talk|chat)\s+(to|with)\s+(a\s+)?(human|agent|person|real\s+person)\b/i,
  /\bconnect\s+me\s+(to|with)\s+(a\s+)?(human|agent|person|representative)\b/i,
  /\btransfer\s+(me\s+)?(to|with)\s+(a\s+)?(human|agent|live\s+agent)\b/i,
  /\blive\s+(agent|person|support|chat)\b/i,
  /\breal\s+person\b/i,
  /\bnot\s+a\s+(bot|robot|ai)\b/i,
  /\bhuman\s+(support|agent|help)\b/i,
  /\bescalate\s+(this|my\s+case|to\s+a\s+human)\b/i,

  /* Portuguese */
  /\b(quero|preciso|gostaria)\s+(falar|conversar)\s+com\s+(um\s+)?(atendente|agente|humano|pessoa|representante)\b/i,
  /\b(me\s+)?(conectar|transferir|falar)\s+com\s+(um\s+)?(humano|agente|pessoa|atendente)\b/i,
];

export function detectEscalationIntent(text: string): boolean {
  const clean = text.trim().toLowerCase();
  return ESCALATION_PATTERNS.some(p => p.test(clean));
}

/* ── Handoff Messages (by language guess) ─────────────────────── */
function handoffMessage(agentName: string, channel: string): string {
  return `Entendido, te voy a conectar con uno de nuestros asesores humanos ahora mismo. ` +
    `En un momento alguien de nuestro equipo se va a comunicar contigo. ` +
    `Muchas gracias por tu paciencia 🙏\n\n— ${agentName}`;
}

/* ── Find an available human agent ───────────────────────────────*/
async function findAvailableAgent(): Promise<number | null> {
  const { rows } = await pool.query(
    `SELECT id FROM team_members WHERE status = 'active' ORDER BY id ASC LIMIT 1`
  );
  return rows[0]?.id ?? null;
}

/* ── Core escalation logic ────────────────────────────────────── */
export async function escalateToHuman(opts: {
  conversationId: number;
  agentName: string;
  channel: string;
  sendFn?: (recipientId: string, text: string) => Promise<boolean>;
  recipientId?: string;
}): Promise<void> {
  const { conversationId, agentName, channel } = opts;

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, conversationId));
  if (!conv) return;

  if (conv.status === "pending") {
    console.log(`[escalation] Conv ${conversationId} already escalated, skipping`);
    return;
  }

  const assignedAgentId = await findAvailableAgent();
  const reply = handoffMessage(agentName, channel);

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
    status: "pending" as any,
    aiHandled: false,
    assignedToId: assignedAgentId,
    lastMessage: reply.slice(0, 200),
    lastMessageAt: new Date(),
    updatedAt: new Date(),
    tags: [...(conv.tags ?? []), "escalated"],
  }).where(eq(conversationsTable.id, conversationId));

  if (opts.sendFn && opts.recipientId) {
    try { await opts.sendFn(opts.recipientId, reply); } catch { /* ignore send error */ }
  }

  console.log(`[escalation] ✅ Conv ${conversationId} escalated → agent ${assignedAgentId ?? "unassigned"} (${channel})`);
}
