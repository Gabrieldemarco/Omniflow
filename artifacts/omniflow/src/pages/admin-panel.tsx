import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { AppLayout } from "@/components/layout/app-layout";
import { useToast } from "@/hooks/use-toast";
import {
  Building2, Ticket, CreditCard, Tag, TrendingUp, Users, AlertTriangle,
  CheckCircle2, Clock, XCircle, ArrowRight, Search, ChevronDown, MessageSquare,
  Send, RefreshCw, DollarSign, BarChart3, Crown, Zap, Shield, Lock, KeyRound,
  Eye, EyeOff, Edit2, Save, X, User, ExternalLink, Plus, Trash2, ChevronUp,
  GripVertical, Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function authHeaders(extra?: Record<string, string>) {
  const token = localStorage.getItem("omniflow_token");
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json", ...extra };
}

type Tab = "clientes" | "tickets" | "facturacion" | "precios";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "clientes", label: "Clientes", icon: Building2 },
  { id: "tickets", label: "Tickets de Soporte", icon: Ticket },
  { id: "facturacion", label: "Facturación", icon: CreditCard },
  { id: "precios", label: "Precios de Planes", icon: Tag },
];

const STATUS_COLORS: Record<string, string> = {
  open: "text-blue-400 bg-blue-400/10 border-blue-400/30",
  in_progress: "text-amber-400 bg-amber-400/10 border-amber-400/30",
  resolved: "text-emerald-400 bg-emerald-400/10 border-emerald-400/30",
  closed: "text-muted-foreground bg-muted/50 border-border",
};
const STATUS_LABELS: Record<string, string> = {
  open: "Abierto", in_progress: "En progreso", resolved: "Resuelto", closed: "Cerrado",
};
const PRIORITY_COLORS: Record<string, string> = {
  low: "text-muted-foreground", normal: "text-blue-400", high: "text-amber-400", urgent: "text-red-400",
};
const PRIORITY_LABELS: Record<string, string> = {
  low: "Baja", normal: "Normal", high: "Alta", urgent: "Urgente",
};
const PLAN_ICONS: Record<string, React.ElementType> = {
  free: Zap, starter: TrendingUp, pro: Crown, enterprise: Shield,
};
const PLAN_LABELS: Record<string, string> = {
  free: "Gratis", starter: "Starter", pro: "Pro", enterprise: "Enterprise",
};

function fmtCents(cents: number, currency = "USD") {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency, minimumFractionDigits: 0 }).format(cents / 100);
}

