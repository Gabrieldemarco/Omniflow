import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useListAiAgents, getListAiAgentsQueryKey } from "@workspace/api-client-react";
import { useCreateAiAgent, useUpdateAiAgent } from "@/hooks/use-omniflow";
import { useForm, Controller } from "react-hook-form";
import { useToast } from "@/hooks/use-toast";
import {
  Bot, Plus, MessageCircle, Mail, Globe, Activity,
  CheckCircle, XCircle, Clock, X, Pencil, Trash2, AlertTriangle,
  TrendingUp, BarChart3, RefreshCw, Loader2, Users, AlertCircle,
  Timer, ShieldCheck
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const ALL_CAPABILITIES = [
  { key: "answer_leads",       label: "Answer Leads" },
  { key: "qualify_prospects",  label: "Qualify Prospects" },
  { key: "schedule_meetings",  label: "Schedule Meetings" },
  { key: "recommend_products", label: "Recommend Products" },
  { key: "detect_intent",      label: "Detect Intent" },
  { key: "escalate",           label: "Escalate to Human" },
];

const ALL_CHANNELS = [
  { key: "whatsapp",  label: "WhatsApp",  icon: MessageCircle },
  { key: "email",     label: "Email",     icon: Mail },
  { key: "webchat",   label: "Webchat",   icon: Globe },
  { key: "telegram",  label: "Telegram",  icon: MessageCircle },
  { key: "instagram", label: "Instagram", icon: Activity },
];

const STATUS_STYLES: Record<string, { color: string; icon: any; label: string }> = {
  active:   { color: "text-green-400 bg-green-500/10 border-green-500/20",   icon: CheckCircle, label: "Activo" },
  inactive: { color: "text-gray-400 bg-gray-500/10 border-gray-500/20",     icon: XCircle,     label: "Inactivo" },
  training: { color: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20", icon: Clock,      label: "Entrenando" },
};

type AgentFormData = {
  name: string;
  description: string;
  persona: string;
  capabilities: string[];
  channels: string[];
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red-400 mt-1">{message}</p>;
}

function CheckGroup({
  items, value, onChange, cols = 2
}: {
  items: { key: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  cols?: number;
}) {
  const toggle = (key: string) => {
    onChange(value.includes(key) ? value.filter(k => k !== key) : [...value, key]);
  };
  return (
    <div className={cn("grid gap-2", cols === 2 ? "grid-cols-2" : "grid-cols-1")}>
      {items.map(item => {
        const checked = value.includes(item.key);
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => toggle(item.key)}
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg border text-sm cursor-pointer transition-all select-none text-left w-full",
              checked
                ? "bg-primary/10 border-primary/40 text-primary"
                : "border-border/50 text-muted-foreground hover:border-primary/30 hover:text-foreground hover:bg-muted/30"
            )}
          >
            <div className={cn(
              "w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all",
              checked ? "bg-primary border-primary" : "border-muted-foreground/40"
            )}>
              {checked && (
                <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 10 10">
                  <path d="M1.5 5l2.5 2.5 4.5-4.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </div>
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function AgentFormFields({
  form, isEdit = false
}: {
  form: any;
  isEdit?: boolean;
}) {
  const errors = form.formState.errors;
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Nombre del agente <span className="text-red-400">*</span></Label>
        <Input
          {...form.register("name", {
            required: "El nombre es obligatorio",
            minLength: { value: 3, message: "Mínimo 3 caracteres" },
            maxLength: { value: 80, message: "Máximo 80 caracteres" },
          })}
          placeholder="Aria – Sales Assistant"
          className={cn(errors.name && "border-red-500 focus-visible:ring-red-500")}
        />
        <FieldError message={errors.name?.message} />
      </div>

      <div className="space-y-1.5">
        <Label>Descripción</Label>
        <Input
          {...form.register("description", {
            maxLength: { value: 200, message: "Máximo 200 caracteres" },
          })}
          placeholder="Agente de ventas dedicado a calificar leads..."
          className={cn(errors.description && "border-red-500 focus-visible:ring-red-500")}
        />
        <FieldError message={errors.description?.message} />
      </div>

      <div className="space-y-1.5">
        <Label>Persona / Prompt del sistema <span className="text-red-400">*</span></Label>
        <Textarea
          {...form.register("persona", {
            required: "La persona es obligatoria",
            minLength: { value: 20, message: "Mínimo 20 caracteres — describe bien al agente" },
            maxLength: { value: 2000, message: "Máximo 2000 caracteres" },
          })}
          placeholder="Soy Aria, tu asistente de ventas dedicada en OmniFlow AI. Estoy aquí para ayudarte a encontrar la solución perfecta para tu negocio..."
          rows={4}
          className={cn(errors.persona && "border-red-500 focus-visible:ring-red-500")}
        />
        <FieldError message={errors.persona?.message} />
      </div>

      <div className="space-y-2">
        <Label>Capacidades <span className="text-red-400">*</span></Label>
        <Controller
          name="capabilities"
          control={form.control}
          rules={{ validate: (v) => v?.length > 0 || "Seleccioná al menos una capacidad" }}
          render={({ field }) => (
            <CheckGroup items={ALL_CAPABILITIES} value={field.value ?? []} onChange={field.onChange} />
          )}
        />
        <FieldError message={errors.capabilities?.message} />
      </div>

      <div className="space-y-2">
        <Label>Canales <span className="text-xs text-muted-foreground font-normal">(opcional)</span></Label>
        <Controller
          name="channels"
          control={form.control}
          render={({ field }) => (
            <CheckGroup items={ALL_CHANNELS} value={field.value ?? []} onChange={field.onChange} />
          )}
        />
        <FieldError message={errors.channels?.message} />
      </div>
    </div>
  );
}

export default function AiAgents() {
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [editMode, setEditMode] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [refreshingId, setRefreshingId] = useState<number | null>(null);
  const [realMetrics, setRealMetrics] = useState<Record<number, any>>({});
  const [refreshingAll, setRefreshingAll] = useState(false);
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useListAiAgents();
  const createMutation = useCreateAiAgent();
  const updateMutation = useUpdateAiAgent();

  const refreshMetrics = useCallback(async (agentId: number) => {
    setRefreshingId(agentId);
    try {
      const res = await fetch(`${BASE}/api/ai-agents/${agentId}/refresh-metrics`, { method: "POST" });
      const data = await res.json();
      if (data.ok && data.metrics) {
        setRealMetrics(prev => ({ ...prev, [agentId]: data.metrics }));
        if (selected?.id === agentId && data.agent) setSelected(data.agent);
        await qc.invalidateQueries({ queryKey: getListAiAgentsQueryKey() });
        toast({ title: "Métricas actualizadas", description: `${data.metrics.realHandled} conversaciones analizadas` });
      }
    } catch { toast({ title: "Error al recalcular", variant: "destructive" }); }
    finally { setRefreshingId(null); }
  }, [selected, qc, toast]);

  const refreshAllMetrics = useCallback(async () => {
    setRefreshingAll(true);
    try {
      const res = await fetch(`${BASE}/api/ai-agents/0/refresh-metrics`, { method: "POST" });
      const data = await res.json();
      if (data.ok) {
        await qc.invalidateQueries({ queryKey: getListAiAgentsQueryKey() });
        toast({ title: "Todas las métricas recalculadas" });
      }
    } catch { toast({ title: "Error", variant: "destructive" }); }
    finally { setRefreshingAll(false); }
  }, [qc, toast]);

  const createForm = useForm<AgentFormData>({
    defaultValues: { capabilities: [], channels: [] }
  });
  const editForm = useForm<AgentFormData>();

  async function handleDelete() {
    if (!selected) return;
    try {
      await fetch(`${BASE}/api/ai-agents/${selected.id}`, { method: "DELETE" });
      qc.invalidateQueries({ queryKey: getListAiAgentsQueryKey() });
      toast({ title: "Agente eliminado" });
      setSelected(null);
      setDeleteConfirm(false);
    } catch {
      toast({ title: "Error al eliminar", variant: "destructive" });
    }
  }

  async function handleStatusCycle(agent: any) {
    const order = ["active", "inactive", "training"];
    const next = order[(order.indexOf(agent.status) + 1) % order.length];
    updateMutation.mutate(
      { id: agent.id, data: { status: next as any } },
      { onSuccess: () => toast({ title: `Agente marcado como ${STATUS_STYLES[next].label}` }) }
    );
  }

  function openAgent(agent: any) {
    setSelected(agent);
    setEditMode(false);
    setDeleteConfirm(false);
    editForm.reset({
      name: agent.name,
      description: agent.description ?? "",
      persona: agent.persona,
      capabilities: agent.capabilities ?? [],
      channels: agent.channels ?? [],
    });
  }

  const onCreateSubmit = (values: AgentFormData) => {
    createMutation.mutate(
      {
        data: {
          name: values.name,
          description: values.description || undefined,
          persona: values.persona,
          capabilities: values.capabilities,
          channels: values.channels,
        }
      },
      {
        onSuccess: () => {
          setCreateOpen(false);
          createForm.reset({ capabilities: [], channels: [] });
        }
      }
    );
  };

  const onEditSubmit = (values: AgentFormData) => {
    if (!selected) return;
    updateMutation.mutate(
      {
        id: selected.id,
        data: {
          name: values.name,
          description: values.description || undefined,
          persona: values.persona,
          capabilities: values.capabilities,
          channels: values.channels,
        }
      },
      {
        onSuccess: () => {
          setEditMode(false);
          setSelected(null);
        }
      }
    );
  };

  const agents = data?.data ?? [];

  return (
    <AppLayout>
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Agentes IA</h1>
            <p className="text-sm text-muted-foreground mt-1">Agentes de automatización inteligente para manejar conversaciones</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-2 text-muted-foreground" onClick={refreshAllMetrics} disabled={refreshingAll}>
              {refreshingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Recalcular métricas
            </Button>
            <Button className="gap-2" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Nuevo Agente
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1,2,3].map(i => (
                <Card key={i} className="bg-card border-border animate-pulse">
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-muted" />
                      <div className="space-y-2 flex-1">
                        <div className="h-4 bg-muted rounded w-32" />
                        <div className="h-3 bg-muted rounded w-20" />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="h-3 bg-muted rounded w-full" />
                    <div className="h-3 bg-muted rounded w-3/4" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {agents.map((agent: any) => {
                const statusStyle = STATUS_STYLES[agent.status] ?? STATUS_STYLES.inactive;
                const StatusIcon = statusStyle.icon;
                return (
                  <Card
                    key={agent.id}
                    onClick={() => openAgent(agent)}
                    className="bg-card border-border hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all cursor-pointer group"
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 group-hover:bg-primary/15 transition-colors">
                            <Bot className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">{agent.name}</h3>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleStatusCycle(agent); }}
                              className={cn("inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border mt-1 hover:opacity-80 transition-opacity", statusStyle.color)}
                              title="Clic para cambiar estado"
                            >
                              <StatusIcon className="w-3 h-3" />
                              {statusStyle.label}
                            </button>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-xs text-muted-foreground line-clamp-2">{agent.persona}</p>

                      <div>
                        <p className="text-[10px] font-semibold text-muted-foreground mb-2 tracking-wider uppercase">Capacidades</p>
                        <div className="flex flex-wrap gap-1.5">
                          {(agent.capabilities ?? []).map((cap: string) => {
                            const found = ALL_CAPABILITIES.find(c => c.key === cap);
                            return (
                              <span key={cap} className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                {found?.label ?? cap}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="text-[10px] font-semibold text-muted-foreground mb-2 tracking-wider uppercase">Canales</p>
                        <div className="flex gap-2 flex-wrap items-center">
                          {(agent.channels ?? []).map((ch: string) => {
                            const found = ALL_CHANNELS.find(c => c.key === ch);
                            const Icon = found?.icon ?? MessageCircle;
                            return (
                              <span key={ch} title={found?.label ?? ch} className="w-7 h-7 rounded-lg bg-muted/50 flex items-center justify-center">
                                <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                              </span>
                            );
                          })}
                          {agent.status === "active" && (agent.channels ?? []).includes("email") && (
                            <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400 border border-violet-500/20 ml-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse inline-block" />
                              IA Email Activa
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border space-y-2">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <div className="flex items-center gap-1">
                              <BarChart3 className="w-3.5 h-3.5 text-muted-foreground" />
                              <div className="text-lg font-bold text-foreground">{(agent.conversationsHandled ?? 0).toLocaleString()}</div>
                            </div>
                            <div className="text-xs text-muted-foreground">Conversaciones</div>
                          </div>
                          <div>
                            <div className="flex items-center gap-1">
                              <TrendingUp className="w-3.5 h-3.5 text-green-400" />
                              <div className="text-lg font-bold text-green-400">{Number(agent.successRate ?? 0).toFixed(1)}%</div>
                              {realMetrics[agent.id] ? (
                                <span title="Calculado con datos reales" className="ml-1 text-[9px] bg-emerald-500/15 text-emerald-400 px-1 rounded font-semibold">REAL</span>
                              ) : (
                                <span title="Valor estimado — hacé clic en Recalcular" className="ml-1 text-[9px] bg-amber-500/15 text-amber-400 px-1 rounded font-semibold">EST</span>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground">Éxito</div>
                            <div className="w-full h-1 rounded-full bg-muted mt-1 overflow-hidden">
                              <div className="h-full rounded-full bg-green-500" style={{ width: `${agent.successRate}%` }} />
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={e => { e.stopPropagation(); refreshMetrics(agent.id); }}
                          disabled={refreshingId === agent.id}
                          className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-border/50 text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted/40 hover:border-primary/30 transition-all"
                        >
                          {refreshingId === agent.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                          Recalcular métricas
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {agents.length === 0 && (
                <div className="col-span-3 flex flex-col items-center justify-center h-64 text-muted-foreground">
                  <Bot className="w-12 h-12 opacity-40 mb-3" />
                  <p>No hay agentes IA configurados. ¡Creá tu primer agente!</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setCreateOpen(false)} />
          <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg mx-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-semibold text-lg font-display">Nuevo Agente IA</h3>
              <button onClick={() => setCreateOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground transition-all">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <AgentFormFields form={createForm} />
              <div className="pt-2">
                <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Creando..." : "Crear Agente"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { setSelected(null); setEditMode(false); setDeleteConfirm(false); }} />
          <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg mx-4 animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-semibold text-lg font-display">
                {editMode ? "Editar Agente" : "Datos del Agente"}
              </h3>
              <div className="flex items-center gap-2">
                {!editMode && !deleteConfirm && (
                  <>
                    <button onClick={() => setEditMode(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 transition-all">
                      <Pencil className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button onClick={() => setDeleteConfirm(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive/10 text-destructive text-xs font-medium hover:bg-destructive/20 transition-all">
                      <Trash2 className="w-3.5 h-3.5" /> Eliminar
                    </button>
                  </>
                )}
                <button onClick={() => { setSelected(null); setEditMode(false); setDeleteConfirm(false); }} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground transition-all">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {deleteConfirm ? (
              <div className="p-6">
                <div className="flex items-start gap-3 mb-5">
                  <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
                    <AlertTriangle className="w-5 h-5 text-destructive" />
                  </div>
                  <div>
                    <p className="font-semibold">¿Eliminar este agente?</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Se eliminará <strong>{selected.name}</strong> de forma permanente. Esta acción no se puede deshacer.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setDeleteConfirm(false)} className="px-4 py-2 rounded-lg border border-border text-sm hover:bg-accent transition-all">Cancelar</button>
                  <button onClick={handleDelete} className="px-4 py-2 rounded-lg bg-destructive text-white text-sm font-medium hover:bg-destructive/90 transition-all">
                    Sí, eliminar
                  </button>
                </div>
              </div>
            ) : editMode ? (
              <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                <AgentFormFields form={editForm} isEdit />
                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setEditMode(false)} className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm hover:bg-accent transition-all">
                    Cancelar
                  </button>
                  <button type="submit" disabled={updateMutation.isPending} className="flex-1 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-60">
                    {updateMutation.isPending ? "Guardando..." : "Guardar cambios"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20">
                    <Bot className="w-8 h-8 text-primary" />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold">{selected.name}</h4>
                    {selected.description && <p className="text-sm text-muted-foreground">{selected.description}</p>}
                    <button
                      onClick={() => handleStatusCycle(selected)}
                      className={cn("inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border mt-1 hover:opacity-80 transition-opacity", STATUS_STYLES[selected.status]?.color)}
                      title="Clic para cambiar estado"
                    >
                      {(() => { const s = STATUS_STYLES[selected.status]; return s ? <s.icon className="w-3 h-3" /> : null; })()}
                      {STATUS_STYLES[selected.status]?.label ?? selected.status}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-muted/30 border border-border/50 p-4">
                  <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">Persona del agente</p>
                  <p className="text-sm text-foreground/90 leading-relaxed">{selected.persona}</p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">Capacidades</p>
                  <div className="flex flex-wrap gap-2">
                    {(selected.capabilities ?? []).map((cap: string) => {
                      const found = ALL_CAPABILITIES.find(c => c.key === cap);
                      return (
                        <span key={cap} className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                          {found?.label ?? cap}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">Canales</p>
                  <div className="flex flex-wrap gap-2">
                    {(selected.channels ?? []).map((ch: string) => {
                      const found = ALL_CHANNELS.find(c => c.key === ch);
                      const Icon = found?.icon ?? MessageCircle;
                      return (
                        <span key={ch} className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-muted/50 border border-border text-foreground/80">
                          <Icon className="w-3 h-3" />
                          {found?.label ?? ch}
                        </span>
                      );
                    })}
                  </div>
                  {selected.status === "active" && (selected.channels ?? []).includes("email") && (
                    <div className="mt-3 flex items-center gap-2 text-xs px-3 py-2 rounded-lg bg-violet-500/10 text-violet-400 border border-violet-500/20">
                      <span className="w-2 h-2 rounded-full bg-violet-400 animate-pulse flex-shrink-0" />
                      <span>Respuesta automática de email activada — este agente responde nuevos emails de clientes en tiempo real.</span>
                    </div>
                  )}
                </div>

                <div className="pt-1 border-t border-border space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground mb-1">Conversaciones</p>
                      <p className="text-2xl font-bold">{(selected.conversationsHandled ?? 0).toLocaleString()}</p>
                    </div>
                    <div className="rounded-xl bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 mb-1">
                        <p className="text-xs text-muted-foreground">Tasa de éxito</p>
                        {realMetrics[selected.id] ? (
                          <span className="text-[9px] bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 rounded font-bold">REAL</span>
                        ) : (
                          <span className="text-[9px] bg-amber-500/15 text-amber-400 px-1.5 py-0.5 rounded font-bold">ESTIMADO</span>
                        )}
                      </div>
                      <p className="text-2xl font-bold text-green-400">{Number(selected.successRate ?? 0).toFixed(1)}%</p>
                      <div className="w-full h-1.5 rounded-full bg-muted mt-2 overflow-hidden">
                        <div className="h-full rounded-full bg-green-500" style={{ width: `${selected.successRate}%` }} />
                      </div>
                    </div>
                  </div>

                  {realMetrics[selected.id] && (() => {
                    const m = realMetrics[selected.id];
                    return (
                      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 mb-2">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Análisis real de conversaciones
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-lg bg-muted/40 p-2">
                            <p className="text-lg font-bold">{m.realHandled}</p>
                            <p className="text-[10px] text-muted-foreground">Analizadas</p>
                          </div>
                          <div className="rounded-lg bg-emerald-500/10 p-2">
                            <p className="text-lg font-bold text-emerald-400">{m.realSuccess}</p>
                            <p className="text-[10px] text-muted-foreground">Resueltas IA</p>
                          </div>
                          <div className="rounded-lg bg-red-500/10 p-2">
                            <p className="text-lg font-bold text-red-400">{m.humanInterventions}</p>
                            <p className="text-[10px] text-muted-foreground">Escaladas</p>
                          </div>
                        </div>
                        {m.avgResponseMs && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Timer className="w-3 h-3" />
                            Tiempo promedio de primera respuesta: <strong className="text-foreground">{m.avgResponseMs < 60000 ? `${Math.round(m.avgResponseMs / 1000)}s` : `${Math.round(m.avgResponseMs / 60000)}min`}</strong>
                          </div>
                        )}
                        <p className="text-[10px] text-muted-foreground">
                          Éxito = conversaciones IA sin escalamiento humano posterior
                        </p>
                      </div>
                    );
                  })()}

                  <button
                    onClick={() => refreshMetrics(selected.id)}
                    disabled={refreshingId === selected.id}
                    className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted/40 hover:border-primary/30 transition-all"
                  >
                    {refreshingId === selected.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    {realMetrics[selected.id] ? "Recalcular de nuevo" : "Calcular métricas reales"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
