import { useState, useEffect, useCallback } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useForm } from "react-hook-form";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Mail, MessageCircle, Instagram, Send as TelegramIcon,
  Eye, EyeOff, CheckCircle2, XCircle, Loader2, Save, FlaskConical,
  Globe, Facebook, Copy, Info, Webhook, RefreshCw, Music2, ArrowRight,
  Zap, Settings2
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const APP_URL = window.location.origin + BASE;

/* ── Types ──────────────────────────────────────────── */
type ChannelKey = "email" | "whatsapp" | "instagram" | "facebook" | "telegram" | "webchat" | "tiktok";

type ChannelMeta = {
  key: ChannelKey;
  label: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
  badge?: string;
  fields: FieldDef[];
  webhookPath?: string;
  verifyPath?: string;
  setupSteps: { title: string; desc: string }[];
};

type FieldDef = {
  key: string;
  label: string;
  placeholder: string;
  type?: string;
  hint?: string;
  required?: boolean;
  secret?: boolean;
};

/* ── Channel definitions ─────────────────────────────── */
const CHANNELS: ChannelMeta[] = [
  {
    key: "email",
    label: "Email",
    icon: <Mail className="w-5 h-5" />,
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    badge: "Activo",
    fields: [],
    setupSteps: [
      { title: "Configurás SMTP/IMAP", desc: "Ingresás las credenciales de tu cuenta (Gmail, Outlook, etc.)" },
      { title: "Compartís la dirección", desc: "Le das a tus clientes el email que configuraste" },
      { title: "El cliente escribe", desc: "El cliente envía un email desde cualquier cliente de correo" },
      { title: "Aparece en el inbox", desc: "El CRM detecta el email via IMAP y lo muestra automáticamente" },
    ],
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    icon: <MessageCircle className="w-5 h-5" />,
    color: "text-green-400",
    bg: "bg-green-500/10",
    webhookPath: "/api/webhooks/whatsapp",
    verifyPath: "/api/webhooks/whatsapp",
    fields: [
      { key: "phoneNumberId", label: "Phone Number ID", placeholder: "123456789012345", required: true, hint: "ID del número de Meta Business Suite" },
      { key: "accessToken", label: "Access Token", placeholder: "EAAxx...", required: true, secret: true, hint: "Token permanente de Meta for Developers" },
      { key: "verifyToken", label: "Verify Token (webhook)", placeholder: "mi_token_secreto", required: true, hint: "Token que vos elegís para verificar el webhook" },
      { key: "appSecret", label: "App Secret (opcional)", placeholder: "abc123...", secret: true, hint: "Para verificar la firma de los mensajes" },
    ],
    setupSteps: [
      { title: "Creás una app en Meta", desc: "Ve a developers.facebook.com → Crear app → Empresa → WhatsApp" },
      { title: "Obtenés el Phone Number ID", desc: "En la sección WhatsApp > Configuración del número de teléfono" },
      { title: "Generás un token de acceso", desc: "Token permanente desde Meta Business Suite > Configuración" },
      { title: "Registrás el webhook", desc: "Pegás la URL del webhook y tu Verify Token en Meta for Developers" },
    ],
  },
  {
    key: "instagram",
    label: "Instagram",
    icon: <Instagram className="w-5 h-5" />,
    color: "text-pink-400",
    bg: "bg-pink-500/10",
    webhookPath: "/api/webhooks/instagram",
    fields: [
      { key: "pageAccessToken", label: "Page Access Token", placeholder: "EAAxx...", required: true, secret: true, hint: "Token de acceso de la página vinculada a Instagram" },
      { key: "appSecret", label: "App Secret", placeholder: "abc123...", secret: true, hint: "Secreto de la app de Meta" },
      { key: "verifyToken", label: "Verify Token (webhook)", placeholder: "omniflow_verify", required: true },
      { key: "instagramAccountId", label: "Instagram Business Account ID", placeholder: "1234567890", hint: "ID de la cuenta de Instagram Business" },
    ],
    setupSteps: [
      { title: "Conectás tu Instagram Business", desc: "Vinculás tu cuenta de Instagram a una Página de Facebook" },
      { title: "Creás una app en Meta", desc: "En developers.facebook.com, agregás el producto Instagram Messaging" },
      { title: "Obtenés el Page Access Token", desc: "Desde Graph API Explorer o Meta Business Suite" },
      { title: "Registrás el webhook", desc: "Pegás la URL y el verify token. Suscribís al evento messages" },
    ],
  },
  {
    key: "facebook",
    label: "Facebook",
    icon: <Facebook className="w-5 h-5" />,
    color: "text-blue-500",
    bg: "bg-blue-600/10",
    webhookPath: "/api/webhooks/facebook",
    fields: [
      { key: "pageAccessToken", label: "Page Access Token", placeholder: "EAAxx...", required: true, secret: true, hint: "Token permanente de la Página de Facebook" },
      { key: "appSecret", label: "App Secret", placeholder: "abc123...", secret: true, hint: "Secreto de la app de Meta" },
      { key: "verifyToken", label: "Verify Token (webhook)", placeholder: "omniflow_verify", required: true },
      { key: "pageId", label: "Page ID", placeholder: "1234567890", hint: "ID numérico de tu Página de Facebook" },
    ],
    setupSteps: [
      { title: "Creás una app en Meta", desc: "En developers.facebook.com → Crear app → Empresa → Messenger" },
      { title: "Conectás tu Página", desc: "En la sección Messenger > Generación de tokens, seleccionás tu Página" },
      { title: "Obtenés el Page Access Token", desc: "Generás un token de larga duración desde la Página" },
      { title: "Registrás el webhook", desc: "URL del webhook + Verify Token en Configuración del webhook" },
    ],
  },
  {
    key: "telegram",
    label: "Telegram",
    icon: <TelegramIcon className="w-5 h-5" />,
    color: "text-sky-400",
    bg: "bg-sky-500/10",
    webhookPath: "/api/webhooks/telegram",
    fields: [
      { key: "botToken", label: "Bot Token", placeholder: "1234567890:AAHxx...", required: true, secret: true, hint: "Token que obtuviste de @BotFather" },
      { key: "botUsername", label: "Username del bot", placeholder: "@TuEmpresaBot", hint: "Ej: @OmniFlowBot" },
    ],
    setupSteps: [
      { title: "Creás un bot con @BotFather", desc: "En Telegram buscás @BotFather → /newbot → seguís los pasos" },
      { title: "Copiás el Bot Token", desc: "BotFather te da un token del estilo 1234567890:AAHxx..." },
      { title: "Guardás la configuración aquí", desc: "Pegás el token y guardás" },
      { title: "Registrás el webhook", desc: "Usás el botón 'Registrar Webhook' para conectar el bot" },
    ],
  },
  {
    key: "webchat",
    label: "Webchat",
    icon: <Globe className="w-5 h-5" />,
    color: "text-violet-400",
    bg: "bg-violet-500/10",
    webhookPath: "/api/webhooks/webchat",
    fields: [
      { key: "widgetTitle", label: "Título del widget", placeholder: "Chat con nosotros", required: true },
      { key: "widgetColor", label: "Color principal (hex)", placeholder: "#6d28d9" },
      { key: "welcomeMessage", label: "Mensaje de bienvenida", placeholder: "¡Hola! ¿En qué te podemos ayudar?" },
      { key: "companyName", label: "Nombre de la empresa", placeholder: "OmniFlow AI" },
    ],
    setupSteps: [
      { title: "Configurás el widget", desc: "Elegís el título, color y mensaje de bienvenida" },
      { title: "Guardás la configuración", desc: "Activás el toggle y guardás" },
      { title: "Copiás el snippet JS", desc: "Copiás el código de 1 línea que te muestra el CRM" },
      { title: "Lo pegás en tu web", desc: "Lo agregás antes del </body> de tu sitio o en Google Tag Manager" },
    ],
  },
  {
    key: "tiktok",
    label: "TikTok",
    icon: <Music2 className="w-5 h-5" />,
    color: "text-rose-400",
    bg: "bg-rose-500/10",
    webhookPath: "/api/webhooks/tiktok",
    fields: [
      { key: "accessToken", label: "Access Token", placeholder: "act.xxx...", required: true, secret: true, hint: "Token de acceso de TikTok for Business" },
      { key: "clientKey", label: "Client Key (App ID)", placeholder: "awk0xxx...", required: true, hint: "Client Key de tu app en TikTok for Developers" },
      { key: "clientSecret", label: "Client Secret", placeholder: "xxx...", secret: true },
      { key: "senderOpenId", label: "Sender Open ID", placeholder: "your_open_id", hint: "Open ID de tu cuenta de TikTok Business" },
    ],
    setupSteps: [
      { title: "Creás una app en TikTok for Developers", desc: "Ve a developers.tiktok.com → Manage apps → Create app" },
      { title: "Solicitás acceso a Direct Message", desc: "En Product → Direct Message API (requiere revisión de TikTok)" },
      { title: "Obtenés las credenciales", desc: "Client Key, Client Secret y generás el Access Token" },
      { title: "Configurás el webhook", desc: "Pegás la URL del webhook en la configuración de tu app" },
    ],
  },
];

