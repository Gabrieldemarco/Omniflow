import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { useAuth } from "@/contexts/auth-context";
import {
  Shield, ShieldCheck, Trash2, Search, Users, Crown, UserCheck,
  X, AlertTriangle, UserPlus, Pencil, CheckCircle2, XCircle, Clock, UserCog,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

type MemberRole = "admin" | "manager" | "agent" | "readonly";
type MemberStatus = "active" | "inactive" | "away";

interface TeamMember {
  id: number;
  name: string;
  email: string;
  role: MemberRole;
  avatar_url: string | null;
  status: MemberStatus;
  created_at: string;
}

interface FormData {
  name: string;
  email: string;
  role: MemberRole;
  status: MemberStatus;
  avatarUrl: string;
}

const EMPTY_FORM: FormData = { name: "", email: "", role: "agent", status: "active", avatarUrl: "" };

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = localStorage.getItem("omniflow_token");
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}

async function fetchMembers(): Promise<{ data: TeamMember[]; total: number }> {
  const r = await fetch(`${BASE}/api/team-members`, { headers: authHeaders() });
  if (!r.ok) throw new Error("Error al cargar asesores");
  return r.json();
}

async function createMember(data: FormData) {
  const r = await fetch(`${BASE}/api/team-members`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ ...data, avatarUrl: data.avatarUrl || null }),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

