import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { AppLayout } from "@/components/layout/app-layout";
import { useToast } from "@/hooks/use-toast";
import {
  Building2, Users, Bot, CreditCard, Crown, AlertTriangle,
  ChevronDown, Search, X, Trash2, TrendingUp, Mail, Calendar,
  CheckCircle2, XCircle, Clock, Zap, Shield, Eye, PauseCircle, PlayCircle,
  KeyRound, EyeOff,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function authHeaders(extra?: Record<string, string>) {
  const token = localStorage.getItem("omniflow_token");
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}

type Plan = "free" | "starter" | "pro" | "enterprise";

interface ClientWorkspace {
  id: number;
  name: string;
  slug: string;
  plan: Plan;
  planStatus: string;
  contactsLimit: number;
  teamMembersLimit: number;
  aiAgentsLimit: number;
  messagesLimit: number;
  createdAt: string;
  ownerEmail: string | null;
  ownerName: string | null;
  isSuspended: boolean;
  usage: { contacts: number; agents: number; members: number };
}

const PLAN_CONFIG: Record<Plan, { label: string; color: string; icon: React.ElementType; bg: string }> = {
  free:       { label: "Gratis",      color: "text-muted-foreground",  icon: Zap,     bg: "bg-muted/50 border-border" },
  starter:    { label: "Starter",     color: "text-blue-400",          icon: TrendingUp, bg: "bg-blue-500/10 border-blue-500/30" },
  pro:        { label: "Pro",         color: "text-violet-400",        icon: Crown,   bg: "bg-violet-500/10 border-violet-500/30" },
  enterprise: { label: "Enterprise",  color: "text-amber-400",         icon: Shield,  bg: "bg-amber-500/10 border-amber-500/30" },
};

const STATUS_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  active:   { label: "Activo",    icon: CheckCircle2, color: "text-emerald-500" },
  inactive: { label: "Inactivo",  icon: XCircle,      color: "text-red-500" },
  canceled: { label: "Cancelado", icon: XCircle,      color: "text-red-500" },
  trialing: { label: "Trial",     icon: Clock,        color: "text-amber-500" },
  past_due: { label: "Vencido",   icon: AlertTriangle,color: "text-orange-500" },
};

