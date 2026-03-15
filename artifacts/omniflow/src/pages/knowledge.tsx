import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookOpen, Plus, Search, HelpCircle, Package, Shield, FileText, File, Trash2, Pencil, ChevronRight, BarChart2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem("omniflow_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchKnowledge() {
  const res = await fetch(`${BASE}/api/knowledge`, { headers: authHeaders() });
  return res.json();
}

const CATEGORY_ICONS: Record<string, any> = {
  faq: HelpCircle, product: Package, policy: Shield, script: FileText, document: File,
};
const CATEGORY_LABELS: Record<string, string> = {
  faq: "Preguntas frecuentes", product: "Producto", policy: "Política", script: "Script de ventas", document: "Documento",
};
const CATEGORY_COLORS: Record<string, string> = {
  faq: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  product: "bg-green-500/10 text-green-400 border-green-500/20",
  policy: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  script: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  document: "bg-orange-500/10 text-orange-400 border-orange-500/20",
};

const CATEGORIES = [
  { value: "faq", label: "Preguntas frecuentes (FAQ)" },
  { value: "product", label: "Producto" },
  { value: "policy", label: "Política" },
  { value: "script", label: "Script de ventas" },
  { value: "document", label: "Documento" },
];

function relTime(date: string) {
  try { return formatDistanceToNow(new Date(date), { addSuffix: true, locale: es }); }
  catch { return "—"; }
}

function ArticleForm({
  onSubmit,
  defaultValues,
  isPending,
  submitLabel,
}: {
  onSubmit: (data: any) => void;
  defaultValues?: any;
  isPending: boolean;
  submitLabel: string;
}) {
  const merged = { category: "faq", ...defaultValues };
  const { register, handleSubmit, setValue } = useForm({ defaultValues: merged });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-2">
      <div className="space-y-1.5">
        <Label>Título *</Label>
        <Input {...register("title", { required: true })} placeholder="Cómo conectar la API de WhatsApp Business" />
      </div>
      <div className="space-y-1.5">
        <Label>Categoría</Label>
        <Select
          onValueChange={(v) => setValue("category", v)}
          defaultValue={merged.category}
        >
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Contenido *</Label>
        <Textarea {...register("content", { required: true })} placeholder="Contenido detallado o respuesta..." rows={6} />
      </div>
      <div className="space-y-1.5">
        <Label>Etiquetas (separadas por coma)</Label>
        <Input {...register("tags")} placeholder="precios, onboarding, configuración" />
      </div>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Guardando..." : submitLabel}
      </Button>
    </form>
  );
}

