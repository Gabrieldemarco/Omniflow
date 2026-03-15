import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Check, Zap, Building2, Rocket, Crown, CreditCard, ExternalLink, AlertCircle, Loader2, Sparkles, Shield, Users, Bot, Star } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AppLayout } from "@/components/layout/app-layout";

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

const PLAN_COLOR_STYLE: Record<string, {
  icon: React.ElementType; accentColor: string; borderClass: string;
  cardClass: string; headerClass: string; glowClass: string;
  badgeClass: string; checkClass: string; highlighted: boolean;
}> = {
  slate:  { icon: Zap,       accentColor: "text-slate-400",  borderClass: "border-border",           cardClass: "bg-muted/30",                                      headerClass: "bg-muted/30",            glowClass: "", badgeClass: "bg-slate-500/20 text-slate-300 border-slate-500/30",   checkClass: "text-slate-400",  highlighted: false },
  blue:   { icon: Rocket,    accentColor: "text-blue-400",   borderClass: "border-blue-500/25",       cardClass: "bg-blue-950/20",                                   headerClass: "bg-blue-500/[0.07]",     glowClass: "", badgeClass: "bg-blue-500/20 text-blue-300 border-blue-500/30",       checkClass: "text-blue-400",   highlighted: false },
  violet: { icon: Crown,     accentColor: "text-violet-400", borderClass: "border-violet-500/50",     cardClass: "bg-gradient-to-b from-violet-950/50 to-indigo-950/30", headerClass: "bg-violet-500/[0.10]", glowClass: "shadow-[0_0_40px_rgba(139,92,246,0.15)] ring-1 ring-violet-500/30", badgeClass: "bg-violet-500/20 text-violet-300 border-violet-500/30", checkClass: "text-violet-400", highlighted: true },
  orange: { icon: Building2, accentColor: "text-orange-400", borderClass: "border-orange-500/25",     cardClass: "bg-orange-950/20",                                 headerClass: "bg-orange-500/[0.07]",   glowClass: "", badgeClass: "bg-orange-500/20 text-orange-300 border-orange-500/30", checkClass: "text-orange-400", highlighted: false },
  green:  { icon: Shield,    accentColor: "text-emerald-400",borderClass: "border-emerald-500/25",    cardClass: "bg-emerald-950/20",                                headerClass: "bg-emerald-500/[0.07]",  glowClass: "", badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30", checkClass: "text-emerald-400", highlighted: false },
  red:    { icon: Star,      accentColor: "text-red-400",    borderClass: "border-red-500/25",        cardClass: "bg-red-950/20",                                    headerClass: "bg-red-500/[0.07]",      glowClass: "", badgeClass: "bg-red-500/20 text-red-300 border-red-500/30",         checkClass: "text-red-400",    highlighted: false },
  amber:  { icon: Star,      accentColor: "text-amber-400",  borderClass: "border-amber-500/25",      cardClass: "bg-amber-950/20",                                  headerClass: "bg-amber-500/[0.07]",    glowClass: "", badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/30",   checkClass: "text-amber-400",  highlighted: false },
};
function getPlanStyle(color: string) { return PLAN_COLOR_STYLE[color] ?? PLAN_COLOR_STYLE.slate; }

export default function Billing() {
  const { t } = useTranslation();
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

  const { data: workspace } = useQuery({
    queryKey: ["/api/billing/workspace"],
    queryFn: async () => {
      const r = await apiFetch("GET", "/api/billing/workspace");
      if (!r.ok) return null;
      return r.json();
    },
  });

  const { data: plansData } = useQuery({
    queryKey: ["/api/billing/plans"],
    queryFn: async () => {
      const r = await apiFetch("GET", "/api/billing/plans");
      if (!r.ok) return { data: [] };
      return r.json();
    },
  });

  const { data: dbPlansData } = useQuery({
    queryKey: ["/api/public/pricing"],
    staleTime: 0,
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/public/pricing`);
      if (!r.ok) return { data: [] };
      return r.json();
    },
  });

  const portalMutation = useMutation({
    mutationFn: async () => {
      const r = await apiFetch("POST", "/api/billing/portal", {});
      return r.json();
    },
    onSuccess: (data) => {
      if (data.url) window.location.href = data.url;
    },
  });

  async function handleCheckout(planKey: string) {
    const stripePlans = plansData?.data ?? [];
    const match = stripePlans.find((p: any) =>
      p.name.toLowerCase().includes(planKey) || p.metadata?.plan === planKey
    );
    if (!match) {
      alert("Plan de Stripe no disponible aún. Conecta Stripe para activar pagos.");
      return;
    }
    const price = match.prices?.find((pr: any) =>
      billing === "annual" ? pr.recurring?.interval === "year" : pr.recurring?.interval === "month"
    ) ?? match.prices?.[0];
    if (!price) return;

    setLoadingPlan(planKey);
    try {
      const r = await apiFetch("POST", "/api/billing/checkout", { priceId: price.id });
      const data = await r.json();
      if (data.url) window.location.href = data.url;
    } finally {
      setLoadingPlan(null);
    }
  }

  const currentPlan = workspace?.plan ?? "free";
  const stripeNotConnected = !plansData?.data?.length;
  const dbPlans: any[] = dbPlansData?.data ?? [];

  return (
    <AppLayout>
      <div className="p-6 max-w-6xl mx-auto space-y-8">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Facturación y Planes</h1>
            <p className="text-muted-foreground mt-1 text-sm">Gestiona tu suscripción y límites del workspace</p>
          </div>
          {workspace?.stripeCustomerId && (
            <Button variant="outline" onClick={() => portalMutation.mutate()} disabled={portalMutation.isPending} className="gap-2 border-border hover:bg-muted/50">
              {portalMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
              Portal de Facturación
              <ExternalLink className="h-3 w-3 opacity-60" />
            </Button>
          )}
        </div>

        {stripeNotConnected && (
          <Alert className="border-amber-500/30 bg-amber-500/10 text-amber-200">
            <AlertCircle className="h-4 w-4 text-amber-400" />
            <AlertDescription className="text-amber-200/80">
              <strong className="text-amber-300">Pagos en modo demo.</strong> Conecta Stripe para activar checkout real. Los planes y límites ya están configurados.
            </AlertDescription>
          </Alert>
        )}

        {/* Current stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Plan actual", value: currentPlan.charAt(0).toUpperCase() + currentPlan.slice(1), icon: Crown, color: "text-violet-400", bg: "bg-violet-500/10" },
            { label: "Contactos", value: (workspace?.contactsLimit ?? 100).toLocaleString(), icon: Users, color: "text-blue-400", bg: "bg-blue-500/10" },
            { label: "Miembros de equipo", value: String(workspace?.teamMembersLimit ?? 1), icon: Shield, color: "text-emerald-400", bg: "bg-emerald-500/10" },
            { label: "Agentes de IA", value: String(workspace?.aiAgentsLimit ?? 1), icon: Bot, color: "text-orange-400", bg: "bg-orange-500/10" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-border bg-muted/30 p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${item.bg}`}>
                <item.icon className={`h-4 w-4 ${item.color}`} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className={`text-xl font-bold ${item.color}`}>{item.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Billing toggle */}
        <div className="flex items-center justify-center">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/50 border border-border">
            <button
              onClick={() => setBilling("monthly")}
              className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                billing === "monthly"
                  ? "bg-muted text-white shadow-sm"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              Mensual
            </button>
            <button
              onClick={() => setBilling("annual")}
              className={`px-5 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                billing === "annual"
                  ? "bg-muted text-white shadow-sm"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              Anual
              <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-emerald-500/30">
                −17%
              </span>
            </button>
          </div>
        </div>

        {/* Plan cards */}
        <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 items-start ${dbPlans.length <= 2 ? "lg:grid-cols-2" : dbPlans.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
          {(dbPlans.length > 0 ? dbPlans : []).map((dbPlan: any) => {
            const style = getPlanStyle(dbPlan.color || "slate");
            const Icon = style.icon;
            const isCurrent = dbPlan.plan === currentPlan;
            const priceCents = billing === "annual" ? (dbPlan.annual_price_cents ?? 0) : (dbPlan.monthly_price_cents ?? 0);
            const displayPrice = priceCents === 0 ? 0 : billing === "annual" ? Math.round(priceCents / 100 / 12) : priceCents / 100;
            const isLoading = loadingPlan === dbPlan.plan;
            const features: string[] = Array.isArray(dbPlan.features) ? dbPlan.features : [];
            const isEnterprise = dbPlan.plan === "enterprise" || priceCents === 0 && dbPlan.position >= 3;

            return (
              <div
                key={dbPlan.plan}
                className={`relative flex flex-col rounded-2xl border ${style.borderClass} ${style.cardClass} ${style.glowClass} overflow-hidden transition-transform hover:-translate-y-0.5`}
              >
                {/* Popular badge */}
                {style.highlighted && (
                  <div className="absolute -top-px left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-violet-500 to-transparent" />
                )}
                {style.highlighted && (
                  <div className="flex justify-center pt-3">
                    <span className="flex items-center gap-1.5 bg-violet-500/20 text-violet-300 border border-violet-500/30 text-[11px] font-semibold px-3 py-1 rounded-full">
                      <Sparkles className="h-3 w-3" /> Más popular
                    </span>
                  </div>
                )}

                {/* Header */}
                <div className={`px-5 ${style.highlighted ? "pt-3 pb-5" : "pt-5 pb-5"} ${style.headerClass}`}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-lg ${style.badgeClass}`}>
                        <Icon className={`h-4 w-4 ${style.accentColor}`} />
                      </div>
                      <span className={`font-semibold text-sm ${style.accentColor}`}>{dbPlan.label || dbPlan.plan}</span>
                    </div>
                    {isCurrent && (
                      <span className="text-[10px] bg-muted text-foreground/60 border border-border px-2 py-0.5 rounded-full font-medium">
                        Actual
                      </span>
                    )}
                  </div>

                  {priceCents === 0 ? (
                    <div>
                      <span className="text-4xl font-black text-white">Gratis</span>
                      <p className="text-xs text-muted-foreground mt-1">{dbPlan.description || "Para siempre"}</p>
                    </div>
                  ) : isEnterprise ? (
                    <div>
                      <span className="text-4xl font-black text-white">Custom</span>
                      <p className="text-xs text-muted-foreground mt-1">Precios según volumen</p>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-black text-white">${displayPrice}</span>
                        <span className="text-sm text-muted-foreground">/mes</span>
                      </div>
                      {billing === "annual" && (
                        <p className="text-xs text-emerald-400 mt-1 font-medium">
                          ${(priceCents / 100).toFixed(0)}/año · Facturado anualmente
                        </p>
                      )}
                      {billing === "monthly" && (
                        <p className="text-xs text-muted-foreground mt-1">Facturado mensualmente</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Divider */}
                <div className={`h-px mx-5 ${style.highlighted ? "bg-violet-500/20" : "bg-muted/50"}`} />

                {/* Features */}
                <div className="px-5 py-4 flex-1 space-y-2.5">
                  {features.map((feature) => (
                    <div key={feature} className="flex items-center gap-2.5 text-sm">
                      <div className={`flex-shrink-0 w-4 h-4 rounded-full flex items-center justify-center ${style.badgeClass}`}>
                        <Check className={`h-2.5 w-2.5 ${style.checkClass}`} />
                      </div>
                      <span className="text-foreground/75">{feature}</span>
                    </div>
                  ))}
                </div>

                {/* CTA */}
                <div className="px-5 pb-5 pt-2">
                  <button
                    className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      isCurrent
                        ? "bg-muted/50 text-muted-foreground border border-border cursor-default"
                        : style.highlighted
                        ? "bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-lg shadow-violet-500/25"
                        : isEnterprise
                        ? `border ${style.borderClass} ${style.accentColor} hover:bg-muted/50`
                        : `border ${style.borderClass} text-foreground/80 hover:bg-muted/50`
                    } ${isLoading ? "opacity-70 cursor-wait" : ""}`}
                    disabled={isCurrent || dbPlan.monthly_price_cents === 0 || isLoading}
                    onClick={() => isEnterprise ? undefined : handleCheckout(dbPlan.plan)}
                  >
                    {isLoading ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" /> Redirigiendo...
                      </span>
                    ) : isCurrent ? "Plan actual"
                      : dbPlan.monthly_price_cents === 0 ? "Comenzar gratis"
                      : isEnterprise ? "Contactar ventas"
                      : style.highlighted ? `Upgrade a ${dbPlan.label || dbPlan.plan}`
                      : `Comenzar con ${dbPlan.label || dbPlan.plan}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Feature comparison footer */}
        <div className="rounded-2xl border border-border bg-muted/20 p-6">
          <h3 className="text-sm font-semibold text-foreground/80 mb-4">{t("billing.title")}</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: Shield, label: "SSL & cifrado", desc: "Datos 100% seguros" },
              { icon: Zap, label: "99.9% uptime SLA", desc: "Alta disponibilidad" },
              { icon: Users, label: "Soporte por email", desc: "Respuesta en 24h" },
              { icon: Sparkles, label: "IA incluida", desc: "GPT-4o en todos los planes" },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-muted/50">
                  <item.icon className="h-4 w-4 text-violet-400" />
                </div>
                <div>
                  <p className="text-xs font-medium text-foreground/70">{item.label}</p>
                  <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </AppLayout>
  );
}
