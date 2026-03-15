import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { TrendingUp, TrendingDown, Minus, Users, MessageSquare, Target, Bot, DollarSign, Mail } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Period = "week" | "month" | "quarter";

async function fetchDashboard(period: Period) {
  const res = await fetch(`${BASE}/api/analytics/dashboard?period=${period}`);
  return res.json();
}
async function fetchPipeline() {
  const res = await fetch(`${BASE}/api/analytics/pipeline`);
  return res.json();
}
async function fetchConversations() {
  const res = await fetch(`${BASE}/api/analytics/conversations`);
  return res.json();
}
async function fetchCampaigns() {
  const token = localStorage.getItem("omniflow_token");
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${BASE}/api/campaigns?limit=100`, { headers });
  return res.json();
}
async function fetchForecast() {
  const res = await fetch(`${BASE}/api/analytics/forecast`);
  return res.json();
}
async function fetchFunnel() {
  const res = await fetch(`${BASE}/api/analytics/funnel`);
  return res.json();
}

const COLORS = ["#6366f1", "#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ef4444"];
const PERIOD_LABELS: Record<Period, string> = { week: "7 días", month: "30 días", quarter: "90 días" };

const METRIC_ICONS: Record<string, any> = {
  totalContacts: Users, totalLeads: Target, totalDeals: Target,
  totalRevenue: DollarSign, aiHandledRate: Bot, conversionRate: TrendingUp,
};

const METRIC_LABELS: Record<string, string> = {
  totalContacts: "Nuevos contactos",
  totalLeads: "Prospectos",
  totalDeals: "Deals totales",
  totalRevenue: "Valor del pipeline",
  conversionRate: "Tasa de conversión",
  avgResponseTime: "Tiempo de respuesta (min)",
  aiHandledRate: "Gestionado por IA",
  campaignRoi: "ROI campañas",
};

const TRIGGER_LABELS: Record<string, string> = {
  new_contact: "Nuevo contacto",
  new_lead: "Nuevo prospecto",
  deal_stage_change: "Cambio de etapa",
  message_received: "Mensaje recibido",
};

const STAGE_LABELS: Record<string, string> = {
  Prospecting: "Prospección", Qualification: "Calificación", Proposal: "Propuesta",
  Negotiation: "Negociación", "Closed won": "Ganado", "Closed lost": "Perdido",
};

function TrendBadge({ value, suffix = "" }: { value: number; suffix?: string }) {
  const isUp = value >= 0;
  return (
    <div className={cn("flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full", isUp ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400")}>
      {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {isUp ? "+" : ""}{value.toFixed(1)}{suffix}%
    </div>
  );
}

function formatMetricValue(key: string, value: number) {
  if (key === "totalRevenue") return `$${Number(value).toLocaleString("es-UY")}`;
  if (key === "conversionRate" || key === "aiHandledRate") return `${value.toFixed(1)}%`;
  if (key === "avgResponseTime") return `${value}m`;
  if (key === "campaignRoi") return `${value}x`;
  return Math.round(value).toLocaleString("es-UY");
}

function fmtDate(v: string) {
  try { return new Date(v + "T00:00:00").toLocaleDateString("es-UY", { day: "numeric", month: "short" }); }
  catch { return v; }
}

const tooltipStyle = { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: 12 };

export default function Analytics() {
  const [period, setPeriod] = useState<Period>("month");

  const { data: dashboard } = useQuery({
    queryKey: ["analytics-dashboard", period],
    queryFn: () => fetchDashboard(period),
  });
  const { data: pipeline } = useQuery({ queryKey: ["analytics-pipeline"], queryFn: fetchPipeline });
  const { data: conversations } = useQuery({ queryKey: ["analytics-conversations"], queryFn: fetchConversations });
  const { data: campaignsData } = useQuery({ queryKey: ["analytics-campaigns"], queryFn: fetchCampaigns });
  const { data: forecastData } = useQuery({ queryKey: ["analytics-forecast"], queryFn: fetchForecast });
  const { data: funnelData } = useQuery({ queryKey: ["analytics-funnel"], queryFn: fetchFunnel });

  const msgData = dashboard?.revenueTimeSeries?.map((p: any) => ({ date: fmtDate(p.date), mensajes: Math.round(p.value) })) ?? [];
  const leadsData = dashboard?.leadsTimeSeries?.map((p: any) => ({ date: fmtDate(p.date), conversaciones: Math.round(p.value) })) ?? [];

  const channelData = dashboard?.channelBreakdown ?? [];

  const sentimentData = conversations?.sentimentBreakdown
    ? [
        { name: "Positivo", value: conversations.sentimentBreakdown.positive, color: "#10b981" },
        { name: "Neutral", value: conversations.sentimentBreakdown.neutral, color: "#6366f1" },
        { name: "Negativo", value: conversations.sentimentBreakdown.negative, color: "#ef4444" },
      ].filter(d => d.value > 0)
    : [];

  const volData = conversations?.volumeTimeSeries?.map((p: any) => ({
    date: fmtDate(p.date), conversaciones: Math.round(p.value)
  })) ?? [];

  const campaigns = campaignsData?.data ?? [];
  const campaignStats = {
    total: campaigns.length,
    sent: campaigns.filter((c: any) => c.status === "sent").length,
    draft: campaigns.filter((c: any) => c.status === "draft").length,
    scheduled: campaigns.filter((c: any) => c.status === "scheduled").length,
  };

  const stageData = (pipeline?.stages ?? []).map((s: any) => ({
    etapa: STAGE_LABELS[s.stage] ?? s.stage,
    deals: Number(s.dealCount),
    valor: Number(s.totalValue),
  }));

  const visibleMetricKeys = ["totalContacts", "totalLeads", "totalDeals", "totalRevenue", "aiHandledRate", "conversionRate"];

  return (
    <AppLayout>
      <div className="flex flex-col h-full overflow-auto">
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Analíticas</h1>
            <p className="text-sm text-muted-foreground mt-1">Rendimiento general de tu CRM</p>
          </div>
          <div className="flex gap-1 bg-muted/40 p-1 rounded-lg">
            {(Object.keys(PERIOD_LABELS) as Period[]).map(p => (
              <Button
                key={p}
                size="sm"
                variant={period === p ? "default" : "ghost"}
                className={cn("text-xs h-8", period === p ? "" : "text-muted-foreground")}
                onClick={() => setPeriod(p)}
              >
                {PERIOD_LABELS[p]}
              </Button>
            ))}
          </div>
        </div>

        <div className="p-6">
          <Tabs defaultValue="resumen">
            <TabsList className="mb-6">
              <TabsTrigger value="resumen">Resumen</TabsTrigger>
              <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
              <TabsTrigger value="conversaciones">Conversaciones</TabsTrigger>
              <TabsTrigger value="campanas">Campañas</TabsTrigger>
              <TabsTrigger value="forecast">Forecast</TabsTrigger>
              <TabsTrigger value="funnel">Embudo</TabsTrigger>
            </TabsList>

            {/* ── RESUMEN ── */}
            <TabsContent value="resumen" className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                {dashboard?.metrics && visibleMetricKeys.map((key) => {
                  const metric = dashboard.metrics[key];
                  if (!metric) return null;
                  const Icon = METRIC_ICONS[key] ?? Minus;
                  return (
                    <Card key={key} className="bg-card border-border">
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Icon className="w-4 h-4 text-primary" />
                          </div>
                          <TrendBadge value={metric.changePercent} />
                        </div>
                        <div className="text-2xl font-bold text-foreground">
                          {formatMetricValue(key, metric.value)}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {METRIC_LABELS[key] ?? metric.label}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="bg-card border-border">
                  <CardHeader><CardTitle className="text-sm">Mensajes recibidos por día</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={220}>
                      <AreaChart data={msgData}>
                        <defs>
                          <linearGradient id="msgGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
                        <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
                        <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [v, "Mensajes"]} />
                        <Area type="monotone" dataKey="mensajes" stroke="#6366f1" fill="url(#msgGrad)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card className="bg-card border-border">
                  <CardHeader><CardTitle className="text-sm">Nuevas conversaciones por día</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={220}>
                      <AreaChart data={leadsData}>
                        <defs>
                          <linearGradient id="convGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
                        <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
                        <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [v, "Conversaciones"]} />
                        <Area type="monotone" dataKey="conversaciones" stroke="#10b981" fill="url(#convGrad)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-card border-border">
                <CardHeader><CardTitle className="text-sm">Distribución por canal</CardTitle></CardHeader>
                <CardContent>
                  <div className="flex flex-col lg:flex-row items-center gap-6">
                    <ResponsiveContainer width={200} height={200}>
                      <PieChart>
                        <Pie data={channelData} dataKey="count" nameKey="channel" cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4} stroke="none">
                          {channelData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex-1 grid grid-cols-2 gap-3">
                      {channelData.map((r: any, i: number) => (
                        <div key={r.channel} className="flex items-center gap-3 p-3 rounded-lg bg-muted/20">
                          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                          <div>
                            <div className="text-sm font-medium capitalize">{r.channel}</div>
                            <div className="text-xs text-muted-foreground">{r.count} conv. · {r.percentage}%</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── PIPELINE ── */}
            <TabsContent value="pipeline" className="space-y-6">
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Revenue proyectado", value: `$${Number(pipeline?.predictedRevenue ?? 0).toLocaleString("es-UY")}`, color: "text-foreground" },
                  { label: "Tasa de cierre (Win Rate)", value: `${pipeline?.winRate ?? 0}%`, color: "text-emerald-400" },
                  { label: "Ganados / Perdidos", value: `${pipeline?.wonDeals ?? 0} / ${pipeline?.lostDeals ?? 0}`, color: "text-foreground" },
                ].map(s => (
                  <Card key={s.label} className="bg-card border-border">
                    <CardContent className="pt-4">
                      <div className="text-xs text-muted-foreground mb-1">{s.label}</div>
                      <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <Card className="bg-card border-border">
                <CardHeader><CardTitle className="text-sm">Deals por etapa del pipeline</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={stageData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                      <YAxis dataKey="etapa" type="category" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} width={100} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: any, n: string) => [n === "deals" ? `${v} deals` : `$${Number(v).toLocaleString("es-UY")}`, n === "deals" ? "Cantidad" : "Valor"]} />
                      <Legend formatter={(v) => v === "deals" ? "Cantidad de deals" : "Valor total"} />
                      <Bar dataKey="deals" fill="#6366f1" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {stageData.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {stageData.map((s: any) => (
                    <div key={s.etapa} className="p-3 rounded-lg bg-muted/20 border border-border">
                      <div className="text-xs text-muted-foreground">{s.etapa}</div>
                      <div className="text-lg font-bold mt-1">{s.deals} <span className="text-xs font-normal text-muted-foreground">deals</span></div>
                      <div className="text-xs text-primary">${Number(s.valor).toLocaleString("es-UY")}</div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* ── CONVERSACIONES ── */}
            <TabsContent value="conversaciones" className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "Total conversaciones", value: conversations?.totalConversations ?? 0, fmt: (v: number) => v.toLocaleString() },
                  { label: "Resueltas", value: conversations?.resolvedConversations ?? 0, fmt: (v: number) => v.toLocaleString() },
                  { label: "Tiempo de resolución (min)", value: conversations?.avgResolutionTime ?? 0, fmt: (v: number) => v.toFixed(1) },
                  { label: "Gestionado por IA", value: conversations?.aiHandledPercentage ?? 0, fmt: (v: number) => `${v.toFixed(1)}%` },
                ].map((m) => (
                  <Card key={m.label} className="bg-card border-border">
                    <CardContent className="pt-4">
                      <div className="text-xs text-muted-foreground mb-1">{m.label}</div>
                      <div className="text-2xl font-bold text-foreground">{m.fmt(m.value)}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="bg-card border-border">
                  <CardHeader><CardTitle className="text-sm">Análisis de sentimiento</CardTitle></CardHeader>
                  <CardContent>
                    {sentimentData.length > 0 ? (
                      <div className="flex items-center gap-6">
                        <ResponsiveContainer width={160} height={160}>
                          <PieChart>
                            <Pie data={sentimentData} dataKey="value" cx="50%" cy="50%" outerRadius={70} stroke="none">
                              {sentimentData.map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                            </Pie>
                            <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`${v}%`, ""]} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="flex flex-col gap-3">
                          {sentimentData.map((d: any) => (
                            <div key={d.name} className="flex items-center gap-2">
                              <div className="w-3 h-3 rounded-full" style={{ background: d.color }} />
                              <span className="text-sm">{d.name}</span>
                              <span className="text-sm font-bold ml-auto">{d.value}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">Sin datos de sentimiento aún</div>
                    )}
                  </CardContent>
                </Card>

                <Card className="bg-card border-border">
                  <CardHeader><CardTitle className="text-sm">Volumen de conversaciones</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart data={volData}>
                        <defs>
                          <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
                        <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                        <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [v, "Conversaciones"]} />
                        <Area type="monotone" dataKey="conversaciones" stroke="#8b5cf6" fill="url(#volGrad)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* ── CAMPAÑAS ── */}
            <TabsContent value="campanas" className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "Total campañas", value: campaignStats.total, icon: Mail, color: "text-foreground" },
                  { label: "Enviadas", value: campaignStats.sent, icon: TrendingUp, color: "text-emerald-400" },
                  { label: "En borrador", value: campaignStats.draft, icon: Minus, color: "text-muted-foreground" },
                  { label: "Programadas", value: campaignStats.scheduled, icon: Target, color: "text-amber-400" },
                ].map((m) => (
                  <Card key={m.label} className="bg-card border-border">
                    <CardContent className="pt-4">
                      <m.icon className={`w-5 h-5 mb-2 ${m.color}`} />
                      <div className={`text-2xl font-bold ${m.color}`}>{m.value}</div>
                      <div className="text-xs text-muted-foreground mt-1">{m.label}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {campaigns.length > 0 ? (
                <Card className="bg-card border-border">
                  <CardHeader><CardTitle className="text-sm">Historial de campañas</CardTitle></CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {campaigns.slice(0, 10).map((c: any) => (
                        <div key={c.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/20">
                          <div className="flex items-center gap-3">
                            <div className={cn("w-2 h-2 rounded-full", c.status === "sent" ? "bg-emerald-400" : c.status === "scheduled" ? "bg-amber-400" : "bg-muted-foreground")} />
                            <div>
                              <div className="text-sm font-medium">{c.name}</div>
                              <div className="text-xs text-muted-foreground capitalize">{c.type} · {c.status}</div>
                            </div>
                          </div>
                          <div className="text-xs text-muted-foreground">{c.sentAt ? new Date(c.sentAt).toLocaleDateString("es-UY") : "—"}</div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="flex flex-col items-center justify-center h-48 text-muted-foreground border-2 border-dashed border-border rounded-xl">
                  <Mail className="w-10 h-10 opacity-20 mb-3" />
                  <p>No hay campañas creadas aún</p>
                </div>
              )}
            </TabsContent>

            {/* ── FORECAST ── */}
            <TabsContent value="forecast" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
                <Card className="bg-card border-border">
                  <CardContent className="pt-4">
                    <div className="text-xs text-muted-foreground mb-1">Revenue proyectado (próx. mes)</div>
                    <div className="text-2xl font-bold text-emerald-400">
                      ${(forecastData?.forecast?.[0]?.revenue ?? 0).toLocaleString("es-UY")}
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-card border-border">
                  <CardContent className="pt-4">
                    <div className="text-xs text-muted-foreground mb-1">Deals proyectados (próx. mes)</div>
                    <div className="text-2xl font-bold text-primary">
                      {forecastData?.forecast?.[0]?.deals ?? 0}
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-card border-border">
                  <CardContent className="pt-4">
                    <div className="text-xs text-muted-foreground mb-1">Horizonte del forecast</div>
                    <div className="text-2xl font-bold">3 meses</div>
                  </CardContent>
                </Card>
              </div>
              <Card className="bg-card border-border">
                <CardHeader><CardTitle className="text-sm">Revenue histórico + proyección</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={[
                      ...(forecastData?.historical ?? []).map((r: any) => ({ mes: r.month, revenue: Number(r.revenue), tipo: "real" })),
                      ...(forecastData?.forecast ?? []).map((r: any) => ({ mes: r.month, proyectado: Number(r.revenue), tipo: "forecast" })),
                    ]}>
                      <defs>
                        <linearGradient id="realGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="mes" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                      <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`$${Number(v).toLocaleString("es-UY")}`, ""]} />
                      <Area type="monotone" dataKey="revenue" stroke="#6366f1" fill="url(#realGrad)" strokeWidth={2} name="Real" connectNulls />
                      <Area type="monotone" dataKey="proyectado" stroke="#10b981" fill="url(#forecastGrad)" strokeWidth={2} strokeDasharray="6 3" name="Proyección" connectNulls />
                      <Legend />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── FUNNEL ── */}
            <TabsContent value="funnel" className="space-y-6">
              <div className="grid grid-cols-3 gap-4 mb-4">
                <Card className="bg-card border-border">
                  <CardContent className="pt-4">
                    <div className="text-xs text-muted-foreground mb-1">Deals ganados</div>
                    <div className="text-2xl font-bold text-emerald-400">{funnelData?.wonCount ?? 0}</div>
                  </CardContent>
                </Card>
                <Card className="bg-card border-border">
                  <CardContent className="pt-4">
                    <div className="text-xs text-muted-foreground mb-1">Deals perdidos</div>
                    <div className="text-2xl font-bold text-rose-400">{funnelData?.lostCount ?? 0}</div>
                  </CardContent>
                </Card>
                <Card className="bg-card border-border">
                  <CardContent className="pt-4">
                    <div className="text-xs text-muted-foreground mb-1">Tasa de cierre</div>
                    <div className="text-2xl font-bold text-primary">{funnelData?.winRate ?? 0}%</div>
                  </CardContent>
                </Card>
              </div>
              <Card className="bg-card border-border">
                <CardHeader><CardTitle className="text-sm">Embudo de conversión</CardTitle></CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {(funnelData?.stages ?? []).map((s: any, i: number) => {
                      const maxCount = funnelData?.stages?.[0]?.count || 1;
                      const width = Math.max(10, Math.round((s.count / maxCount) * 100));
                      return (
                        <div key={i} className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-foreground font-medium">{s.stage}</span>
                            <div className="flex items-center gap-3">
                              <span className="text-muted-foreground">{s.count} deals</span>
                              <span className="text-xs font-medium text-primary">{s.conversionRate}%</span>
                            </div>
                          </div>
                          <div className="h-7 bg-muted/30 rounded-lg overflow-hidden">
                            <div
                              className="h-full rounded-lg flex items-center px-3 text-xs text-white font-medium transition-all"
                              style={{ width: `${width}%`, background: `hsl(${260 - i * 25}, 70%, ${55 - i * 3}%)` }}
                            >
                              {s.count > 0 && `$${Number(s.value).toLocaleString("es-UY")}`}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </AppLayout>
  );
}
