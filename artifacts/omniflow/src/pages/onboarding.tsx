import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import {
  Zap, Building2, Users, Bot, CheckCircle2, ArrowRight, ArrowLeft, Sparkles
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STEPS = [
  { id: 1, title: "Bienvenido a OmniFlow AI", subtitle: "Vamos a configurar tu workspace en 3 pasos" },
  { id: 2, title: "Tu workspace", subtitle: "¿Cómo se llama tu empresa o equipo?" },
  { id: 3, title: "Invita a tu equipo", subtitle: "Agrega un compañero para colaborar (opcional)" },
  { id: 4, title: "Crea tu primer agente IA", subtitle: "Tu primer agente responderá mensajes automáticamente" },
];

function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center gap-2 justify-center mb-8">
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className={cn(
          "h-2 rounded-full transition-all duration-300",
          i + 1 < current ? "w-8 bg-primary" :
          i + 1 === current ? "w-12 bg-primary" :
          "w-8 bg-border"
        )} />
      ))}
    </div>
  );
}

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [workspaceName, setWorkspaceName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [agentName, setAgentName] = useState("");
  const [loading, setLoading] = useState(false);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();

  const totalSteps = STEPS.length;
  const current = STEPS[step - 1];

  async function handleFinish() {
    setLoading(true);
    try {
      const token = localStorage.getItem("omniflow_token");
      const headers = { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };

      if (workspaceName.trim()) {
        await fetch(`${BASE}/api/billing/workspace`, {
          method: "PATCH",
          headers,
          body: JSON.stringify({ name: workspaceName.trim() }),
        });
      }

      if (agentName.trim()) {
        await fetch(`${BASE}/api/ai-agents`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            name: agentName.trim(),
            description: "Agente creado durante el onboarding",
            channel: "webchat",
            status: "active",
            model: "gpt-4o-mini",
            systemPrompt: "Eres un asistente amigable y profesional. Responde preguntas de clientes de forma clara y concisa.",
          }),
        });
      }

      toast({ title: "¡Listo!", description: "Tu workspace está configurado. ¡Bienvenido a OmniFlow AI!" });
      navigate("/");
    } catch (err) {
      toast({ title: "Error", description: "Hubo un problema, pero puedes continuar igual.", variant: "destructive" });
      navigate("/");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-center gap-3 mb-10">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-purple-500 flex items-center justify-center shadow-lg shadow-primary/20">
            <Zap className="w-5 h-5 text-white fill-white" />
          </div>
          <span className="text-2xl font-bold tracking-tight">OmniFlow <span className="text-primary">AI</span></span>
        </div>

        <StepIndicator current={step} total={totalSteps} />

        <Card className="p-8 border-border bg-card shadow-xl">
          <div className="text-center mb-8">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              {step === 1 && <Sparkles className="w-7 h-7 text-primary" />}
              {step === 2 && <Building2 className="w-7 h-7 text-primary" />}
              {step === 3 && <Users className="w-7 h-7 text-primary" />}
              {step === 4 && <Bot className="w-7 h-7 text-primary" />}
            </div>
            <h1 className="text-2xl font-bold mb-2">{current?.title}</h1>
            <p className="text-muted-foreground">{current?.subtitle}</p>
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                {[
                  { icon: "💬", text: "Inbox unificado con todos tus canales" },
                  { icon: "🤖", text: "Agentes IA que responden 24/7" },
                  { icon: "📊", text: "Pipeline visual de ventas" },
                  { icon: "📧", text: "Campañas de email automatizadas" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm">
                    <span className="text-lg">{item.icon}</span>
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground text-center">
                Hola, {user?.firstName ?? "bienvenido"}! Tu cuenta ya está lista.
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nombre de la empresa o workspace</Label>
                <Input
                  value={workspaceName}
                  onChange={e => setWorkspaceName(e.target.value)}
                  placeholder="Ej: Acme Corp, Mi Startup..."
                  autoFocus
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Puedes cambiarlo más tarde desde Configuración → Workspace.
              </p>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Email del compañero (opcional)</Label>
                <Input
                  type="email"
                  value={inviteEmail}
                  onChange={e => setInviteEmail(e.target.value)}
                  placeholder="compañero@empresa.com"
                  autoFocus
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Puedes invitar más personas desde la sección Equipo.
              </p>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nombre del agente</Label>
                <Input
                  value={agentName}
                  onChange={e => setAgentName(e.target.value)}
                  placeholder="Ej: Aria, Max, Luna..."
                  autoFocus
                />
              </div>
              <div className="rounded-xl bg-primary/5 border border-primary/20 p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-1">¿Qué hace tu agente?</p>
                <p>Responde automáticamente preguntas frecuentes, califica leads y escala a tu equipo cuando sea necesario.</p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between mt-8">
            {step > 1 ? (
              <Button variant="ghost" onClick={() => setStep(s => s - 1)}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Atrás
              </Button>
            ) : (
              <div />
            )}

            {step < totalSteps ? (
              <Button onClick={() => setStep(s => s + 1)}>
                {step === 3 && !inviteEmail ? "Omitir" : "Continuar"}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button onClick={handleFinish} disabled={loading} className="min-w-32">
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    ¡Empezar!
                  </>
                )}
              </Button>
            )}
          </div>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Paso {step} de {totalSteps}
        </p>
      </div>
    </div>
  );
}