// ─── CLIENTES TAB ────────────────────────────────────────────────────────────
function ClientesTab() {
  const [search, setSearch] = useState("");
  const [resetPwUser, setResetPwUser] = useState<{ id: string; email: string; wsId: number } | null>(null);
  const [newPw, setNewPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery<{ data: any[]; total: number }>({
    queryKey: ["admin-panel-clients"],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/internal-admin/workspaces`, { headers: authHeaders() });
      if (!r.ok) throw new Error("Error al cargar clientes");
      return r.json();
    },
  });

  const resetPwMut = useMutation({
    mutationFn: async ({ userId, password }: { userId: string; password: string }) => {
      const r = await fetch(`${BASE}/api/internal-admin/users/${userId}/reset-password`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ newPassword: password }),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "Contraseña reseteada correctamente" });
      setResetPwUser(null);
      setNewPw("");
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const filtered = (data?.data ?? []).filter(w =>
    !search || w.name?.toLowerCase().includes(search.toLowerCase()) ||
    w.ownerEmail?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por empresa o email..."
            className="w-full pl-9 pr-4 py-2 bg-muted/50 border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <span className="text-sm text-muted-foreground">{filtered.length} clientes</span>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <RefreshCw className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/30 border-b border-border">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Empresa</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Email</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Plan</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Estado</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ws: any, i: number) => {
                const Icon = PLAN_ICONS[ws.plan] ?? Zap;
                return (
                  <tr key={ws.id} className={cn("border-b border-border last:border-0 hover:bg-muted/30 transition-colors", i % 2 === 0 ? "" : "bg-muted/10")}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{ws.name}</div>
                      <div className="text-xs text-muted-foreground">{ws.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{ws.ownerEmail ?? "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Icon className="w-3.5 h-3.5" />
                        <span className="capitalize">{PLAN_LABELS[ws.plan] ?? ws.plan}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("px-2 py-0.5 rounded-full text-xs border", ws.isSuspended ? "text-red-400 bg-red-400/10 border-red-400/30" : "text-emerald-400 bg-emerald-400/10 border-emerald-400/30")}>
                        {ws.isSuspended ? "Suspendido" : "Activo"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link href={`/admin/workspace/${ws.id}`}>
                          <button className="flex items-center gap-1 text-xs text-primary hover:underline">
                            Ver detalle <ExternalLink className="w-3 h-3" />
                          </button>
                        </Link>
                        {ws.ownerEmail && (
                          <button
                            onClick={() => setResetPwUser({ id: ws.userId ?? "", email: ws.ownerEmail, wsId: ws.id })}
                            className="flex items-center gap-1 text-xs text-amber-400 hover:underline"
                          >
                            <KeyRound className="w-3 h-3" /> Contraseña
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Sin resultados</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Reset password modal */}
      {resetPwUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2"><KeyRound className="w-4 h-4 text-amber-400" /> Resetear contraseña</h3>
              <button onClick={() => { setResetPwUser(null); setNewPw(""); }} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-sm text-muted-foreground mb-4">Usuario: <span className="text-foreground font-medium">{resetPwUser.email}</span></p>
            <ResetPasswordByWorkspaceId
              wsId={resetPwUser.wsId}
              onSelect={(userId) => setResetPwUser(prev => prev ? { ...prev, id: userId } : null)}
            />
            {resetPwUser.id && (
              <>
                <div className="relative mt-3">
                  <input
                    type={showPw ? "text" : "password"}
                    value={newPw}
                    onChange={e => setNewPw(e.target.value)}
                    placeholder="Nueva contraseña (mín. 8 caracteres)"
                    className="w-full pr-10 px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex gap-2 mt-4">
                  <button
                    onClick={() => resetPwMut.mutate({ userId: resetPwUser.id, password: newPw })}
                    disabled={newPw.length < 8 || resetPwMut.isPending}
                    className="flex-1 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-medium rounded-lg text-sm flex items-center justify-center gap-2"
                  >
                    {resetPwMut.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    Resetear
                  </button>
                  <button onClick={() => { setResetPwUser(null); setNewPw(""); }} className="px-4 py-2 border border-border rounded-lg text-sm hover:bg-muted/50">Cancelar</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ResetPasswordByWorkspaceId({ wsId, onSelect }: { wsId: number; onSelect: (id: string) => void }) {
  const { data } = useQuery<{ data: any[] }>({
    queryKey: ["admin-ws-users", wsId],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/internal-admin/workspaces/${wsId}/users`, { headers: authHeaders() });
      if (!r.ok) throw new Error();
      return r.json();
    },
    enabled: wsId > 0,
  });
  if (!data?.data?.length) return null;
  return (
    <div className="space-y-1 max-h-36 overflow-y-auto">
      {data.data.map((u: any) => (
        <button
          key={u.id}
          onClick={() => onSelect(u.id)}
          className="w-full text-left px-3 py-2 rounded-lg hover:bg-muted/50 border border-border text-sm flex items-center gap-2 transition-colors"
        >
          <User className="w-3.5 h-3.5 text-muted-foreground" />
          <span>{u.email}</span>
          <Badge variant="outline" className="ml-auto text-[10px]">{u.workspace_role}</Badge>
        </button>
      ))}
    </div>
  );
}

