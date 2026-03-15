import { Link } from "wouter";
import { AppLayout } from "@/components/layout/app-layout";
import { useGetDashboardAnalytics } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { ArrowUpRight, ArrowDownRight, Users, Target, CircleDollarSign, Bot, MessageSquare, Clock, TrendingUp } from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/auth-context";
import { useTranslation } from "react-i18next";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { apiFetch } from "@/lib/api-fetch";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const COLORS = ['#6366f1', '#8b5cf6', '#d946ef', '#14b8a6', '#f59e0b'];

const CHANNEL_COLORS: Record<string, string> = {
  email: "bg-blue-500",
  whatsapp: "bg-green-500",
  telegram: "bg-sky-500",
  instagram: "bg-pink-500",
  facebook: "bg-indigo-500",
  web: "bg-violet-500",
};

function getChannelDot(channel: string) {
  return CHANNEL_COLORS[channel] ?? "bg-gray-500";
}

function relativeTime(date: string) {
  try { return formatDistanceToNow(new Date(date), { addSuffix: true, locale: es }); }
  catch { return "—"; }
}

export default function Dashboard() {
  const { data: analytics, isLoading } = useGetDashboardAnalytics({ period: "month" });
  const { user } = useAuth();
  const { t } = useTranslation();

  const { data: conversationsData } = useQuery({
    queryKey: ["dashboard-recent-conversations"],
    queryFn: () => apiFetch("/api/conversations?limit=6"),
  });

  const { data: unreadData } = useQuery({
    queryKey: ["dashboard-unread-count"],
    queryFn: () => apiFetch("/api/conversations/unread-count"),
    refetchInterval: 30000,
  });

  const { data: leadsData } = useQuery({
    queryKey: ["dashboard-recent-leads"],
    queryFn: () => apiFetch("/api/leads?limit=5"),
  });

  const { data: dealsData } = useQuery({
    queryKey: ["dashboard-active-deals"],
    queryFn: () => apiFetch("/api/deals?limit=5"),
  });

  const displayName = user
    ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || "there"
    : "there";

  const recentConversations = conversationsData?.data ?? [];
  const recentLeads = leadsData?.data ?? [];
  const activeDeals = dealsData?.data ?? [];

  const openConvs = recentConversations.filter((c: any) => c.status !== "resolved");
  const unreadConvs = unreadData?.unreadCount ?? recentConversations.filter((c: any) => c.unreadCount > 0).length;

  if (isLoading) {
    return (
      <AppLayout>
        <div className="p-6 lg:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Skeleton className="h-[360px] lg:col-span-2 rounded-xl" />
            <Skeleton className="h-[360px] rounded-xl" />
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!analytics) return null;

  const metrics = [
    { title: t("dashboard.totalRevenue"), value: formatCurrency(analytics.metrics.totalRevenue.value), change: analytics.metrics.totalRevenue.changePercent, icon: CircleDollarSign },
    { title: t("dashboard.totalDeals"), value: analytics.metrics.totalDeals.value, change: analytics.metrics.totalDeals.changePercent, icon: Target },
    { title: t("dashboard.newContacts"), value: analytics.metrics.totalContacts.value, change: analytics.metrics.totalContacts.changePercent, icon: Users },
    { title: t("dashboard.aiHandledRate"), value: `${analytics.metrics.aiHandledRate.value}%`, change: analytics.metrics.aiHandledRate.changePercent, icon: Bot },
  ];

  const LEAD_STATUS_COLORS: Record<string, string> = {
    new: "bg-blue-500/15 text-blue-400 border-blue-500/20",
    contacted: "bg-purple-500/15 text-purple-400 border-purple-500/20",
    qualified: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    lost: "bg-rose-500/15 text-rose-400 border-rose-500/20",
  };

  const STAGE_SHORT: Record<string, string> = {
    prospecting: "Prosp.", qualification: "Calif.", proposal: "Prop.",
    negotiation: "Neg.", closed_won: "Ganado", closed_lost: "Perdido",
  };

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-display font-bold text-foreground">{t("common.welcomeBack")}, {displayName}</h2>
            <p className="text-muted-foreground mt-1">{t("dashboard.subtitle")}</p>
          </div>
          {unreadConvs > 0 && (
            <Link href="/inbox?filter=unread">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-sm text-primary font-medium cursor-pointer hover:bg-primary/20 transition-colors">
                <MessageSquare className="w-4 h-4" />
                {unreadConvs} mensaje{unreadConvs !== 1 ? "s" : ""} sin leer
              </div>
            </Link>
          )}
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {metrics.map((m, i) => (
            <motion.div key={m.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
              <Card className="glass-panel overflow-hidden relative group border-border">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <CardContent className="p-6 relative z-10">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <m.icon className="w-5 h-5 text-primary" />
                    </div>
                    <div className={cn("flex items-center gap-1 text-sm font-medium px-2 py-1 rounded-full", m.change >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400')}>
                      {m.change >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                      {Math.abs(m.change)}%
                    </div>
                  </div>
                  <div className="mt-4">
                    <p className="text-sm font-medium text-muted-foreground">{m.title}</p>
                    <h3 className="text-2xl font-bold tracking-tight mt-1">{m.value}</h3>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 glass-panel border-border">
            <CardHeader>
              <CardTitle>{t("dashboard.inboxActivity")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.revenueTimeSeries} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="date" stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} interval="preserveStartEnd"
                      tickFormatter={(v) => { try { return new Date(v + "T00:00:00").toLocaleDateString('es-UY', {day: 'numeric', month: 'short'}) } catch { return v } }} />
                    <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '8px', fontSize: 12 }}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                      formatter={(v: any) => [v, t("dashboard.messages")]}
                      labelFormatter={(l) => { try { return new Date(l + "T00:00:00").toLocaleDateString('es-UY', {day: 'numeric', month: 'long'}) } catch { return l } }}
                    />
                    <Area type="monotone" dataKey="value" name={t("dashboard.messages")} stroke="hsl(var(--primary))" strokeWidth={3} fillOpacity={1} fill="url(#colorValue)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-panel border-border">
            <CardHeader>
              <CardTitle>{t("dashboard.channelDistribution")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[260px] w-full flex flex-col items-center justify-center">
                <ResponsiveContainer width="100%" height="70%">
                  <PieChart>
                    <Pie data={analytics.channelBreakdown} cx="50%" cy="50%" innerRadius={55} outerRadius={75} paddingAngle={5} dataKey="count" nameKey="channel" stroke="none">
                      {analytics.channelBreakdown.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '8px', fontSize: 12 }} itemStyle={{ color: 'hsl(var(--foreground))' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap justify-center gap-2 mt-2">
                  {analytics.channelBreakdown.map((entry, index) => (
                    <div key={entry.channel} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                      <span className="capitalize">{entry.channel}</span>
                      <span className="font-medium text-foreground">({entry.count})</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Activity Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Conversations */}
          <Card className="lg:col-span-1 glass-panel border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-primary" />
                  Conversaciones abiertas
                </CardTitle>
                <span className="text-xs text-muted-foreground">{openConvs.length} activas</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {openConvs.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground text-sm">Sin conversaciones abiertas</div>
              ) : openConvs.slice(0, 5).map((conv: any) => (
                <div key={conv.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors">
                  <div className="relative flex-shrink-0">
                    <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-white">
                      {conv.contactName?.charAt(0).toUpperCase()}
                    </div>
                    <div className={cn("absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-background", getChannelDot(conv.channel))} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{conv.contactName}</div>
                    <div className="text-xs text-muted-foreground truncate">{conv.lastMessage || "Sin mensajes"}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] text-muted-foreground">{relativeTime(conv.lastMessageAt)}</span>
                    {conv.unreadCount > 0 && (
                      <span className="w-4 h-4 rounded-full bg-primary text-[9px] font-bold text-white flex items-center justify-center">
                        {conv.unreadCount > 9 ? "9+" : conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Recent Leads */}
          <Card className="glass-panel border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  Prospectos recientes
                </CardTitle>
                <span className="text-xs text-muted-foreground">{recentLeads.length} cargados</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {recentLeads.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground text-sm">Sin prospectos aún</div>
              ) : recentLeads.map((lead: any) => (
                <div key={lead.id} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-muted/50 transition-colors">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-primary/15 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                      {lead.contactName?.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{lead.contactName}</div>
                      <div className="text-xs text-muted-foreground">{relativeTime(lead.createdAt)}</div>
                    </div>
                  </div>
                  <span className={cn("text-[10px] font-medium px-2 py-0.5 rounded-full border capitalize flex-shrink-0 ml-2", LEAD_STATUS_COLORS[lead.status] ?? "bg-muted text-muted-foreground border-border")}>
                    {lead.status}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Active Deals */}
          <Card className="glass-panel border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <CircleDollarSign className="w-4 h-4 text-primary" />
                  Deals activos
                </CardTitle>
                <span className="text-xs text-muted-foreground">{activeDeals.length} cargados</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {activeDeals.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground text-sm">Sin deals activos</div>
              ) : activeDeals.map((deal: any) => (
                <div key={deal.id} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-muted/50 transition-colors">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{deal.title}</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-muted-foreground capitalize">{STAGE_SHORT[deal.stage] ?? deal.stage}</span>
                      {deal.probability && <span className="text-[10px] text-amber-400">{deal.probability}%</span>}
                    </div>
                  </div>
                  <div className="text-sm font-bold text-primary ml-2 flex-shrink-0">
                    {deal.value ? `$${Number(deal.value).toLocaleString("es-UY")}` : "—"}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