export default function Knowledge() {
  const [createOpen, setCreateOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<any | null>(null);
  const [viewEntry, setViewEntry] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useQuery({ queryKey: ["knowledge"], queryFn: fetchKnowledge });

  const createMutation = useMutation({
    mutationFn: async (body: any) => {
      const payload = { ...body, tags: body.tags?.split(",").map((s: string) => s.trim()).filter(Boolean) ?? [] };
      const res = await fetch(`${BASE}/api/knowledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? `HTTP ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["knowledge"] });
      setCreateOpen(false);
      toast({ title: "Entrada agregada a la base de conocimiento" });
    },
    onError: (err: any) => toast({ title: "Error al guardar", description: err?.message, variant: "destructive" }),
  });

  const editMutation = useMutation({
    mutationFn: async ({ id, body }: { id: number; body: any }) => {
      const payload = { ...body, tags: body.tags?.split?.(",").map((s: string) => s.trim()).filter(Boolean) ?? body.tags ?? [] };
      const res = await fetch(`${BASE}/api/knowledge/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? `HTTP ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["knowledge"] });
      setEditEntry(null);
      toast({ title: "Entrada actualizada" });
    },
    onError: (err: any) => toast({ title: "Error al editar", description: err?.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`${BASE}/api/knowledge/${id}`, { method: "DELETE", headers: authHeaders() });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["knowledge"] });
      setViewEntry(null);
      toast({ title: "Entrada eliminada" });
    },
    onError: () => toast({ title: "Error al eliminar", variant: "destructive" }),
  });

  const entries = (data?.data ?? []).filter((e: any) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery || e.title.toLowerCase().includes(q) || e.content.toLowerCase().includes(q) || (e.tags ?? []).some((t: string) => t.toLowerCase().includes(q));
    const matchesCategory = !category || e.category === category;
    return matchesSearch && matchesCategory;
  });

  const totalEntries = data?.data?.length ?? 0;
  const totalUses = (data?.data ?? []).reduce((s: number, e: any) => s + (e.usageCount ?? 0), 0);

  return (
    <AppLayout>
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Base de conocimiento</h1>
            <p className="text-sm text-muted-foreground mt-1">Contenido que usa la IA para responder a tus contactos</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex gap-4 text-center">
              <div className="px-4 py-2 rounded-lg bg-muted/30">
                <div className="text-lg font-bold text-foreground">{totalEntries}</div>
                <div className="text-xs text-muted-foreground">Artículos</div>
              </div>
              <div className="px-4 py-2 rounded-lg bg-muted/30">
                <div className="text-lg font-bold text-primary">{totalUses}</div>
                <div className="text-xs text-muted-foreground">Usos por IA</div>
              </div>
            </div>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2"><Plus className="w-4 h-4" /> Agregar entrada</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Agregar al conocimiento</DialogTitle></DialogHeader>
                <ArticleForm
                  onSubmit={(d) => createMutation.mutate(d)}
                  isPending={createMutation.isPending}
                  submitLabel="Agregar a la base de conocimiento"
                />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-border flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar en la base de conocimiento..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          </div>
          <Select value={category ?? "all"} onValueChange={(v) => setCategory(v === "all" ? null : v)}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Categoría" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las categorías</SelectItem>
              {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-auto p-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {entries.map((entry: any) => {
                const Icon = CATEGORY_ICONS[entry.category] ?? File;
                const colorClass = CATEGORY_COLORS[entry.category] ?? "";
                const tagsArr = Array.isArray(entry.tags) ? entry.tags : [];
                return (
                  <Card
                    key={entry.id}
                    className="bg-card border-border hover:border-primary/30 transition-colors group cursor-pointer"
                    onClick={() => setViewEntry(entry)}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className={cn("p-2 rounded-lg border mt-0.5 flex-shrink-0", colorClass)}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-medium text-foreground group-hover:text-primary transition-colors line-clamp-2 text-sm">{entry.title}</h3>
                            <span className={cn("text-[10px] px-2 py-0.5 rounded-full border mt-1 inline-block", colorClass)}>
                              {CATEGORY_LABELS[entry.category] ?? entry.category}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" onClick={e => e.stopPropagation()}>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditEntry(entry)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => deleteMutation.mutate(entry.id)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground line-clamp-3">{entry.content}</p>
                      <div className="flex items-center justify-between mt-3">
                        <div className="flex gap-1.5 flex-wrap flex-1 min-w-0">
                          {tagsArr.slice(0, 3).map((tag: string) => (
                            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">#{tag}</span>
                          ))}
                          {tagsArr.length > 3 && <span className="text-[10px] text-muted-foreground">+{tagsArr.length - 3}</span>}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground flex-shrink-0 ml-2">
                          <BarChart2 className="w-3 h-3" />
                          {entry.usageCount ?? 0} usos
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/50">
                        <span className="text-[10px] text-muted-foreground">{entry.createdAt ? relTime(entry.createdAt) : ""}</span>
                        <span className="text-[10px] text-primary flex items-center gap-0.5 group-hover:gap-1 transition-all">
                          Ver completo <ChevronRight className="w-3 h-3" />
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {entries.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center h-64 text-muted-foreground">
                  <BookOpen className="w-12 h-12 opacity-40 mb-3" />
                  <p>{searchQuery ? "Sin resultados para tu búsqueda" : "Aún no hay entradas. ¡Agrega la primera!"}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* View article dialog */}
      {viewEntry && (
        <Dialog open={!!viewEntry} onOpenChange={() => setViewEntry(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className={cn("p-2 rounded-lg border", CATEGORY_COLORS[viewEntry.category] ?? "")}>
                  {(() => { const Icon = CATEGORY_ICONS[viewEntry.category] ?? File; return <Icon className="w-4 h-4" />; })()}
                </div>
                <span className={cn("text-xs px-2 py-0.5 rounded-full border", CATEGORY_COLORS[viewEntry.category] ?? "")}>
                  {CATEGORY_LABELS[viewEntry.category] ?? viewEntry.category}
                </span>
              </div>
              <DialogTitle className="text-lg">{viewEntry.title}</DialogTitle>
            </DialogHeader>
            <div className="mt-2 space-y-4">
              <div className="bg-muted/20 rounded-xl p-4 text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                {viewEntry.content}
              </div>
              {(Array.isArray(viewEntry.tags) ? viewEntry.tags : []).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {(Array.isArray(viewEntry.tags) ? viewEntry.tags : []).map((tag: string) => (
                    <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">#{tag}</span>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border">
                <span className="flex items-center gap-1"><BarChart2 className="w-3 h-3" /> Usado {viewEntry.usageCount ?? 0} veces por la IA</span>
                <span>{viewEntry.createdAt ? relTime(viewEntry.createdAt) : ""}</span>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={() => { setViewEntry(null); setEditEntry(viewEntry); }}>
                  <Pencil className="w-3.5 h-3.5 mr-1.5" /> Editar
                </Button>
                <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate(viewEntry.id)} disabled={deleteMutation.isPending}>
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Eliminar
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit article dialog */}
      {editEntry && (
        <Dialog open={!!editEntry} onOpenChange={() => setEditEntry(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Editar entrada</DialogTitle></DialogHeader>
            <ArticleForm
              defaultValues={{
                title: editEntry.title,
                category: editEntry.category,
                content: editEntry.content,
                tags: Array.isArray(editEntry.tags) ? editEntry.tags.join(", ") : editEntry.tags ?? "",
              }}
              onSubmit={(d) => editMutation.mutate({ id: editEntry.id, body: d })}
              isPending={editMutation.isPending}
              submitLabel="Guardar cambios"
            />
          </DialogContent>
        </Dialog>
      )}
    </AppLayout>
  );
}
