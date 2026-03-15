import { db, pool } from "@workspace/db";
import { aiAgentsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

export interface AgentMetrics {
  agentId: number;
  realHandled: number;
  realSuccess: number;
  realSuccessRate: number;
  humanInterventions: number;
  closedResolved: number;
  avgResponseMs: number | null;
  lastCalculatedAt: Date;
}

/**
 * Calcula el porcentaje de éxito REAL de un agente de IA.
 *
 * Definición de ÉXITO:
 *   Una conversación manejada por IA es exitosa si:
 *   (a) Ningún agente humano envió un mensaje DESPUÉS del último mensaje del agente IA, Y
 *   (b) El contacto no envió más de 3 mensajes adicionales sin respuesta IA posterior
 *       (señal de frustración / no resolución)
 *
 * Definición de FRACASO:
 *   (a) Un agente humano intervino después de que la IA respondió (escalamiento), O
 *   (b) La conversación tiene más de 4 mensajes del contacto sin ninguna respuesta IA
 */
export async function calculateAgentMetrics(agentId: number): Promise<AgentMetrics> {
  const agents = await db.select().from(aiAgentsTable).where(eq(aiAgentsTable.id, agentId));
  const agent = agents[0];
  if (!agent) throw new Error(`Agent ${agentId} not found`);

  const agentFirstName = agent.name.split(" - ")[0].trim();

  const { rows } = await pool.query<{
    conversation_id: number;
    last_ai_at: Date;
    ai_msg_count: number;
    human_after_ai: boolean;
    contact_followups: number;
    conv_status: string;
    first_ai_at: Date;
    first_inbound_at: Date;
  }>(`
    WITH agent_ai_msgs AS (
      SELECT
        m.conversation_id,
        MIN(m.created_at) as first_ai_at,
        MAX(m.created_at) as last_ai_at,
        COUNT(*) as ai_msg_count
      FROM messages m
      WHERE m.sender_type = 'ai'
        AND (m.sender_name = $1 OR m.sender_name ILIKE $1 || '%')
      GROUP BY m.conversation_id
    ),
    first_inbound AS (
      SELECT
        m.conversation_id,
        MIN(m.created_at) as first_inbound_at
      FROM messages m
      WHERE m.direction = 'inbound'
      GROUP BY m.conversation_id
    ),
    human_interventions AS (
      SELECT DISTINCT conversation_id
      FROM messages
      WHERE sender_type = 'agent'
    ),
    contact_followups AS (
      SELECT
        aam.conversation_id,
        COUNT(*) as followup_count
      FROM messages m
      JOIN agent_ai_msgs aam ON aam.conversation_id = m.conversation_id
      WHERE m.sender_type = 'contact'
        AND m.direction = 'inbound'
        AND m.created_at > aam.last_ai_at
      GROUP BY aam.conversation_id
    )
    SELECT
      aam.conversation_id,
      aam.last_ai_at,
      aam.first_ai_at,
      aam.ai_msg_count,
      (hi.conversation_id IS NOT NULL) as human_after_ai,
      COALESCE(cf.followup_count, 0)::int as contact_followups,
      c.status as conv_status,
      fi.first_inbound_at
    FROM agent_ai_msgs aam
    JOIN conversations c ON c.id = aam.conversation_id
    LEFT JOIN human_interventions hi ON hi.conversation_id = aam.conversation_id
    LEFT JOIN contact_followups cf ON cf.conversation_id = aam.conversation_id
    LEFT JOIN first_inbound fi ON fi.conversation_id = aam.conversation_id
    WHERE c.ai_handled = true
    ORDER BY aam.last_ai_at DESC
  `, [agentFirstName]);

  const realHandled = rows.length;
  let realSuccess = 0;
  let humanInterventions = 0;
  let closedResolved = 0;
  const responseTimes: number[] = [];

  for (const row of rows) {
    const isHumanIntervened = row.human_after_ai;
    const isFrustratedContact = row.contact_followups > 3;
    const isResolved = row.conv_status === "closed" || row.conv_status === "resolved";
    const isSuccess = !isHumanIntervened && !isFrustratedContact;

    if (isSuccess) realSuccess++;
    if (isHumanIntervened) humanInterventions++;
    if (isResolved) closedResolved++;

    if (row.first_inbound_at && row.first_ai_at) {
      const ms = new Date(row.first_ai_at).getTime() - new Date(row.first_inbound_at).getTime();
      if (ms > 0 && ms < 3_600_000) responseTimes.push(ms);
    }
  }

  const realSuccessRate = realHandled > 0
    ? Math.round((realSuccess / realHandled) * 100 * 10) / 10
    : 0;

  const avgResponseMs = responseTimes.length > 0
    ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
    : null;

  return {
    agentId,
    realHandled,
    realSuccess,
    realSuccessRate,
    humanInterventions,
    closedResolved,
    avgResponseMs,
    lastCalculatedAt: new Date(),
  };
}

/**
 * Actualiza la tasa de éxito de TODOS los agentes en la DB.
 * Se llama en el arranque y luego cada hora.
 */
export async function refreshAllAgentMetrics(): Promise<void> {
  const agents = await db.select().from(aiAgentsTable);
  for (const agent of agents) {
    try {
      const metrics = await calculateAgentMetrics(agent.id);
      if (metrics.realHandled >= 1) {
        await db.update(aiAgentsTable).set({
          successRate: String(metrics.realSuccessRate) as any,
          conversationsHandled: agent.conversationsHandled ?? 0,
          updatedAt: new Date(),
        }).where(eq(aiAgentsTable.id, agent.id));
        console.log(`[ai-metrics] Agent ${agent.name}: ${metrics.realHandled} real convs → ${metrics.realSuccessRate}% success`);
      } else {
        console.log(`[ai-metrics] Agent ${agent.name}: no real data yet, keeping seeded value`);
      }
    } catch (err) {
      console.error(`[ai-metrics] Error calculating metrics for agent ${agent.id}:`, err instanceof Error ? err.message : err);
    }
  }
}

/**
 * Inicia el job periódico de recálculo (cada hora).
 */
export function startMetricsRefreshJob(): void {
  const INTERVAL_MS = 60 * 60 * 1000;
  refreshAllAgentMetrics().catch(console.error);
  setInterval(() => {
    console.log("[ai-metrics] Scheduled refresh running...");
    refreshAllAgentMetrics().catch(console.error);
  }, INTERVAL_MS);
  console.log("[ai-metrics] Metrics refresh job started (every 60 min)");
}
