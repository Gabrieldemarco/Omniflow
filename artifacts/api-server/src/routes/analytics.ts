import { Router } from "express";
import { db } from "@workspace/db";
import { contactsTable, leadsTable, dealsTable, conversationsTable, teamMembersTable, aiAgentsTable } from "@workspace/db/schema";
import { sql, gte, lt, and, eq } from "drizzle-orm";
import { requireWorkspace } from "../middleware/workspace.js";

const router = Router();

router.use(requireWorkspace);

function makeMetric(label: string, value: number, prev: number): any {
  const change = value - prev;
  const changePercent = prev === 0 ? (value > 0 ? 100 : 0) : Math.round((change / prev) * 100 * 10) / 10;
  return { label, value, change, changePercent, trend: change >= 0 ? "up" : "down" };
}

function periodBounds(period: string) {
  const now = new Date();
  const current = new Date(now);
  const previous = new Date(now);
  const days = period === "week" ? 7 : period === "quarter" ? 90 : 30;
  current.setDate(current.getDate() - days);
  previous.setDate(previous.getDate() - days * 2);
  return { start: current, prevStart: previous, prevEnd: current };
}

router.get("/dashboard", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const period = String(req.query.period ?? "month");
    const { start, prevStart, prevEnd } = periodBounds(period);

    const [
      [allContacts], [prevContacts],
      [allDeals], [prevDeals],
      [aiStats],
      channelBreakdown,
      msgsByDay,
      convsByDay,
      [agents],
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(contactsTable).where(and(eq(contactsTable.workspaceId, wsId), gte(contactsTable.createdAt, start))),
      db.select({ count: sql<number>`count(*)` }).from(contactsTable).where(and(eq(contactsTable.workspaceId, wsId), gte(contactsTable.createdAt, prevStart), lt(contactsTable.createdAt, prevEnd))),
      db.select({ count: sql<number>`count(*)`, total: sql<number>`coalesce(sum(value::numeric),0)` }).from(dealsTable).where(and(eq(dealsTable.workspaceId, wsId), gte(dealsTable.createdAt, start))),
      db.select({ count: sql<number>`count(*)`, total: sql<number>`coalesce(sum(value::numeric),0)` }).from(dealsTable).where(and(eq(dealsTable.workspaceId, wsId), gte(dealsTable.createdAt, prevStart), lt(dealsTable.createdAt, prevEnd))),
      db.select({ total: sql<number>`count(*)`, ai: sql<number>`count(*) filter (where ai_handled = true)` }).from(conversationsTable).where(eq(conversationsTable.workspaceId, wsId)),
      db.select({ channel: conversationsTable.channel, count: sql<number>`count(*)` }).from(conversationsTable).where(eq(conversationsTable.workspaceId, wsId)).groupBy(conversationsTable.channel).orderBy(sql`count(*) desc`),
      db.execute(sql`
        SELECT date_trunc('day', m.created_at)::date::text as date, count(*)::int as value
        FROM messages m
        JOIN conversations c ON m.conversation_id = c.id
        WHERE m.direction = 'inbound'
          AND m.created_at >= NOW() - INTERVAL '30 days'
          AND c.workspace_id = ${wsId}
        GROUP BY 1 ORDER BY 1
      `),
      db.execute(sql`
        SELECT date_trunc('day', created_at)::date::text as date, count(*)::int as value
        FROM conversations
        WHERE created_at >= NOW() - INTERVAL '30 days'
          AND workspace_id = ${wsId}
        GROUP BY 1 ORDER BY 1
      `),
      db.select({ count: sql<number>`count(*)` }).from(teamMembersTable).where(eq(teamMembersTable.workspaceId, wsId)),
    ]);

    const totalContacts = Number(allContacts?.count ?? 0);
    const prevTotalContacts = Number(prevContacts?.count ?? 0);
    const totalDeals = Number(allDeals?.count ?? 0);
    const prevTotalDeals = Number(prevDeals?.count ?? 0);
    const totalRevenue = Number(allDeals?.total ?? 0);
    const prevRevenue = Number(prevDeals?.total ?? 0);
    const aiTotal = Number(aiStats?.total ?? 0);
    const aiHandled = Number(aiStats?.ai ?? 0);
    const aiHandledRate = aiTotal > 0 ? Math.round((aiHandled / aiTotal) * 1000) / 10 : 0;

    const [allDealsRow] = await db.select({ count: sql<number>`count(*)`, total: sql<number>`coalesce(sum(value::numeric),0)` }).from(dealsTable).where(eq(dealsTable.workspaceId, wsId));
    const totalRevenueAll = Number(allDealsRow?.total ?? 0);
    const totalDealsAll = Number(allDealsRow?.count ?? 0);

    const msgRows = (msgsByDay as any).rows as { date: string; value: number }[];
    const convRows = (convsByDay as any).rows as { date: string; value: number }[];

    const dateMap = new Map<string, number>();
    msgRows.forEach(r => dateMap.set(r.date, r.value));

    const last30 = Array.from({ length: 30 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (29 - i));
      const key = d.toISOString().split("T")[0];
      return { date: key, value: dateMap.get(key) ?? 0 };
    });

    const channelTotal = channelBreakdown.reduce((s, r) => s + Number(r.count), 0) || 1;

    const [leadsRow] = await db.select({ count: sql<number>`count(*)` }).from(leadsTable).where(eq(leadsTable.workspaceId, wsId));

    res.json({
      period,
      metrics: {
        totalContacts: makeMetric("Total Contacts", totalContacts, prevTotalContacts),
        totalLeads: makeMetric("Total Leads", Number(leadsRow?.count ?? 0), 0),
        totalDeals: makeMetric("Total Deals", totalDealsAll, prevTotalDeals),
        totalRevenue: makeMetric("Revenue", totalRevenueAll, prevRevenue),
        conversionRate: makeMetric("Conversion Rate", totalDealsAll > 0 ? Math.round((totalDealsAll / Math.max(totalContacts, 1)) * 100) : 0, 0),
        avgResponseTime: makeMetric("Avg Response Time (min)", 0, 0),
        aiHandledRate: makeMetric("AI Handled Rate", aiHandledRate, 0),
        campaignRoi: makeMetric("Campaign ROI", 0, 0),
      },
      revenueTimeSeries: last30,
      leadsTimeSeries: convRows.map(r => ({ date: r.date, value: r.value })),
      channelBreakdown: channelBreakdown.map((r) => ({
        channel: r.channel,
        count: Number(r.count),
        percentage: Math.round((Number(r.count) / channelTotal) * 100),
      })),
      topAgents: [],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

router.get("/pipeline", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const stageRows = await db
      .select({
        stage: dealsTable.stage,
        dealCount: sql<number>`count(*)`,
        totalValue: sql<number>`coalesce(sum(value::numeric),0)`,
      })
      .from(dealsTable)
      .where(eq(dealsTable.workspaceId, wsId))
      .groupBy(dealsTable.stage);

    const STAGE_ORDER = ["prospecting", "qualification", "proposal", "negotiation", "closed_won", "closed_lost"];
    const stageMap = new Map(stageRows.map(r => [r.stage, r]));

    const wonDeals = Number(stageMap.get("closed_won")?.dealCount ?? 0);
    const lostDeals = Number(stageMap.get("closed_lost")?.dealCount ?? 0);
    const totalClosed = wonDeals + lostDeals;
    const winRate = totalClosed > 0 ? Math.round((wonDeals / totalClosed) * 100) : 0;

    const openStages = STAGE_ORDER.filter(s => s !== "closed_lost");
    const stages = openStages.map(stage => {
      const row = stageMap.get(stage);
      return {
        stage: stage.charAt(0).toUpperCase() + stage.slice(1).replace("_", " "),
        dealCount: Number(row?.dealCount ?? 0),
        totalValue: Number(row?.totalValue ?? 0),
        conversionRate: 0,
        avgTimeInStage: 0,
      };
    }).filter(s => s.dealCount > 0 || ["prospecting", "qualification"].includes(s.stage.toLowerCase()));

    const [openTotal] = await db.select({ total: sql<number>`coalesce(sum(value::numeric),0)` })
      .from(dealsTable)
      .where(and(eq(dealsTable.workspaceId, wsId), sql`stage NOT IN ('closed_won','closed_lost')`));

    res.json({
      pipelineId: 1,
      stages,
      predictedRevenue: Number(openTotal?.total ?? 0),
      wonDeals,
      lostDeals,
      winRate,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/forecast", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const rows = await db.execute(sql`
      SELECT date_trunc('month', created_at)::date::text as month,
             coalesce(sum(value::numeric),0)::float as revenue,
             count(*)::int as deals
      FROM deals
      WHERE created_at >= NOW() - INTERVAL '6 months'
        AND workspace_id = ${wsId}
      GROUP BY 1 ORDER BY 1
    `);
    const historical = (rows as any).rows as { month: string; revenue: number; deals: number }[];
    const n = historical.length;
    if (n < 2) {
      const forecast = Array.from({ length: 3 }, (_, i) => {
        const d = new Date();
        d.setMonth(d.getMonth() + i + 1);
        return { month: d.toISOString().slice(0, 7), revenue: 0, deals: 0, forecast: true };
      });
      return res.json({ historical, forecast });
    }
    const xs = historical.map((_, i) => i);
    const ys = historical.map(r => Number(r.revenue));
    const xMean = xs.reduce((a, b) => a + b, 0) / n;
    const yMean = ys.reduce((a, b) => a + b, 0) / n;
    const slope = xs.reduce((s, x, i) => s + (x - xMean) * (ys[i] - yMean), 0) /
      xs.reduce((s, x) => s + (x - xMean) ** 2, 0);
    const intercept = yMean - slope * xMean;
    const forecast = Array.from({ length: 3 }, (_, i) => {
      const x = n + i;
      const d = new Date();
      d.setMonth(d.getMonth() + i + 1);
      return {
        month: d.toISOString().slice(0, 7),
        revenue: Math.max(0, Math.round(slope * x + intercept)),
        deals: Math.round((historical[n - 1]?.deals ?? 0) * (1 + slope / Math.max(yMean, 1))),
        forecast: true,
      };
    });
    res.json({ historical, forecast });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/funnel", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const STAGES = ["prospecting", "qualification", "proposal", "negotiation", "closed_won", "closed_lost"];
    const stageRows = await db
      .select({ stage: dealsTable.stage, count: sql<number>`count(*)`, value: sql<number>`coalesce(sum(value::numeric),0)` })
      .from(dealsTable)
      .where(eq(dealsTable.workspaceId, wsId))
      .groupBy(dealsTable.stage);
    const stageMap = new Map(stageRows.map(r => [r.stage, r]));
    const [leadsRow] = await db.select({ c: sql<number>`count(*)` }).from(leadsTable).where(eq(leadsTable.workspaceId, wsId));
    const totalLeadsCount = Number(leadsRow?.c ?? 0);
    const stages = [
      { stage: "Prospectos", count: totalLeadsCount, value: 0 },
      ...STAGES.filter(s => s !== "closed_lost").map(s => ({
        stage: s === "prospecting" ? "Prospección" : s === "qualification" ? "Calificación" : s === "proposal" ? "Propuesta" : s === "negotiation" ? "Negociación" : "Cerrado ganado",
        count: Number(stageMap.get(s)?.count ?? 0),
        value: Number(stageMap.get(s)?.value ?? 0),
      })),
    ];
    const withRate = stages.map((s, i) => ({
      ...s,
      conversionRate: i === 0 ? 100 : stages[0].count > 0 ? Math.round((s.count / stages[0].count) * 100) : 0,
    }));
    const wonCount = Number(stageMap.get("closed_won")?.count ?? 0);
    const lostCount = Number(stageMap.get("closed_lost")?.count ?? 0);
    res.json({ stages: withRate, wonCount, lostCount, winRate: (wonCount + lostCount) > 0 ? Math.round(wonCount / (wonCount + lostCount) * 100) : 0 });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conversations", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const [totals] = await db.select({
      total: sql<number>`count(*)`,
      resolved: sql<number>`count(*) filter (where status = 'resolved')`,
      ai: sql<number>`count(*) filter (where ai_handled = true)`,
      positive: sql<number>`count(*) filter (where sentiment = 'positive')`,
      neutral: sql<number>`count(*) filter (where sentiment = 'neutral')`,
      negative: sql<number>`count(*) filter (where sentiment = 'negative')`,
    }).from(conversationsTable).where(eq(conversationsTable.workspaceId, wsId));

    const channelRows = await db
      .select({ channel: conversationsTable.channel, count: sql<number>`count(*)` })
      .from(conversationsTable)
      .where(eq(conversationsTable.workspaceId, wsId))
      .groupBy(conversationsTable.channel)
      .orderBy(sql`count(*) desc`);

    const msgByDay = await db.execute(sql`
      SELECT date_trunc('day', m.created_at)::date::text as date, count(*)::int as value
      FROM messages m
      JOIN conversations c ON m.conversation_id = c.id
      WHERE m.direction = 'inbound'
        AND m.created_at >= NOW() - INTERVAL '30 days'
        AND c.workspace_id = ${wsId}
      GROUP BY 1 ORDER BY 1
    `);

    const msgRows = (msgByDay as any).rows as { date: string; value: number }[];
    const dateMap = new Map(msgRows.map(r => [r.date, r.value]));
    const volumeTimeSeries = Array.from({ length: 30 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (29 - i));
      const key = d.toISOString().split("T")[0];
      return { date: key, value: dateMap.get(key) ?? 0 };
    });

    const total = Number(totals?.total ?? 0);
    const resolved = Number(totals?.resolved ?? 0);
    const ai = Number(totals?.ai ?? 0);
    const pos = Number(totals?.positive ?? 0);
    const neu = Number(totals?.neutral ?? 0);
    const neg = Number(totals?.negative ?? 0);
    const untagged = total - pos - neu - neg;

    res.json({
      totalConversations: total,
      resolvedConversations: resolved,
      avgResolutionTime: 0,
      customerSatisfaction: 0,
      aiHandledPercentage: total > 0 ? Math.round((ai / total) * 100) : 0,
      sentimentBreakdown: {
        positive: pos,
        neutral: neu + untagged,
        negative: neg,
      },
      channelDistribution: channelRows.map(r => ({ channel: r.channel, count: Number(r.count) })),
      volumeTimeSeries,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/intelligence", async (req, res) => {
  try {
    const wsId = req.workspaceId!;

    const [totals, channelRows, agents, weeklyRaw, tagsRaw] = await Promise.all([
      db.select({
        total: sql<number>`count(*)`,
        resolved: sql<number>`count(*) filter (where status = 'resolved')`,
        ai: sql<number>`count(*) filter (where ai_handled = true)`,
        positive: sql<number>`count(*) filter (where sentiment = 'positive')`,
        neutral: sql<number>`count(*) filter (where sentiment = 'neutral')`,
        negative: sql<number>`count(*) filter (where sentiment = 'negative')`,
      }).from(conversationsTable).where(eq(conversationsTable.workspaceId, wsId)),

      db.select({ channel: conversationsTable.channel, count: sql<number>`count(*)` })
        .from(conversationsTable)
        .where(eq(conversationsTable.workspaceId, wsId))
        .groupBy(conversationsTable.channel)
        .orderBy(sql`count(*) desc`),

      db.select().from(aiAgentsTable).where(eq(aiAgentsTable.workspaceId, wsId)),

      db.execute(sql`
        SELECT
          date_trunc('day', created_at)::date::text AS day,
          count(*) filter (where sentiment = 'positive')::int AS positive,
          count(*) filter (where sentiment = 'neutral' or sentiment is null)::int AS neutral,
          count(*) filter (where sentiment = 'negative')::int AS negative,
          count(*)::int AS total
        FROM conversations
        WHERE workspace_id = ${wsId}
          AND created_at >= NOW() - INTERVAL '7 days'
        GROUP BY 1
        ORDER BY 1
      `),

      db.execute(sql`
        SELECT unnest(tags) as tag, count(*)::int as count
        FROM conversations
        WHERE workspace_id = ${wsId}
          AND tags IS NOT NULL
          AND array_length(tags, 1) > 0
        GROUP BY 1
        ORDER BY 2 DESC
        LIMIT 8
      `),
    ]);

    const totalConvs = Number(totals[0]?.total ?? 0);
    const resolvedConvs = Number(totals[0]?.resolved ?? 0);
    const aiHandled = Number(totals[0]?.ai ?? 0);
    const positive = Number(totals[0]?.positive ?? 0);
    const neutral = Number(totals[0]?.neutral ?? 0);
    const negative = Number(totals[0]?.negative ?? 0);

    const csatScore = totalConvs > 0
      ? Math.round(((positive * 100 + neutral * 60) / (totalConvs * 100)) * 100)
      : 0;

    const weeklyRows = (weeklyRaw as any).rows as { day: string; positive: number; neutral: number; negative: number; total: number }[];
    const dayMap = new Map(weeklyRows.map(r => [r.day, r]));
    const dailySentiment = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const key = d.toISOString().split("T")[0];
      const row = dayMap.get(key);
      const label = d.toLocaleDateString("es", { weekday: "short" });
      return {
        day: label,
        date: key,
        positivo: row?.positive ?? 0,
        neutral: row?.neutral ?? 0,
        negativo: row?.negative ?? 0,
        total: row?.total ?? 0,
      };
    });

    const tagRows = (tagsRaw as any).rows as { tag: string; count: number }[];
    const totalTagged = tagRows.reduce((s, r) => s + r.count, 0) || 1;
    const topTopics = tagRows.map(r => ({
      topic: r.tag,
      count: r.count,
      pct: Math.round((r.count / totalTagged) * 100),
    }));

    const agentStats = agents.map(a => ({
      id: a.id,
      name: a.name,
      successRate: Math.round(Number(a.successRate ?? 0)),
      channels: a.channels ?? [],
    }));

    res.json({
      totalConversations: totalConvs,
      resolvedConversations: resolvedConvs,
      resolutionRate: totalConvs > 0 ? Math.round((resolvedConvs / totalConvs) * 100) : 0,
      aiHandledRate: totalConvs > 0 ? Math.round((aiHandled / totalConvs) * 100) : 0,
      csatScore,
      sentimentBreakdown: { positive, neutral, negative },
      positiveRate: totalConvs > 0 ? Math.round((positive / totalConvs) * 100) : 0,
      dailySentiment,
      channelDistribution: channelRows.map(r => ({ channel: r.channel, count: Number(r.count) })),
      topTopics,
      agentStats,
    });
  } catch (err) {
    console.error("[analytics/intelligence]", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
