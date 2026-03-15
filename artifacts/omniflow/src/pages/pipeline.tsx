import { useState, useEffect, useCallback, useRef } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useListPipelines, useListDeals, useListContacts } from "@workspace/api-client-react";
import { useUpdateDeal, useCreateDeal, useDeleteDeal } from "@/hooks/use-omniflow";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { formatCurrency, formatShortDate } from "@/lib/utils";
import {
  MoreHorizontal, Plus, Trash2, Trophy, XCircle, Calendar, User, Tag, DollarSign,
  StickyNote, Send, ChevronRight, TrendingUp, Target, AlertCircle, Search, X,
  BarChart3, RefreshCw, Pencil, Check, Download,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const API = "/api";

/* ── helpers ──────────────────────────────────────────────── */
function getInitials(name: string) {
  return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
}
function isOverdue(date: string | null | undefined) {
  if (!date) return false;
  return new Date(date) < new Date();
}
function daysUntil(date: string | null | undefined) {
  if (!date) return null;
  const d = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
  return d;
}

const STAGE_ICONS: Record<string, string> = {
  prospecting: "🔍", qualification: "✅", proposal: "📄",
  negotiation: "🤝", closed_won: "🏆", closed_lost: "❌",
};

/* ── Deal card ────────────────────────────────────────────── */
function DealCard({ deal, stages, onSelect }: { deal: any; stages: any[]; onSelect: (d: any) => void }) {
  const stage = stages.find(s => s.id === deal.stage);
  const days = daysUntil(deal.expectedCloseDate);
  const overdue = isOverdue(deal.expectedCloseDate);
  const isWon = deal.stage === "closed_won";
  const isLost = deal.stage === "closed_lost";

  return (
    <div
      className={`mb-3 rounded-xl border transition-all cursor-pointer group
        ${isWon ? "border-emerald-500/30 bg-emerald-500/5" : ""}
        ${isLost ? "border-red-500/20 bg-red-500/5" : ""}
        ${!isWon && !isLost ? "border-border bg-muted/30 hover:border-primary/30 hover:bg-muted/60" : ""}
      `}
      onClick={() => onSelect(deal)}
    >
      {/* color top bar */}
      <div className="h-0.5 rounded-t-xl w-full" style={{ backgroundColor: stage?.color || "#6366f1" }} />

      <div className="p-4 pb-3">
        <div className="flex items-start justify-between mb-1">
          <h4 className="font-semibold text-sm leading-tight text-foreground/90 flex-1 mr-2 line-clamp-2">{deal.title}</h4>
          {isWon && <Trophy className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
          {isLost && <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
        </div>

        <div className="text-lg font-bold font-display text-foreground mb-3">
          {formatCurrency(deal.value)}
        </div>

        {/* probability bar */}
        {!isWon && !isLost && (
          <div className="mb-3">
            <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
              <span>Probabilidad</span>
              <span>{deal.probability}%</span>
            </div>
            <div className="h-1 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${deal.probability}%`, backgroundColor: stage?.color || "#6366f1" }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center text-[9px] font-bold text-primary">
              {deal.contactName && deal.contactName !== "—" ? getInitials(deal.contactName) : "?"}
            </div>
            <span className="truncate max-w-[90px]">{deal.contactName || "—"}</span>
          </div>
          {deal.expectedCloseDate && (
            <div className={`flex items-center gap-1 ${overdue && !isWon && !isLost ? "text-red-400" : ""}`}>
              <Calendar className="w-3 h-3" />
              <span>
                {overdue && !isWon && !isLost
                  ? `${Math.abs(days!)}d atrasado`
                  : days !== null && days <= 7 && !isWon && !isLost
                  ? `${days}d`
                  : formatShortDate(deal.expectedCloseDate)}
              </span>
            </div>
          )}
        </div>

        {deal.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {deal.tags.slice(0, 2).map((tag: string) => (
              <Badge key={tag} variant="outline" className="text-[10px] px-1.5 py-0 border-primary/20 bg-primary/10 text-primary/80">
                {tag}
              </Badge>
            ))}
            {deal.tags.length > 2 && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-border text-muted-foreground">
                +{deal.tags.length - 2}
              </Badge>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Deal Detail Panel ────────────────────────────────────── */
function DealPanel({
  deal, stages, teamMembers, onClose, onUpdate, onDelete,
}: {
  deal: any; stages: any[]; teamMembers: any[];
  onClose: () => void; onUpdate: (id: number, data: any) => void; onDelete: (id: number) => void;
}) {
  const [tab, setTab] = useState("details");
  const [editField, setEditField] = useState<string | null>(null);
  const [localDeal, setLocalDeal] = useState<any>(deal);
  const [notes, setNotes] = useState<any[]>([]);
  const [noteInput, setNoteInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [contactSearch, setContactSearch] = useState(deal.contactName || "");
  const [contactResults, setContactResults] = useState<any[]>([]);
  const [showContactSearch, setShowContactSearch] = useState(false);
  const contactTimer = useRef<any>(null);

  useEffect(() => {
    setLocalDeal(deal);
    setContactSearch(deal.contactName || "");
    fetchNotes();
  }, [deal.id]);

  const fetchNotes = async () => {
    const r = await fetch(`${API}/deals/${deal.id}/notes`);
    if (r.ok) setNotes(await r.json());
  };

  const save = async (field: string, value: any) => {
    setSaving(true);
    const payload: any = { [field]: value };
    if (field === "value") payload.value = Number(value);
    if (field === "probability") payload.probability = Number(value);
    onUpdate(deal.id, payload);
    setEditField(null);
    setSaving(false);
  };

  const markWon = () => {
    onUpdate(deal.id, { stage: "closed_won", probability: 100 });
    setLocalDeal((d: any) => ({ ...d, stage: "closed_won", probability: 100 }));
  };
  const markLost = () => {
    onUpdate(deal.id, { stage: "closed_lost", probability: 0 });
    setLocalDeal((d: any) => ({ ...d, stage: "closed_lost", probability: 0 }));
  };

  const searchContacts = (q: string) => {
    setContactSearch(q);
    clearTimeout(contactTimer.current);
    if (q.length < 2) { setContactResults([]); return; }
    contactTimer.current = setTimeout(async () => {
      const r = await fetch(`${API}/contacts?search=${encodeURIComponent(q)}&limit=8`);
      if (r.ok) {
        const res = await r.json();
        setContactResults(res.data || []);
      }
    }, 300);
  };

  const selectContact = (contact: any) => {
    const name = `${contact.firstName} ${contact.lastName}`.trim();
    setContactSearch(name);
    setLocalDeal((d: any) => ({ ...d, contactId: contact.id, contactName: name }));
    onUpdate(deal.id, { contactId: contact.id });
    setContactResults([]);
    setShowContactSearch(false);
  };

  const addNote = async () => {
    if (!noteInput.trim()) return;
    const r = await fetch(`${API}/deals/${deal.id}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: noteInput, authorName: "Agente" }),
    });
    if (r.ok) {
      setNoteInput("");
      fetchNotes();
    }
  };

  const deleteNote = async (noteId: number) => {
    await fetch(`${API}/deals/${deal.id}/notes/${noteId}`, { method: "DELETE" });
    fetchNotes();
  };

  const currentStage = stages.find(s => s.id === localDeal.stage);
  const isWon = localDeal.stage === "closed_won";
  const isLost = localDeal.stage === "closed_lost";

  return (
    <motion.div
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", damping: 28, stiffness: 320 }}
      className="fixed inset-y-0 right-0 w-[440px] bg-[#0e0e1a] border-l border-border flex flex-col z-50 shadow-2xl"
    >
      {/* Header */}
      <div className="p-5 border-b border-border space-y-3">
        <div className="flex items-start gap-2">
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground mt-0.5 shrink-0">
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            {editField === "title" ? (
              <Input
                autoFocus
                defaultValue={localDeal.title}
                className="text-lg font-bold h-8 bg-muted/50"
                onBlur={e => save("title", e.target.value)}
                onKeyDown={e => e.key === "Enter" && save("title", (e.target as HTMLInputElement).value)}
              />
            ) : (
              <h2
                className="text-lg font-bold font-display text-foreground cursor-pointer hover:text-primary transition-colors leading-tight"
                onClick={() => setEditField("title")}
              >
                {localDeal.title}
                <Pencil className="inline w-3.5 h-3.5 ml-2 opacity-40" />
              </h2>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0"><MoreHorizontal className="w-4 h-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="text-red-400 focus:text-red-400" onClick={() => { onDelete(deal.id); onClose(); }}>
                <Trash2 className="w-4 h-4 mr-2" /> Eliminar deal
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Stage badge */}
        <div className="flex items-center gap-2 pl-7">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: currentStage?.color }} />
          <Select value={localDeal.stage} onValueChange={v => { setLocalDeal((d: any) => ({ ...d, stage: v })); save("stage", v); }}>
            <SelectTrigger className="h-7 w-auto border-border bg-muted/50 text-xs gap-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {stages.map(s => (
                <SelectItem key={s.id} value={s.id}>
                  <span className="flex items-center gap-2">
                    <span>{STAGE_ICONS[s.id] || "•"}</span> {s.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Won / Lost actions */}
        {!isWon && !isLost && (
          <div className="flex gap-2 pl-7">
            <Button size="sm" onClick={markWon} className="flex-1 bg-emerald-600/20 hover:bg-emerald-600/40 border border-emerald-500/30 text-emerald-400 text-xs h-8">
              <Trophy className="w-3.5 h-3.5 mr-1.5" /> Marcar Ganado
            </Button>
            <Button size="sm" onClick={markLost} className="flex-1 bg-red-600/10 hover:bg-red-600/20 border border-red-500/20 text-red-400 text-xs h-8">
              <XCircle className="w-3.5 h-3.5 mr-1.5" /> Marcar Perdido
            </Button>
          </div>
        )}
        {isWon && (
          <div className="pl-7 flex items-center gap-2 text-emerald-400 text-sm font-medium">
            <Trophy className="w-4 h-4" /> Deal Ganado 🎉
          </div>
        )}
        {isLost && (
          <div className="pl-7 flex items-center gap-2 text-red-400 text-sm font-medium">
            <XCircle className="w-4 h-4" /> Deal Perdido
          </div>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab} className="flex-1 flex flex-col overflow-hidden">
        <TabsList className="mx-5 mt-3 mb-0 bg-muted/50 shrink-0">
          <TabsTrigger value="details" className="flex-1 text-xs">Detalles</TabsTrigger>
          <TabsTrigger value="notes" className="flex-1 text-xs">Notas {notes.length > 0 && `(${notes.length})`}</TabsTrigger>
        </TabsList>

        {/* Details tab */}
        <TabsContent value="details" className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar mt-0">
          {/* Value */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5" /> Valor del deal
            </Label>
            {editField === "value" ? (
              <Input
                autoFocus type="number" min="0"
                defaultValue={localDeal.value}
                className="bg-muted/50"
                onBlur={e => { save("value", e.target.value); setLocalDeal((d: any) => ({ ...d, value: Number(e.target.value) })); }}
                onKeyDown={e => e.key === "Enter" && save("value", (e.target as HTMLInputElement).value)}
              />
            ) : (
              <div className="text-2xl font-bold font-display text-foreground cursor-pointer hover:text-primary" onClick={() => setEditField("value")}>
                {formatCurrency(localDeal.value)} <Pencil className="inline w-3.5 h-3.5 opacity-40" />
              </div>
            )}
          </div>

          {/* Probability */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5" /> Probabilidad de cierre
            </Label>
            {editField === "probability" ? (
              <Input
                autoFocus type="number" min="0" max="100"
                defaultValue={localDeal.probability}
                className="bg-muted/50"
                onBlur={e => { save("probability", e.target.value); setLocalDeal((d: any) => ({ ...d, probability: Number(e.target.value) })); }}
                onKeyDown={e => e.key === "Enter" && save("probability", (e.target as HTMLInputElement).value)}
              />
            ) : (
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-sm font-medium cursor-pointer hover:text-primary" onClick={() => setEditField("probability")}>
                    {localDeal.probability}% <Pencil className="inline w-3 h-3 opacity-40" />
                  </span>
                  <span className="text-xs text-muted-foreground">Forecast: {formatCurrency(localDeal.value * localDeal.probability / 100)}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${localDeal.probability}%` }} />
                </div>
              </div>
            )}
          </div>

          {/* Contact */}
          <div className="relative">
            <Label className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> Contacto
            </Label>
            <div className="relative">
              <Input
                value={contactSearch}
                onChange={e => { searchContacts(e.target.value); setShowContactSearch(true); }}
                onFocus={() => setShowContactSearch(true)}
                className="bg-muted/50 pr-8"
                placeholder="Buscar contacto..."
              />
              <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            </div>
            {showContactSearch && contactResults.length > 0 && (
              <div className="absolute z-50 top-full mt-1 w-full bg-[#1a1a2e] border border-border rounded-lg shadow-xl overflow-hidden">
                {contactResults.map((c: any) => (
                  <button
                    key={c.id}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 flex items-center gap-2"
                    onClick={() => selectContact(c)}
                  >
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                      {getInitials(`${c.firstName} ${c.lastName}`)}
                    </div>
                    <div>
                      <div className="font-medium">{c.firstName} {c.lastName}</div>
                      <div className="text-xs text-muted-foreground">{c.email}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Expected close date */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> Fecha de cierre estimada
            </Label>
            <Input
              type="date"
              defaultValue={localDeal.expectedCloseDate ? new Date(localDeal.expectedCloseDate).toISOString().split("T")[0] : ""}
              className="bg-muted/50"
              onChange={e => {
                save("expectedCloseDate", e.target.value ? new Date(e.target.value).toISOString() : null);
                setLocalDeal((d: any) => ({ ...d, expectedCloseDate: e.target.value }));
              }}
            />
            {localDeal.expectedCloseDate && isOverdue(localDeal.expectedCloseDate) && !isWon && !isLost && (
              <p className="text-xs text-red-400 mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Fecha vencida</p>
            )}
          </div>

          {/* Assigned to */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> Asignado a
            </Label>
            <Select
              value={localDeal.assignedToId?.toString() || "none"}
              onValueChange={v => {
                const val = v === "none" ? null : Number(v);
                setLocalDeal((d: any) => ({ ...d, assignedToId: val }));
                save("assignedToId", val);
              }}
            >
              <SelectTrigger className="bg-muted/50 border-border">
                <SelectValue placeholder="Sin asignar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin asignar</SelectItem>
                {teamMembers.map((m: any) => (
                  <SelectItem key={m.id} value={m.id.toString()}>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${m.status === "active" ? "bg-emerald-400" : "bg-amber-400"}`} />
                      {m.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Tags */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" /> Tags
            </Label>
            {editField === "tags" ? (
              <Input
                autoFocus
                defaultValue={(localDeal.tags || []).join(", ")}
                className="bg-muted/50"
                placeholder="enterprise, saas, priority"
                onBlur={e => {
                  const t = e.target.value.split(",").map((x: string) => x.trim()).filter(Boolean);
                  save("tags", t); setLocalDeal((d: any) => ({ ...d, tags: t }));
                }}
                onKeyDown={e => e.key === "Enter" && (() => {
                  const t = (e.target as HTMLInputElement).value.split(",").map((x: string) => x.trim()).filter(Boolean);
                  save("tags", t); setLocalDeal((d: any) => ({ ...d, tags: t }));
                })()}
              />
            ) : (
              <div
                className="flex flex-wrap gap-1.5 min-h-[32px] p-2 rounded-lg bg-muted/30 border border-border cursor-pointer hover:border-primary/30"
                onClick={() => setEditField("tags")}
              >
                {(localDeal.tags || []).length > 0
                  ? (localDeal.tags || []).map((t: string) => (
                    <Badge key={t} variant="outline" className="text-xs border-primary/30 bg-primary/10 text-primary">{t}</Badge>
                  ))
                  : <span className="text-xs text-muted-foreground">Agregar tags...</span>
                }
              </div>
            )}
          </div>

          {/* Description */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1.5">
              <StickyNote className="w-3.5 h-3.5" /> Descripción
            </Label>
            <Textarea
              defaultValue={localDeal.description || ""}
              rows={3}
              className="bg-muted/50 border-border resize-none text-sm"
              placeholder="Detalles del deal, contexto, próximos pasos..."
              onBlur={e => { if (e.target.value !== (localDeal.description || "")) save("description", e.target.value); }}
            />
          </div>

          {/* Metadata */}
          <div className="pt-2 border-t border-border text-xs text-muted-foreground space-y-1">
            <div>Creado: {deal.createdAt ? new Date(deal.createdAt).toLocaleDateString("es-AR") : "—"}</div>
            <div>Actualizado: {deal.updatedAt ? new Date(deal.updatedAt).toLocaleDateString("es-AR") : "—"}</div>
          </div>
        </TabsContent>

        {/* Notes tab */}
        <TabsContent value="notes" className="flex-1 overflow-y-auto flex flex-col mt-0">
          <div className="flex-1 overflow-y-auto p-5 space-y-3 custom-scrollbar">
            {notes.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-sm">
                <StickyNote className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p>No hay notas aún</p>
              </div>
            )}
            {notes.map((note: any) => (
              <div key={note.id} className="rounded-lg bg-muted/30 border border-border p-3 group">
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-medium text-primary">{note.author_name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(note.created_at).toLocaleDateString("es-AR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <button
                      onClick={() => deleteNote(note.id)}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-red-400 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-foreground/80 whitespace-pre-wrap">{note.content}</p>
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-border flex gap-2">
            <Textarea
              value={noteInput}
              onChange={e => setNoteInput(e.target.value)}
              placeholder="Agregar nota..."
              rows={2}
              className="flex-1 bg-muted/50 border-border resize-none text-sm"
              onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) addNote(); }}
            />
            <Button size="icon" className="self-end" onClick={addNote} disabled={!noteInput.trim()}>
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}

/* ── Create Deal Form ─────────────────────────────────────── */
function CreateDealDialog({ pipeline, open, onOpenChange, onSuccess }: { pipeline: any; open: boolean; onOpenChange: (v: boolean) => void; onSuccess: () => void }) {
  const createDeal = useCreateDeal();
  const { register, handleSubmit, reset, setValue, watch } = useForm();
  const [contactSearch, setContactSearch] = useState("");
  const [contactResults, setContactResults] = useState<any[]>([]);
  const searchTimer = useRef<any>(null);

  const searchContacts = (q: string) => {
    setContactSearch(q);
    clearTimeout(searchTimer.current);
    if (q.length < 2) { setContactResults([]); return; }
    searchTimer.current = setTimeout(async () => {
      const r = await fetch(`${API}/contacts?search=${encodeURIComponent(q)}&limit=6`);
      if (r.ok) { const res = await r.json(); setContactResults(res.data || []); }
    }, 300);
  };

  const selectContact = (c: any) => {
    setValue("contactId", c.id);
    setContactSearch(`${c.firstName} ${c.lastName}`.trim());
    setContactResults([]);
  };

  const onSubmit = (values: any) => {
    createDeal.mutate({
      ...values,
      stage: values.stage || pipeline?.stages?.[0]?.id,
      pipelineId: pipeline?.id,
      value: Number(values.value || 0),
      probability: Number(values.probability || 50),
    }, {
      onSuccess: () => { onOpenChange(false); reset(); setContactSearch(""); onSuccess(); },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-[#0e0e1a] border-border">
        <DialogHeader><DialogTitle className="font-display">Nuevo Deal</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-2">
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5">Título del Deal *</Label>
            <Input {...register("title", { required: true })} className="bg-muted/50" placeholder="Ej: Licencia Enterprise ACME Corp" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5">Valor ($) *</Label>
              <Input {...register("value", { required: true })} type="number" min="0" className="bg-muted/50" placeholder="25000" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5">Probabilidad (%)</Label>
              <Input {...register("probability")} type="number" min="0" max="100" defaultValue="50" className="bg-muted/50" />
            </div>
          </div>

          <div>
            <Label className="text-xs text-muted-foreground mb-1.5">Etapa</Label>
            <Select onValueChange={v => setValue("stage", v)} defaultValue={pipeline?.stages?.[0]?.id}>
              <SelectTrigger className="bg-muted/50 border-border"><SelectValue /></SelectTrigger>
              <SelectContent>
                {pipeline?.stages?.filter((s: any) => !["closed_won", "closed_lost"].includes(s.id)).map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>{STAGE_ICONS[s.id] || "•"} {s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="relative">
            <Label className="text-xs text-muted-foreground mb-1.5">Contacto</Label>
            <div className="relative">
              <Input
                value={contactSearch}
                onChange={e => searchContacts(e.target.value)}
                className="bg-muted/50 pr-8"
                placeholder="Buscar contacto existente..."
              />
              <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            </div>
            {contactResults.length > 0 && (
              <div className="absolute z-50 top-full mt-1 w-full bg-[#1a1a2e] border border-border rounded-lg shadow-xl">
                {contactResults.map((c: any) => (
                  <button key={c.id} type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 flex items-center gap-2" onClick={() => selectContact(c)}>
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                      {getInitials(`${c.firstName} ${c.lastName}`)}
                    </div>
                    <div>
                      <div className="font-medium">{c.firstName} {c.lastName}</div>
                      <div className="text-xs text-muted-foreground">{c.email}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
            <input type="hidden" {...register("contactId")} />
            {!watch("contactId") && contactSearch && (
              <p className="text-[10px] text-amber-400 mt-1">Si no existe, se creará un contacto nuevo con este nombre.</p>
            )}
            {!watch("contactId") && contactSearch && <input type="hidden" {...register("contactName")} value={contactSearch} />}
          </div>

          <div>
            <Label className="text-xs text-muted-foreground mb-1.5">Fecha de cierre estimada</Label>
            <Input {...register("expectedCloseDate")} type="date" className="bg-muted/50" />
          </div>

          <div>
            <Label className="text-xs text-muted-foreground mb-1.5">Tags (separados por coma)</Label>
            <Input {...register("tags")} className="bg-muted/50" placeholder="enterprise, saas, priority" />
          </div>

          <Button type="submit" className="w-full" disabled={createDeal.isPending}>
            {createDeal.isPending ? "Creando..." : "Crear Deal"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ── Main Pipeline Page ───────────────────────────────────── */
export default function PipelinePage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<any | null>(null);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [filterAssignee, setFilterAssignee] = useState<string>("all");
  const [searchQ, setSearchQ] = useState("");

  const { data: pipelinesRes, isLoading: loadingPipelines } = useListPipelines();
  const pipeline = pipelinesRes?.data?.[0];

  const { data: dealsRes, isLoading: loadingDeals, refetch: refetchDeals } = useListDeals(
    { pipelineId: pipeline?.id, limit: 200 },
    { query: { enabled: !!pipeline?.id } }
  );

  const updateDealMutation = useUpdateDeal();
  const deleteDealMutation = useDeleteDeal();
  const qc = useQueryClient();

  useEffect(() => {
    fetch(`${API}/team-members`)
      .then(r => r.json())
      .then(res => setTeamMembers(Array.isArray(res) ? res : (res.data || [])))
      .catch(() => {});
  }, []);

  const handleDragEnd = (result: any) => {
    if (!result.destination || result.source.droppableId === result.destination.droppableId) return;
    const dealId = parseInt(result.draggableId);
    const newStage = result.destination.droppableId;
    updateDealMutation.mutate({ id: dealId, data: { stage: newStage } }, {
      onSettled: () => qc.invalidateQueries({ queryKey: ["/api/deals"] }),
    });
    if (selectedDeal?.id === dealId) setSelectedDeal((d: any) => ({ ...d, stage: newStage }));
  };

  const handleUpdate = (id: number, data: any) => {
    updateDealMutation.mutate({ id, data }, {
      onSettled: () => qc.invalidateQueries({ queryKey: ["/api/deals"] }),
    });
  };

  const handleDelete = (id: number) => {
    deleteDealMutation.mutate({ id }, {
      onSettled: () => qc.invalidateQueries({ queryKey: ["/api/deals"] }),
    });
  };

  const allDeals: any[] = dealsRes?.data || [];

  const filteredDeals = allDeals.filter(d => {
    const matchAssignee = filterAssignee === "all" || String(d.assignedToId) === filterAssignee;
    const matchSearch = !searchQ || d.title.toLowerCase().includes(searchQ.toLowerCase()) || (d.contactName || "").toLowerCase().includes(searchQ.toLowerCase());
    return matchAssignee && matchSearch;
  });

  const openDeals = allDeals.filter(d => !["closed_won", "closed_lost"].includes(d.stage));
  const wonDeals = allDeals.filter(d => d.stage === "closed_won");
  const lostDeals = allDeals.filter(d => d.stage === "closed_lost");
  const totalOpenValue = openDeals.reduce((s, d) => s + d.value, 0);
  const weightedForecast = openDeals.reduce((s, d) => s + (d.value * d.probability / 100), 0);
  const wonValue = wonDeals.reduce((s, d) => s + d.value, 0);

  const stages = pipeline?.stages || [];

  if (loadingPipelines || loadingDeals) {
    return (
      <AppLayout>
        <div className="p-6 h-full flex flex-col gap-6">
          <div className="grid grid-cols-4 gap-4">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
          <div className="flex gap-5 h-full">
            {[1,2,3,4].map(i => (
              <div key={i} className="w-80 shrink-0 space-y-3">
                <Skeleton className="h-10 w-full rounded-lg" />
                <Skeleton className="h-36 w-full rounded-xl" />
                <Skeleton className="h-36 w-full rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!pipeline) {
    return (
      <AppLayout>
        <div className="p-8 flex flex-col items-center justify-center h-full text-center">
          <BarChart3 className="w-16 h-16 text-muted-foreground/30 mb-4" />
          <h3 className="text-xl font-semibold mb-2">No hay pipelines</h3>
          <p className="text-muted-foreground">Contacta al administrador para crear un pipeline de ventas.</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="h-full flex flex-col overflow-hidden">
        {/* Stats bar */}
        <div className="px-6 pt-5 pb-4 grid grid-cols-2 sm:grid-cols-4 gap-4 shrink-0">
          {[
            { label: "Deals Abiertos", value: openDeals.length, sub: formatCurrency(totalOpenValue), icon: Target, color: "text-primary" },
            { label: "Forecast Ponderado", value: formatCurrency(weightedForecast), sub: "Basado en probabilidades", icon: TrendingUp, color: "text-blue-400" },
            { label: "Deals Ganados", value: wonDeals.length, sub: formatCurrency(wonValue), icon: Trophy, color: "text-emerald-400" },
            { label: "Deals Perdidos", value: lostDeals.length, sub: `${allDeals.length} total`, icon: XCircle, color: "text-red-400" },
          ].map(({ label, value, sub, icon: Icon, color }) => (
            <div key={label} className="rounded-xl bg-muted/30 border border-border p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">{label}</span>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <div className="text-xl font-bold font-display text-foreground">{value}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div className="px-6 pb-4 flex items-center gap-3 shrink-0">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQ}
              onChange={e => setSearchQ(e.target.value)}
              className="pl-9 bg-muted/50 border-border h-9 text-sm"
              placeholder="Buscar deals..."
            />
          </div>

          <Select value={filterAssignee} onValueChange={setFilterAssignee}>
            <SelectTrigger className="w-40 bg-muted/50 border-border h-9 text-sm">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los agentes</SelectItem>
              {teamMembers.map(m => (
                <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button variant="ghost" size="icon" className="h-9 w-9 border border-border" onClick={() => refetchDeals()}>
            <RefreshCw className="w-4 h-4" />
          </Button>

          <Button variant="outline" size="sm" className="h-9" onClick={() => window.open(`${BASE}/api/deals/export`)}>
            <Download className="w-4 h-4 mr-2" /> Exportar
          </Button>
          <Button onClick={() => setCreateOpen(true)} className="shadow-lg shadow-primary/20 h-9">
            <Plus className="w-4 h-4 mr-2" /> Nuevo Deal
          </Button>
        </div>

        {/* Kanban board */}
        <div className="flex-1 overflow-x-auto overflow-y-hidden px-6 pb-6 custom-scrollbar">
          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="flex gap-5 h-full items-start min-w-max">
              {stages.map((stage: any) => {
                const stageDeals = filteredDeals.filter(d => d.stage === stage.id);
                const stageValue = stageDeals.reduce((s, d) => s + d.value, 0);
                const isWonLostCol = ["closed_won", "closed_lost"].includes(stage.id);

                return (
                  <div key={stage.id} className="w-[300px] shrink-0 flex flex-col h-full max-h-full">
                    {/* Column header */}
                    <div className={`flex items-center justify-between mb-3 pb-2 border-b ${isWonLostCol ? "border-border" : "border-border"}`}>
                      <div className="flex items-center gap-2">
                        <span>{STAGE_ICONS[stage.id] || "•"}</span>
                        <span className={`font-semibold text-sm ${isWonLostCol ? "text-muted-foreground" : ""}`}>{stage.name}</span>
                        <Badge
                          variant="secondary"
                          className="text-[10px] px-1.5 py-0"
                          style={{ backgroundColor: `${stage.color}20`, color: stage.color }}
                        >
                          {stageDeals.length}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground font-medium">{formatCurrency(stageValue)}</span>
                    </div>

                    {/* Drop area */}
                    <Droppable droppableId={stage.id}>
                      {(provided, snapshot) => (
                        <div
                          {...provided.droppableProps}
                          ref={provided.innerRef}
                          className={`flex-1 rounded-xl p-2 transition-all overflow-y-auto custom-scrollbar min-h-[120px]
                            ${snapshot.isDraggingOver ? "bg-muted/50 border border-dashed border-border" : "bg-transparent"}`}
                        >
                          {stageDeals.map((deal: any, index: number) => (
                            <Draggable key={deal.id} draggableId={deal.id.toString()} index={index}>
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  {...provided.dragHandleProps}
                                  style={provided.draggableProps.style}
                                  className={snapshot.isDragging ? "rotate-1 scale-[1.02] z-50" : ""}
                                >
                                  <DealCard
                                    deal={deal}
                                    stages={stages}
                                    onSelect={setSelectedDeal}
                                  />
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}

                          {stageDeals.length === 0 && !snapshot.isDraggingOver && (
                            <div className="h-20 flex items-center justify-center text-muted-foreground/40 text-xs">
                              Sin deals
                            </div>
                          )}
                        </div>
                      )}
                    </Droppable>
                  </div>
                );
              })}
            </div>
          </DragDropContext>
        </div>
      </div>

      {/* Deal detail panel */}
      <AnimatePresence>
        {selectedDeal && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setSelectedDeal(null)} />
            <DealPanel
              deal={selectedDeal}
              stages={stages}
              teamMembers={teamMembers}
              onClose={() => setSelectedDeal(null)}
              onUpdate={(id, data) => {
                handleUpdate(id, data);
                setSelectedDeal((d: any) => d ? { ...d, ...data } : d);
              }}
              onDelete={handleDelete}
            />
          </>
        )}
      </AnimatePresence>

      {/* Create deal dialog */}
      <CreateDealDialog
        pipeline={pipeline}
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={() => qc.invalidateQueries({ queryKey: ["/api/deals"] })}
      />
    </AppLayout>
  );
}
