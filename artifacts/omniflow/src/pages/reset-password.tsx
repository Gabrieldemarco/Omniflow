import { useState } from "react";
import { Bot, Eye, EyeOff, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocation } from "wouter";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function getToken(): string | null {
  return new URLSearchParams(window.location.search).get("token");
}

export default function ResetPassword() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const token = getToken();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (!token) {
      setError("El enlace es inválido o ya expiró.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Ocurrió un error. Intentá de nuevo.");
      } else {
        setDone(true);
        toast({ title: "Contraseña actualizada", description: "Ya podés iniciar sesión con tu nueva contraseña." });
      }
    } catch {
      setError("Error de red. Verificá tu conexión e intentá de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-purple-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <span className="text-xl font-bold text-foreground">OmniFlow <span className="text-violet-500">AI</span></span>
        </div>

        <div className="bg-card border border-border rounded-2xl p-8 shadow-xl shadow-black/10">
          {!token ? (
            <div className="text-center py-4">
              <AlertCircle className="w-14 h-14 text-destructive mx-auto mb-4" />
              <h2 className="text-xl font-bold text-foreground mb-2">Enlace inválido</h2>
              <p className="text-muted-foreground text-sm mb-6">
                Este enlace de recuperación es inválido o ya fue usado. Solicitá uno nuevo.
              </p>
              <button
                onClick={() => navigate("/")}
                className="text-violet-500 hover:text-violet-400 text-sm font-medium transition-colors"
              >
                ← Volver al inicio de sesión
              </button>
            </div>
          ) : done ? (
            <div className="text-center py-4">
              <CheckCircle2 className="w-14 h-14 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-foreground mb-2">¡Contraseña actualizada!</h2>
              <p className="text-muted-foreground text-sm mb-6">
                Tu contraseña fue cambiada correctamente. Ya podés iniciar sesión.
              </p>
              <button
                onClick={() => navigate("/")}
                className="w-full bg-violet-600 hover:bg-violet-500 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 text-sm"
              >
                Ir al inicio de sesión
              </button>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-foreground mb-1">Nueva contraseña</h2>
                <p className="text-muted-foreground text-sm">Ingresá tu nueva contraseña para continuar.</p>
              </div>

              {error && (
                <div className="mb-4 flex items-start gap-2 bg-destructive/10 text-destructive text-sm rounded-lg p-3 border border-destructive/20">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label className="text-xs text-muted-foreground mb-1.5 block">Nueva contraseña</Label>
                  <div className="relative">
                    <Input
                      type={showPass ? "text" : "password"}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Mínimo 8 caracteres"
                      required
                      autoComplete="new-password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground mb-1.5 block">Confirmar contraseña</Label>
                  <Input
                    type={showPass ? "text" : "password"}
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    placeholder="Repetí tu contraseña"
                    required
                    autoComplete="new-password"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 text-sm mt-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Actualizar contraseña
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