/* ── Utility components ──────────────────────────────── */
function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red-400 mt-1">⚠ {message}</p>;
}

function CopyBox({ label, value }: { label: string; value: string }) {
  const { toast } = useToast();
  const copy = () => { navigator.clipboard.writeText(value); toast({ title: "Copiado" }); };
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-muted/40 border border-border font-mono text-xs">
        <span className="flex-1 truncate text-foreground/80">{value}</span>
        <button onClick={copy} className="text-muted-foreground hover:text-primary transition-colors flex-shrink-0"><Copy className="w-3.5 h-3.5" /></button>
      </div>
    </div>
  );
}

function SetupSteps({ steps, color }: { steps: { title: string; desc: string }[]; color: string }) {
  return (
    <div className="rounded-xl border border-border bg-card/30 p-4">
      <div className="flex items-center gap-2 mb-3">
        <Info className="w-4 h-4 text-primary" />
        <h4 className="text-sm font-semibold">¿Cómo configurarlo?</h4>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {steps.map((s, i) => (
          <div key={i} className="flex gap-3">
            <div className={cn("w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5", color.replace("text-", "bg-").replace("-400", "-500/15"), color)}>
              {i + 1}
            </div>
            <div>
              <p className="text-xs font-semibold">{s.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Email Form (special — existing logic) ──────────── */
function EmailForm() {
  const { toast } = useToast();
  const [showPwd, setShowPwd] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);
  const [testState, setTestState] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [testMsg, setTestMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [savedEmail, setSavedEmail] = useState("");
  const [pollState, setPollState] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [pollMsg, setPollMsg] = useState("");

  type EmailConfig = { smtpHost: string; smtpPort: string; smtpUsername: string; smtpPassword: string; encryption: "none" | "tls" | "ssl"; fromName: string; fromEmail: string; imapHost?: string; imapPort?: string };
  const { register, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm<EmailConfig>({ defaultValues: { encryption: "tls", smtpPort: "587" } });
  const encryption = watch("encryption");
  const smtpUsername = watch("smtpUsername");

  useEffect(() => {
    fetch(`${BASE}/api/settings/channels/email`).then(r => r.json()).then(data => {
      if (data.config && Object.keys(data.config).length > 0) { reset(data.config); setSavedEmail(data.config.smtpUsername ?? ""); setIsEnabled(data.is_enabled ?? false); }
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const portMap: Record<string, string> = { none: "25", tls: "587", ssl: "465" };
    setValue("smtpPort", portMap[encryption] ?? "587");
  }, [encryption]);

  const onSubmit = async (values: EmailConfig) => {
    try {
      await fetch(`${BASE}/api/settings/channels/email`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ config: values, is_enabled: isEnabled }) });
      setSavedEmail(values.smtpUsername ?? "");
      toast({ title: "Configuración guardada" });
    } catch { toast({ title: "Error al guardar", variant: "destructive" }); }
  };

  const pollNow = async () => {
    setPollState("loading"); setPollMsg("");
    try {
      const res = await fetch(`${BASE}/api/settings/channels/email/poll-now`, { method: "POST" });
      const data = await res.json();
      setPollState(data.ok ? "ok" : "error"); setPollMsg(data.message);
    } catch { setPollState("error"); setPollMsg("No se pudo conectar con el servidor."); }
  };

  const testConnection = async () => {
    const values = watch(); setTestState("loading"); setTestMsg("");
    try {
      const res = await fetch(`${BASE}/api/settings/channels/email/test`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ host: values.smtpHost, port: values.smtpPort, username: values.smtpUsername, password: values.smtpPassword }) });
      const data = await res.json();
      setTestState(data.ok ? "ok" : "error"); setTestMsg(data.message);
    } catch { setTestState("error"); setTestMsg("No se pudo conectar."); }
  };

  if (loading) return <div className="flex items-center justify-center h-40"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  const inboundAddr = savedEmail || smtpUsername || "tu-email@proveedor.com";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Configuración de Email</h3>
          <p className="text-sm text-muted-foreground">SMTP/IMAP para enviar y recibir emails de tus clientes</p>
        </div>
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <span className="text-sm text-muted-foreground">{isEnabled ? "Habilitado" : "Deshabilitado"}</span>
          <div onClick={() => setIsEnabled(!isEnabled)} className={cn("w-11 h-6 rounded-full transition-colors relative cursor-pointer", isEnabled ? "bg-emerald-500" : "bg-muted")}>
            <div className={cn("absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all", isEnabled ? "left-6" : "left-1")} />
          </div>
        </label>
      </div>

      {isEnabled && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 flex items-center gap-3">
          <Mail className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-emerald-300">✅ Canal activo</p>
            <p className="font-mono text-sm font-bold mt-0.5 text-primary truncate">{inboundAddr}</p>
          </div>
        </div>
      )}

      <SetupSteps steps={CHANNELS[0].setupSteps} color="text-blue-400" />

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="bg-card/50 border-border">
          <CardHeader className="pb-3"><CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Servidor de Salida (SMTP)</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Host SMTP <span className="text-red-400">*</span></Label>
              <Input {...register("smtpHost", { required: "Requerido" })} placeholder="smtp.gmail.com" className={cn(errors.smtpHost && "border-red-500")} />
              <FieldError message={errors.smtpHost?.message} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Puerto <span className="text-red-400">*</span></Label>
                <Input {...register("smtpPort", { required: "Requerido" })} placeholder="587" />
              </div>
              <div className="space-y-1.5">
                <Label>Encriptación</Label>
                <div className="flex gap-1">
                  {(["none", "tls", "ssl"] as const).map(enc => (
                    <button key={enc} type="button" onClick={() => setValue("encryption", enc)}
                      className={cn("flex-1 py-2 rounded-md text-xs font-medium border transition-all uppercase", encryption === enc ? "bg-primary/10 border-primary/40 text-primary" : "border-border text-muted-foreground hover:border-primary/30")}>
                      {enc}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Usuario / Email <span className="text-red-400">*</span></Label>
              <Input {...register("smtpUsername", { required: "Requerido" })} type="email" placeholder="mi@empresa.com" />
            </div>
            <div className="space-y-1.5">
              <Label>Contraseña de aplicación <span className="text-red-400">*</span></Label>
              <div className="relative">
                <Input {...register("smtpPassword", { required: "Requerido" })} type={showPwd ? "text" : "password"} placeholder="••••••••" className="pr-10" />
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground">Para Gmail usá una <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="text-primary underline">contraseña de aplicación</a></p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Nombre remitente</Label><Input {...register("fromName")} placeholder="Mi Empresa" /></div>
              <div className="space-y-1.5"><Label>Email de origen</Label><Input {...register("fromEmail")} type="email" placeholder="noreply@empresa.com" /></div>
            </div>
            <Button type="button" variant="outline" className="w-full border-dashed" onClick={testConnection} disabled={testState === "loading"}>
              {testState === "loading" ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Probando...</> : <><FlaskConical className="w-4 h-4 mr-2" />Probar SMTP</>}
            </Button>
            {testState !== "idle" && testState !== "loading" && (
              <div className={cn("flex items-start gap-2 p-3 rounded-lg text-sm", testState === "ok" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20")}>
                {testState === "ok" ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" /> : <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
                <span>{testMsg}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="bg-card/50 border-border">
            <CardHeader className="pb-3"><CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Servidor de Entrada (IMAP)</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5"><Label>Host IMAP</Label><Input {...register("imapHost")} placeholder="imap.gmail.com" /></div>
              <div className="space-y-1.5"><Label>Puerto IMAP</Label><Input {...register("imapPort")} placeholder="993" /></div>
              <p className="text-xs text-muted-foreground">Gmail: imap.gmail.com · 993 · SSL</p>
            </CardContent>
          </Card>

          {isEnabled && (
            <div className="space-y-2">
              <Button type="button" variant="outline" className="w-full gap-2 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10" onClick={pollNow} disabled={pollState === "loading"}>
                {pollState === "loading" ? <><Loader2 className="w-4 h-4 animate-spin" />Revisando...</> : <><RefreshCw className="w-4 h-4" />Revisar bandeja ahora</>}
              </Button>
              {pollState !== "idle" && pollState !== "loading" && (
                <div className={cn("flex items-start gap-2 p-3 rounded-lg text-sm", pollState === "ok" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20")}>
                  {pollState === "ok" ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" /> : <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
                  <span>{pollMsg}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end border-t border-border pt-4">
        <Button type="submit" className="gap-2"><Save className="w-4 h-4" />Guardar configuración</Button>
      </div>
    </form>
  );
}

/* ── Generic Channel Form ───────────────────────────── */
function GenericChannelForm({ channel }: { channel: ChannelMeta }) {
  const { toast } = useToast();
  const [isEnabled, setIsEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionState, setActionState] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [actionMsg, setActionMsg] = useState("");
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const { register, handleSubmit, reset } = useForm<Record<string, string>>();

  useEffect(() => {
    fetch(`${BASE}/api/settings/channels/${channel.key}`).then(r => r.json()).then(data => {
      if (data.config && Object.keys(data.config).length > 0) { reset(data.config); setIsEnabled(data.is_enabled ?? false); }
    }).catch(() => {}).finally(() => setLoading(false));
  }, [channel.key]);

  const onSubmit = async (values: Record<string, string>) => {
    setSaving(true);
    try {
      await fetch(`${BASE}/api/settings/channels/${channel.key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: values, is_enabled: isEnabled }),
      });
      toast({ title: `${channel.label} guardado correctamente` });
    } catch { toast({ title: "Error al guardar", variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const registerTelegramWebhook = async () => {
    setActionState("loading"); setActionMsg("");
    try {
      const res = await fetch(`${BASE}/api/webhooks/telegram/register`);
      const data = await res.json();
      setActionState(data.ok ? "ok" : "error"); setActionMsg(data.message);
    } catch { setActionState("error"); setActionMsg("Error al conectar"); }
  };

  const toggleSecret = (key: string) => setShowSecrets(s => ({ ...s, [key]: !s[key] }));

  if (loading) return <div className="flex items-center justify-center h-40"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;

  const webhookUrl = channel.webhookPath ? `${APP_URL}${channel.webhookPath}` : "";
  const isWebchat = channel.key === "webchat";
  const isTelegram = channel.key === "telegram";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Configuración de {channel.label}</h3>
          <p className="text-sm text-muted-foreground">Conectá {channel.label} con OmniFlow AI</p>
        </div>
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <span className="text-sm text-muted-foreground">{isEnabled ? "Habilitado" : "Deshabilitado"}</span>
          <div onClick={() => setIsEnabled(!isEnabled)} className={cn("w-11 h-6 rounded-full transition-colors relative cursor-pointer", isEnabled ? "bg-emerald-500" : "bg-muted")}>
            <div className={cn("absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all", isEnabled ? "left-6" : "left-1")} />
          </div>
        </label>
      </div>

      {isEnabled && (
        <div className={cn("rounded-xl border p-4 flex items-center gap-3", "border-emerald-500/30 bg-emerald-500/5")}>
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-emerald-300">✅ Canal habilitado</p>
            <p className="text-xs text-muted-foreground">Los mensajes de {channel.label} aparecerán en el Inbox</p>
          </div>
        </div>
      )}

      <SetupSteps steps={channel.setupSteps} color={channel.color} />

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="bg-card/50 border-border">
          <CardHeader className="pb-3"><CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Credenciales</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {channel.fields.map(f => (
              <div key={f.key} className="space-y-1.5">
                <Label>{f.label}{f.required && <span className="text-red-400 ml-1">*</span>}</Label>
                <div className="relative">
                  <Input
                    {...register(f.key)}
                    type={f.secret && !showSecrets[f.key] ? "password" : "text"}
                    placeholder={f.placeholder}
                    className={cn(f.secret && "pr-10")}
                  />
                  {f.secret && (
                    <button type="button" onClick={() => toggleSecret(f.key)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showSecrets[f.key] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  )}
                </div>
                {f.hint && <p className="text-[10px] text-muted-foreground">{f.hint}</p>}
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-4">
          {webhookUrl && (
            <Card className="bg-card/50 border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <Webhook className="w-3.5 h-3.5" /> URL del Webhook
                </CardTitle>
                <CardDescription className="text-xs">Copiá esta URL y pegala en la configuración de {channel.label}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <CopyBox label="Webhook URL" value={webhookUrl} />
                {isTelegram && (
                  <>
                    <Button type="button" variant="outline" className="w-full gap-2 border-sky-500/30 text-sky-400 hover:bg-sky-500/10" onClick={registerTelegramWebhook} disabled={actionState === "loading"}>
                      {actionState === "loading" ? <><Loader2 className="w-4 h-4 animate-spin" />Registrando...</> : <><Zap className="w-4 h-4" />Registrar Webhook automáticamente</>}
                    </Button>
                    {actionState !== "idle" && actionState !== "loading" && (
                      <div className={cn("flex items-start gap-2 p-3 rounded-lg text-sm", actionState === "ok" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20")}>
                        {actionState === "ok" ? <CheckCircle2 className="w-4 h-4 mt-0.5" /> : <XCircle className="w-4 h-4 mt-0.5" />}
                        <span>{actionMsg}</span>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {isWebchat && isEnabled && (
            <Card className="bg-card/50 border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <Globe className="w-3.5 h-3.5" /> Widget embeddable
                </CardTitle>
                <CardDescription className="text-xs">Pegá este snippet antes del &lt;/body&gt; de tu sitio web</CardDescription>
              </CardHeader>
              <CardContent>
                <CopyBox label="Código a pegar en tu web" value={`<script src="${APP_URL}/api/webhooks/webchat/widget.js" async></script>`} />
                <p className="text-xs text-muted-foreground mt-2">El widget aparecerá como un botón de chat en la esquina inferior derecha de tu sitio.</p>
              </CardContent>
            </Card>
          )}

          {(channel.key === "whatsapp" || channel.key === "facebook" || channel.key === "instagram") && (
            <Card className="bg-card/50 border-border">
              <CardHeader className="pb-3"><CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Datos adicionales para Meta</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <CopyBox label="Callback URL" value={webhookUrl} />
                <div className="p-3 rounded-lg bg-blue-500/5 border border-blue-500/20 text-xs text-blue-300/80 leading-relaxed">
                  <p className="font-semibold mb-1">En Meta for Developers:</p>
                  <ol className="list-decimal list-inside space-y-1">
                    <li>Ir a Webhooks</li>
                    <li>Callback URL = URL de arriba</li>
                    <li>Verify Token = el que configuraste arriba</li>
                    <li>Suscribir al evento <code>messages</code></li>
                  </ol>
                </div>
              </CardContent>
            </Card>
          )}

          {channel.key === "tiktok" && (
            <Card className="bg-card/50 border-border">
              <CardHeader className="pb-3"><CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Notas sobre TikTok API</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2 text-xs text-muted-foreground">
                  <p className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20 text-amber-300/80 leading-relaxed">
                    <strong>⚠ Acceso restringido:</strong> TikTok Direct Message API requiere aprobación especial de TikTok para cuentas Business. Solicitá el acceso en <span className="font-mono">developers.tiktok.com</span> antes de configurar este canal.
                  </p>
                  <p>Una vez aprobado, el webhook recibirá los mensajes directos de tu cuenta de TikTok Business y aparecerán en el Inbox del CRM.</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <div className="flex justify-end border-t border-border pt-4">
        <Button type="submit" className="gap-2" disabled={saving}>
          {saving ? <><Loader2 className="w-4 h-4 animate-spin" />Guardando...</> : <><Save className="w-4 h-4" />Guardar configuración</>}
        </Button>
      </div>
    </form>
  );
}

/* ── Main Page ─────────────────────────────────────── */
export default function SettingsChannels() {
  const [active, setActive] = useState<ChannelKey>("email");
  const activeChannel = CHANNELS.find(c => c.key === active)!;

  return (
    <AppLayout>
      <div className="flex h-full overflow-hidden">
        {/* Sidebar */}
        <div className="w-52 flex-shrink-0 border-r border-border bg-card/30 flex flex-col py-4 gap-1 overflow-y-auto">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-4 pb-2">Canales de entrada</p>
          {CHANNELS.map(ch => (
            <button
              key={ch.key}
              onClick={() => setActive(ch.key)}
              className={cn(
                "flex items-center gap-3 px-4 py-2.5 mx-2 rounded-lg text-sm font-medium transition-all text-left",
                active === ch.key ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              <span className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", ch.bg, ch.color)}>
                {ch.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate">{ch.label}</p>
                {ch.badge && <p className="text-[10px] text-emerald-400 font-normal">{ch.badge}</p>}
              </div>
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-6 max-w-5xl">
            <div className="flex items-center gap-3 mb-6">
              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", activeChannel.bg, activeChannel.color)}>
                {activeChannel.icon}
              </div>
              <div>
                <h1 className="text-xl font-bold">Canal {activeChannel.label}</h1>
                <p className="text-sm text-muted-foreground">Configuración de integración para producción</p>
              </div>
            </div>

            {active === "email" ? <EmailForm /> : <GenericChannelForm key={active} channel={activeChannel} />}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
