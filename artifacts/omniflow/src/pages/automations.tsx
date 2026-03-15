import { useState, useCallback, useRef, DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import {
  ReactFlow, MiniMap, Controls, Background, BackgroundVariant,
  useNodesState, useEdgesState, addEdge, Panel, MarkerType,
  Handle, Position, useReactFlow, ReactFlowProvider,
  type Node, type Edge, type Connection, type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Zap, Mail, MessageSquare, Bell, Clock, GitBranch, Bot, Plus, Save,
  Play, Trash2, Settings, X, ChevronRight, Workflow, Tag, UserCheck,
  BarChart2, ArrowRight, Loader2, List, Sparkles, CheckCircle2,
  AlertTriangle, Timer, Database, ArrowUpRight, Undo2, Redo2,
  LayoutTemplate, MousePointerClick, GripVertical, ChevronDown, ChevronUp,
  Eye, EyeOff, Layers, Filter, Hash, Users, Globe, Repeat,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

import { apiFetch as _apiFetch } from "@/lib/api-fetch";
async function apiFetch(method: string, path: string, body?: any) {
  return _apiFetch(path, { method, body: body ? JSON.stringify(body) : undefined });
}

type PaletteItem = {
  type: "trigger" | "condition" | "action" | "delay" | "ai_response";
  subtype: string;
  label: string;
  description: string;
  icon: any;
  color: string;
  gradient: string;
};

const NODE_PALETTE: { category: string; key: string; icon: any; items: PaletteItem[] }[] = [
  {
    category: "Triggers",
    key: "triggers",
    icon: Zap,
    items: [
      { type: "trigger", subtype: "new_contact", label: "Nuevo Contacto", description: "Al crear un contacto", icon: UserCheck, color: "#6366f1", gradient: "from-indigo-500/20 to-indigo-500/5" },
      { type: "trigger", subtype: "new_lead", label: "Nuevo Lead", description: "Lead capturado", icon: BarChart2, color: "#8b5cf6", gradient: "from-violet-500/20 to-violet-500/5" },
      { type: "trigger", subtype: "deal_updated", label: "Deal Actualizado", description: "Cambio de etapa", icon: ArrowRight, color: "#06b6d4", gradient: "from-cyan-500/20 to-cyan-500/5" },
      { type: "trigger", subtype: "new_message", label: "Nuevo Mensaje", description: "Mensaje entrante", icon: MessageSquare, color: "#10b981", gradient: "from-emerald-500/20 to-emerald-500/5" },
      { type: "trigger", subtype: "schedule", label: "Programado", description: "Por fecha/horario", icon: Clock, color: "#f59e0b", gradient: "from-amber-500/20 to-amber-500/5" },
      { type: "trigger", subtype: "form_submit", label: "Formulario", description: "Al enviar formulario", icon: Globe, color: "#ec4899", gradient: "from-pink-500/20 to-pink-500/5" },
    ],
  },
  {
    category: "Conditions",
    key: "conditions",
    icon: Filter,
    items: [
      { type: "condition", subtype: "field_value", label: "Valor de Campo", description: "Comparar campo", icon: GitBranch, color: "#f97316", gradient: "from-orange-500/20 to-orange-500/5" },
      { type: "condition", subtype: "tag_filter", label: "Filtro de Etiqueta", description: "Tiene etiqueta", icon: Tag, color: "#ec4899", gradient: "from-pink-500/20 to-pink-500/5" },
      { type: "condition", subtype: "score_range", label: "Rango de Score", description: "Score entre valores", icon: Hash, color: "#a855f7", gradient: "from-purple-500/20 to-purple-500/5" },
      { type: "condition", subtype: "segment", label: "Segmento", description: "Pertenece a segmento", icon: Users, color: "#14b8a6", gradient: "from-teal-500/20 to-teal-500/5" },
    ],
  },
  {
    category: "Actions",
    key: "actions",
    icon: Play,
    items: [
      { type: "action", subtype: "send_email", label: "Enviar Email", description: "Email personalizado", icon: Mail, color: "#3b82f6", gradient: "from-blue-500/20 to-blue-500/5" },
      { type: "action", subtype: "send_whatsapp", label: "Enviar WhatsApp", description: "Mensaje WA", icon: MessageSquare, color: "#22c55e", gradient: "from-green-500/20 to-green-500/5" },
      { type: "action", subtype: "notify_team", label: "Notificar Equipo", description: "Alerta interna", icon: Bell, color: "#eab308", gradient: "from-yellow-500/20 to-yellow-500/5" },
      { type: "action", subtype: "add_tag", label: "Agregar Etiqueta", description: "Etiquetar contacto", icon: Tag, color: "#14b8a6", gradient: "from-teal-500/20 to-teal-500/5" },
      { type: "ai_response", subtype: "ai_response", label: "Respuesta IA", description: "GPT-4o automático", icon: Bot, color: "#8b5cf6", gradient: "from-violet-500/20 to-violet-500/5" },
      { type: "action", subtype: "update_field", label: "Actualizar Campo", description: "Modificar contacto", icon: Database, color: "#6b7280", gradient: "from-slate-500/20 to-slate-500/5" },
      { type: "action", subtype: "create_deal", label: "Crear Deal", description: "Abrir oportunidad", icon: ArrowUpRight, color: "#10b981", gradient: "from-emerald-500/20 to-emerald-500/5" },
    ],
  },
  {
    category: "Control",
    key: "control",
    icon: Layers,
    items: [
      { type: "delay", subtype: "wait", label: "Esperar", description: "Pausa en el flujo", icon: Timer, color: "#6b7280", gradient: "from-slate-500/20 to-slate-500/5" },
      { type: "action", subtype: "loop", label: "Repetir", description: "Iterar contactos", icon: Repeat, color: "#a855f7", gradient: "from-purple-500/20 to-purple-500/5" },
    ],
  },
];

function getPaletteItem(subtype: string): PaletteItem {
  for (const cat of NODE_PALETTE) {
    const f = cat.items.find(i => i.subtype === subtype);
    if (f) return f;
  }
  return NODE_PALETTE[0].items[0];
}

function NodeHandle({ type, position, id, color }: { type: "source" | "target"; position: Position; id: string; color: string }) {
  return (
    <Handle
      type={type}
      position={position}
      id={id}
      style={{
        width: 10, height: 10,
        backgroundColor: color,
        border: "2px solid rgba(255,255,255,0.25)",
        borderRadius: "50%",
        boxShadow: `0 0 8px ${color}80`,
        zIndex: 10,
      }}
    />
  );
}

function TriggerNode({ data, selected }: any) {
  const meta = getPaletteItem(data.subtype);
  const Icon = meta.icon;
  return (
    <div className={`relative min-w-[230px] rounded-2xl border overflow-visible transition-all duration-200 ${selected ? "scale-[1.03]" : ""}`}
      style={{
        background: `linear-gradient(135deg, ${meta.color}18, ${meta.color}06)`,
        borderColor: selected ? meta.color + "90" : meta.color + "35",
        boxShadow: selected ? `0 0 24px ${meta.color}40, 0 4px 20px rgba(0,0,0,0.4)` : "0 4px 20px rgba(0,0,0,0.25)",
      }}>
      <div className="h-[3px] rounded-t-2xl w-full" style={{ background: `linear-gradient(90deg, ${meta.color}, ${meta.color}40)` }} />
      <div className="p-4">
        <div className="flex items-center gap-3 mb-1">
          <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: meta.color + "22", boxShadow: `0 0 12px ${meta.color}30` }}>
            <Icon className="h-5 w-5" style={{ color: meta.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[9px] uppercase tracking-widest font-bold mb-0.5" style={{ color: meta.color + "90" }}>DISPARADOR</div>
            <div className="text-sm font-bold text-white leading-tight truncate">{data.label}</div>
          </div>
          <span className="text-[9px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 px-1.5 py-0.5 rounded-full font-bold tracking-wide flex-shrink-0">START</span>
        </div>
        {meta.description && <p className="text-[11px] text-muted-foreground mt-1 truncate">{data.config?.interval ?? meta.description}</p>}
      </div>
      <NodeHandle type="source" position={Position.Bottom} id="out" color={meta.color} />
    </div>
  );
}

function ConditionNode({ data, selected }: any) {
  const meta = getPaletteItem(data.subtype);
  const Icon = meta.icon;
  return (
    <div className="relative min-w-[230px] rounded-2xl border overflow-visible transition-all duration-200"
      style={{
        background: `linear-gradient(135deg, ${meta.color}18, ${meta.color}06)`,
        borderColor: selected ? meta.color + "90" : meta.color + "35",
        boxShadow: selected ? `0 0 24px ${meta.color}40, 0 4px 20px rgba(0,0,0,0.4)` : "0 4px 20px rgba(0,0,0,0.25)",
      }}>
      <div className="h-[3px] rounded-t-2xl w-full" style={{ background: `linear-gradient(90deg, ${meta.color}, ${meta.color}40)` }} />
      <NodeHandle type="target" position={Position.Top} id="in" color={meta.color} />
      <div className="p-4">
        <div className="flex items-center gap-3 mb-1">
          <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: meta.color + "22" }}>
            <Icon className="h-5 w-5" style={{ color: meta.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[9px] uppercase tracking-widest font-bold mb-0.5" style={{ color: meta.color + "90" }}>CONDICIÓN</div>
            <div className="text-sm font-bold text-white leading-tight truncate">{data.label}</div>
          </div>
        </div>
        {data.config?.field && <p className="text-[11px] text-muted-foreground mt-1">{data.config.field} = {data.config.value ?? "…"}</p>}
        <div className="flex gap-2 mt-3">
          <span className="text-[10px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1"><CheckCircle2 className="h-2.5 w-2.5" /> Sí</span>
          <span className="text-[10px] bg-red-500/15 text-red-400 border border-red-500/25 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1"><X className="h-2.5 w-2.5" /> No</span>
        </div>
      </div>
      <NodeHandle type="source" position={Position.Right} id="yes" color="#22c55e" />
      <NodeHandle type="source" position={Position.Bottom} id="no" color="#ef4444" />
    </div>
  );
}

function ActionNode({ data, selected }: any) {
  const meta = getPaletteItem(data.subtype);
  const Icon = meta.icon;
  return (
    <div className="relative min-w-[230px] rounded-2xl border overflow-visible transition-all duration-200"
      style={{
        background: `linear-gradient(135deg, ${meta.color}18, ${meta.color}06)`,
        borderColor: selected ? meta.color + "90" : meta.color + "35",
        boxShadow: selected ? `0 0 24px ${meta.color}40, 0 4px 20px rgba(0,0,0,0.4)` : "0 4px 20px rgba(0,0,0,0.25)",
      }}>
      <div className="h-[3px] rounded-t-2xl w-full" style={{ background: `linear-gradient(90deg, ${meta.color}, ${meta.color}40)` }} />
      <NodeHandle type="target" position={Position.Top} id="in" color={meta.color} />
      <div className="p-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: meta.color + "22" }}>
            <Icon className="h-5 w-5" style={{ color: meta.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[9px] uppercase tracking-widest font-bold mb-0.5" style={{ color: meta.color + "90" }}>ACCIÓN</div>
            <div className="text-sm font-bold text-white leading-tight truncate">{data.label}</div>
          </div>
        </div>
        {(data.config?.subject || data.config?.message || data.config?.tag) && (
          <div className="mt-2 px-2 py-1.5 rounded-lg bg-muted/40 border border-border">
            <p className="text-[11px] text-muted-foreground truncate">{data.config.subject ?? data.config.message ?? data.config.tag}</p>
          </div>
        )}
      </div>
      <NodeHandle type="source" position={Position.Bottom} id="out" color={meta.color} />
    </div>
  );
}

function DelayNode({ data, selected }: any) {
  const meta = getPaletteItem("wait");
  return (
    <div className="relative min-w-[200px] rounded-2xl border overflow-visible transition-all duration-200"
      style={{
        background: "linear-gradient(135deg, rgba(107,114,128,0.12), rgba(107,114,128,0.04))",
        borderColor: selected ? "#6b728090" : "#6b728030",
        boxShadow: selected ? "0 0 24px rgba(107,114,128,0.35)" : "0 4px 20px rgba(0,0,0,0.25)",
      }}>
      <div className="h-[3px] rounded-t-2xl w-full bg-gradient-to-r from-slate-500 to-transparent" />
      <NodeHandle type="target" position={Position.Top} id="in" color="#6b7280" />
      <div className="p-4 flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-slate-500/20 flex-shrink-0">
          <Timer className="h-5 w-5 text-slate-400" />
        </div>
        <div>
          <div className="text-[9px] uppercase tracking-widest font-bold mb-0.5 text-slate-500">ESPERA</div>
          <div className="text-sm font-bold text-white">{data.config?.amount ?? 1} {data.config?.unit ?? "horas"}</div>
        </div>
      </div>
      <NodeHandle type="source" position={Position.Bottom} id="out" color="#6b7280" />
    </div>
  );
}

function AiResponseNode({ data, selected }: any) {
  const sparkleColor = "#a855f7";
  return (
    <div className="relative min-w-[230px] rounded-2xl border overflow-visible transition-all duration-200"
      style={{
        background: "linear-gradient(135deg, rgba(139,92,246,0.15), rgba(168,85,247,0.05))",
        borderColor: selected ? "#a855f790" : "#a855f730",
        boxShadow: selected
          ? "0 0 30px rgba(168,85,247,0.45), 0 4px 20px rgba(0,0,0,0.4)"
          : "0 4px 20px rgba(0,0,0,0.25)",
      }}>
      <div className="h-[3px] rounded-t-2xl w-full" style={{ background: "linear-gradient(90deg, #8b5cf6, #ec4899, #8b5cf640)" }} />
      <NodeHandle type="target" position={Position.Top} id="in" color={sparkleColor} />
      <div className="p-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 relative"
            style={{ background: "rgba(139,92,246,0.2)", boxShadow: "0 0 16px rgba(168,85,247,0.4)" }}>
            <Bot className="h-5 w-5" style={{ color: sparkleColor }} />
            <span className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-purple-500 border border-background flex items-center justify-center">
              <Sparkles className="h-2 w-2 text-white" />
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[9px] uppercase tracking-widest font-bold mb-0.5" style={{ color: "#a855f790" }}>IA GENERATIVA</div>
            <div className="text-sm font-bold text-white leading-tight truncate">{data.label}</div>
          </div>
          <span className="text-[9px] bg-purple-500/15 text-purple-400 border border-purple-500/25 px-1.5 py-0.5 rounded-full font-bold flex-shrink-0">GPT-4o</span>
        </div>
        {data.config?.prompt && (
          <div className="mt-2 px-2 py-1.5 rounded-lg bg-muted/40 border border-border">
            <p className="text-[11px] text-muted-foreground truncate">{data.config.prompt}</p>
          </div>
        )}
        {!data.config?.prompt && (
          <div className="mt-2 px-2 py-1.5 rounded-lg bg-purple-500/5 border border-purple-500/15">
            <p className="text-[11px] text-purple-400/60">Respuesta automática con IA</p>
          </div>
        )}
      </div>
      <NodeHandle type="source" position={Position.Bottom} id="out" color={sparkleColor} />
    </div>
  );
}

const nodeTypes: NodeTypes = { trigger: TriggerNode, condition: ConditionNode, action: ActionNode, delay: DelayNode, ai_response: AiResponseNode };

const EDGE_STYLE = { stroke: "#6366f1", strokeWidth: 2, strokeDasharray: "0" };
const DEFAULT_EDGE_OPTIONS = {
  animated: true,
  markerEnd: { type: MarkerType.ArrowClosed, color: "#6366f1", width: 16, height: 16 },
  style: EDGE_STYLE,
};

function NodeConfigPanel({ node, onUpdate, onClose, onDelete }: { node: Node; onUpdate: (id: string, data: any) => void; onClose: () => void; onDelete: (id: string) => void }) {
  const meta = getPaletteItem(node.data.subtype as string);
  const Icon = meta.icon;
  const [config, setConfig] = useState<any>(node.data.config ?? {});

  function set(key: string, value: any) {
    const next = { ...config, [key]: value };
    setConfig(next);
    onUpdate(node.id, { ...node.data, config: next });
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: meta.color + "22" }}>
          <Icon className="h-4.5 w-4.5" style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm leading-tight truncate">{node.data.label as string}</p>
          <p className="text-[10px] text-muted-foreground capitalize">{node.type}</p>
        </div>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={() => onDelete(node.id)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onClose}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div>
          <Label className="text-xs text-muted-foreground mb-1.5 block">Nombre del nodo</Label>
          <Input
            className="h-8 text-xs"
            value={node.data.label as string}
            onChange={e => onUpdate(node.id, { ...node.data, label: e.target.value })}
          />
        </div>

        <Separator className="bg-muted/50" />

        <div className="space-y-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Configuración</p>

          {node.data.subtype === "schedule" && (
            <div className="space-y-2">
              <Label className="text-xs">Frecuencia</Label>
              <Select value={config.interval ?? "daily"} onValueChange={v => set("interval", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">Cada hora</SelectItem>
                  <SelectItem value="daily">Diario</SelectItem>
                  <SelectItem value="weekly">Semanal</SelectItem>
                  <SelectItem value="monthly">Mensual</SelectItem>
                </SelectContent>
              </Select>
              <Label className="text-xs">Hora de inicio</Label>
              <Input className="h-8 text-xs" type="time" value={config.time ?? "09:00"} onChange={e => set("time", e.target.value)} />
            </div>
          )}

          {node.data.subtype === "new_contact" && (
            <div className="space-y-2">
              <Label className="text-xs">Fuente (opcional)</Label>
              <Select value={config.source ?? "any"} onValueChange={v => set("source", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Cualquier fuente</SelectItem>
                  <SelectItem value="web">Formulario web</SelectItem>
                  <SelectItem value="import">Importación</SelectItem>
                  <SelectItem value="api">API</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {node.data.subtype === "field_value" && (
            <div className="space-y-2">
              <Label className="text-xs">Campo</Label>
              <Select value={config.field ?? "status"} onValueChange={v => set("field", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="status">Estado</SelectItem>
                  <SelectItem value="score">Score</SelectItem>
                  <SelectItem value="source">Fuente</SelectItem>
                  <SelectItem value="stage">Etapa pipeline</SelectItem>
                  <SelectItem value="country">País</SelectItem>
                </SelectContent>
              </Select>
              <Label className="text-xs">Operador</Label>
              <Select value={config.operator ?? "equals"} onValueChange={v => set("operator", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="equals">Es igual a</SelectItem>
                  <SelectItem value="not_equals">No es igual a</SelectItem>
                  <SelectItem value="contains">Contiene</SelectItem>
                  <SelectItem value="greater">Mayor que</SelectItem>
                </SelectContent>
              </Select>
              <Label className="text-xs">Valor</Label>
              <Input className="h-8 text-xs" value={config.value ?? ""} onChange={e => set("value", e.target.value)} placeholder="Ej: qualified" />
            </div>
          )}

          {node.data.subtype === "tag_filter" && (
            <div className="space-y-2">
              <Label className="text-xs">Etiqueta requerida</Label>
              <Input className="h-8 text-xs" value={config.tag ?? ""} onChange={e => set("tag", e.target.value)} placeholder="Ej: vip, lead-caliente" />
            </div>
          )}

          {node.data.subtype === "score_range" && (
            <div className="space-y-2">
              <Label className="text-xs">Rango de score</Label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-[10px] text-muted-foreground">Mínimo</Label>
                  <Input className="h-8 text-xs" type="number" value={config.min ?? 0} onChange={e => set("min", +e.target.value)} />
                </div>
                <div>
                  <Label className="text-[10px] text-muted-foreground">Máximo</Label>
                  <Input className="h-8 text-xs" type="number" value={config.max ?? 100} onChange={e => set("max", +e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {node.data.subtype === "send_email" && (
            <div className="space-y-2">
              <Label className="text-xs">Asunto del email</Label>
              <Input className="h-8 text-xs" value={config.subject ?? ""} onChange={e => set("subject", e.target.value)} placeholder="Hola {first_name}!" />
              <Label className="text-xs">Cuerpo del mensaje</Label>
              <Textarea className="text-xs min-h-[100px] resize-none" value={config.message ?? ""} onChange={e => set("message", e.target.value)} placeholder="Escribe el contenido del email..." />
              <div className="flex flex-wrap gap-1 mt-1">
                {["{first_name}", "{email}", "{company}"].map(v => (
                  <button key={v} onClick={() => set("message", (config.message ?? "") + v)} className="text-[10px] bg-muted/50 hover:bg-muted text-muted-foreground px-1.5 py-0.5 rounded border border-border transition-colors">{v}</button>
                ))}
              </div>
            </div>
          )}

          {node.data.subtype === "send_whatsapp" && (
            <div className="space-y-2">
              <Label className="text-xs">Mensaje de WhatsApp</Label>
              <Textarea className="text-xs min-h-[100px] resize-none" value={config.message ?? ""} onChange={e => set("message", e.target.value)} placeholder="Hola {first_name}, te contactamos desde..." />
              <div className="flex flex-wrap gap-1">
                {["{first_name}", "{company}", "{link}"].map(v => (
                  <button key={v} onClick={() => set("message", (config.message ?? "") + v)} className="text-[10px] bg-muted/50 hover:bg-muted text-muted-foreground px-1.5 py-0.5 rounded border border-border transition-colors">{v}</button>
                ))}
              </div>
            </div>
          )}

          {node.data.subtype === "notify_team" && (
            <div className="space-y-2">
              <Label className="text-xs">Mensaje de notificación</Label>
              <Textarea className="text-xs min-h-[80px] resize-none" value={config.message ?? ""} onChange={e => set("message", e.target.value)} placeholder="Nuevo lead calificado: {first_name}" />
              <Label className="text-xs">Canal</Label>
              <Select value={config.channel ?? "inbox"} onValueChange={v => set("channel", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="inbox">Bandeja del equipo</SelectItem>
                  <SelectItem value="email">Email del equipo</SelectItem>
                  <SelectItem value="slack">Slack</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {node.data.subtype === "add_tag" && (
            <div className="space-y-2">
              <Label className="text-xs">Etiqueta a agregar</Label>
              <Input className="h-8 text-xs" value={config.tag ?? ""} onChange={e => set("tag", e.target.value)} placeholder="Ej: calificado, hot-lead" />
            </div>
          )}

          {node.data.subtype === "ai_response" && (
            <div className="space-y-2">
              <Label className="text-xs">Instrucción para el agente IA</Label>
              <Textarea className="text-xs min-h-[100px] resize-none" value={config.prompt ?? ""} onChange={e => set("prompt", e.target.value)} placeholder="Responde al contacto de forma amigable y profesional. Ofrece una demo gratuita..." />
              <Label className="text-xs">Tono de respuesta</Label>
              <Select value={config.tone ?? "professional"} onValueChange={v => set("tone", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="professional">Profesional</SelectItem>
                  <SelectItem value="friendly">Amigable / Casual</SelectItem>
                  <SelectItem value="concise">Conciso / Directo</SelectItem>
                  <SelectItem value="empathetic">Empático</SelectItem>
                </SelectContent>
              </Select>
              <Label className="text-xs">Modelo</Label>
              <Select value={config.model ?? "gpt-4o-mini"} onValueChange={v => set("model", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="gpt-4o-mini">GPT-4o Mini (rápido)</SelectItem>
                  <SelectItem value="gpt-4o">GPT-4o (preciso)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {(node.data.subtype === "wait" || node.type === "delay") && (
            <div className="space-y-2">
              <Label className="text-xs">Duración de la espera</Label>
              <div className="flex gap-2">
                <Input className="h-8 text-xs flex-1" type="number" min={1} value={config.amount ?? 1} onChange={e => set("amount", +e.target.value)} />
                <Select value={config.unit ?? "hours"} onValueChange={v => set("unit", v)}>
                  <SelectTrigger className="h-8 text-xs w-28"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="minutes">Minutos</SelectItem>
                    <SelectItem value="hours">Horas</SelectItem>
                    <SelectItem value="days">Días</SelectItem>
                    <SelectItem value="weeks">Semanas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Label className="text-xs">Condición de espera</Label>
              <Select value={config.condition ?? "time"} onValueChange={v => set("condition", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="time">Solo por tiempo</SelectItem>
                  <SelectItem value="open_email">Hasta que abra email</SelectItem>
                  <SelectItem value="reply">Hasta que responda</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {node.data.subtype === "update_field" && (
            <div className="space-y-2">
              <Label className="text-xs">Campo a actualizar</Label>
              <Select value={config.field ?? "status"} onValueChange={v => set("field", v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="status">Estado</SelectItem>
                  <SelectItem value="score">Score</SelectItem>
                  <SelectItem value="stage">Etapa pipeline</SelectItem>
                  <SelectItem value="assigned_to">Asignado a</SelectItem>
                </SelectContent>
              </Select>
              <Label className="text-xs">Nuevo valor</Label>
              <Input className="h-8 text-xs" value={config.value ?? ""} onChange={e => set("value", e.target.value)} placeholder="Ej: qualified" />
            </div>
          )}
        </div>
      </div>

      <div className="p-4 border-t border-border">
        <Button variant="destructive" size="sm" className="w-full h-8 text-xs gap-1.5" onClick={() => onDelete(node.id)}>
          <Trash2 className="h-3.5 w-3.5" /> Eliminar nodo
        </Button>
      </div>
    </div>
  );
}

const TEMPLATES = [
  { name: "Bienvenida automática", description: "Email de bienvenida a nuevos contactos", icon: "👋", nodes: [
    { id: "t1", type: "trigger", position: { x: 200, y: 50 }, data: { label: "Nuevo Contacto", subtype: "new_contact", config: {} } },
    { id: "a1", type: "action", position: { x: 200, y: 200 }, data: { label: "Enviar Email", subtype: "send_email", config: { subject: "Bienvenido a OmniFlow!", message: "Hola {first_name}, gracias por unirte..." } } },
  ], edges: [{ id: "e1", source: "t1", target: "a1", sourceHandle: "out", targetHandle: "in", animated: true, style: EDGE_STYLE, markerEnd: { type: MarkerType.ArrowClosed, color: "#6366f1" } }] },

  { name: "Lead calificado", description: "Notifica al equipo cuando score > 70", icon: "🎯", nodes: [
    { id: "t1", type: "trigger", position: { x: 200, y: 50 }, data: { label: "Nuevo Lead", subtype: "new_lead", config: {} } },
    { id: "c1", type: "condition", position: { x: 200, y: 200 }, data: { label: "Rango de Score", subtype: "score_range", config: { min: 70, max: 100 } } },
    { id: "a1", type: "action", position: { x: 350, y: 370 }, data: { label: "Notificar Equipo", subtype: "notify_team", config: { message: "Nuevo lead calificado: {first_name}" } } },
    { id: "a2", type: "action", position: { x: 50, y: 370 }, data: { label: "Agregar Etiqueta", subtype: "add_tag", config: { tag: "baja-prioridad" } } },
  ], edges: [
    { id: "e1", source: "t1", target: "c1", sourceHandle: "out", targetHandle: "in", animated: true, style: EDGE_STYLE, markerEnd: { type: MarkerType.ArrowClosed, color: "#6366f1" } },
    { id: "e2", source: "c1", target: "a1", sourceHandle: "yes", targetHandle: "in", animated: true, style: { ...EDGE_STYLE, stroke: "#22c55e" }, markerEnd: { type: MarkerType.ArrowClosed, color: "#22c55e" } },
    { id: "e3", source: "c1", target: "a2", sourceHandle: "no", targetHandle: "in", animated: true, style: { ...EDGE_STYLE, stroke: "#ef4444" }, markerEnd: { type: MarkerType.ArrowClosed, color: "#ef4444" } },
  ] },

  { name: "Nutrición por email", description: "Secuencia de 3 emails con esperas", icon: "📧", nodes: [
    { id: "t1", type: "trigger", position: { x: 200, y: 30 }, data: { label: "Nuevo Contacto", subtype: "new_contact", config: {} } },
    { id: "a1", type: "action", position: { x: 200, y: 160 }, data: { label: "Email Bienvenida", subtype: "send_email", config: { subject: "Bienvenido!" } } },
    { id: "d1", type: "delay", position: { x: 200, y: 290 }, data: { label: "Esperar", subtype: "wait", config: { amount: 3, unit: "days" } } },
    { id: "a2", type: "action", position: { x: 200, y: 420 }, data: { label: "Email Seguimiento", subtype: "send_email", config: { subject: "¿Tienes preguntas?" } } },
    { id: "d2", type: "delay", position: { x: 200, y: 550 }, data: { label: "Esperar", subtype: "wait", config: { amount: 1, unit: "weeks" } } },
    { id: "a3", type: "action", position: { x: 200, y: 680 }, data: { label: "Respuesta IA", subtype: "ai_response", config: { tone: "friendly" } } },
  ], edges: ["t1→a1","a1→d1","d1→a2","a2→d2","d2→a3"].map((s,i) => {
    const [src,tgt] = s.split("→");
    return { id:`e${i}`, source:src, target:tgt, sourceHandle:"out", targetHandle:"in", animated:true, style:EDGE_STYLE, markerEnd:{ type:MarkerType.ArrowClosed, color:"#6366f1" } };
  }) },
];

let nodeIdCounter = 200;
function newId() { return `n${++nodeIdCounter}`; }

function AutomationBuilder({
  editingId, editingName, setEditingName,
  initialNodes, initialEdges, onSaved, onBack,
}: any) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();
  const dragItem = useRef<PaletteItem | null>(null);
  const [catOpen, setCatOpen] = useState<Record<string, boolean>>({ triggers: true, conditions: true, actions: true, control: true });

  // Undo/redo history
  const historyRef = useRef<{ nodes: Node[]; edges: Edge[] }[]>([{ nodes: initialNodes, edges: initialEdges }]);
  const historyIdx = useRef(0);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  function pushHistory(ns: Node[], es: Edge[]) {
    historyRef.current = historyRef.current.slice(0, historyIdx.current + 1);
    historyRef.current.push({ nodes: ns, edges: es });
    historyIdx.current = historyRef.current.length - 1;
    setCanUndo(historyIdx.current > 0);
    setCanRedo(false);
  }

  function undo() {
    if (historyIdx.current > 0) {
      historyIdx.current--;
      const s = historyRef.current[historyIdx.current];
      setNodes(s.nodes);
      setEdges(s.edges);
      setCanUndo(historyIdx.current > 0);
      setCanRedo(true);
    }
  }

  function redo() {
    if (historyIdx.current < historyRef.current.length - 1) {
      historyIdx.current++;
      const s = historyRef.current[historyIdx.current];
      setNodes(s.nodes);
      setEdges(s.edges);
      setCanUndo(true);
      setCanRedo(historyIdx.current < historyRef.current.length - 1);
    }
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => {
      const method = editingId ? "PUT" : "POST";
      const path = editingId ? `/api/automations/${editingId}` : "/api/automations";
      return await apiFetch(method, path, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
      toast({ title: "✅ Automatización guardada" });
      setSaveDialogOpen(false);
      onSaved();
    },
  });

  const onConnect = useCallback((connection: Connection) => {
    const isYes = connection.sourceHandle === "yes";
    const isNo = connection.sourceHandle === "no";
    const edgeColor = isYes ? "#22c55e" : isNo ? "#ef4444" : "#6366f1";
    setEdges(eds => {
      const next = addEdge({
        ...connection,
        animated: true,
        markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor, width: 16, height: 16 },
        style: { stroke: edgeColor, strokeWidth: 2 },
      }, eds);
      pushHistory(nodes, next);
      return next;
    });
  }, [setEdges, nodes]);

  function onDragStart(item: PaletteItem) { dragItem.current = item; }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const item = dragItem.current;
    if (!item) return;
    const rect = reactFlowWrapper.current?.getBoundingClientRect();
    if (!rect) return;
    const position = screenToFlowPosition({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    setNodes(nds => {
      const next = [...nds, { id: newId(), type: item.type, position, data: { label: item.label, subtype: item.subtype, config: {} } }];
      pushHistory(next, edges);
      return next;
    });
    dragItem.current = null;
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; }

  function clickAddNode(item: PaletteItem) {
    const pos = { x: 200 + Math.random() * 100, y: 60 + nodes.length * 140 };
    setNodes(nds => {
      const next = [...nds, { id: newId(), type: item.type, position: pos, data: { label: item.label, subtype: item.subtype, config: {} } }];
      pushHistory(next, edges);
      return next;
    });
  }

  function handleNodeClick(_: any, node: Node) { setSelectedNode(node); }
  function handlePaneClick() { setSelectedNode(null); }

  function updateNodeData(id: string, data: any) {
    setNodes(nds => {
      const next = nds.map(n => n.id === id ? { ...n, data } : n);
      pushHistory(next, edges);
      return next;
    });
    setSelectedNode(prev => prev?.id === id ? { ...prev, data } : prev);
  }

  function deleteNode(id: string) {
    setNodes(nds => {
      const next = nds.filter(n => n.id !== id);
      const nextEdges = edges.filter(e => e.source !== id && e.target !== id);
      pushHistory(next, nextEdges);
      setEdges(nextEdges);
      return next;
    });
    setSelectedNode(null);
  }

  function handleSave() {
    const triggerNode = nodes.find(n => n.type === "trigger");
    const actionNode = nodes.find(n => n.type === "action");
    saveMutation.mutate({
      name: editingName,
      triggerType: triggerNode?.data?.subtype ?? "new_contact",
      action: actionNode?.data?.subtype ?? "notify_team",
      actionType: actionNode?.data?.subtype ?? "notify_team",
      nodes, edges, isActive: true,
    });
  }

  const triggerCount = nodes.filter(n => n.type === "trigger").length;
  const conditionCount = nodes.filter(n => n.type === "condition").length;
  const actionCount = nodes.filter(n => n.type === "action" || n.type === "delay").length;

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* ── TOOLBAR (real header, always visible, never cut off) ── */}
      <div className="flex items-center gap-2 h-12 px-4 border-b border-border bg-card flex-shrink-0 z-10">
        <button
          onClick={onBack}
          className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-muted/60 text-muted-foreground hover:text-foreground/80 transition-all"
          title="Volver a lista"
        >
          <List className="h-3.5 w-3.5" />
        </button>

        <div className="w-px h-5 bg-muted/60" />

        <input
          className="flex-1 max-w-[220px] h-7 bg-transparent border-0 outline-none text-sm font-semibold text-foreground placeholder:text-muted-foreground/60 focus:ring-1 focus:ring-ring/30 rounded-lg px-2"
          value={editingName}
          onChange={e => setEditingName(e.target.value)}
          placeholder={t("automations.builder.namePlaceholder")}
        />

        <div className="w-px h-5 bg-muted/60" />

        {/* Undo */}
        <button
          onClick={undo}
          disabled={!canUndo}
          title="Deshacer"
          className={`h-7 w-7 flex items-center justify-center rounded-lg transition-all ${
            canUndo
              ? "hover:bg-muted/60 text-foreground/60 hover:text-foreground/90 cursor-pointer"
              : "text-muted-foreground/40 cursor-not-allowed"
          }`}
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>

        {/* Redo */}
        <button
          onClick={redo}
          disabled={!canRedo}
          title="Rehacer"
          className={`h-7 w-7 flex items-center justify-center rounded-lg transition-all ${
            canRedo
              ? "hover:bg-muted/60 text-foreground/60 hover:text-foreground/90 cursor-pointer"
              : "text-muted-foreground/40 cursor-not-allowed"
          }`}
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <div className="w-px h-5 bg-muted/60" />

        {/* Minimap toggle */}
        <button
          onClick={() => setShowMinimap(v => !v)}
          title={showMinimap ? "Ocultar mapa" : "Mostrar mapa"}
          className={`flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs transition-all ${
            showMinimap ? "bg-muted/60 text-foreground/70" : "text-muted-foreground hover:bg-muted/50 hover:text-muted-foreground"
          }`}
        >
          {showMinimap ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">Mapa</span>
        </button>

        {/* Nodos counter */}
        <div className="hidden sm:flex items-center gap-3 text-[11px] text-muted-foreground/70 px-2">
          <span>{triggerCount} trigger{triggerCount !== 1 ? "s" : ""}</span>
          <span className="w-px h-3 bg-border" />
          <span>{nodes.length} nodos</span>
          <span className="w-px h-3 bg-border" />
          <span>{edges.length} conexiones</span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setSaveDialogOpen(true)}
            disabled={saveMutation.isPending}
            className="flex items-center gap-1.5 h-7 px-4 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/25 transition-all disabled:opacity-60"
          >
            {saveMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Guardar
          </button>
        </div>
      </div>

      {/* ── BUILDER ROW ── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Left panel */}
      <div className="w-56 flex-shrink-0 border-r border-border bg-card flex flex-col overflow-hidden">
        <div className="px-3 py-3 border-b border-border">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t("automations.builder.configPanel")}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-2 scrollbar-thin">
          {NODE_PALETTE.map(cat => {
            const CatIcon = cat.icon;
            const isOpen = catOpen[cat.key] !== false;
            const catLabel = t(`automations.builder.${cat.key}` as any, { defaultValue: cat.category });
            return (
              <div key={cat.key} className="mb-1">
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted/30 transition-colors group"
                  onClick={() => setCatOpen(prev => ({ ...prev, [cat.key]: !isOpen }))}
                >
                  <CatIcon className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex-1 text-left group-hover:text-muted-foreground transition-colors">{catLabel}</span>
                  <span className="text-[9px] bg-muted/50 text-muted-foreground/50 px-1.5 py-0.5 rounded-full">{cat.items.length}</span>
                  {isOpen ? <ChevronUp className="h-3 w-3 text-muted-foreground/50" /> : <ChevronDown className="h-3 w-3 text-muted-foreground/50" />}
                </button>

                {isOpen && (
                  <div className="px-2 pb-1 space-y-0.5">
                    {cat.items.map(item => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.subtype}
                          draggable
                          onDragStart={() => onDragStart(item)}
                          onClick={() => clickAddNode(item)}
                          className="flex items-center gap-2 px-2 py-2 rounded-lg cursor-grab active:cursor-grabbing hover:bg-muted/50 transition-all group/item select-none"
                          style={{ borderLeft: `2px solid ${item.color}40` }}
                        >
                          <div className="h-6 w-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors" style={{ background: item.color + "20" }}>
                            <Icon className="h-3 w-3" style={{ color: item.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-medium text-foreground/70 group-hover/item:text-foreground/90 transition-colors leading-tight truncate">{item.label}</p>
                            <p className="text-[9px] text-muted-foreground/70 truncate leading-tight">{item.description}</p>
                          </div>
                          <GripVertical className="h-3 w-3 text-muted-foreground/30 group-hover/item:text-muted-foreground flex-shrink-0 transition-colors" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-3 border-t border-border">
          <div className="grid grid-cols-3 gap-1 text-center">
            {[["⚡", triggerCount, "Triggers"], ["🔀", conditionCount, "Cond."], ["▶", actionCount, "Acciones"]].map(([emoji, count, label]) => (
              <div key={label as string} className="bg-muted/30 rounded-lg py-1.5">
                <p className="text-xs font-bold text-foreground/70">{count as number}</p>
                <p className="text-[9px] text-muted-foreground/70">{label as string}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative min-w-0" ref={reactFlowWrapper} onDrop={onDrop} onDragOver={onDragOver}>
        <ReactFlow
          nodes={nodes} edges={edges}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
          onConnect={onConnect} onNodeClick={handleNodeClick} onPaneClick={handlePaneClick}
          nodeTypes={nodeTypes} fitView defaultEdgeOptions={DEFAULT_EDGE_OPTIONS}
          className="bg-[#080810]"
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} color="#ffffff08" gap={24} size={1} />
          <Controls className="!bg-card !border-border !rounded-xl !shadow-2xl" />
          {showMinimap && (
            <MiniMap
              className="!bg-card !border-border !rounded-xl !overflow-hidden"
              nodeColor={(n) => {
                const item = getPaletteItem(n.data?.subtype as string);
                return item.color;
              }}
              maskColor="rgba(0,0,0,0.7)"
            />
          )}

          {/* Empty state */}
          {nodes.length === 0 && (
            <Panel position="top-right" style={{ top: "50%", right: "50%", transform: "translate(50%, -50%)", pointerEvents: "none" }}>
              <div className="text-center max-w-xs">
                <div className="w-16 h-16 rounded-2xl bg-muted/30 border border-border flex items-center justify-center mx-auto mb-4">
                  <MousePointerClick className="h-8 w-8 text-muted-foreground/30" />
                </div>
                <p className="text-sm font-medium text-muted-foreground/50 mb-1">Arrastra nodos al canvas</p>
                <p className="text-xs text-muted-foreground/30">o haz clic en cualquier componente del panel izquierdo</p>
              </div>
            </Panel>
          )}

          {/* Bottom status */}
          <Panel position="bottom-center">
            <div className="flex items-center gap-3 bg-card/90 border border-border rounded-xl px-4 py-1.5 text-[10px] text-muted-foreground/70 backdrop-blur mb-2 shadow-xl">
              <span>{nodes.length} nodos</span>
              <span className="w-px h-3 bg-border" />
              <span>{edges.length} conexiones</span>
              <span className="w-px h-3 bg-border" />
              {saveMutation.isPending ? (
                <span className="text-indigo-400 flex items-center gap-1"><Loader2 className="h-2.5 w-2.5 animate-spin" /> Guardando…</span>
              ) : (
                <span className="text-muted-foreground/50">Listo para guardar</span>
              )}
            </div>
          </Panel>
        </ReactFlow>
      </div>

      {/* Right properties panel */}
      {selectedNode && (
        <div className="w-72 flex-shrink-0 border-l border-border bg-card overflow-y-auto flex flex-col">
          <NodeConfigPanel node={selectedNode} onUpdate={updateNodeData} onClose={() => setSelectedNode(null)} onDelete={deleteNode} />
        </div>
      )}

      </div>

      {/* Save dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Save className="h-4 w-4 text-indigo-400" /> Guardar automatización</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Nombre</Label>
              <Input value={editingName} onChange={e => setEditingName(e.target.value)} placeholder="Ej: Bienvenida a nuevos leads" />
            </div>
            <div className="bg-muted/30 rounded-xl border border-border p-3 space-y-2">
              <p className="text-xs font-medium text-foreground/60">Resumen del flujo</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[["⚡", triggerCount, "Triggers"], ["🔀", conditionCount, "Cond."], ["▶", actionCount, "Acciones"]].map(([e, c, l]) => (
                  <div key={l as string} className="bg-muted/50 rounded-lg py-2">
                    <p className="text-sm font-bold">{c as number}</p>
                    <p className="text-[10px] text-muted-foreground">{l as string}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending} className="bg-indigo-600 hover:bg-indigo-500">
              {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Guardar flujo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const TRIGGER_COLORS: Record<string, string> = {
  new_contact: "bg-indigo-500/15 text-indigo-300 border-indigo-500/25",
  new_lead: "bg-violet-500/15 text-violet-300 border-violet-500/25",
  deal_updated: "bg-cyan-500/15 text-cyan-300 border-cyan-500/25",
  new_message: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
  schedule: "bg-amber-500/15 text-amber-300 border-amber-500/25",
  form_submit: "bg-pink-500/15 text-pink-300 border-pink-500/25",
};

export default function Automations() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [view, setView] = useState<"list" | "builder">("list");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [builderNodes, setBuilderNodes] = useState<Node[]>([]);
  const [builderEdges, setBuilderEdges] = useState<Edge[]>([]);

  const { data: automations = [], isLoading } = useQuery({
    queryKey: ["/api/automations"],
    queryFn: async () => {
      const j = await apiFetch("GET", "/api/automations").catch(() => null);
      return j?.data ?? j ?? [];
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      return await apiFetch("PUT", `/api/automations/${id}`, { isActive });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/automations"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => { await apiFetch("DELETE", `/api/automations/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
      toast({ title: "Automatización eliminada" });
    },
  });

  function openBuilder(auto?: any, template?: any) {
    setEditingId(auto?.id ?? null);
    setEditingName(auto?.name ?? template?.name ?? "Nueva Automatización");
    setBuilderNodes(auto ? (auto.nodes ?? []).map((n: any) => ({ ...n, type: n.type ?? "action" })) : (template?.nodes ?? []));
    setBuilderEdges(auto?.edges ?? template?.edges ?? []);
    setView("builder");
  }

  const activeCount = automations.filter((a: any) => a.isActive).length;
  const totalExecutions = automations.reduce((s: number, a: any) => s + (a.executionCount ?? 0), 0);

  if (view === "builder") {
    return (
      <AppLayout>
        <div className="h-full overflow-hidden flex flex-col">
          <ReactFlowProvider>
            <AutomationBuilder
              editingId={editingId}
              editingName={editingName}
              setEditingName={setEditingName}
              initialNodes={builderNodes}
              initialEdges={builderEdges}
              onSaved={() => setView("list")}
              onBack={() => setView("list")}
            />
          </ReactFlowProvider>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="p-6 max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Workflow className="h-6 w-6 text-indigo-400" />
              Automatizaciones
            </h1>
            <p className="text-muted-foreground text-sm mt-1">Construye flujos visuales con disparadores, condiciones y acciones</p>
          </div>
          <Button onClick={() => openBuilder()} className="gap-2 bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-500/20">
            <Plus className="h-4 w-4" /> Nueva Automatización
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total", value: automations.length, icon: Workflow, color: "text-indigo-400", bg: "bg-indigo-500/10" },
            { label: "Activas", value: activeCount, icon: Play, color: "text-emerald-400", bg: "bg-emerald-500/10" },
            { label: "Pausadas", value: automations.length - activeCount, icon: AlertTriangle, color: "text-amber-400", bg: "bg-amber-500/10" },
            { label: "Ejecuciones", value: totalExecutions.toLocaleString(), icon: Zap, color: "text-violet-400", bg: "bg-violet-500/10" },
          ].map(stat => (
            <div key={stat.label} className="rounded-xl border border-border bg-muted/20 p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${stat.bg}`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="animate-spin h-8 w-8 text-muted-foreground" />
          </div>
        ) : automations.length === 0 ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-dashed border-border p-12 text-center">
              <Workflow className="h-14 w-14 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground font-medium mb-1">No hay automatizaciones</p>
              <p className="text-sm text-muted-foreground/70 mb-5">Comienza desde cero o usa una de las plantillas</p>
              <Button onClick={() => openBuilder()} className="bg-indigo-600 hover:bg-indigo-500">
                <Plus className="h-4 w-4 mr-2" /> Crear desde cero
              </Button>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-3">
                <LayoutTemplate className="h-4 w-4 text-indigo-400" />
                <p className="text-sm font-semibold">Plantillas rápidas</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {TEMPLATES.map(tpl => (
                  <button key={tpl.name} onClick={() => openBuilder(undefined, tpl)}
                    className="text-left rounded-xl border border-border bg-muted/20 hover:bg-muted/40 hover:border-indigo-500/30 p-4 transition-all group">
                    <span className="text-2xl mb-2 block">{tpl.icon}</span>
                    <p className="font-semibold text-sm group-hover:text-indigo-300 transition-colors">{tpl.name}</p>
                    <p className="text-xs text-muted-foreground mt-1">{tpl.description}</p>
                    <p className="text-[10px] text-indigo-400/60 mt-2">{tpl.nodes.length} nodos · {tpl.edges.length} conexiones</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {automations.map((auto: any) => {
                const triggerMeta = getPaletteItem(auto.triggerType ?? "new_contact");
                const actionMeta = getPaletteItem(auto.actionType ?? "notify_team");
                const TIcon = triggerMeta.icon;
                const AIcon = actionMeta.icon;
                const nodeCount = (auto.nodes ?? []).length;
                const edgeCount = (auto.edges ?? []).length;
                return (
                  <div key={auto.id} className="rounded-xl border border-border bg-muted/20 hover:border-primary/30 hover:bg-muted/40 transition-all group overflow-hidden">
                    <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${triggerMeta.color}, ${actionMeta.color})` }} />
                    <div className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-sm leading-tight truncate">{auto.name}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] text-muted-foreground">{nodeCount} nodos · {auto.executionCount ?? 0} ejecuciones</span>
                          </div>
                        </div>
                        <Switch checked={auto.isActive ?? false} onCheckedChange={v => toggleMutation.mutate({ id: auto.id, isActive: v })} />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-medium ${TRIGGER_COLORS[auto.triggerType] ?? "bg-muted/50 border-border text-muted-foreground"}`}>
                          <TIcon className="h-3 w-3" />
                          {triggerMeta.label}
                        </div>
                        <ChevronRight className="h-3 w-3 text-muted-foreground/50 flex-shrink-0" />
                        {nodeCount > 2 && <span className="text-[10px] text-muted-foreground/70">+{nodeCount - 2}</span>}
                        <ChevronRight className="h-3 w-3 text-muted-foreground/50 flex-shrink-0" />
                        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-muted/50 border border-border text-[11px] text-muted-foreground">
                          <AIcon className="h-3 w-3" />
                          {actionMeta.label}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <Button size="sm" variant="outline" className="flex-1 h-7 text-xs gap-1.5 border-border hover:bg-muted/50" onClick={() => openBuilder(auto)}>
                          <Settings className="h-3 w-3" /> Editar flujo
                        </Button>
                        <Button
                          size="icon" variant="ghost"
                          className="h-7 w-7 text-destructive opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/10"
                          onClick={() => deleteMutation.mutate(auto.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}

              <button onClick={() => openBuilder()}
                className="rounded-xl border border-dashed border-border hover:border-indigo-500/30 hover:bg-indigo-500/5 transition-all p-6 flex flex-col items-center justify-center gap-2 group">
                <div className="w-10 h-10 rounded-xl bg-muted/30 border border-border flex items-center justify-center group-hover:bg-indigo-500/15 group-hover:border-indigo-500/30 transition-all">
                  <Plus className="h-5 w-5 text-muted-foreground/50 group-hover:text-indigo-400 transition-colors" />
                </div>
                <p className="text-sm text-muted-foreground group-hover:text-indigo-300 transition-colors font-medium">Nueva automatización</p>
              </button>
            </div>

            {automations.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
                  <p className="text-xs font-semibold text-muted-foreground">Plantillas</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {TEMPLATES.map(tpl => (
                    <button key={tpl.name} onClick={() => openBuilder(undefined, tpl)}
                      className="text-left rounded-xl border border-border bg-muted/10 hover:bg-muted/30 hover:border-indigo-500/20 p-3 transition-all group">
                      <span className="text-lg mb-1 block">{tpl.icon}</span>
                      <p className="font-medium text-xs text-foreground/60 group-hover:text-foreground/80 transition-colors">{tpl.name}</p>
                      <p className="text-[10px] text-muted-foreground/70 mt-0.5">{tpl.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
