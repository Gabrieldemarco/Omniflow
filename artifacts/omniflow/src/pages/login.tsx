import { useState, useEffect } from "react";
import { Bot, Inbox, GitMerge, BarChart3, Zap, Shield, Eye, EyeOff, Loader2, CheckCircle2, Smartphone, Mail, Lock, Chrome, ArrowLeft, MessageCircle } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocation, Link } from "wouter";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type AuthTab = "email" | "whatsapp" | "magic";
type EmailMode = "login" | "register" | "forgot";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "";
const FACEBOOK_APP_ID = import.meta.env.VITE_FACEBOOK_APP_ID ?? "";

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

export default function Login() {
  const { login } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [tab, setTab] = useState<AuthTab>("email");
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

  useEffect(() => {
    if (!FACEBOOK_APP_ID || document.getElementById("facebook-jssdk")) return;
    (window as any).fbAsyncInit = function () {
      (window as any).FB.init({
        appId: FACEBOOK_APP_ID,
        cookie: true,
        xfbml: false,
        version: "v19.0",
      });
    };
    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }, []);

  const features = [
    { icon: Inbox, label: "Inbox Omnicanal Unificado" },
    { icon: GitMerge, label: "Pipeline de Ventas IA" },
    { icon: Zap, label: "Automatizaciones Visuales" },
    { icon: BarChart3, label: "Analytics en Tiempo Real" },
  ];

  const stats = [
    { value: "5K+", label: "Teams" },
    { value: "2M+", label: "Chats" },
    { value: "98%", label: "Uptime" },
  ];


  async function handleAfterAuth(token: string, user: any, isNew?: boolean) {
    login(token, user);
    if (isNew || !user.profileCompleted) {
      navigate("/onboarding");
    } else {
      navigate("/");
    }
  }

  async function handleGoogleCredential(response: any) {
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: response.credential }),
      });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      await handleAfterAuth(data.token, data.user, data.isNew);
    } catch {
      toast({ title: "Error de red", description: "No se pudo conectar con el servidor", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  function triggerGoogleLogin() {
    if (!GOOGLE_CLIENT_ID) {
      toast({ title: "Google OAuth no configurado", description: "Configurá VITE_GOOGLE_CLIENT_ID para habilitar el login con Google", variant: "destructive" });
      return;
    }
    const nonce = Math.random().toString(36).slice(2);
    sessionStorage.setItem("google_nonce", nonce);
    const redirectUri = "https://elite-architect.replit.app";
    const params = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: "id_token",
      scope: "openid email profile",
      nonce,
    });
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  }

  async function triggerFacebookLogin() {
    const FB = (window as any).FB;
    if (!FB) {
      toast({ title: "Facebook SDK no disponible", description: "Configurá tu Facebook App ID para habilitar este método", variant: "destructive" });
      return;
    }
    setLoading(true);
    FB.login((response: any) => {
      if (response.authResponse?.accessToken) {
        (async () => {
          try {
            const res = await fetch(`${BASE}/api/auth/facebook`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ accessToken: response.authResponse.accessToken }),
            });
            const data = await res.json();
            if (!res.ok) { toast({ title: "Error", description: data.error, variant: "destructive" }); }
            else { await handleAfterAuth(data.token, data.user, data.isNew); }
          } catch {
            toast({ title: "Error de red", description: "No se pudo conectar", variant: "destructive" });
          } finally {
            setLoading(false);
          }
        })();
      } else {
        toast({ title: "Login cancelado", description: "No autorizaste el acceso con Facebook", variant: "destructive" });
        setLoading(false);
      }
    }, { scope: "public_profile,email" });
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    if (emailMode === "forgot") {
      setLoading(true);
      try {
        const res = await fetch(`${BASE}/api/auth/forgot-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        if (res.ok) {
          setForgotSent(true);
        } else {
          const data = await res.json();
          toast({ title: "Error", description: data.error, variant: "destructive" });
        }
      } catch {
        toast({ title: "Error de red", description: "No se pudo conectar con el servidor", variant: "destructive" });
      } finally {
        setLoading(false);
      }
      return;
    }
    if (!password) return;
    setLoading(true);
    try {
      const endpoint = emailMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body: Record<string, string> = { email, password };
      if (emailMode === "register") {
        if (firstName) body.firstName = firstName;
        if (lastName) body.lastName = lastName;
      }
      const res = await fetch(`${BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      await handleAfterAuth(data.token, data.user, emailMode === "register");
    } catch {
      toast({ title: "Error de red", description: "No se pudo conectar con el servidor", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOTP(e: React.FormEvent) {
    e.preventDefault();
    if (!phone) return;
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/whatsapp/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: phone, purpose: "login" }),
      });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      setOtpSent(true);
      toast({ title: "Código enviado", description: data.message });
    } catch {
      toast({ title: "Error de red", description: "No se pudo enviar el código", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOTP(e: React.FormEvent) {
    e.preventDefault();
    if (!phone || !otp) return;
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/whatsapp/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: phone, code: otp, purpose: "login" }),
      });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      await handleAfterAuth(data.token, data.user, data.isNew);
    } catch {
      toast({ title: "Error de red", description: "No se pudo verificar el código", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/magic-link/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        setMagicSent(true);
      } else {
        const data = await res.json();
        toast({ title: "Error", description: data.error, variant: "destructive" });
      }
    } catch {
      toast({ title: "Error de red", description: "No se pudo enviar el link", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  const tabBtnClass = (active: boolean) =>
    `flex-1 py-2 text-sm font-medium rounded-lg transition-all ${active ? "bg-violet-600 text-white shadow" : "text-muted-foreground hover:text-foreground"}`;

  return (
    <div className="min-h-screen flex bg-background">
      <div className="hidden lg:flex lg:w-[55%] flex-col justify-between p-12 bg-gradient-to-br from-[#0d0d1a] to-[#0a0a0f] border-r border-white/5 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(139,92,246,0.12),transparent_60%)]" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-violet-600/5 rounded-full blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-violet-800 flex items-center justify-center shadow-lg">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold text-white">OmniFlow <span className="text-violet-400">AI</span></span>
        </div>
        <div className="relative space-y-8">
          <div className="flex gap-1 mb-2">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-violet-700 border-2 border-[#0d0d1a] -ml-2 first:ml-0" />
            ))}
            <span className="text-yellow-400 ml-3 text-sm">★★★★★</span>
            <span className="text-white/60 text-sm ml-1">Trusted by 5,000+ sales teams</span>
          </div>
          <h1 className="text-4xl font-bold text-white leading-tight">
            Welcome to <br /><span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-violet-600">OmniFlow AI</span>
          </h1>
          <p className="text-white/60 text-lg leading-relaxed">
            The next-generation CRM automation platform
          </p>
          <div className="space-y-3">
            {features.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/30 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-violet-400" />
                </div>
                <span className="text-white/80 text-sm">{label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="relative grid grid-cols-3 gap-4">
          {stats.map(({ value, label }) => (
            <div key={label} className="bg-white/5 border border-white/10 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-white">{value}</div>
              <div className="text-white/50 text-xs mt-1">{label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg">OmniFlow <span className="text-violet-500">AI</span></span>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold text-foreground">Sign in to your account</h2>
            <p className="text-muted-foreground text-sm mt-1">Connect with your account to access the platform</p>
          </div>

          <div className="space-y-3 mb-6">
            <button
              type="button"
              onClick={triggerGoogleLogin}
              className="w-full flex items-center justify-center gap-3 bg-white text-gray-900 hover:bg-gray-50 font-semibold py-3 px-4 rounded-xl border border-gray-200 transition-all duration-200 text-sm"
            >
              <GoogleIcon />
              Continue with Google
            </button>
            <button
              type="button"
              onClick={triggerFacebookLogin}
              className="w-full flex items-center justify-center gap-3 bg-[#1877F2] hover:bg-[#166fe5] text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 text-sm"
            >
              <FacebookIcon />
              Continue with Facebook
            </button>
          </div>

          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground">or continue with</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <div className="flex bg-muted/50 rounded-xl p-1 gap-1 mb-6">
            <button type="button" onClick={() => setTab("email")} className={tabBtnClass(tab === "email")}>
              <Mail className="w-3.5 h-3.5 inline mr-1.5" />Email
            </button>
            <button type="button" onClick={() => setTab("whatsapp")} className={tabBtnClass(tab === "whatsapp")}>
              <MessageCircle className="w-3.5 h-3.5 inline mr-1.5" />WhatsApp
            </button>
            <button type="button" onClick={() => setTab("magic")} className={tabBtnClass(tab === "magic")}>
              <Zap className="w-3.5 h-3.5 inline mr-1.5" />Magic Link
            </button>
          </div>

          {tab === "email" && (
            <>
              {forgotSent ? (
                <div className="text-center py-8 space-y-3">
                  <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto" />
                  <p className="font-semibold text-foreground">Revisá tu email</p>
                  <p className="text-sm text-muted-foreground">Si el email existe, recibirás las instrucciones para restablecer tu contraseña.</p>
                  <button onClick={() => { setForgotSent(false); setEmailMode("login"); }} className="text-violet-500 hover:text-violet-400 text-sm font-medium">
                    ← Volver al login
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  {emailMode !== "forgot" && (
                    <div className="flex gap-2 mb-1">
                      <button type="button" onClick={() => setEmailMode("login")} className={`text-sm font-medium pb-1 border-b-2 transition-colors ${emailMode === "login" ? "text-violet-500 border-violet-500" : "text-muted-foreground border-transparent hover:text-foreground"}`}>
                        Sign in
                      </button>
                      <button type="button" onClick={() => setEmailMode("register")} className={`text-sm font-medium pb-1 border-b-2 transition-colors ml-4 ${emailMode === "register" ? "text-violet-500 border-violet-500" : "text-muted-foreground border-transparent hover:text-foreground"}`}>
                        Create account
                      </button>
                    </div>
                  )}

                  {emailMode === "register" && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="firstName" className="text-xs">Nombre</Label>
                        <Input id="firstName" value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Juan" className="h-10" />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="lastName" className="text-xs">Apellido</Label>
                        <Input id="lastName" value={lastName} onChange={e => setLastName(e.target.value)} placeholder="García" className="h-10" />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-xs">
                      {emailMode === "forgot" ? "Email para recuperar contraseña" : "Email"}
                    </Label>
                    <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@empresa.com" className="h-10" required autoComplete="email" />
                  </div>

                  {emailMode !== "forgot" && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="password" className="text-xs">Contraseña</Label>
                        {emailMode === "login" && (
                          <button type="button" onClick={() => setEmailMode("forgot")} className="text-xs text-violet-500 hover:text-violet-400 transition-colors">
                            ¿Olvidaste tu contraseña?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Input
                          id="password"
                          type={showPass ? "text" : "password"}
                          value={password}
                          onChange={e => setPassword(e.target.value)}
                          placeholder={emailMode === "register" ? "Mínimo 8 caracteres" : "Tu contraseña"}
                          className="h-10 pr-10"
                          required
                          autoComplete={emailMode === "login" ? "current-password" : "new-password"}
                        />
                        <button type="button" onClick={() => setShowPass(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                          {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  {emailMode === "forgot" && (
                    <button type="button" onClick={() => setEmailMode("login")} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                      <ArrowLeft className="w-3 h-3" /> Volver al login
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 text-sm"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 fill-white" />}
                    {emailMode === "login" ? "Sign in" : emailMode === "register" ? "Create account" : "Enviar instrucciones"}
                  </button>
                </form>
              )}
            </>
          )}

          {tab === "whatsapp" && (
            <div className="space-y-4">
              <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4 flex items-start gap-3">
                <MessageCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-green-400">Login con WhatsApp</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {otpSent ? "Revisá tu WhatsApp e ingresá el código de 6 dígitos." : "Te enviaremos un código de verificación de 6 dígitos por WhatsApp."}
                  </p>
                </div>
              </div>

              {!otpSent ? (
                <form onSubmit={handleSendOTP} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="phone" className="text-xs">Número de teléfono (con código de país)</Label>
                    <div className="relative">
                      <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+54 11 1234 5678" className="h-10 pl-10" required />
                    </div>
                  </div>
                  <button type="submit" disabled={loading} className="w-full bg-green-600 hover:bg-green-500 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 text-sm">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
                    Enviar código por WhatsApp
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOTP} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="otp" className="text-xs">Código de verificación</Label>
                    <Input
                      id="otp"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="h-12 text-center text-xl tracking-[0.5em] font-mono"
                      required
                      autoFocus
                    />
                  </div>
                  <button type="submit" disabled={loading || otp.length !== 6} className="w-full bg-green-600 hover:bg-green-500 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 text-sm">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Verificar código
                  </button>
                  <button type="button" onClick={() => { setOtpSent(false); setOtp(""); }} className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors">
                    ← Cambiar número o reenviar código
                  </button>
                </form>
              )}
            </div>
          )}

          {tab === "magic" && (
            <div className="space-y-4">
              {magicSent ? (
                <div className="text-center py-8 space-y-3">
                  <div className="w-16 h-16 rounded-full bg-violet-600/20 border border-violet-500/30 flex items-center justify-center mx-auto">
                    <Mail className="w-8 h-8 text-violet-400" />
                  </div>
                  <p className="font-semibold text-foreground">¡Revisá tu email!</p>
                  <p className="text-sm text-muted-foreground">
                    Si el email existe, recibirás un link de acceso en los próximos minutos. <br />
                    <span className="text-xs">El link expira en 15 minutos y es de uso único.</span>
                  </p>
                  <button onClick={() => setMagicSent(false)} className="text-violet-500 hover:text-violet-400 text-sm font-medium">
                    Intentar con otro email
                  </button>
                </div>
              ) : (
                <>
                  <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-4 flex items-start gap-3">
                    <Zap className="w-5 h-5 text-violet-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-violet-400">Acceso sin contraseña</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Ingresá tu email y te enviamos un link de acceso instantáneo. Sin contraseñas.</p>
                    </div>
                  </div>
                  <form onSubmit={handleMagicLink} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="magic-email" className="text-xs">Tu email</Label>
                      <Input id="magic-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@empresa.com" className="h-10" required />
                    </div>
                    <button type="submit" disabled={loading} className="w-full bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 text-sm">
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                      Enviar magic link
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          <div className="mt-6 pt-6 border-t border-border">
            <div className="grid grid-cols-3 gap-2">
              {["SOC 2 Type II", "GDPR Ready", "256-bit SSL"].map((badge) => (
                <div key={badge} className="bg-muted/50 rounded-lg py-2 px-2 text-center text-xs text-muted-foreground border border-border flex items-center justify-center gap-1">
                  <Shield className="w-3 h-3 text-green-500 flex-shrink-0" />
                  <span>{badge}</span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground mt-4">
            By signing in, you agree to our{" "}
            <Link href="/terms" className="text-violet-500 hover:underline">Terms of Service</Link> and{" "}
            <Link href="/privacy" className="text-violet-500 hover:underline">Privacy Policy</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
