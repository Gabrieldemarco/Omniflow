import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { useToast } from "@/hooks/use-toast";
import {
  Ticket, Plus, MessageSquare, Send, RefreshCw, CheckCircle2,
  Clock, XCircle, AlertTriangle, X, ChevronLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function authHeaders() {
  const token = localStorage.getItem("omniflow_token");
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json" };
}

const STATUS_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  open:        { label: "Abierto",      icon: Clock,         color: "text-blue-400 bg-blue-400/10 border-blue-400/30" },
  in_progress: { label: "En progreso",  icon: RefreshCw,     color: "text-amber-400 bg-amber-400/10 border-amber-400/30" },
  resolved:    { label: "Resuelto",     icon: CheckCircle2,  color: "text-emerald-400 bg-emerald-400/10 border-emerald-400/30" },
  closed:      { label: "Cerrado",      icon: XCircle,       color: "text-muted-foreground bg-muted/50 border-border" },
};

const PRIORITY_OPTIONS = [
  { value: "low",    label: "Baja" },
  { value: "normal", label: "Normal" },
  { value: "high",   label: "Alta" },
  { value: "urgent", label: "Urgente" },
];

function NewTicketModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ subject: "", message: "", priority: "normal" });
  const { toast } = useToast();
  const mut = useMutation({
    mutationFn: async () => {
      const r = await fetch(`${BASE}/api/support/tickets`, {
        method: "POST", headers: authHeaders(), body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: () => {
      toast({ title: "Ticket enviado correctamente", description: "Te responderemos a la brevedad." });
      onCreated();
      onClose();
    },
    onError: (e: any) => toast({ title: "Error al enviar ticket", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-lg shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold flex items-center gap-2"><Ticket className="w-5 h-5 text-primary" /> Nuevo ticket de soporte</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide block mb-1.5">Asunto</label>
            <input
              value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
              placeholder="Describe brevemente el problema..."
              className="w-full px-3 py-2.5 bg-muted/50 border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide block mb-1.5">Mensaje</label>
            <textarea
              value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
              placeholder="Describí el problema en detalle. Incluí pasos para reproducirlo si es posible..."
              rows={5}
              className="w-full px-3 py-2.5 bg-muted/50 border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide block mb-1.5">Prioridad</label>
            <div className="grid grid-cols-4 gap-2">
              {PRIORITY_OPTIONS.map(p => (
                <button
                  key={p.value}
                  onClick={() => setForm(f => ({ ...f, priority: p.value }))}
                  className={cn("px-3 py-2 rounded-lg text-sm border transition-all",
                    form.priority === p.value ? "border-primary bg-primary/10 text-primary font-medium" : "border-border hover:bg-muted/50 text-muted-foreground"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button
            onClick={() => mut.mutate()}
            disabled={!form.subject.trim() || !form.message.trim() || mut.isPending}
            className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium text-sm disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {mut.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Enviar ticket
          </button>
          <button onClick={onClose} className="px-5 py-2.5 border border-border rounded-lg text-sm hover:bg-muted/50">Cancelar</button>
        </div>
      </div>
    </div>
  );
}

function TicketDetail({ ticketId, onBack }: { ticketId: number; onBack: () => void }) {
  const [reply, setReply] = useState("");
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery<{ ticket: any; replies: any[] }>({
    queryKey: ["user-ticket-detail", ticketId],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/support/tickets/${ticketId}`, { headers: authHeaders() });
      if (!r.ok) throw new Error();
      return r.json();
    },
    refetchInterval: 15000,
  });

  const replyMut = useMutation({
    mutationFn: async () => {
      const r = await fetch(`${BASE}/api/support/tickets/${ticketId}/reply`, {
        method: "POST", headers: authHeaders(), body: JSON.stringify({ message: reply }),
      });
      if (!r.ok) throw new Error();
    },
    onSuccess: () => {
      setReply("");
      qc.invalidateQueries({ queryKey: ["user-ticket-detail", ticketId] });
      toast({ title: "Respuesta enviada" });
    },
    onError: () => toast({ title: "Error al enviar", variant: "destructive" }),
  });

  if (isLoading) return <div className="flex items-center justify-center py-20"><RefreshCw className="w-6 h-6 animate-spin text-primary" /></div>;
  if (!data) return null;

  const { ticket, replies } = data;
  const cfg = STATUS_CONFIG[ticket.status] ?? STATUS_CONFIG.open;
  const StatusIcon = cfg.icon;
  const isClosed = ticket.status === "closed" || ticket.status === "resolved";

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ChevronLeft className="w-4 h-4" /> Volver a mis tickets
      </button>
      <div className="border border-border rounded-xl overflow-hidden">
        <div className="p-5 border-b border-border bg-muted/20">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-semibold text-lg">{ticket.subject}</h2>
            <span className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border flex-shrink-0", cfg.color)}>
              <StatusIcon className="w-3 h-3" /> {cfg.label}
            </span>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Creado: {new Date(ticket.created_at).toLocaleString("es")} · Prioridad: {PRIORITY_OPTIONS.find(p => p.value === ticket.priority)?.label}
          </div>
        </div>

        <div className="p-5 space-y-4 max-h-96 overflow-y-auto">
          {/* Original message */}
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 text-xs font-bold text-primary">Yo</div>
            <div className="flex-1">
              <div className="bg-muted/30 rounded-xl rounded-tl-sm p-4 text-sm leading-relaxed">{ticket.message}</div>
              <div className="text-[10px] text-muted-foreground mt-1">{new Date(ticket.created_at).toLocaleString("es")}</div>
            </div>
          </div>

          {replies.map((r: any) => (
            <div key={r.id} className={cn("flex gap-3", r.sender_type === "user" ? "" : "flex-row-reverse")}>
              <div className={cn("w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold",
                r.sender_type === "admin" ? "bg-violet-500/20 text-violet-400" : "bg-primary/20 text-primary"
              )}>
                {r.sender_type === "admin" ? "SA" : "Yo"}
              </div>
              <div className={cn("flex-1 max-w-[85%]", r.sender_type !== "user" ? "items-end" : "")}>
                <div className={cn("rounded-xl p-4 text-sm leading-relaxed",
                  r.sender_type === "admin" ? "bg-violet-500/10 rounded-tr-sm border border-violet-500/20" : "bg-muted/30 rounded-tl-sm"
                )}>
                  {r.sender_type === "admin" && (
                    <div className="text-xs font-semibold text-violet-400 mb-1.5">Soporte OmniFlow</div>
                  )}
                  {r.message}
                </div>
                <div className="text-[10px] text-muted-foreground mt-1">{new Date(r.created_at).toLocaleString("es")}</div>
              </div>
            </div>
          ))}
        </div>

        {!isClosed && (
          <div className="p-4 border-t border-border">
            <div className="flex gap-2">
              <textarea
                value={reply} onChange={e => setReply(e.target.value)}
                placeholder="Escribir respuesta..."
                rows={3}
                className="flex-1 px-3 py-2.5 bg-muted/50 border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={() => replyMut.mutate()}
                disabled={!reply.trim() || replyMut.isPending}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg disabled:opacity-50 flex items-center gap-1.5 text-sm"
              >
                {replyMut.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}
        {isClosed && (
          <div className="p-4 border-t border-border bg-muted/20 text-sm text-muted-foreground text-center">
            Este ticket está cerrado. Si necesitás más ayuda, abrí un nuevo ticket.
          </div>
        )}
      </div>
    </div>
  );
}

export default function SupportTickets() {
  const [showNew, setShowNew] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery<{ data: any[] }>({
    queryKey: ["user-tickets"],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/support/tickets`, { headers: authHeaders() });
      if (!r.ok) throw new Error();
      return r.json();
    },
  });

  const tickets = data?.data ?? [];

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {selectedId ? (
          <TicketDetail ticketId={selectedId} onBack={() => setSelectedId(null)} />
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold">Soporte</h1>
                <p className="text-sm text-muted-foreground mt-0.5">Enviá tus consultas o problemas al equipo de OmniFlow</p>
              </div>
              <button
                onClick={() => setShowNew(true)}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90"
              >
                <Plus className="w-4 h-4" /> Nuevo ticket
              </button>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-16"><RefreshCw className="w-6 h-6 animate-spin text-primary" /></div>
            ) : tickets.length === 0 ? (
              <div className="border border-dashed border-border rounded-2xl p-12 text-center">
                <Ticket className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                <p className="font-medium mb-1">Sin tickets de soporte</p>
                <p className="text-sm text-muted-foreground mb-4">Si tenés algún problema o consulta, creá un ticket y te responderemos a la brevedad.</p>
                <button
                  onClick={() => setShowNew(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm"
                >
                  <Plus className="w-4 h-4" /> Crear primer ticket
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {tickets.map((t: any) => {
                  const cfg = STATUS_CONFIG[t.status] ?? STATUS_CONFIG.open;
                  const StatusIcon = cfg.icon;
                  const hasAdminReply = Number(t.admin_replies) > 0;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setSelectedId(t.id)}
                      className="w-full text-left p-4 border border-border rounded-xl hover:bg-muted/30 transition-all hover:border-primary/30 group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium truncate">{t.subject}</span>
                            {hasAdminReply && (
                              <span className="flex-shrink-0 text-xs bg-violet-500/10 text-violet-400 border border-violet-500/20 px-1.5 py-0.5 rounded">
                                Respondido
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground flex items-center gap-2">
                            <span>{new Date(t.created_at).toLocaleDateString("es")}</span>
                            {Number(t.reply_count) > 0 && (
                              <><span>·</span><MessageSquare className="w-3 h-3" /><span>{t.reply_count} mensajes</span></>
                            )}
                          </div>
                        </div>
                        <span className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border flex-shrink-0", cfg.color)}>
                          <StatusIcon className="w-3 h-3" /> {cfg.label}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
      {showNew && <NewTicketModal onClose={() => setShowNew(false)} onCreated={() => qc.invalidateQueries({ queryKey: ["user-tickets"] })} />}
    </AppLayout>
  );
}
