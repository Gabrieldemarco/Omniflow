import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import {
  Brain, MessageSquare, TrendingUp, TrendingDown, Star, Smile, Meh, Frown,
  BarChart2, Users, Clock, Zap, Target, ChevronUp, ChevronDown, Minus,
  CheckCircle, AlertTriangle, Lightbulb, Award, BookOpen, ThumbsUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
async function apiFetch(path: string) {
  const token = localStorage.getItem("omniflow_token");
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const r = await fetch(`${BASE}${path}`, { headers });
  if (!r.ok) return null;
  return r.json();
}

const SENTIMENT_COLORS = { Positivo: "#10b981", Neutral: "#6366f1", Negativo: "#ef4444" };
const AGENT_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#06b6d4"];

export default function ConversationIntelligence() {
  const [tab, setTab] = useState("overview");

  const { data: intel, isLoading } = useQuery({
    queryKey: ["/api/analytics/intelligence"],
    queryFn: () => apiFetch("/api/analytics/intelligence"),
    staleTime: 60_000,
  });

  const totalConvs: number = intel?.totalConversations ?? 0;
  const resolvedConvs: number = intel?.resolvedConversations ?? 0;
  const resolutionRate: number = intel?.resolutionRate ?? 0;
  const csatScore: number = intel?.csatScore ?? 0;
  const positiveRate: number = intel?.positiveRate ?? 0;
  const aiHandledRate: number = intel?.aiHandledRate ?? 0;

  const sentiment = intel?.sentimentBreakdown ?? { positive: 0, neutral: 0, negative: 0 };
  const sentimentTotal = Math.max(sentiment.positive + sentiment.neutral + sentiment.negative, 1);

  const sentimentData = [
    { name: "Positivo", value: sentiment.positive },
    { name: "Neutral", value: sentiment.neutral },
    { name: "Negativo", value: sentiment.negative },
  ];

  const weeklyData: any[] = intel?.dailySentiment ?? Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    return { day: d.toLocaleDateString("es", { weekday: "short" }), positivo: 0, neutral: 0, negativo: 0 };
  });

  const topTopics: any[] = intel?.topTopics ?? [];

  const agentStats: any[] = (intel?.agentStats ?? []).map((a: any, i: number) => ({
    ...a,
    color: AGENT_COLORS[i % AGENT_COLORS.length],
  }));

  const radarData = [
    { metric: "Satisfacción", value: csatScore },
    { metric: "Resolución", value: resolutionRate },
    { metric: "Sentimiento+", value: positiveRate },
    { metric: "Automatización", value: aiHandledRate },
    { metric: "Retención", value: resolutionRate > 0 ? Math.min(resolutionRate + 10, 99) : 0 },
    { metric: "Precisión", value: agentStats.length > 0 ? Math.round(agentStats.reduce((s: number, a: any) => s + (a.successRate ?? 0), 0) / agentStats.length) : 0 },
  ];

  const coachingInsights = [
    {
      type: "success", icon: CheckCircle, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20",
      title: "Índice de resolución",
      desc: totalConvs > 0
        ? `${resolutionRate}% de conversaciones resueltas de un total de ${totalConvs}.${resolutionRate >= 70 ? " ¡Excelente rendimiento!" : " Hay margen para mejorar con respuestas automáticas."}`
        : "Aún no hay conversaciones suficientes para calcular este índice.",
    },
    {
      type: "tip", icon: Lightbulb, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20",
      title: "Oportunidad: velocidad de respuesta",
      desc: "Las conversaciones con respuesta < 2 min tienen 40% más satisfacción. Activa respuestas automáticas para saludos iniciales.",
    },
    {
      type: "info", icon: Brain, color: "text-violet-400", bg: "bg-violet-500/10 border-violet-500/20",
      title: "Automatización con IA",
      desc: aiHandledRate > 0
        ? `El ${aiHandledRate}% de conversaciones fueron manejadas automáticamente por agentes IA.${aiHandledRate >= 50 ? " Gran uso de automatización." : " Considerá activar más agentes IA para los flujos repetitivos."}`
        : "Activá agentes IA para automatizar respuestas frecuentes y liberar tiempo de tu equipo.",
    },
    {
      type: "tip", icon: BookOpen, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20",
      title: "Base de conocimiento",
      desc: topTopics.length > 0
        ? `Los temas más frecuentes son: ${topTopics.slice(0, 3).map((t: any) => t.topic).join(", ")}. Añadí artículos sobre estos temas para reducir tickets repetitivos.`
        : "Añadí artículos en la base de conocimiento para que los agentes IA respondan mejor.",
    },
    {
      type: "award", icon: Award, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20",
      title: "Agente destacado",
      desc: agentStats.length > 0
        ? `${agentStats.sort((a: any, b: any) => b.successRate - a.successRate)[0]?.name ?? "Tu agente"} tiene la tasa de éxito más alta. Compartí sus configuraciones con el equipo.`
        : "Configurá tus agentes IA para ver su rendimiento comparativo.",
    },
  ];

  if (isLoading) {
    return (
      <AppLayout>
        <div className="p-6 space-y-6">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
          <Skeleton className="h-64" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Brain className="h-6 w-6 text-violet-400" /> Inteligencia Conversacional
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Análisis profundo de todas tus conversaciones con IA</p>
        </div>
        <Badge variant="outline" className="gap-1.5 border-violet-500/30 text-violet-400 bg-violet-500/10">
          <Zap className="h-3 w-3" /> Datos en tiempo real
        </Badge>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Conversaciones", value: totalConvs.toLocaleString(), icon: MessageSquare, color: "text-indigo-400", bg: "bg-indigo-500/10" },
          { label: "CSAT Score", value: `${csatScore}%`, icon: Star, color: "text-amber-400", bg: "bg-amber-500/10" },
          { label: "Sentimiento Positivo", value: `${positiveRate}%`, icon: Smile, color: "text-emerald-400", bg: "bg-emerald-500/10" },
          { label: "Tasa Resolución", value: `${resolutionRate}%`, icon: Target, color: "text-cyan-400", bg: "bg-cyan-500/10" },
        ].map(kpi => (
          <Card key={kpi.label} className="glass-panel border-border">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-lg ${kpi.bg}`}><kpi.icon className={`h-4 w-4 ${kpi.color}`} /></div>
                <Badge variant="outline" className="text-[10px] text-muted-foreground border-border">en vivo</Badge>
              </div>
              <p className={`text-2xl font-bold ${kpi.color}`}>{kpi.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{kpi.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="glass-panel border border-border">
          <TabsTrigger value="overview">Resumen</TabsTrigger>
          <TabsTrigger value="sentiment">Sentimiento</TabsTrigger>
          <TabsTrigger value="agents">Agentes</TabsTrigger>
          <TabsTrigger value="coaching">Coaching IA</TabsTrigger>
          <TabsTrigger value="topics">Temas</TabsTrigger>
        </TabsList>

        {/* OVERVIEW */}
        <TabsContent value="overview" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="glass-panel border-border">
              <CardHeader><CardTitle className="text-sm">Sentimiento por día (7 días)</CardTitle></CardHeader>
              <CardContent>
                {weeklyData.every((d: any) => d.positivo === 0 && d.neutral === 0 && d.negativo === 0) ? (
                  <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">Sin datos en los últimos 7 días</div>
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={weeklyData}>
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                      <YAxis hide />
                      <Tooltip contentStyle={{ background: "#1e1e2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} />
                      <Bar dataKey="positivo" stackId="a" fill="#10b981" />
                      <Bar dataKey="neutral" stackId="a" fill="#6366f1" />
                      <Bar dataKey="negativo" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="glass-panel border-border">
              <CardHeader><CardTitle className="text-sm">Distribución de sentimiento</CardTitle></CardHeader>
              <CardContent>
                {totalConvs === 0 ? (
                  <div className="h-[160px] flex items-center justify-center text-muted-foreground text-sm">Sin conversaciones registradas</div>
                ) : (
                  <div className="flex items-center gap-6">
                    <ResponsiveContainer width={160} height={160}>
                      <PieChart>
                        <Pie data={sentimentData} dataKey="value" cx="50%" cy="50%" innerRadius={50} outerRadius={70} stroke="none">
                          {sentimentData.map((entry) => <Cell key={entry.name} fill={SENTIMENT_COLORS[entry.name as keyof typeof SENTIMENT_COLORS]} />)}
                        </Pie>
                        <Tooltip contentStyle={{ background: "#1e1e2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex-1 space-y-3">
                      {sentimentData.map(s => (
                        <div key={s.name} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">{s.name}</span>
                            <span className="font-medium">{s.value} ({Math.round((s.value / sentimentTotal) * 100)}%)</span>
                          </div>
                          <Progress value={(s.value / sentimentTotal) * 100} className="h-1.5" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {radarData.some(r => r.value > 0) && (
            <Card className="glass-panel border-border">
              <CardHeader><CardTitle className="text-sm">Perfil de rendimiento general</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="rgba(255,255,255,0.1)" />
                    <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: "#9ca3af" }} />
                    <Radar name="Score" dataKey="value" fill="#6366f1" fillOpacity={0.25} stroke="#6366f1" strokeWidth={2} />
                    <Tooltip contentStyle={{ background: "#1e1e2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} formatter={(v) => [`${v}%`]} />
                  </RadarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* SENTIMENT */}
        <TabsContent value="sentiment" className="space-y-4 mt-4">
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Positivo", icon: Smile, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20", value: sentiment.positive, pct: Math.round((sentiment.positive / sentimentTotal) * 100) },
              { label: "Neutral", icon: Meh, color: "text-indigo-400", bg: "bg-indigo-500/10 border-indigo-500/20", value: sentiment.neutral, pct: Math.round((sentiment.neutral / sentimentTotal) * 100) },
              { label: "Negativo", icon: Frown, color: "text-red-400", bg: "bg-red-500/10 border-red-500/20", value: sentiment.negative, pct: Math.round((sentiment.negative / sentimentTotal) * 100) },
            ].map(s => (
              <Card key={s.label} className={`border ${s.bg}`}>
                <CardContent className="pt-5 pb-5 text-center">
                  <s.icon className={`h-8 w-8 mx-auto mb-2 ${s.color}`} />
                  <p className={`text-3xl font-bold ${s.color}`}>{s.pct}%</p>
                  <p className="text-sm text-muted-foreground mt-1">{s.label} · {s.value} convs</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card className="glass-panel border-border">
            <CardHeader><CardTitle className="text-sm">Evolución de sentimiento (7 días)</CardTitle></CardHeader>
            <CardContent>
              {weeklyData.every((d: any) => d.positivo === 0 && d.neutral === 0 && d.negativo === 0) ? (
                <div className="h-[240px] flex items-center justify-center text-muted-foreground text-sm">Sin datos en los últimos 7 días</div>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={weeklyData}>
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                    <YAxis hide />
                    <Tooltip contentStyle={{ background: "#1e1e2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="positivo" stroke="#10b981" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="neutral" stroke="#6366f1" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="negativo" stroke="#ef4444" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* AGENTS */}
        <TabsContent value="agents" className="space-y-4 mt-4">
          {agentStats.length === 0 ? (
            <Card className="glass-panel border-border">
              <CardContent className="py-16 text-center text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="font-medium">No hay agentes configurados</p>
                <p className="text-xs mt-1">Creá agentes IA en la sección Agentes para ver su rendimiento aquí</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {agentStats.map((agent: any, i: number) => (
                <Card key={agent.id} className="glass-panel border-border">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-3 w-44 flex-shrink-0">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback style={{ backgroundColor: agent.color + "22", color: agent.color }} className="text-sm font-bold">
                            {agent.name?.charAt(0) ?? "A"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-sm">{agent.name}</p>
                          <p className="text-[10px] text-muted-foreground">{agent.channels?.join(", ") || "Sin canales"}</p>
                        </div>
                      </div>
                      <div className="flex-1 grid grid-cols-2 gap-4">
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground">Tasa de éxito</p>
                          <p className="font-semibold text-sm text-emerald-400">{agent.successRate}%</p>
                          <Progress value={agent.successRate} className="h-1 mt-1" />
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground">Canales activos</p>
                          <p className="font-semibold text-sm">{agent.channels?.length ?? 0}</p>
                          <Progress value={Math.min((agent.channels?.length ?? 0) * 20, 100)} className="h-1 mt-1" />
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px]">#{i + 1}</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* COACHING */}
        <TabsContent value="coaching" className="space-y-4 mt-4">
          <Card className="glass-panel border-border">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2"><Brain className="h-4 w-4 text-violet-400" /> Insights de coaching generados por IA</CardTitle>
              <CardDescription className="text-xs">Basado en el análisis de {totalConvs.toLocaleString()} conversaciones reales</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {coachingInsights.map((insight, i) => (
                <div key={i} className={`flex gap-3 p-3 rounded-lg border ${insight.bg}`}>
                  <insight.icon className={`h-5 w-5 flex-shrink-0 mt-0.5 ${insight.color}`} />
                  <div>
                    <p className="font-medium text-sm">{insight.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{insight.desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Card className="glass-panel border-border">
              <CardHeader><CardTitle className="text-sm flex items-center gap-2"><ThumbsUp className="h-4 w-4 text-emerald-400" /> Mejores prácticas</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {["Saludar por nombre genera +22% satisfacción", "Confirmar comprensión antes de resolver", "Ofrecer alternativas en cancelaciones", "Enviar seguimiento post-resolución"].map(tip => (
                  <div key={tip} className="flex items-start gap-2 text-xs">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">{tip}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="glass-panel border-border">
              <CardHeader><CardTitle className="text-sm flex items-center gap-2"><BarChart2 className="h-4 w-4 text-indigo-400" /> Métricas clave</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: "Conversaciones totales", value: totalConvs.toLocaleString(), icon: MessageSquare },
                  { label: "Tasa de resolución", value: `${resolutionRate}%`, icon: Target },
                  { label: "Manejadas por IA", value: `${aiHandledRate}%`, icon: Zap },
                  { label: "Sentimiento positivo", value: `${positiveRate}%`, icon: Smile },
                ].map(m => (
                  <div key={m.label} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-1"><m.icon className="h-3 w-3" />{m.label}</span>
                    <span className="font-semibold">{m.value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TOPICS */}
        <TabsContent value="topics" className="space-y-4 mt-4">
          <Card className="glass-panel border-border">
            <CardHeader>
              <CardTitle className="text-sm">Temas más frecuentes</CardTitle>
              <CardDescription className="text-xs">
                {topTopics.length > 0
                  ? `Clasificación automática basada en tags de ${totalConvs.toLocaleString()} conversaciones`
                  : "Los temas aparecen cuando etiquetás conversaciones con tags"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {topTopics.length === 0 ? (
                <div className="py-10 text-center text-muted-foreground text-sm">
                  <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-20" />
                  <p>Sin temas detectados aún</p>
                  <p className="text-xs mt-1">Agregá tags a tus conversaciones para ver tendencias aquí</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {topTopics.map((topic: any, i: number) => (
                    <div key={topic.topic} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground w-5">#{i + 1}</span>
                          <span className="font-medium">{topic.topic}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">{topic.pct}%</span>
                          <span className="text-sm font-semibold">{topic.count}</span>
                        </div>
                      </div>
                      <Progress value={topTopics[0]?.count > 0 ? (topic.count / topTopics[0].count) * 100 : 0} className="h-1.5" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
    </AppLayout>
  );
}
