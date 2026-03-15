import { useState, useEffect } from "react";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Flame, Snowflake, TrendingUp, Plus, UserPlus, Filter, MoreHorizontal, Trash2, Download } from "lucide-react";
import { useForm } from "react-hook-form";
import { formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const LEADS_PER_PAGE = 20;

async function fetchLeads(status?: string, page = 1) {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  params.set("page", String(page));
  params.set("limit", String(LEADS_PER_PAGE));
  const res = await fetch(`${BASE}/api/leads?${params}`);
  return res.json();
}

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  qualified: "bg-green-500/10 text-green-400 border-green-500/20",
  unqualified: "bg-red-500/10 text-red-400 border-red-500/20",
  nurturing: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  converted: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  lost: "bg-gray-500/10 text-gray-400 border-gray-500/20",
};

const INTENT_ICONS: Record<string, JSX.Element> = {
  hot: <Flame className="w-4 h-4 text-red-500" />,
  warm: <TrendingUp className="w-4 h-4 text-orange-400" />,
  cold: <Snowflake className="w-4 h-4 text-blue-400" />,
};

export default function Leads() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { register, handleSubmit, reset, setValue } = useForm({
    defaultValues: { source: "website", intent: "warm", score: "50" },
  });

  useEffect(() => { setPage(1); }, [statusFilter]);

  const { data, isLoading } = useQuery({
    queryKey: ["leads", statusFilter, page],
    queryFn: () => fetchLeads(statusFilter, page),
  });

  const createMutation = useMutation({
    mutationFn: async (body: any) => {
      const token = localStorage.getItem("omniflow_token");
      const res = await fetch(`${BASE}/api/leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ...body, score: Number(body.score || 50) }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? `HTTP ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leads"] });
      toast({ title: "Prospecto agregado exitosamente" });
      setOpen(false);
      reset({ source: "website", intent: "warm", score: "50" });
    },
    onError: (err: any) => toast({ title: "Error al crear prospecto", description: err?.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`${BASE}/api/leads/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leads"] });
      toast({ title: "Lead deleted" });
    },
  });

  const leads = data?.data ?? [];

  return (
    <AppLayout>
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t("leads.title")}</h1>
            <p className="text-sm text-muted-foreground mt-1">{data?.total ?? 0} {t("leads.title").toLowerCase()} total</p>
          </div>
          <div className="flex items-center gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="new">{t("leads.new")}</SelectItem>
                <SelectItem value="qualified">{t("leads.qualified")}</SelectItem>
                <SelectItem value="nurturing">Nurturing</SelectItem>
                <SelectItem value="converted">{t("leads.converted")}</SelectItem>
                <SelectItem value="unqualified">Unqualified</SelectItem>
                <SelectItem value="lost">{t("leads.lost")}</SelectItem>
              </SelectContent>
            </Select>

            <Button variant="outline" size="sm" onClick={() => window.open(`${BASE}/api/leads/export`)}>
              <Download className="w-4 h-4 mr-2" />
              Exportar CSV
            </Button>

            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="w-4 h-4" />
                  {t("leads.addLead")}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>{t("leads.addLead")}</DialogTitle></DialogHeader>
                <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4 mt-2">
                  <div className="space-y-1.5">
                    <Label>Contact Name *</Label>
                    <Input {...register("contactName", { required: true })} placeholder="John Doe" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Contact Email *</Label>
                    <Input {...register("contactEmail", { required: true })} type="email" placeholder="john@example.com" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>{t("leads.source")}</Label>
                      <Select onValueChange={(v) => setValue("source", v)} defaultValue="website">
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="website">Website</SelectItem>
                          <SelectItem value="referral">Referral</SelectItem>
                          <SelectItem value="social">Social Media</SelectItem>
                          <SelectItem value="email">Email</SelectItem>
                          <SelectItem value="cold_call">Cold Call</SelectItem>
                          <SelectItem value="linkedin">LinkedIn</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>{t("leads.priority")}</Label>
                      <Select onValueChange={(v) => setValue("intent", v)} defaultValue="warm">
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hot">🔥 {t("leads.hot")}</SelectItem>
                          <SelectItem value="warm">📈 {t("leads.warm")}</SelectItem>
                          <SelectItem value="cold">❄️ {t("leads.cold")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("leads.score")} (0-100)</Label>
                    <Input {...register("score")} type="number" min="0" max="100" defaultValue="50" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Notes</Label>
                    <Input {...register("notes")} placeholder="Additional notes about this lead..." />
                  </div>
                  <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Creating..." : t("leads.addLead")}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : (
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Contact</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("leads.source")}</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("contacts.status")}</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("leads.priority")}</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("leads.score")}</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("leads.assignedTo")}</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Created</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {leads.map((lead: any) => (
                    <tr key={lead.id} className="hover:bg-muted/20 transition-colors cursor-pointer group">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-primary/10 text-primary text-xs">
                              {lead.contactName?.split(" ").map((n: string) => n[0]).join("") ?? "?"}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium text-foreground text-sm">{lead.contactName}</div>
                            <div className="text-xs text-muted-foreground">{lead.contactEmail}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-muted-foreground capitalize">{lead.source}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[lead.status] ?? ""}`}>
                          {lead.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {lead.intent ? INTENT_ICONS[lead.intent as keyof typeof INTENT_ICONS] : <span className="text-xs text-muted-foreground">—</span>}
                          <span className="text-xs text-muted-foreground capitalize">{lead.intent ?? ""}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${lead.score}%` }} />
                          </div>
                          <span className="text-sm font-medium text-foreground">{lead.score}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-muted-foreground">{lead.assignedToName ?? "Unassigned"}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-muted-foreground">
                          {lead.createdAt ? formatDistanceToNow(new Date(lead.createdAt), { addSuffix: true }) : ""}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              className="text-red-400 focus:text-red-400"
                              onClick={() => deleteMutation.mutate(lead.id)}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              {t("common.delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                  {leads.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center">
                        <UserPlus className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-40" />
                        <p className="text-muted-foreground">{t("common.noData")}</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <PaginationControls
                page={page}
                total={data?.total ?? 0}
                limit={LEADS_PER_PAGE}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
