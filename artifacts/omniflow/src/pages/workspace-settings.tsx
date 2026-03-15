import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Users, Crown, Edit2, Check, X, Loader2, Copy, Shield, User } from "lucide-react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = localStorage.getItem("omniflow_token");
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}
async function apiFetch(method: string, path: string, body?: any) {
  return fetch(`${BASE}${path}`, {
    method,
    headers: authHeaders(body ? { "Content-Type": "application/json" } : {}),
    body: body ? JSON.stringify(body) : undefined,
  });
}

const PLAN_COLORS: Record<string, string> = {
  free: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  starter: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  pro: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  enterprise: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
};

const PLAN_LABELS: Record<string, string> = {
  free: "Free",
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise",
};

export default function WorkspaceSettings() {
  const qc = useQueryClient();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [copied, setCopied] = useState(false);

  const { data: workspace, isLoading } = useQuery({
    queryKey: ["/api/billing/workspace"],
    queryFn: async () => {
      const r = await apiFetch("GET", "/api/billing/workspace");
      if (!r.ok) return null;
      return r.json();
    },
  });

  const { data: teamData } = useQuery({
    queryKey: ["/api/team-members"],
    queryFn: async () => {
      const r = await apiFetch("GET", "/api/team-members");
      if (!r.ok) return { data: [] };
      return r.json();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (name: string) => {
      const r = await apiFetch("PUT", "/api/billing/workspace", { name });
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/billing/workspace"] });
      setEditingName(false);
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const plan = workspace?.plan ?? "free";
  const members = teamData?.data ?? teamData ?? [];
  const usedContacts = 0;
  const limitProgress = Math.min((usedContacts / (workspace?.contactsLimit ?? 100)) * 100, 100);

  function copySlug() {
    navigator.clipboard.writeText(workspace?.slug ?? "");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <AppLayout>
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configuración del Workspace</h1>
        <p className="text-muted-foreground mt-1">Administra tu workspace, miembros y límites del plan</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Información del Workspace
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <label className="text-sm font-medium text-muted-foreground">Nombre</label>
              {editingName ? (
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="max-w-xs"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter") updateMutation.mutate(nameInput);
                      if (e.key === "Escape") setEditingName(false);
                    }}
                  />
                  <Button size="sm" variant="ghost" onClick={() => updateMutation.mutate(nameInput)} disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 text-green-500" />}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingName(false)}>
                    <X className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-lg font-semibold">{workspace?.name}</p>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => { setNameInput(workspace?.name ?? ""); setEditingName(true); }}>
                    <Edit2 className="h-3 w-3" />
                  </Button>
                </div>
              )}
            </div>
            <Badge className={PLAN_COLORS[plan]}>
              <Crown className="h-3 w-3 mr-1" />
              {PLAN_LABELS[plan]}
            </Badge>
          </div>

          <div>
            <label className="text-sm font-medium text-muted-foreground">ID del Workspace</label>
            <div className="flex items-center gap-2 mt-1">
              <code className="text-sm bg-muted px-2 py-1 rounded font-mono">{workspace?.slug}</code>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={copySlug}>
                {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
              </Button>
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-muted-foreground">Creado</label>
            <p className="mt-1 text-sm">{workspace?.createdAt ? new Date(workspace.createdAt).toLocaleDateString("es-ES", { year: "numeric", month: "long", day: "numeric" }) : "—"}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Límites del Plan
          </CardTitle>
          <CardDescription>Uso actual vs. límites de tu plan {PLAN_LABELS[plan]}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Contactos", used: "—", limit: workspace?.contactsLimit ?? 100 },
              { label: "Equipo", used: members.length, limit: workspace?.teamMembersLimit ?? 1 },
              { label: "Agentes IA", used: "—", limit: workspace?.aiAgentsLimit ?? 1 },
              { label: "Mensajes/mes", used: "—", limit: workspace?.messagesLimit?.toLocaleString() ?? 500 },
            ].map((item) => (
              <div key={item.label} className="text-center p-3 bg-muted/40 rounded-lg">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">{item.label}</p>
                <p className="text-2xl font-bold mt-1">{item.used}</p>
                <p className="text-xs text-muted-foreground">de {item.limit}</p>
              </div>
            ))}
          </div>

          {plan === "free" && (
            <div className="mt-4 p-3 bg-purple-50 dark:bg-purple-950/30 rounded-lg border border-purple-200 dark:border-purple-800 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-purple-800 dark:text-purple-300">¿Necesitas más capacidad?</p>
                <p className="text-xs text-purple-600 dark:text-purple-400 mt-0.5">Actualiza tu plan para desbloquear más contactos, agentes y automatizaciones.</p>
              </div>
              <a href="/billing">
                <Button size="sm" className="bg-purple-600 hover:bg-purple-700 text-white ml-4">
                  Ver planes
                </Button>
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Miembros del Workspace
          </CardTitle>
          <CardDescription>{members.length} de {workspace?.teamMembersLimit ?? 1} miembros</CardDescription>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No hay miembros adicionales en este workspace.</p>
          ) : (
            <div className="space-y-2">
              {members.slice(0, 10).map((member: any) => (
                <div key={member.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white text-xs font-bold">
                    {(member.name ?? "U")[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{member.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{member.email}</p>
                  </div>
                  <Badge variant="outline" className="text-xs capitalize">{member.role}</Badge>
                </div>
              ))}
            </div>
          )}
          <Separator className="my-4" />
          <p className="text-xs text-muted-foreground text-center">
            Para invitar miembros, ve a <a href="/admin/users" className="text-purple-600 hover:underline">Administración de usuarios</a>
          </p>
        </CardContent>
      </Card>
    </div>
    </AppLayout>
  );
}
