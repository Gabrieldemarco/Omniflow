import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Mail, MessageCircle, Smartphone, Zap, Bell, Plus, Send, Users, TrendingUp, BarChart2, MousePointerClick, CheckCircle2, AlertTriangle, Loader2, Info } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = localStorage.getItem("omniflow_token");
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}

async function fetchCampaigns() {
  const res = await fetch(`${BASE}/api/campaigns`, { headers: authHeaders() });
  return res.json();
}

const TYPE_ICONS: Record<string, any> = {
  email: Mail,
  whatsapp: MessageCircle,
  sms: Smartphone,
  drip: Zap,
  push: Bell,
};

const TYPE_COLORS: Record<string, string> = {
  email: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  whatsapp: "bg-green-500/10 text-green-400 border-green-500/20",
  sms: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  drip: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  push: "bg-pink-500/10 text-pink-400 border-pink-500/20",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-500/10 text-gray-400",
  scheduled: "bg-blue-500/10 text-blue-400",
  active: "bg-green-500/10 text-green-400",
  paused: "bg-yellow-500/10 text-yellow-400",
  completed: "bg-purple-500/10 text-purple-400",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Borrador",
  scheduled: "Programada",
  active: "Enviada",
  paused: "Pausada",
  completed: "Completada",
};

export default function Campaigns() {
  const [open, setOpen] = useState(false);
  const [sendResults, setSendResults] = useState<Record<number, any>>({});
  const [sendingId, setSendingId] = useState<number | null>(null);
  const qc = useQueryClient();
  const { register, handleSubmit, reset, setValue } = useForm({
    defaultValues: { type: "email" },
  });
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ["campaigns"],
    queryFn: fetchCampaigns,
  });

  const createMutation = useMutation({
    mutationFn: async (body: any) => {
      const res = await fetch(`${BASE}/api/campaigns`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(body),
      });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaigns"] });
      setOpen(false);
      reset();
      toast({ title: "Campaña creada", description: "Ya puedes enviarla cuando quieras." });
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (id: number) => {
      setSendingId(id);
      const res = await fetch(`${BASE}/api/campaigns/${id}/send`, {
        method: "POST",
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error("Error al enviar");
      return res.json();
    },
    onSuccess: (data, id) => {
      qc.invalidateQueries({ queryKey: ["campaigns"] });
      setSendingId(null);
      setSendResults(prev => ({ ...prev, [id]: data.sendResult }));
      const result = data.sendResult;
      if (result?.demo) {
        toast({ title: "Campaña marcada como enviada", description: `${result.total} contactos en lista. Configura RESEND_API_KEY para envíos reales.` });
      } else {
        toast({ title: "¡Campaña enviada!", description: `${result.sent} emails enviados correctamente.` });
      }
    },
    onError: () => {
      setSendingId(null);
      toast({ title: "Error al enviar", description: "Revisa la configuración e inténtalo de nuevo.", variant: "destructive" });
    },
  });

  const campaigns = data?.data ?? [];

  return (
    <AppLayout>
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Campañas de Marketing</h1>
            <p className="text-sm text-muted-foreground mt-1">Automatización y outreach multicanal</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="w-4 h-4" /> Nueva Campaña</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Crear Campaña</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4 mt-2">
                <div className="space-y-1.5">
                  <Label>Nombre de campaña</Label>
                  <Input {...register("name", { required: true })} placeholder="Lanzamiento Q2 2026" />
                </div>
                <div className="space-y-1.5">
                  <Label>Tipo</Label>
                  <Select onValueChange={(v) => setValue("type", v)} defaultValue="email">
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="whatsapp">WhatsApp</SelectItem>
                      <SelectItem value="sms">SMS</SelectItem>
                      <SelectItem value="drip">Secuencia Drip</SelectItem>
                      <SelectItem value="push">Push Notification</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Asunto (para email)</Label>
                  <Input {...register("subject")} placeholder="Novedades para tu negocio..." />
                </div>
                <div className="space-y-1.5">
                  <Label>Contenido</Label>
                  <Textarea
                    {...register("content", { required: true })}
                    placeholder="Hola {nombre}, tenemos algo emocionante para compartir contigo..."
                    rows={4}
                  />
                  <p className="text-xs text-muted-foreground">Usa {"{nombre}"} y {"{email}"} para personalización</p>
                </div>
                <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                  {createMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creando...</> : "Crear Campaña"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-4">
              {campaigns.map((campaign: any) => {
                const Icon = TYPE_ICONS[campaign.type] ?? Mail;
                const isSending = sendingId === campaign.id;
                const result = sendResults[campaign.id];
                return (
                  <Card key={campaign.id} className="bg-card border-border hover:border-primary/30 transition-colors">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg border ${TYPE_COLORS[campaign.type]}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-foreground">{campaign.name}</h3>
                            <div className="flex items-center gap-2 mt-1">
                              <span className={`text-xs px-2 py-0.5 rounded-full border ${TYPE_COLORS[campaign.type]}`}>{campaign.type}</span>
                              <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[campaign.status]}`}>
                                {STATUS_LABELS[campaign.status] ?? campaign.status}
                              </span>
                            </div>
                          </div>
                        </div>
                        {campaign.status === "draft" && (
                          <Button
                            size="sm"
                            className="gap-1.5 text-xs bg-violet-600 hover:bg-violet-700"
                            onClick={() => sendMutation.mutate(campaign.id)}
                            disabled={isSending}
                          >
                            {isSending
                              ? <><Loader2 className="w-3 h-3 animate-spin" /> Enviando...</>
                              : <><Send className="w-3 h-3" /> Enviar</>}
                          </Button>
                        )}
                        {campaign.status === "active" && (
                          <Badge variant="outline" className="gap-1 text-emerald-400 border-emerald-500/30 bg-emerald-500/10">
                            <CheckCircle2 className="w-3 h-3" /> Enviada
                          </Badge>
                        )}
                      </div>

                      {isSending && (
                        <div className="mt-3 space-y-1.5">
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>Enviando emails...</span>
                          </div>
                          <Progress value={undefined} className="h-1.5 animate-pulse" />
                        </div>
                      )}

                      {result && !isSending && (
                        <div className="mt-3">
                          {result.demo ? (
                            <Alert className="py-2 border-amber-500/30 bg-amber-500/10">
                              <Info className="h-3.5 w-3.5 text-amber-400" />
                              <AlertDescription className="text-xs text-amber-400 ml-1">
                                {result.total} contactos en lista. Configura <code className="font-mono">RESEND_API_KEY</code> para envíos reales.
                              </AlertDescription>
                            </Alert>
                          ) : (
                            <Alert className="py-2 border-emerald-500/30 bg-emerald-500/10">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                              <AlertDescription className="text-xs text-emerald-400 ml-1">
                                {result.sent} emails enviados · {result.failed > 0 ? `${result.failed} fallidos` : "sin errores"}
                              </AlertDescription>
                            </Alert>
                          )}
                        </div>
                      )}
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-4 gap-3">
                        <div className="text-center">
                          <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                            <Users className="w-3 h-3" />
                          </div>
                          <div className="text-lg font-bold text-foreground">{(campaign.audienceSize ?? campaign.sentCount ?? 0).toLocaleString()}</div>
                          <div className="text-xs text-muted-foreground">{campaign.status === "active" ? "Enviados" : "Audiencia"}</div>
                        </div>
                        <div className="text-center">
                          <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                            <TrendingUp className="w-3 h-3" />
                          </div>
                          <div className="text-lg font-bold text-foreground">{Number(campaign.openRate ?? 0).toFixed(1)}%</div>
                          <div className="text-xs text-muted-foreground">Apertura</div>
                        </div>
                        <div className="text-center">
                          <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                            <MousePointerClick className="w-3 h-3" />
                          </div>
                          <div className="text-lg font-bold text-foreground">{Number(campaign.clickRate ?? 0).toFixed(1)}%</div>
                          <div className="text-xs text-muted-foreground">Clics</div>
                        </div>
                        <div className="text-center">
                          <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                            <BarChart2 className="w-3 h-3" />
                          </div>
                          <div className="text-lg font-bold text-foreground">{Number(campaign.conversionRate ?? 0).toFixed(1)}%</div>
                          <div className="text-xs text-muted-foreground">Conversión</div>
                        </div>
                      </div>
                      {campaign.sentAt && (
                        <p className="text-xs text-muted-foreground mt-3 text-right">
                          Enviada el {new Date(campaign.sentAt).toLocaleDateString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
              {campaigns.length === 0 && (
                <div className="col-span-2 flex flex-col items-center justify-center h-64 text-muted-foreground">
                  <Zap className="w-12 h-12 opacity-40 mb-3" />
                  <p>Sin campañas aún. ¡Crea tu primera campaña!</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