function UsageBar({ used, limit, label }: { used: number; limit: number; label: string }) {
  const pct = limit > 0 ? Math.min((used / limit) * 100, 100) : 0;
  const isHigh = pct >= 80;
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn("font-medium", isHigh ? "text-orange-400" : "text-foreground")}>
          {used.toLocaleString()}/{limit >= 99999 ? "∞" : limit.toLocaleString()}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", isHigh ? "bg-orange-500" : "bg-primary")}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function AdminClients() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState<Plan | "all">("all");
  const [confirmDelete, setConfirmDelete] = useState<ClientWorkspace | null>(null);
  const [changePlan, setChangePlan] = useState<ClientWorkspace | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<Plan>("free");
  const [confirmSuspend, setConfirmSuspend] = useState<ClientWorkspace | null>(null);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [showPw, setShowPw] = useState({ current: false, next: false, confirm: false });

  const { data, isLoading } = useQuery<{ data: ClientWorkspace[]; total: number }>({
    queryKey: ["admin-clients"],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/internal-admin/workspaces`, { headers: authHeaders() });
      if (!r.ok) throw new Error("Error al cargar clientes");
      return r.json();
    },
  });

  const updatePlanMut = useMutation({
    mutationFn: async ({ id, plan }: { id: number; plan: Plan }) => {
      const r = await fetch(`${BASE}/api/internal-admin/workspaces/${id}/plan`, {
        method: "PATCH",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ plan }),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-clients"] });
      toast({ title: "Plan actualizado correctamente" });
      setChangePlan(null);
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const suspendMut = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "suspend" | "activate" }) => {
      const r = await fetch(`${BASE}/api/internal-admin/workspaces/${id}/${action}`, {
        method: "PATCH",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({}),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["admin-clients"] });
      toast({ title: vars.action === "suspend" ? "Workspace suspendido" : "Workspace activado" });
      setConfirmSuspend(null);
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetch(`${BASE}/api/internal-admin/workspaces/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-clients"] });
      toast({ title: "Workspace eliminado" });
      setConfirmDelete(null);
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const changePwMut = useMutation({
    mutationFn: async ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) => {
      const r = await fetch(`${BASE}/api/internal-admin/change-password`, {
        method: "PATCH",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!r.ok) { const d = await r.json(); throw new Error(d.error ?? "Error al cambiar contraseña"); }
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "Contraseña actualizada", description: "Tu nueva contraseña ya está activa." });
      setChangePwOpen(false);
      setPwForm({ current: "", next: "", confirm: "" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const clients = data?.data ?? [];
  const filtered = clients.filter(c => {
    const q = search.toLowerCase();
    const matchSearch = !q || c.name.toLowerCase().includes(q) || (c.ownerEmail ?? "").toLowerCase().includes(q) || c.slug.includes(q);
    const matchPlan = planFilter === "all" || c.plan === planFilter;
    return matchSearch && matchPlan;
  });

  const stats = {
    total: clients.length,
    active: clients.filter(c => c.planStatus === "active" && !c.isSuspended).length,
    paid: clients.filter(c => c.plan !== "free").length,
    suspended: clients.filter(c => c.isSuspended).length,
    totalContacts: clients.reduce((s, c) => s + c.usage.contacts, 0),
  };

  return (
    <AppLayout>
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-display flex items-center gap-2">
              <Building2 className="w-6 h-6 text-primary" />
              Clientes del Servicio
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Gestiona todos los workspaces registrados en OmniFlow AI
            </p>
          </div>
          <button
            onClick={() => setChangePwOpen(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          >
            <KeyRound className="w-4 h-4" />
            Cambiar contraseña
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Total workspaces", value: stats.total, icon: Building2, color: "text-primary", bg: "bg-primary/5 border-primary/20" },
            { label: "Con plan activo", value: stats.active, icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-500/5 border-emerald-500/20" },
            { label: "Suspendidos", value: stats.suspended, icon: PauseCircle, color: "text-red-400", bg: "bg-red-500/5 border-red-500/20" },
            { label: "Total contactos", value: stats.totalContacts.toLocaleString(), icon: Users, color: "text-blue-400", bg: "bg-blue-500/5 border-blue-500/20" },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className={cn("rounded-xl border p-4 flex items-center gap-3", bg)}>
              <div className="w-10 h-10 rounded-lg bg-card border border-border flex items-center justify-center shadow-sm">
                <Icon className={cn("w-5 h-5", color)} />
              </div>
              <div>
                <p className="text-xl font-bold font-display">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por nombre, email o slug..."
              className="w-full pl-9 pr-4 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex gap-2 flex-wrap">
            {(["all", "free", "starter", "pro", "enterprise"] as const).map(p => (
              <button
                key={p}
                onClick={() => setPlanFilter(p)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                  planFilter === p
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-background border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                )}
              >
                {p === "all" ? "Todos" : PLAN_CONFIG[p].label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="bg-card border border-border rounded-xl p-12 flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-12 flex flex-col items-center gap-3 text-center">
            <Building2 className="w-10 h-10 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">
              {search || planFilter !== "all" ? "No se encontraron workspaces" : "No hay workspaces registrados"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map(client => {
              const plan = PLAN_CONFIG[client.plan] ?? PLAN_CONFIG.free;
              const PlanIcon = plan.icon;
              const status = STATUS_CONFIG[client.planStatus] ?? STATUS_CONFIG.active;
              const StatusIcon = status.icon;
              return (
                <div key={client.id} className={cn("bg-card border rounded-xl overflow-hidden transition-all", client.isSuspended ? "border-red-500/40 opacity-80" : "border-border hover:border-primary/30")}>
                  {client.isSuspended && (
                    <div className="bg-red-500/10 border-b border-red-500/20 px-4 py-1.5 flex items-center gap-1.5">
                      <PauseCircle className="w-3.5 h-3.5 text-red-400" />
                      <span className="text-xs text-red-400 font-medium">Workspace suspendido</span>
                    </div>
                  )}
                  <div className="p-4 border-b border-border/50">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-violet-500/20 border border-primary/20 flex items-center justify-center flex-shrink-0">
                          <Building2 className="w-5 h-5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{client.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{client.slug}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className={cn("flex items-center gap-1 text-xs px-2 py-1 rounded-full border font-medium", plan.bg, plan.color)}>
                          <PlanIcon className="w-3 h-3" />
                          {plan.label}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        <span className="truncate max-w-[150px]">{client.ownerEmail ?? "—"}</span>
                      </span>
                      <span className="flex items-center gap-1 ml-auto flex-shrink-0">
                        <StatusIcon className={cn("w-3 h-3", status.color)} />
                        {status.label}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="w-3 h-3" />
                      Registrado el {new Date(client.createdAt).toLocaleDateString("es-AR")}
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <UsageBar used={client.usage.contacts} limit={client.contactsLimit} label="Contactos" />
                    <UsageBar used={client.usage.agents} limit={client.aiAgentsLimit} label="Agentes IA" />
                    <UsageBar used={client.usage.members} limit={client.teamMembersLimit} label="Miembros del equipo" />
                  </div>

                  <div className="px-4 pb-4 flex gap-2">
                    <button
                      onClick={() => navigate(`/admin/workspace/${client.id}`)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 bg-muted/60 text-foreground border border-border rounded-lg text-xs font-medium hover:bg-muted transition-all"
                      title="Ver datos del workspace"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Ver datos
                    </button>
                    <button
                      onClick={() => { setChangePlan(client); setSelectedPlan(client.plan); }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-primary/10 text-primary border border-primary/20 rounded-lg text-xs font-medium hover:bg-primary/20 transition-all"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      Cambiar plan
                    </button>
                    {client.id !== 1 && (
                      <>
                        <button
                          onClick={() => client.isSuspended
                            ? suspendMut.mutate({ id: client.id, action: "activate" })
                            : setConfirmSuspend(client)
                          }
                          disabled={suspendMut.isPending}
                          className={cn(
                            "p-2 rounded-lg border transition-all",
                            client.isSuspended
                              ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                              : "border-border text-muted-foreground hover:text-orange-400 hover:border-orange-400/30 hover:bg-orange-500/5"
                          )}
                          title={client.isSuspended ? "Reactivar workspace" : "Suspender workspace"}
                        >
                          {client.isSuspended ? <PlayCircle className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => setConfirmDelete(client)}
                          className="p-2 rounded-lg border border-border text-muted-foreground hover:text-destructive hover:border-destructive/30 hover:bg-destructive/5 transition-all"
                          title="Eliminar workspace"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {changePlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setChangePlan(null)} />
          <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm mx-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" />
                Cambiar plan
              </h3>
              <button onClick={() => setChangePlan(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground transition-all">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-sm text-muted-foreground mb-4">
                Workspace: <span className="font-medium text-foreground">{changePlan.name}</span>
              </p>
              {(["free", "starter", "pro", "enterprise"] as Plan[]).map(p => {
                const pc = PLAN_CONFIG[p];
                const PlanIcon = pc.icon;
                const limits = {
                  free:       { contacts: "100", members: "1",   agents: "1" },
                  starter:    { contacts: "1.000", members: "5",  agents: "3" },
                  pro:        { contacts: "10.000", members: "25", agents: "10" },
                  enterprise: { contacts: "Ilimitado", members: "Ilimitado", agents: "99" },
                }[p];
                return (
                  <button
                    key={p}
                    onClick={() => setSelectedPlan(p)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
                      selectedPlan === p ? "border-primary bg-primary/5" : "border-border hover:border-primary/30 hover:bg-accent/50"
                    )}
                  >
                    <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", pc.bg)}>
                      <PlanIcon className={cn("w-4 h-4", pc.color)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{pc.label}</p>
                      <p className="text-xs text-muted-foreground">{limits.contacts} contactos · {limits.agents} agentes · {limits.members} miembros</p>
                    </div>
                    {selectedPlan === p && <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />}
                  </button>
                );
              })}
              <div className="flex gap-2 pt-2">
                <button onClick={() => setChangePlan(null)} className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm hover:bg-accent transition-all">
                  Cancelar
                </button>
                <button
                  onClick={() => updatePlanMut.mutate({ id: changePlan.id, plan: selectedPlan })}
                  disabled={updatePlanMut.isPending || selectedPlan === changePlan.plan}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition-all"
                >
                  {updatePlanMut.isPending ? "Guardando..." : "Confirmar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {changePwOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setChangePwOpen(false)} />
          <div className="relative bg-card border border-border rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-3 mb-5">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <KeyRound className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">Cambiar contraseña</h3>
                <p className="text-sm text-muted-foreground mt-0.5">Actualiza la contraseña del super-admin</p>
              </div>
              <button onClick={() => setChangePwOpen(false)} className="ml-auto text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {(["current", "next", "confirm"] as const).map((field) => {
                const labels = { current: "Contraseña actual", next: "Nueva contraseña", confirm: "Confirmar nueva contraseña" };
                const keys = { current: "current", next: "next", confirm: "confirm" } as const;
                return (
                  <div key={field} className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">{labels[field]}</label>
                    <div className="relative">
                      <input
                        type={showPw[field] ? "text" : "password"}
                        value={pwForm[keys[field]]}
                        onChange={e => setPwForm(p => ({ ...p, [keys[field]]: e.target.value }))}
                        placeholder="••••••••"
                        className="w-full px-3 py-2.5 pr-10 bg-muted/40 border border-border rounded-lg text-sm text-foreground placeholder-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw(p => ({ ...p, [field]: !p[field] }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showPw[field] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {pwForm.next && pwForm.confirm && pwForm.next !== pwForm.confirm && (
              <p className="text-xs text-destructive mt-2 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Las contraseñas no coinciden
              </p>
            )}
            {pwForm.next && pwForm.next.length < 8 && (
              <p className="text-xs text-amber-400 mt-2 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Mínimo 8 caracteres
              </p>
            )}

            <div className="flex gap-2 justify-end mt-5">
              <button onClick={() => setChangePwOpen(false)} className="px-4 py-2 rounded-lg border border-border text-sm hover:bg-accent transition-all">
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (pwForm.next !== pwForm.confirm) return;
                  if (pwForm.next.length < 8) return;
                  changePwMut.mutate({ currentPassword: pwForm.current, newPassword: pwForm.next });
                }}
                disabled={changePwMut.isPending || !pwForm.current || !pwForm.next || !pwForm.confirm || pwForm.next !== pwForm.confirm || pwForm.next.length < 8}
                className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-all"
              >
                {changePwMut.isPending ? "Guardando..." : "Actualizar contraseña"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmSuspend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setConfirmSuspend(null)} />
          <div className="relative bg-card border border-border rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-3 mb-5">
              <div className="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center flex-shrink-0">
                <PauseCircle className="w-5 h-5 text-orange-400" />
              </div>
              <div>
                <h3 className="font-semibold">Suspender workspace</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  ¿Suspender <span className="font-medium text-foreground">{confirmSuspend.name}</span>?
                  Los usuarios no podrán acceder hasta que lo reactives.
                </p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirmSuspend(null)} className="px-4 py-2 rounded-lg border border-border text-sm hover:bg-accent transition-all">
                Cancelar
              </button>
              <button
                onClick={() => suspendMut.mutate({ id: confirmSuspend.id, action: "suspend" })}
                disabled={suspendMut.isPending}
                className="px-4 py-2 rounded-lg bg-orange-500 text-white text-sm font-medium hover:bg-orange-400 disabled:opacity-60 transition-all"
              >
                {suspendMut.isPending ? "Suspendiendo..." : "Sí, suspender"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setConfirmDelete(null)} />
          <div className="relative bg-card border border-border rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-3 mb-5">
              <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <h3 className="font-semibold">Eliminar workspace</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  ¿Seguro que querés eliminar <span className="font-medium text-foreground">{confirmDelete.name}</span>?
                  Esta acción no se puede deshacer.
                </p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirmDelete(null)} className="px-4 py-2 rounded-lg border border-border text-sm hover:bg-accent transition-all">
                Cancelar
              </button>
              <button
                onClick={() => deleteMut.mutate(confirmDelete.id)}
                disabled={deleteMut.isPending}
                className="px-4 py-2 rounded-lg bg-destructive text-white text-sm font-medium hover:bg-destructive/90 disabled:opacity-60"
              >
                {deleteMut.isPending ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
