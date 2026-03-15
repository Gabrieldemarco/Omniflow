import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import {
  ArrowLeft, Building2, Crown, Shield, Zap, TrendingUp,
  Users, Phone, Mail, Globe, Bot, Megaphone, GitBranch,
  DollarSign, Target, Calendar, ChevronRight, CheckCircle2,
  XCircle, Clock, AlertTriangle, Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function authHeaders() {
  const token = localStorage.getItem("omniflow_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

type Plan = "free" | "starter" | "pro" | "enterprise";

const PLAN_CONFIG: Record<Plan, { label: string; color: string; icon: React.ElementType; bg: string }> = {
  free:       { label: "Gratis",      color: "text-muted-foreground",  icon: Zap,        bg: "bg-muted/40 border-border" },
  starter:    { label: "Starter",     color: "text-blue-400",          icon: TrendingUp, bg: "bg-blue-500/10 border-blue-500/30" },
  pro:        { label: "Pro",         color: "text-violet-400",        icon: Crown,      bg: "bg-violet-500/10 border-violet-500/30" },
  enterprise: { label: "Enterprise",  color: "text-amber-400",         icon: Shield,     bg: "bg-amber-500/10 border-amber-500/30" },
};

const CHANNEL_ICONS: Record<string, string> = {
  email: "✉️", whatsapp: "💬", instagram: "📷", facebook: "👍",
  telegram: "✈️", sms: "📱", webchat: "🌐", tiktok: "🎵",
};

const STATUS_COLOR: Record<string, string> = {
  active: "text-emerald-500", inactive: "text-muted-foreground",
  blocked: "text-red-500", new: "text-blue-400", qualified: "text-violet-400",
  unqualified: "text-red-400", nurturing: "text-amber-400",
  converted: "text-emerald-400", lost: "text-red-400",
  draft: "text-muted-foreground", scheduled: "text-blue-400",
  paused: "text-amber-400", completed: "text-emerald-400",
};

function StatCard({ icon: Icon, label, value, sub, color = "text-violet-400" }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color?: string;
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 flex items-start gap-3">
      <div className={cn("p-2 rounded-lg bg-muted/60", color)}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-foreground leading-tight">{value}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
        {sub && <p className="text-xs text-muted-foreground/60 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

type TabId = "contacts" | "deals" | "leads" | "campaigns" | "agents";

export default function AdminWorkspace() {
  const [, params] = useRoute("/admin/workspace/:id");
  const [, navigate] = useLocation();
  const wsId = params?.id;
  const [tab, setTab] = useState<TabId>("contacts");

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-workspace-overview", wsId],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/admin/clients/${wsId}/overview`, { headers: authHeaders() });
      if (!r.ok) throw new Error("Error al cargar datos");
      return r.json();
    },
    enabled: !!wsId,
  });

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  if (error || !data) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center h-64 gap-3">
          <AlertTriangle className="w-8 h-8 text-red-500" />
          <p className="text-muted-foreground">No se pudieron cargar los datos del workspace.</p>
          <button onClick={() => navigate("/admin/clients")} className="text-sm text-violet-400 hover:underline">
            ← Volver a Clientes
          </button>
        </div>
      </AppLayout>
    );
  }

  const { workspace: ws, owner, stats } = data;
  const plan = (ws.plan ?? "free") as Plan;
  const planConf = PLAN_CONFIG[plan] ?? PLAN_CONFIG.free;
  const PlanIcon = planConf.icon;

  const tabs: { id: TabId; label: string; icon: React.ElementType; count: number }[] = [
    { id: "contacts",  label: "Contactos",   icon: Users,      count: stats.contacts },
    { id: "deals",     label: "Deals",       icon: DollarSign, count: stats.deals },
    { id: "leads",     label: "Leads",       icon: Target,     count: stats.leads },
    { id: "campaigns", label: "Campañas",    icon: Megaphone,  count: stats.campaigns },
    { id: "agents",    label: "Agentes IA",  icon: Bot,        count: stats.agents },
  ];

  function formatDate(d: string) {
    return new Date(d).toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
  }

  function formatMoney(v: number) {
    return new Intl.NumberFormat("es-AR", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v);
  }

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">

        {/* Back + Header */}
        <div className="space-y-4">
          <button
            onClick={() => navigate("/admin/clients")}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a Clientes del Servicio
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500/20 to-violet-500/5 border border-violet-500/20 flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6 text-violet-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl font-bold text-foreground">{ws.name}</h1>
                  <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border font-medium", planConf.bg, planConf.color)}>
                    <PlanIcon className="w-3 h-3" />
                    {planConf.label}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {owner ? `${owner.firstName} ${owner.lastName} · ${owner.email}` : ws.slug}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
              <Calendar className="w-3.5 h-3.5" />
              <span>Desde {formatDate(ws.createdAt)}</span>
            </div>
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard icon={Users}      label="Contactos"    value={stats.contacts}   color="text-blue-400" />
          <StatCard icon={DollarSign} label="Deals"        value={stats.deals}      color="text-emerald-400" />
          <StatCard icon={DollarSign} label="Pipeline"     value={formatMoney(stats.pipelineValue)} sub="valor total" color="text-violet-400" />
          <StatCard icon={Target}     label="Leads"        value={stats.leads}      color="text-amber-400" />
          <StatCard icon={Megaphone}  label="Campañas"     value={stats.campaigns}  color="text-pink-400" />
          <StatCard icon={Bot}        label="Agentes IA"   value={stats.agents}     sub={`+ ${stats.automations} automations`} color="text-cyan-400" />
        </div>

        {/* Tabs */}
        <div className="space-y-4">
          <div className="flex gap-1 border-b border-border overflow-x-auto">
            {tabs.map(t => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
                  tab === t.id
                    ? "border-violet-500 text-violet-400"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <t.icon className="w-3.5 h-3.5" />
                {t.label}
                <span className={cn(
                  "text-xs px-1.5 py-0.5 rounded-full",
                  tab === t.id ? "bg-violet-500/20 text-violet-300" : "bg-muted text-muted-foreground"
                )}>
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          {/* Contacts tab */}
          {tab === "contacts" && (
            <div className="rounded-xl border border-border overflow-hidden">
              {data.recentContacts.length === 0 ? (
                <EmptyState icon={Users} message="Sin contactos aún" />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nombre</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden sm:table-cell">Email</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Empresa</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Canal</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Estado</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Alta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.recentContacts.map((c: any) => (
                      <tr key={c.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500/30 to-blue-500/30 flex items-center justify-center text-xs font-semibold text-violet-300 shrink-0">
                              {c.firstName?.[0]?.toUpperCase() ?? "?"}
                            </div>
                            <span className="font-medium text-foreground">{c.firstName} {c.lastName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{c.email}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{c.company ?? "—"}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 text-xs bg-muted/60 rounded-full px-2 py-0.5">
                            {CHANNEL_ICONS[c.channel] ?? "📡"} {c.channel}
                          </span>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          <span className={cn("text-xs capitalize", STATUS_COLOR[c.status] ?? "text-muted-foreground")}>{c.status}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">{formatDate(c.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Deals tab */}
          {tab === "deals" && (
            <div className="rounded-xl border border-border overflow-hidden">
              {data.recentDeals.length === 0 ? (
                <EmptyState icon={DollarSign} message="Sin deals aún" />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Deal</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Etapa</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Valor</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Prob.</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Creado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.recentDeals.map((d: any) => (
                      <tr key={d.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground">{d.title}</td>
                        <td className="px-4 py-3">
                          <span className="text-xs bg-muted/60 rounded-full px-2 py-0.5 capitalize">{d.stage}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-400">
                          {formatMoney(Number(d.value ?? 0))}
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <div className="flex items-center gap-1.5">
                            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden max-w-[60px]">
                              <div
                                className="h-full bg-violet-500 rounded-full"
                                style={{ width: `${d.probability}%` }}
                              />
                            </div>
                            <span className="text-xs text-muted-foreground">{d.probability}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">{formatDate(d.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Leads tab */}
          {tab === "leads" && (
            <div className="rounded-xl border border-border overflow-hidden">
              {data.recentLeads.length === 0 ? (
                <EmptyState icon={Target} message="Sin leads aún" />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Lead #</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Fuente</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Estado</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Score</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Creado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.recentLeads.map((l: any) => (
                      <tr key={l.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 font-medium text-muted-foreground">#{l.id}</td>
                        <td className="px-4 py-3">
                          <span className="text-xs bg-muted/60 rounded-full px-2 py-0.5 capitalize">{l.source}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn("text-xs capitalize", STATUS_COLOR[l.status] ?? "text-muted-foreground")}>{l.status}</span>
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <div className="flex items-center gap-1.5">
                            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden max-w-[60px]">
                              <div
                                className={cn("h-full rounded-full", l.score >= 70 ? "bg-emerald-500" : l.score >= 40 ? "bg-amber-500" : "bg-red-500")}
                                style={{ width: `${l.score}%` }}
                              />
                            </div>
                            <span className="text-xs text-muted-foreground">{l.score}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">{formatDate(l.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Campaigns tab */}
          {tab === "campaigns" && (
            <div className="rounded-xl border border-border overflow-hidden">
              {data.campaigns.length === 0 ? (
                <EmptyState icon={Megaphone} message="Sin campañas aún" />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Campaña</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Tipo</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Estado</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Enviados</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Apertura</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.campaigns.map((c: any) => (
                      <tr key={c.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground">{c.name}</td>
                        <td className="px-4 py-3">
                          <span className="text-xs bg-muted/60 rounded-full px-2 py-0.5 uppercase">{c.type}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn("text-xs capitalize", STATUS_COLOR[c.status] ?? "text-muted-foreground")}>{c.status}</span>
                        </td>
                        <td className="px-4 py-3 text-right text-muted-foreground hidden md:table-cell">{c.sentCount?.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right hidden lg:table-cell">
                          <span className="text-xs font-medium text-emerald-400">{c.openRate}%</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Agents tab */}
          {tab === "agents" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.agents.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState icon={Bot} message="Sin agentes IA aún" />
                </div>
              ) : (
                data.agents.map((a: any) => (
                  <div key={a.id} className="rounded-xl border border-border bg-card p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-cyan-500/20 flex items-center justify-center">
                          <Sparkles className="w-4 h-4 text-cyan-400" />
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-foreground">{a.name}</p>
                          <p className="text-xs text-muted-foreground capitalize">{a.type}</p>
                        </div>
                      </div>
                      <span className={cn(
                        "text-xs px-2 py-0.5 rounded-full border",
                        a.status === "active"
                          ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                          : "text-muted-foreground bg-muted/40 border-border"
                      )}>
                        {a.status === "active" ? "Activo" : "Inactivo"}
                      </span>
                    </div>
                    {a.persona && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{a.persona}</p>
                    )}
                    <div className="flex items-center gap-3 text-xs text-muted-foreground pt-1 border-t border-border">
                      <span>⭐ {Number(a.successRate ?? 0).toFixed(0)}% éxito</span>
                      <span>💬 {a.totalConversations ?? 0} convs.</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {stats.contacts > 10 && (tab === "contacts" || tab === "deals" || tab === "leads") && (
            <p className="text-center text-xs text-muted-foreground py-1">
              Mostrando los 10 registros más recientes de {tab === "contacts" ? stats.contacts : tab === "deals" ? stats.deals : stats.leads} totales.
            </p>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

function EmptyState({ icon: Icon, message }: { icon: React.ElementType; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-2">
      <Icon className="w-8 h-8 text-muted-foreground/40" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