async function updateMember(id: number, data: Partial<FormData>) {
  const r = await fetch(`${BASE}/api/team-members/${id}`, {
    method: "PATCH",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ ...data, avatarUrl: data.avatarUrl || null }),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

async function deleteMember(id: number) {
  const r = await fetch(`${BASE}/api/team-members/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

const ROLE_LABELS: Record<MemberRole, string> = {
  admin: "Administrador", manager: "Gerente", agent: "Asesor", readonly: "Solo lectura",
};
const ROLE_COLORS: Record<MemberRole, string> = {
  admin: "bg-yellow-500/10 text-yellow-500 border-yellow-500/30",
  manager: "bg-blue-500/10 text-blue-500 border-blue-500/30",
  agent: "bg-primary/10 text-primary border-primary/30",
  readonly: "bg-muted text-muted-foreground border-border",
};
const STATUS_CONFIG: Record<MemberStatus, { label: string; icon: React.ElementType; color: string }> = {
  active: { label: "Activo", icon: CheckCircle2, color: "text-emerald-500" },
  inactive: { label: "Inactivo", icon: XCircle, color: "text-red-500" },
  away: { label: "Ausente", icon: Clock, color: "text-amber-500" },
};

function getInitials(name: string) {
  return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
}

function parseError(msg: string) {
  if (msg.includes("already exists") || msg.includes("Email already")) return "El email ya está registrado";
  return msg;
}

export default function AdminUsers() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<TeamMember | null>(null);
  const [modal, setModal] = useState<{ mode: "create" | "edit"; member?: TeamMember } | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);

  const { data, isLoading } = useQuery({ queryKey: ["team-members"], queryFn: fetchMembers });

  const createMut = useMutation({
    mutationFn: createMember,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["team-members"] }); toast({ title: "Asesor agregado correctamente" }); setModal(null); },
    onError: (e: any) => toast({ title: "Error", description: parseError(e.message), variant: "destructive" }),
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<FormData> }) => updateMember(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["team-members"] }); toast({ title: "Cambios guardados" }); setModal(null); },
    onError: (e: any) => toast({ title: "Error", description: parseError(e.message), variant: "destructive" }),
  });
  const deleteMut = useMutation({
    mutationFn: (id: number) => deleteMember(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["team-members"] }); toast({ title: "Asesor eliminado" }); setDeleteConfirm(null); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  function openCreate() { setForm(EMPTY_FORM); setModal({ mode: "create" }); }
  function openEdit(m: TeamMember) {
    setForm({ name: m.name, email: m.email, role: m.role, status: m.status, avatarUrl: m.avatar_url ?? "" });
    setModal({ mode: "edit", member: m });
  }
  function handleSubmit() {
    if (!form.name.trim() || !form.email.trim()) {
      toast({ title: "Nombre y email son obligatorios", variant: "destructive" }); return;
    }
    if (modal?.mode === "create") createMut.mutate(form);
    else if (modal?.mode === "edit" && modal.member) updateMut.mutate({ id: modal.member.id, data: form });
  }

  const members = data?.data ?? [];
  const filtered = members.filter(m => {
    const q = search.toLowerCase();
    return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
  });

  const totalActive = members.filter(m => m.status === "active").length;
  const totalAdmins = members.filter(m => m.role === "admin").length;

  return (
    <AppLayout>
      <div className="p-6 space-y-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-display flex items-center gap-2">
              <UserCog className="w-6 h-6 text-primary" />
              Equipo de Asesores
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Gestiona los asesores y miembros del equipo de ventas
            </p>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
          >
            <UserPlus className="w-4 h-4" />
            Agregar Asesor
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Total asesores", value: members.length, icon: <Users className="w-5 h-5 text-primary" />, bg: "bg-primary/5 border-primary/20" },
            { label: "Activos ahora", value: totalActive, icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" />, bg: "bg-emerald-500/5 border-emerald-500/20" },
            { label: "Administradores", value: totalAdmins, icon: <Crown className="w-5 h-5 text-amber-500" />, bg: "bg-amber-500/5 border-amber-500/20" },
          ].map(({ label, value, icon, bg }) => (
            <div key={label} className={cn("rounded-xl border p-4 flex items-center gap-3", bg)}>
              <div className="w-10 h-10 rounded-lg bg-card border border-border flex items-center justify-center shadow-sm">{icon}</div>
              <div>
                <p className="text-2xl font-bold font-display">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar por nombre o email..."
                className="w-full pl-9 pr-4 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
              />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {isLoading ? (
            <div className="p-12 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 flex flex-col items-center gap-3 text-center">
              <Users className="w-10 h-10 text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">
                {search ? "No se encontraron asesores" : "No hay asesores. ¡Agrega el primero!"}
              </p>
              {!search && (
                <button onClick={openCreate} className="text-primary text-sm hover:underline">+ Agregar asesor</button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50 bg-accent/20">
                    <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Asesor</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Email</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Rol</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Estado</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Desde</th>
                    <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(m => {
                    const StatusIcon = STATUS_CONFIG[m.status].icon;
                    return (
                      <tr key={m.id} className="border-b border-border/30 last:border-0 hover:bg-accent/20 transition-colors">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full flex-shrink-0 overflow-hidden bg-gradient-to-br from-purple-500 to-primary flex items-center justify-center text-xs font-bold text-white">
                              {m.avatar_url
                                ? <img src={m.avatar_url} alt={m.name} className="w-full h-full object-cover" />
                                : getInitials(m.name)
                              }
                            </div>
                            <span className="text-sm font-medium">{m.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{m.email}</td>
                        <td className="px-4 py-3">
                          <span className={cn("text-xs px-2.5 py-1 rounded-full border font-medium", ROLE_COLORS[m.role])}>
                            {ROLE_LABELS[m.role]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <StatusIcon className={cn("w-3.5 h-3.5", STATUS_CONFIG[m.status].color)} />
                            <span className="text-xs text-muted-foreground">{STATUS_CONFIG[m.status].label}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">
                          {new Date(m.created_at).toLocaleDateString("es-AR")}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => openEdit(m)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all" title="Editar">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button onClick={() => setDeleteConfirm(m)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all" title="Eliminar">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setModal(null)} />
          <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                {modal.mode === "create" ? <UserPlus className="w-5 h-5 text-primary" /> : <Pencil className="w-5 h-5 text-primary" />}
                {modal.mode === "create" ? "Agregar Asesor" : "Editar Asesor"}
              </h3>
              <button onClick={() => setModal(null)} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground transition-all">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="text-sm font-medium block mb-1.5">Nombre completo <span className="text-destructive">*</span></label>
                <input
                  type="text" value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Ej: María García"
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1.5">Email <span className="text-destructive">*</span></label>
                <input
                  type="email" value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="maria@empresa.com"
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium block mb-1.5">Rol</label>
                  <select
                    value={form.role}
                    onChange={e => setForm(f => ({ ...f, role: e.target.value as MemberRole }))}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                  >
                    <option value="admin">Administrador</option>
                    <option value="manager">Gerente</option>
                    <option value="agent">Asesor</option>
                    <option value="readonly">Solo lectura</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1.5">Estado</label>
                  <select
                    value={form.status}
                    onChange={e => setForm(f => ({ ...f, status: e.target.value as MemberStatus }))}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                  >
                    <option value="active">Activo</option>
                    <option value="away">Ausente</option>
                    <option value="inactive">Inactivo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium block mb-1.5">
                  Foto de perfil <span className="text-muted-foreground text-xs">(URL opcional)</span>
                </label>
                <input
                  type="url" value={form.avatarUrl}
                  onChange={e => setForm(f => ({ ...f, avatarUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                />
                {form.avatarUrl && (
                  <img src={form.avatarUrl} alt="Preview" className="mt-2 w-10 h-10 rounded-full object-cover border border-border"
                    onError={e => (e.currentTarget.style.display = "none")} />
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <button onClick={() => setModal(null)} className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm hover:bg-accent transition-all">
                  Cancelar
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={createMut.isPending || updateMut.isPending}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-all shadow-sm shadow-primary/20 disabled:opacity-60"
                >
                  {createMut.isPending || updateMut.isPending
                    ? "Guardando..."
                    : modal.mode === "create" ? "Agregar Asesor" : "Guardar cambios"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDeleteConfirm(null)} />
          <div className="relative bg-card border border-border rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-3 mb-5">
              <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <h3 className="font-semibold">Eliminar asesor</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  ¿Estás seguro de que querés eliminar a{" "}
                  <span className="font-medium text-foreground">{deleteConfirm.name}</span>?
                  Ya no aparecerá en el pipeline ni en el inbox.
                </p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 rounded-lg border border-border text-sm hover:bg-accent transition-all">
                Cancelar
              </button>
              <button
                onClick={() => deleteMut.mutate(deleteConfirm.id)}
                disabled={deleteMut.isPending}
                className="px-4 py-2 rounded-lg bg-destructive text-white text-sm font-medium hover:bg-destructive/90 disabled:opacity-60"
              >
                {deleteMut.isPending ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