// ─── TICKETS TAB ─────────────────────────────────────────────────────────────
function TicketsTab() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);
  const [reply, setReply] = useState("");
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery<{ data: any[] }>({
    queryKey: ["admin-tickets", statusFilter, search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search) params.set("search", search);
      const r = await fetch(`${BASE}/api/internal-admin/tickets?${params}`, { headers: authHeaders() });
      if (!r.ok) throw new Error();
      return r.json();
    },
  });

  const { data: ticketDetail } = useQuery<{ ticket: any; replies: any[] }>({
    queryKey: ["admin-ticket-detail", selectedTicket],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/internal-admin/tickets/${selectedTicket}`, { headers: authHeaders() });
      if (!r.ok) throw new Error();
      return r.json();
    },
    enabled: !!selectedTicket,
  });

  const updateStatusMut = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const r = await fetch(`${BASE}/api/internal-admin/tickets/${id}`, {
        method: "PATCH", headers: authHeaders(), body: JSON.stringify({ status }),
      });
      if (!r.ok) throw new Error();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-tickets"] });
      qc.invalidateQueries({ queryKey: ["admin-ticket-detail", selectedTicket] });
    },
  });

  const replyMut = useMutation({
    mutationFn: async ({ id, message }: { id: number; message: string }) => {
      const r = await fetch(`${BASE}/api/internal-admin/tickets/${id}/reply`, {
        method: "POST", headers: authHeaders(), body: JSON.stringify({ message }),
      });
      if (!r.ok) throw new Error();
    },
    onSuccess: () => {
      setReply("");
      qc.invalidateQueries({ queryKey: ["admin-ticket-detail", selectedTicket] });
      qc.invalidateQueries({ queryKey: ["admin-tickets"] });
      toast({ title: "Respuesta enviada" });
    },
    onError: () => toast({ title: "Error al enviar respuesta", variant: "destructive" }),
  });

  const tickets = data?.data ?? [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 h-full">
      {/* Ticket list */}
      <div className="lg:col-span-2 space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Buscar..."
              className="w-full pl-9 pr-3 py-2 bg-muted/50 border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <select
            value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm focus:outline-none"
          >
            <option value="all">Todos</option>
            <option value="open">Abiertos</option>
            <option value="in_progress">En progreso</option>
            <option value="resolved">Resueltos</option>
            <option value="closed">Cerrados</option>
          </select>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-8"><RefreshCw className="w-5 h-5 animate-spin text-primary" /></div>
        ) : tickets.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">No hay tickets</div>
        ) : (
          <div className="space-y-2">
            {tickets.map((t: any) => (
              <button
                key={t.id}
                onClick={() => setSelectedTicket(t.id)}
                className={cn("w-full text-left p-3 rounded-xl border transition-all", selectedTicket === t.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/30")}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <span className="font-medium text-sm line-clamp-1">{t.subject}</span>
                  <span className={cn("px-1.5 py-0.5 rounded text-[10px] border flex-shrink-0", STATUS_COLORS[t.status])}>
                    {STATUS_LABELS[t.status]}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{t.user_email}</span>
                  <span>·</span>
                  <span className={PRIORITY_COLORS[t.priority]}>{PRIORITY_LABELS[t.priority]}</span>
                  {Number(t.reply_count) > 0 && (
                    <><span>·</span><MessageSquare className="w-3 h-3" /><span>{t.reply_count}</span></>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-1">{t.workspace_name}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Ticket detail */}
      <div className="lg:col-span-3">
        {!selectedTicket ? (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground border border-dashed border-border rounded-xl">
            <Ticket className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-sm">Seleccioná un ticket para ver el detalle</p>
          </div>
        ) : !ticketDetail ? (
          <div className="flex items-center justify-center h-48"><RefreshCw className="w-5 h-5 animate-spin text-primary" /></div>
        ) : (
          <div className="border border-border rounded-xl overflow-hidden flex flex-col h-full">
            <div className="p-4 border-b border-border bg-muted/20">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{ticketDetail.ticket.subject}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {ticketDetail.ticket.user_email} · {ticketDetail.ticket.workspace_name}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <select
                    value={ticketDetail.ticket.status}
                    onChange={e => updateStatusMut.mutate({ id: selectedTicket, status: e.target.value })}
                    className="px-2 py-1 bg-muted/50 border border-border rounded text-xs focus:outline-none"
                  >
                    <option value="open">Abierto</option>
                    <option value="in_progress">En progreso</option>
                    <option value="resolved">Resuelto</option>
                    <option value="closed">Cerrado</option>
                  </select>
                  <span className={cn("px-2 py-0.5 rounded text-xs border", PRIORITY_COLORS[ticketDetail.ticket.priority])}>
                    {PRIORITY_LABELS[ticketDetail.ticket.priority]}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-72">
              {/* Original message */}
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 text-xs font-bold">U</div>
                <div className="flex-1">
                  <div className="bg-muted/30 rounded-xl rounded-tl-sm p-3 text-sm">{ticketDetail.ticket.message}</div>
                  <div className="text-[10px] text-muted-foreground mt-1">
                    {new Date(ticketDetail.ticket.created_at).toLocaleString("es")}
                  </div>
                </div>
              </div>
              {ticketDetail.replies.map((r: any) => (
                <div key={r.id} className={cn("flex gap-3", r.sender_type === "admin" ? "flex-row-reverse" : "")}>
                  <div className={cn("w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold",
                    r.sender_type === "admin" ? "bg-violet-500/20 text-violet-400" : "bg-primary/20"
                  )}>
                    {r.sender_type === "admin" ? "A" : "U"}
                  </div>
                  <div className={cn("flex-1 max-w-[80%]", r.sender_type === "admin" ? "items-end" : "")}>
                    <div className={cn("rounded-xl p-3 text-sm", r.sender_type === "admin" ? "bg-violet-500/10 rounded-tr-sm" : "bg-muted/30 rounded-tl-sm")}>{r.message}</div>
                    <div className="text-[10px] text-muted-foreground mt-1">
                      {r.sender_name} · {new Date(r.created_at).toLocaleString("es")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-3 border-t border-border">
              <div className="flex gap-2">
                <textarea
                  value={reply} onChange={e => setReply(e.target.value)}
                  placeholder="Escribir respuesta..."
                  rows={2}
                  className="flex-1 px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  onClick={() => replyMut.mutate({ id: selectedTicket, message: reply })}
                  disabled={!reply.trim() || replyMut.isPending}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm disabled:opacity-50 flex items-center gap-1.5"
                >
                  {replyMut.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── FACTURACIÓN TAB ──────────────────────────────────────────────────────────
function FacturacionTab() {
  const { data, isLoading } = useQuery<{
    mrr: number; arr: number; currency: string;
    byPlan: Record<string, number>;
    totalWorkspaces: number; activeSubscriptions: number;
    recentPayments: any[];
  }>({
    queryKey: ["admin-billing-revenue"],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/internal-admin/billing/revenue`, { headers: authHeaders() });
      if (!r.ok) throw new Error();
      return r.json();
    },
  });

  if (isLoading) return <div className="flex items-center justify-center py-16"><RefreshCw className="w-6 h-6 animate-spin text-primary" /></div>;

  const stats = [
    { label: "MRR", value: fmtCents(data?.mrr ?? 0), icon: DollarSign, color: "text-emerald-400" },
    { label: "ARR", value: fmtCents(data?.arr ?? 0), icon: BarChart3, color: "text-blue-400" },
    { label: "Workspaces", value: data?.totalWorkspaces ?? 0, icon: Building2, color: "text-violet-400" },
    { label: "Suscripciones activas", value: data?.activeSubscriptions ?? 0, icon: CheckCircle2, color: "text-amber-400" },
  ];

  const planDist = [
    { plan: "free", label: "Gratis", icon: Zap, count: data?.byPlan.free ?? 0, color: "text-muted-foreground" },
    { plan: "starter", label: "Starter", icon: TrendingUp, count: data?.byPlan.starter ?? 0, color: "text-blue-400" },
    { plan: "pro", label: "Pro", icon: Crown, count: data?.byPlan.pro ?? 0, color: "text-violet-400" },
    { plan: "enterprise", label: "Enterprise", icon: Shield, count: data?.byPlan.enterprise ?? 0, color: "text-amber-400" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(s => (
          <div key={s.label} className="bg-muted/30 border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <s.icon className={cn("w-4 h-4", s.color)} />
              <span className="text-xs text-muted-foreground">{s.label}</span>
            </div>
            <div className="text-2xl font-bold">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-muted/30 border border-border rounded-xl p-4">
          <h3 className="font-semibold mb-3">Distribución por plan</h3>
          <div className="space-y-3">
            {planDist.map(p => {
              const total = data?.totalWorkspaces ?? 1;
              const pct = total > 0 ? Math.round((p.count / total) * 100) : 0;
              return (
                <div key={p.plan}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2 text-sm">
                      <p.icon className={cn("w-3.5 h-3.5", p.color)} />
                      <span>{p.label}</span>
                    </div>
                    <span className="text-sm font-medium">{p.count} <span className="text-muted-foreground text-xs">({pct}%)</span></span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-muted/30 border border-border rounded-xl p-4">
          <h3 className="font-semibold mb-3">Suscripciones activas</h3>
          {!data?.recentPayments?.length ? (
            <p className="text-sm text-muted-foreground">No hay suscripciones activas</p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {data.recentPayments.map((p: any, i: number) => {
                const Icon = PLAN_ICONS[p.plan] ?? Zap;
                return (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div>
                      <div className="text-sm font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">{p.owner_email}</div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1 text-sm font-medium text-emerald-400">
                        <Icon className="w-3.5 h-3.5" />
                        <span>{PLAN_LABELS[p.plan] ?? p.plan}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">{fmtCents(p.monthly_price_cents ?? 0)}/mes</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── PRECIOS TAB ─────────────────────────────────────────────────────────────
const COLOR_OPTIONS = [
  { value: "slate",  label: "Gris",     accent: "text-slate-400",   bg: "bg-slate-500/15 border-slate-500/30" },
  { value: "blue",   label: "Azul",     accent: "text-blue-400",    bg: "bg-blue-500/15 border-blue-500/30" },
  { value: "violet", label: "Violeta",  accent: "text-violet-400",  bg: "bg-violet-500/15 border-violet-500/30" },
  { value: "orange", label: "Naranja",  accent: "text-orange-400",  bg: "bg-orange-500/15 border-orange-500/30" },
  { value: "green",  label: "Verde",    accent: "text-emerald-400", bg: "bg-emerald-500/15 border-emerald-500/30" },
  { value: "red",    label: "Rojo",     accent: "text-red-400",     bg: "bg-red-500/15 border-red-500/30" },
  { value: "amber",  label: "Amarillo", accent: "text-amber-400",   bg: "bg-amber-500/15 border-amber-500/30" },
];
function colorAccent(c: string) { return COLOR_OPTIONS.find(o => o.value === c)?.accent ?? "text-muted-foreground"; }
function colorBg(c: string) { return COLOR_OPTIONS.find(o => o.value === c)?.bg ?? "bg-muted/20 border-border"; }

type PlanForm = {
  plan: string; label: string; description: string;
  monthly: string; annual: string; currency: string;
  color: string; position: string; features: string[];
};
const emptyForm = (): PlanForm => ({ plan: "", label: "", description: "", monthly: "0", annual: "0", currency: "USD", color: "slate", position: "99", features: [] });

function PlanModal({ title, form, setForm, onSave, onClose, saving, isEdit }: {
  title: string; form: PlanForm; setForm: (f: PlanForm) => void;
  onSave: () => void; onClose: () => void; saving: boolean; isEdit: boolean;
}) {
  const [newFeature, setNewFeature] = useState("");
  function addFeature() {
    const t = newFeature.trim();
    if (t && !form.features.includes(t)) setForm({ ...form, features: [...form.features, t] });
    setNewFeature("");
  }
  function removeFeature(i: number) { setForm({ ...form, features: form.features.filter((_, idx) => idx !== i) }); }
  function moveFeature(i: number, dir: -1 | 1) {
    const arr = [...form.features];
    const j = i + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    setForm({ ...form, features: arr });
  }
  const inputCls = "w-full px-3 py-2 bg-muted/40 border border-border rounded-lg text-sm focus:outline-none focus:border-primary transition-colors";
  const labelCls = "text-xs text-muted-foreground mb-1 block font-medium";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-background border border-border rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Slug del plan *</label>
              <input className={inputCls} placeholder="ej: enterprise_plus" value={form.plan}
                onChange={e => setForm({ ...form, plan: e.target.value.toLowerCase().replace(/\s+/g, "_") })}
                disabled={isEdit} />
              {!isEdit && <p className="text-[11px] text-muted-foreground mt-1">Solo minúsculas y guiones bajos</p>}
            </div>
            <div>
              <label className={labelCls}>Nombre visible *</label>
              <input className={inputCls} placeholder="ej: Enterprise Plus" value={form.label}
                onChange={e => setForm({ ...form, label: e.target.value })} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Descripción corta</label>
            <input className={inputCls} placeholder="ej: Para grandes equipos" value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Precio mensual (USD)</label>
              <input type="number" min="0" step="0.01" className={inputCls} value={form.monthly}
                onChange={e => setForm({ ...form, monthly: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Precio anual (USD)</label>
              <input type="number" min="0" step="0.01" className={inputCls} value={form.annual}
                onChange={e => setForm({ ...form, annual: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Posición (orden)</label>
              <input type="number" min="0" className={inputCls} value={form.position}
                onChange={e => setForm({ ...form, position: e.target.value })} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Color del plan</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {COLOR_OPTIONS.map(c => (
                <button key={c.value} type="button" onClick={() => setForm({ ...form, color: c.value })}
                  className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all", c.bg,
                    form.color === c.value ? "ring-2 ring-primary" : "opacity-60 hover:opacity-100")}>
                  <span className={cn("w-2.5 h-2.5 rounded-full", c.accent)} style={{ background: "currentColor" }} />
                  <span className={c.accent}>{c.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls}>Características del plan</label>
            <div className="space-y-1.5 mb-3 max-h-40 overflow-y-auto pr-1">
              {form.features.map((f, i) => (
                <div key={i} className="flex items-center gap-2 bg-muted/30 rounded-lg px-3 py-2">
                  <GripVertical className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm flex-1">{f}</span>
                  <button type="button" onClick={() => moveFeature(i, -1)} disabled={i === 0} className="text-muted-foreground hover:text-foreground disabled:opacity-30"><ChevronUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => moveFeature(i, 1)} disabled={i === form.features.length - 1} className="text-muted-foreground hover:text-foreground disabled:opacity-30"><ChevronDown className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => removeFeature(i)} className="text-destructive hover:text-red-400"><X className="w-3.5 h-3.5" /></button>
                </div>
              ))}
              {form.features.length === 0 && <p className="text-xs text-muted-foreground py-2">Sin características. Agrega una abajo.</p>}
            </div>
            <div className="flex gap-2">
              <input className={cn(inputCls, "flex-1")} placeholder="ej: 10.000 contactos"
                value={newFeature} onChange={e => setNewFeature(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addFeature(); } }} />
              <button type="button" onClick={addFeature}
                className="flex items-center gap-1.5 px-4 py-2 bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary rounded-lg text-sm font-medium transition-colors">
                <Plus className="w-4 h-4" /> Agregar
              </button>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border">
          <button onClick={onClose} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">Cancelar</button>
          <button onClick={onSave} disabled={saving || !form.plan || !form.label}
            className="flex items-center gap-2 px-5 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium disabled:opacity-60 transition-colors">
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? "Guardando..." : "Guardar plan"}
          </button>
        </div>
      </div>
    </div>
  );
}

function PreciosTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [modal, setModal] = useState<"create" | "edit" | null>(null);
  const [editPlan, setEditPlan] = useState<string | null>(null);
  const [form, setForm] = useState<PlanForm>(emptyForm());
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{ data: any[] }>({
    queryKey: ["admin-pricing"],
    retry: 1, refetchOnMount: "always", staleTime: 0,
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/internal-admin/pricing`, { headers: authHeaders() });
      if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error(`${r.status}: ${b.error ?? "Error"}`); }
      return r.json();
    },
  });

  const saveMut = useMutation({
    mutationFn: async (f: PlanForm) => {
      const body = {
        label: f.label, description: f.description, features: f.features,
        monthlyPriceCents: Math.round(parseFloat(f.monthly || "0") * 100),
        annualPriceCents: Math.round(parseFloat(f.annual || "0") * 100),
        color: f.color, position: parseInt(f.position || "99"), currency: f.currency,
      };
      if (modal === "create") {
        const r = await fetch(`${BASE}/api/internal-admin/plans`, { method: "POST", headers: authHeaders(), body: JSON.stringify({ plan: f.plan, ...body }) });
        if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error(b.error ?? "Error al crear"); }
      } else {
        const r = await fetch(`${BASE}/api/internal-admin/pricing/${editPlan}`, { method: "PATCH", headers: authHeaders(), body: JSON.stringify(body) });
        if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error(b.error ?? "Error al guardar"); }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-pricing"] });
      toast({ title: modal === "create" ? "Plan creado exitosamente" : "Plan actualizado exitosamente" });
      setModal(null);
    },
    onError: (e: any) => toast({ title: e.message || "Error al guardar", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: async (plan: string) => {
      const r = await fetch(`${BASE}/api/internal-admin/plans/${plan}`, { method: "DELETE", headers: authHeaders() });
      if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error(b.error ?? "Error al eliminar"); }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-pricing"] }); toast({ title: "Plan eliminado" }); setDeleteConfirm(null); },
    onError: (e: any) => toast({ title: e.message || "Error al eliminar", variant: "destructive" }),
  });

  function openCreate() { setForm(emptyForm()); setModal("create"); }
  function openEdit(p: any) {
    setForm({
      plan: p.plan, label: p.label || p.plan, description: p.description || "",
      monthly: String((p.monthly_price_cents || 0) / 100), annual: String((p.annual_price_cents || 0) / 100),
      currency: p.currency || "USD", color: p.color || "slate", position: String(p.position ?? 0),
      features: Array.isArray(p.features) ? p.features : [],
    });
    setEditPlan(p.plan);
    setModal("edit");
  }

  const plans = data?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Gestiona los planes, precios y características que se muestran a los clientes.</p>
        <button onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors">
          <Plus className="w-4 h-4" /> Nuevo plan
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><RefreshCw className="w-6 h-6 animate-spin text-primary" /></div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
          <AlertTriangle className="w-8 h-8 text-destructive" />
          <p className="text-sm text-muted-foreground">No se pudieron cargar los planes.</p>
          <button onClick={() => refetch()} className="text-xs text-primary underline flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" /> Reintentar</button>
        </div>
      ) : plans.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
          <Package className="w-10 h-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No hay planes configurados.</p>
          <button onClick={openCreate} className="text-xs text-primary underline flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Crear primer plan</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {plans.map((p: any) => {
            const features: string[] = Array.isArray(p.features) ? p.features : [];
            return (
              <div key={p.plan} className={cn("rounded-2xl border p-5 space-y-4", colorBg(p.color || "slate"))}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={cn("font-bold text-lg", colorAccent(p.color || "slate"))}>{p.label || p.plan}</span>
                      <Badge variant="outline" className="text-[10px] font-mono">{p.plan}</Badge>
                      {p.is_active === 0 && <Badge variant="outline" className="text-[10px] text-muted-foreground">Inactivo</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{p.description || "Sin descripción"}</p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button onClick={() => openEdit(p)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-muted/50 hover:bg-muted border border-border rounded-lg text-xs font-medium transition-colors">
                      <Edit2 className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button onClick={() => setDeleteConfirm(p.plan)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-lg text-xs font-medium transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-background/40 rounded-xl p-3 text-center">
                    <div className={cn("text-2xl font-black", colorAccent(p.color || "slate"))}>
                      {p.monthly_price_cents === 0 ? "Gratis" : `$${(p.monthly_price_cents / 100).toFixed(0)}`}
                    </div>
                    <div className="text-xs text-muted-foreground">mensual</div>
                  </div>
                  <div className="bg-background/40 rounded-xl p-3 text-center">
                    <div className={cn("text-2xl font-black", colorAccent(p.color || "slate"))}>
                      {p.annual_price_cents === 0 ? "Gratis" : `$${(p.annual_price_cents / 100).toFixed(0)}`}
                    </div>
                    <div className="text-xs text-muted-foreground">anual</div>
                  </div>
                </div>
                {features.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">{features.length} característica{features.length !== 1 ? "s" : ""}</p>
                    <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                      {features.map((f, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs text-foreground/75">
                          <div className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", colorAccent(p.color || "slate"))} style={{ background: "currentColor" }} />
                          {f}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <PlanModal title={modal === "create" ? "Crear nuevo plan" : `Editar plan: ${form.label || form.plan}`}
          form={form} setForm={setForm} onSave={() => saveMut.mutate(form)}
          onClose={() => setModal(null)} saving={saveMut.isPending} isEdit={modal === "edit"} />
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-background border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-red-500/15"><Trash2 className="w-5 h-5 text-red-400" /></div>
              <div>
                <h3 className="font-semibold">¿Eliminar plan?</h3>
                <p className="text-xs text-muted-foreground">Esta acción no se puede deshacer.</p>
              </div>
            </div>
            <div className="bg-muted/40 rounded-lg px-4 py-2.5">
              <p className="text-sm font-mono text-muted-foreground">{deleteConfirm}</p>
            </div>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground">Cancelar</button>
              <button onClick={() => deleteMut.mutate(deleteConfirm)} disabled={deleteMut.isPending}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium disabled:opacity-60 transition-colors">
                {deleteMut.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function AdminPanel() {
  const [activeTab, setActiveTab] = useState<Tab>("clientes");

  return (
    <AppLayout>
      <div className="flex flex-col h-full overflow-hidden">
        <div className="px-6 pt-6 pb-0 flex-shrink-0">
          <h1 className="text-2xl font-bold mb-1">Panel Super Admin</h1>
          <p className="text-sm text-muted-foreground mb-5">Gestión global de la plataforma OmniFlow AI</p>

          <div className="flex gap-1 border-b border-border">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
                  activeTab === tab.id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === "clientes" && <ClientesTab />}
          {activeTab === "tickets" && <TicketsTab />}
          {activeTab === "facturacion" && <FacturacionTab />}
          {activeTab === "precios" && <PreciosTab />}
        </div>
      </div>
    </AppLayout>
  );
}
