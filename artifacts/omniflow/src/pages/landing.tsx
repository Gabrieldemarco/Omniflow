import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import {
  Bot, Inbox, GitMerge, BarChart3, Zap, Shield, Eye, EyeOff, Loader2,
  CheckCircle2, Smartphone, Mail, Lock, MessageCircle, ArrowRight,
  Check, Star, Users, MessageSquare, TrendingUp, Globe, Sparkles,
  ChevronRight, Play, X, Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "";
const FACEBOOK_APP_ID = import.meta.env.VITE_FACEBOOK_APP_ID ?? "";

type PricingBilling = "monthly" | "annual";
type AuthTab = "email" | "whatsapp" | "magic";
type EmailMode = "login" | "register" | "forgot";

interface PlanRow {
  plan: string;
  label: string;
  description: string;
  features: string[];
  monthly_price_cents: number;
  annual_price_cents: number;
  currency: string;
  color: string;
  position: number;
}

function fmtPrice(cents: number): string {
  if (cents === 0) return "Gratis";
  return `$${(cents / 100).toFixed(0)}`;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="#1877F2">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
    </svg>
  );
}


export default function Landing() {
  const { login } = useAuth();
  const { toast } = useToast();
  const [billing, setBilling] = useState<PricingBilling>("monthly");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authTab, setAuthTab] = useState<AuthTab>("email");
  const [emailMode, setEmailMode] = useState<EmailMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const loginRef = useRef<HTMLDivElement>(null);

  const { data: pricingData } = useQuery<{ data: PlanRow[] }>({
    queryKey: ["public-pricing"],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/public/pricing`);
      if (!r.ok) throw new Error("Failed to fetch pricing");
      return r.json();
    },
    staleTime: 0,
  });

  const plans = pricingData?.data ?? [];

  useEffect(() => {
    if (!FACEBOOK_APP_ID || document.getElementById("facebook-jssdk")) return;
    (window as any).fbAsyncInit = function () {
      (window as any).FB.init({ appId: FACEBOOK_APP_ID, cookie: true, xfbml: false, version: "v19.0" });
    };
    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    document.head.appendChild(script);
    script.onload = () => {
      (window as any).google?.accounts?.id?.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (resp: any) => {
          const r = await fetch(`${BASE}/api/auth/google`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ credential: resp.credential }),
          });
          const data = await r.json();
          if (data.token && data.user) login(data.token, data.user);
          else toast({ title: "Error al iniciar sesión con Google", variant: "destructive" });
        },
      });
    };
  }, []);

  const handleGoogle = () => {
    (window as any).google?.accounts?.id?.prompt();
  };

  const handleFacebook = () => {
    const fb = (window as any).FB;
    if (!fb) { toast({ title: "Facebook no disponible", variant: "destructive" }); return; }
    fb.login(async (response: any) => {
      if (response.authResponse?.accessToken) {
        const r = await fetch(`${BASE}/api/auth/facebook`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken: response.authResponse.accessToken }),
        });
        const data = await r.json();
        if (data.token && data.user) login(data.token, data.user);
        else toast({ title: "Error con Facebook", variant: "destructive" });
      }
    }, { scope: "email,public_profile" });
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (emailMode === "forgot") {
        const r = await fetch(`${BASE}/api/auth/forgot-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        if (r.ok) setForgotSent(true);
        else toast({ title: "Error al enviar email", variant: "destructive" });
      } else if (emailMode === "register") {
        const r = await fetch(`${BASE}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, firstName, lastName }),
        });
        const data = await r.json();
        if (data.token && data.user) login(data.token, data.user);
        else toast({ title: data.error ?? "Error al registrarse", variant: "destructive" });
      } else {
        const r = await fetch(`${BASE}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await r.json();
        if (data.token && data.user) login(data.token, data.user);
        else toast({ title: data.error ?? "Credenciales incorrectas", variant: "destructive" });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await fetch(`${BASE}/api/auth/whatsapp/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      if (r.ok) setOtpSent(true);
      else toast({ title: "Error al enviar OTP", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await fetch(`${BASE}/api/auth/whatsapp/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, otp }),
      });
      const data = await r.json();
      if (data.token && data.user) login(data.token, data.user);
      else toast({ title: data.error ?? "Código incorrecto", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await fetch(`${BASE}/api/auth/magic-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (r.ok) setMagicSent(true);
      else toast({ title: "Error al enviar magic link", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const scrollToLogin = () => {
    loginRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const displayPlans = plans.filter(p => p.plan !== "free" && p.monthly_price_cents !== undefined);

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* ── HEADER ─────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg">OmniFlow <span className="text-violet-400">AI</span></span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Precios</a>
            <a href="#login" className="hover:text-foreground transition-colors">Login</a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button onClick={scrollToLogin} className="text-sm text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5">
              Iniciar sesión
            </button>
            <button onClick={scrollToLogin} className="text-sm bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-1.5">
              Comenzar gratis <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button className="md:hidden text-muted-foreground" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-border px-4 py-4 space-y-3 bg-background">
            <a href="#features" className="block text-sm text-muted-foreground hover:text-foreground" onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#pricing" className="block text-sm text-muted-foreground hover:text-foreground" onClick={() => setMobileMenuOpen(false)}>Precios</a>
            <button onClick={() => { scrollToLogin(); setMobileMenuOpen(false); }} className="w-full text-sm bg-violet-600 text-white px-4 py-2.5 rounded-lg font-medium">
              Comenzar gratis
            </button>
          </div>
        )}
      </header>

      {/* ── HERO ────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden px-4 sm:px-6 pt-20 pb-24">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-violet-900/20 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-violet-600/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            Reemplaza 5 herramientas en 1
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-6 leading-tight">
            El CRM omnicanal con{" "}
            <span className="bg-gradient-to-r from-violet-400 via-purple-400 to-blue-400 bg-clip-text text-transparent">
              Inteligencia Artificial
            </span>{" "}
            que tu equipo necesita
          </h1>

          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
            Unifica WhatsApp, Email, Instagram y más en un inbox inteligente.
            Automatiza ventas, soporte y marketing con agentes de IA que trabajan 24/7.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-8">
            <button onClick={scrollToLogin} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-6 py-3 rounded-xl font-semibold transition-all hover:shadow-lg hover:shadow-violet-500/25">
              Comenzar prueba gratis <ArrowRight className="w-4 h-4" />
            </button>
            <button onClick={() => window.open("https://www.youtube.com", "_blank")} className="w-full sm:w-auto flex items-center justify-center gap-2 border border-border hover:border-violet-500/50 text-foreground px-6 py-3 rounded-xl font-medium transition-all">
              <Play className="w-4 h-4 text-violet-400" /> Ver demo
            </button>
          </div>

          <p className="text-xs text-muted-foreground mb-12">
            ✓ 14 días gratis · ✓ Sin tarjeta de crédito · ✓ Cancela cuando quieras
          </p>

          <div className="grid grid-cols-3 gap-4 max-w-lg mx-auto">
            {[
              { value: "5K+", label: "Teams activos" },
              { value: "2M+", label: "Chats gestionados" },
              { value: "98%", label: "Uptime garantizado" },
            ].map(stat => (
              <div key={stat.label} className="bg-card border border-border rounded-xl p-4 text-center">
                <div className="text-2xl font-bold text-violet-400">{stat.value}</div>
                <div className="text-xs text-muted-foreground mt-1">{stat.label}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-center gap-6 mt-8">
            {[
              { label: "SOC 2 Type II" },
              { label: "GDPR Ready" },
              { label: "256-bit SSL" },
            ].map(b => (
              <div key={b.label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                {b.label}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ────────────────────────────────────────────────── */}
      <section id="features" className="px-4 sm:px-6 py-20 border-t border-border/50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-medium mb-4">
              Todo en una plataforma
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold mb-3">
              Las herramientas que tu negocio necesita
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Deja de pagar múltiples suscripciones. OmniFlow AI reemplaza tu stack completo.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                icon: Inbox,
                color: "text-blue-400",
                bg: "bg-blue-400/10",
                title: "Inbox Omnicanal Unificado",
                description: "Gestiona WhatsApp, Email, Instagram, Telegram y más en un único inbox inteligente. Asignación automática con IA.",
                replaces: "Reemplaza: Intercom, Zendesk, Freshdesk",
              },
              {
                icon: Bot,
                color: "text-violet-400",
                bg: "bg-violet-400/10",
                title: "Agentes de IA Avanzados",
                description: "Despliega agentes de IA que atienden, califican y cierran conversaciones. Aprenden de tu base de conocimiento.",
                replaces: "Reemplaza: Chatbots básicos, Drift, ManyChat",
              },
              {
                icon: GitMerge,
                color: "text-emerald-400",
                bg: "bg-emerald-400/10",
                title: "Pipeline de Ventas CRM",
                description: "Pipeline visual con análisis predictivo de IA. Gestiona oportunidades, deals y forecast en tiempo real.",
                replaces: "Reemplaza: Pipedrive, HubSpot, Salesforce",
              },
              {
                icon: BarChart3,
                color: "text-amber-400",
                bg: "bg-amber-400/10",
                title: "Analytics en Tiempo Real",
                description: "Dashboards completos con métricas de equipo, canales, conversiones y NPS. Exportación a CSV/PDF.",
                replaces: "Reemplaza: Mixpanel, Tableau, Looker",
              },
            ].map(f => (
              <div key={f.title} className="group border border-border rounded-2xl p-6 hover:border-violet-500/30 transition-all bg-card/50 hover:bg-card">
                <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center mb-4", f.bg)}>
                  <f.icon className={cn("w-5 h-5", f.color)} />
                </div>
                <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
                <p className="text-sm text-muted-foreground mb-3 leading-relaxed">{f.description}</p>
                <p className="text-xs text-muted-foreground/60 border-t border-border/50 pt-3">{f.replaces}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ─────────────────────────────────────────────────── */}
      <section id="pricing" className="px-4 sm:px-6 py-20 border-t border-border/50 bg-card/20">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium mb-4">
              Precios transparentes
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold mb-3">
              Elige el plan que se adapta a tu equipo
            </h2>
            <p className="text-muted-foreground mb-6">Empieza gratis. Sin tarjeta de crédito. Cancela cuando quieras.</p>

            <div className="inline-flex items-center bg-muted rounded-lg p-1">
              <button
                onClick={() => setBilling("monthly")}
                className={cn("px-4 py-1.5 text-sm rounded-md font-medium transition-all", billing === "monthly" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                Mensual
              </button>
              <button
                onClick={() => setBilling("annual")}
                className={cn("px-4 py-1.5 text-sm rounded-md font-medium transition-all flex items-center gap-1.5", billing === "annual" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                Anual
                <span className="text-xs bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-semibold">-20%</span>
              </button>
            </div>
          </div>

          <div className={`grid grid-cols-1 gap-5 ${displayPlans.length === 2 ? "md:grid-cols-2" : displayPlans.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-1"}`}>
            {(displayPlans.length > 0 ? displayPlans : [
              { plan: "starter", label: "Starter", description: "Para equipos pequeños", features: [], monthly_price_cents: 2900, annual_price_cents: 29000, currency: "USD", color: "blue", position: 1 },
              { plan: "pro", label: "Pro", description: "Para equipos de ventas", features: [], monthly_price_cents: 7900, annual_price_cents: 79000, currency: "USD", color: "violet", position: 2 },
              { plan: "enterprise", label: "Enterprise", description: "Para grandes equipos", features: [], monthly_price_cents: 0, annual_price_cents: 0, currency: "USD", color: "orange", position: 3 },
            ] as PlanRow[]).map(row => {
              const isPopular = row.color === "violet";
              const isEnterprise = row.plan === "enterprise" || (row.monthly_price_cents === 0 && row.position > 0);
              const monthlyCents = row.monthly_price_cents ?? 0;
              const annualCents = row.annual_price_cents ?? 0;
              const displayCents = billing === "annual" && annualCents > 0 ? Math.round(annualCents / 12) : monthlyCents;
              const savings = monthlyCents > 0 && annualCents > 0 ? Math.round(100 - (annualCents / 12 / monthlyCents) * 100) : 0;
              const features: string[] = Array.isArray(row.features) ? row.features : [];
              const colorMap: Record<string, string> = {
                violet: "border-violet-500 shadow-xl shadow-violet-500/10",
                orange: "border-amber-500/50",
                blue: "border-border",
                slate: "border-border",
                green: "border-emerald-500/50",
              };
              const gradMap: Record<string, string> = {
                violet: "bg-gradient-to-b from-violet-500/10 to-blue-500/5",
                orange: "bg-gradient-to-b from-amber-500/5 to-orange-500/5",
              };

              return (
                <div
                  key={row.plan}
                  className={cn(
                    "relative rounded-2xl border p-6 flex flex-col",
                    colorMap[row.color] ?? "border-border",
                    gradMap[row.color] ?? "bg-card",
                  )}
                >
                  {isPopular && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-violet-600 text-white text-xs font-semibold rounded-full flex items-center gap-1">
                      <Star className="w-3 h-3" /> Más popular
                    </div>
                  )}
                  {isEnterprise && !isPopular && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-amber-600 text-white text-xs font-semibold rounded-full">
                      Para grandes equipos
                    </div>
                  )}

                  <div className="mb-5">
                    <h3 className="font-bold text-lg">{row.label || row.plan}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{row.description}</p>
                  </div>

                  {isEnterprise ? (
                    <div className="mb-5">
                      <div className="text-3xl font-bold">Personalizado</div>
                      <div className="text-xs text-muted-foreground">precios según volumen</div>
                    </div>
                  ) : (
                    <div className="mb-5">
                      <div className="flex items-end gap-1">
                        <span className="text-3xl font-bold">{fmtPrice(displayCents)}</span>
                        {displayCents > 0 && <span className="text-muted-foreground text-sm mb-1">/mes</span>}
                      </div>
                      {billing === "annual" && savings > 0 && (
                        <div className="text-xs text-emerald-400 mt-1">
                          Ahorrás {savings}% · {fmtPrice(annualCents)}/año
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    onClick={scrollToLogin}
                    className={cn(
                      "w-full py-2.5 rounded-xl text-sm font-semibold transition-all mb-6",
                      isPopular
                        ? "bg-violet-600 hover:bg-violet-500 text-white hover:shadow-lg hover:shadow-violet-500/25"
                        : isEnterprise
                        ? "border border-amber-500/50 text-amber-400 hover:bg-amber-500/10"
                        : "border border-border hover:border-violet-500/50 text-foreground hover:bg-muted",
                    )}
                  >
                    {isEnterprise ? "Contactar ventas" : isPopular ? "Probar gratis 14 días" : "Probar gratis 14 días"}
                  </button>

                  <div className="space-y-2.5 flex-1">
                    {features.length === 0 && <p className="text-xs text-muted-foreground">Características disponibles próximamente</p>}
                    {features.map(f => (
                      <div key={f} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                        <span className="text-sm text-muted-foreground">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-center text-xs text-muted-foreground mt-6">
            ¿Necesitás el plan Free? <button onClick={scrollToLogin} className="text-violet-400 hover:underline">Creá tu cuenta gratis aquí</button>
          </p>
        </div>
      </section>

      {/* ── LOGIN SECTION ───────────────────────────────────────────── */}
      <section id="login" ref={loginRef} className="px-4 sm:px-6 py-20 border-t border-border/50">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">

            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-medium mb-6">
                <Lock className="w-3.5 h-3.5" /> Acceso seguro
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold mb-4">
                Bienvenido de vuelta
              </h2>
              <p className="text-muted-foreground mb-8">
                Accedé a tu workspace de OmniFlow AI. Conecta tu equipo, tus canales y tus datos en segundos.
              </p>

              <div className="space-y-4">
                {[
                  { icon: Users, text: "Más de 5,000 equipos confían en nosotros" },
                  { icon: MessageSquare, text: "2M+ conversaciones gestionadas mensualmente" },
                  { icon: Shield, text: "Certificados SOC 2, GDPR y 256-bit SSL" },
                  { icon: TrendingUp, text: "98% uptime garantizado con SLA" },
                ].map(item => (
                  <div key={item.text} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center flex-shrink-0">
                      <item.icon className="w-4 h-4 text-violet-400" />
                    </div>
                    <span className="text-sm text-muted-foreground">{item.text}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-7 shadow-xl">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <span className="font-semibold text-sm">OmniFlow AI</span>
              </div>

              <div className="space-y-3 mb-5">
                <button onClick={handleGoogle} className="w-full flex items-center justify-center gap-2.5 border border-border rounded-xl py-2.5 text-sm font-medium hover:bg-muted/50 transition-colors">
                  <GoogleIcon /> Continuar con Google
                </button>
                <button onClick={handleFacebook} className="w-full flex items-center justify-center gap-2.5 border border-border rounded-xl py-2.5 text-sm font-medium hover:bg-muted/50 transition-colors">
                  <FacebookIcon /> Continuar con Facebook
                </button>
              </div>

              <div className="flex items-center gap-3 mb-4">
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground">o continuá con</span>
                <div className="flex-1 h-px bg-border" />
              </div>

              <div className="flex gap-1 mb-4 bg-muted/50 rounded-lg p-1">
                {([["email", Mail, "Email"], ["whatsapp", Smartphone, "WhatsApp"], ["magic", Zap, "Magic Link"]] as const).map(([t, Icon, label]) => (
                  <button
                    key={t}
                    onClick={() => setAuthTab(t)}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-all",
                      authTab === t ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" /> {label}
                  </button>
                ))}
              </div>

              {authTab === "email" && (
                <>
                  {forgotSent ? (
                    <div className="text-center py-6">
                      <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
                      <p className="text-sm font-medium">Email enviado</p>
                      <p className="text-xs text-muted-foreground mt-1">Revisá tu bandeja de entrada.</p>
                      <button onClick={() => { setForgotSent(false); setEmailMode("login"); }} className="text-xs text-violet-400 mt-3 hover:underline">← Volver</button>
                    </div>
                  ) : (
                    <form onSubmit={handleEmail} className="space-y-3">
                      {emailMode === "register" && (
                        <div className="grid grid-cols-2 gap-2">
                          <Input placeholder="Nombre" value={firstName} onChange={e => setFirstName(e.target.value)} className="bg-muted/50 border-border text-sm h-9" required />
                          <Input placeholder="Apellido" value={lastName} onChange={e => setLastName(e.target.value)} className="bg-muted/50 border-border text-sm h-9" />
                        </div>
                      )}
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input type="email" placeholder="tu@empresa.com" value={email} onChange={e => setEmail(e.target.value)} className="pl-9 bg-muted/50 border-border text-sm h-9" required />
                      </div>
                      {emailMode !== "forgot" && (
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            type={showPass ? "text" : "password"}
                            placeholder="Contraseña"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            className="pl-9 pr-9 bg-muted/50 border-border text-sm h-9"
                            required
                          />
                          <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      )}

                      {emailMode === "login" && (
                        <div className="text-right">
                          <button type="button" onClick={() => setEmailMode("forgot")} className="text-xs text-violet-400 hover:underline">¿Olvidaste tu contraseña?</button>
                        </div>
                      )}

                      <button type="submit" disabled={loading} className="w-full bg-violet-600 hover:bg-violet-500 text-white py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                        {emailMode === "login" ? "Iniciar sesión" : emailMode === "register" ? "Crear cuenta" : "Enviar email"}
                      </button>

                      <div className="text-center text-xs text-muted-foreground">
                        {emailMode === "login" ? (
                          <>¿No tenés cuenta?{" "}<button type="button" onClick={() => setEmailMode("register")} className="text-violet-400 hover:underline">Crear cuenta gratis</button></>
                        ) : (
                          <button type="button" onClick={() => setEmailMode("login")} className="text-violet-400 hover:underline">← Ya tengo cuenta</button>
                        )}
                      </div>
                    </form>
                  )}
                </>
              )}

              {authTab === "whatsapp" && (
                <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-3">
                  <div className="relative">
                    <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      type="tel"
                      placeholder="+54 9 11 1234-5678"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      className="pl-9 bg-muted/50 border-border text-sm h-9"
                      disabled={otpSent}
                      required
                    />
                  </div>
                  {otpSent && (
                    <Input
                      placeholder="Código OTP"
                      value={otp}
                      onChange={e => setOtp(e.target.value)}
                      className="bg-muted/50 border-border text-sm h-9 tracking-widest"
                      maxLength={6}
                      required
                    />
                  )}
                  <button type="submit" disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
                    {otpSent ? "Verificar código" : "Enviar código"}
                  </button>
                  {otpSent && (
                    <button type="button" onClick={() => setOtpSent(false)} className="w-full text-xs text-muted-foreground hover:text-foreground text-center">
                      Cambiar número
                    </button>
                  )}
                </form>
              )}

              {authTab === "magic" && (
                <>
                  {magicSent ? (
                    <div className="text-center py-6">
                      <CheckCircle2 className="w-10 h-10 text-violet-400 mx-auto mb-3" />
                      <p className="text-sm font-medium">¡Magic link enviado!</p>
                      <p className="text-xs text-muted-foreground mt-1">Revisá tu bandeja de entrada.</p>
                      <button onClick={() => setMagicSent(false)} className="text-xs text-violet-400 mt-3 hover:underline">← Volver</button>
                    </div>
                  ) : (
                    <form onSubmit={handleMagicLink} className="space-y-3">
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input type="email" placeholder="tu@empresa.com" value={email} onChange={e => setEmail(e.target.value)} className="pl-9 bg-muted/50 border-border text-sm h-9" required />
                      </div>
                      <button type="submit" disabled={loading} className="w-full bg-violet-600 hover:bg-violet-500 text-white py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                        Enviar magic link
                      </button>
                    </form>
                  )}
                </>
              )}

              <div className="flex items-center justify-center gap-4 mt-5 pt-4 border-t border-border/50">
                {[{ label: "SOC 2 Type II" }, { label: "GDPR" }, { label: "256-bit SSL" }].map(b => (
                  <div key={b.label} className="flex items-center gap-1 text-xs text-muted-foreground/60">
                    <Shield className="w-3 h-3 text-emerald-400" /> {b.label}
                  </div>
                ))}
              </div>

              <p className="text-center text-xs text-muted-foreground mt-3">
                Al continuar, aceptás nuestros{" "}
                <Link to="/terms" className="text-violet-400 hover:underline">Términos</Link>{" "}y{" "}
                <Link to="/privacy" className="text-violet-400 hover:underline">Privacidad</Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ──────────────────────────────────────────────────── */}
      <footer className="border-t border-border/50 px-4 sm:px-6 py-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-violet-600 flex items-center justify-center">
              <Bot className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-sm font-semibold">OmniFlow AI</span>
          </div>

          <div className="flex items-center gap-6 text-xs text-muted-foreground">
            <Link to="/terms" className="hover:text-foreground transition-colors">Términos</Link>
            <Link to="/privacy" className="hover:text-foreground transition-colors">Privacidad</Link>
            <a href="mailto:soporte@omniflow.ai" className="hover:text-foreground transition-colors">Soporte</a>
          </div>

          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} OmniFlow AI. Todos los derechos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
