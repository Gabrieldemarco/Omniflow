import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Bot, Loader2, CheckCircle2, XCircle, Zap } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function MagicVerify() {
  const { login } = useAuth();
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const token = params.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setErrorMsg("Token no encontrado. El link es inválido.");
      return;
    }
    fetch(`${BASE}/api/auth/magic-link/verify?token=${encodeURIComponent(token)}`)
      .then(r => r.json())
      .then(data => {
        if (data.token && data.user) {
          login(data.token, data.user);
          setStatus("success");
          setTimeout(() => {
            navigate(data.isNew || !data.user.profileCompleted ? "/onboarding" : "/");
          }, 1500);
        } else {
          setStatus("error");
          setErrorMsg(data.error ?? "El link es inválido o ya expiró.");
        }
      })
      .catch(() => {
        setStatus("error");
        setErrorMsg("Error de red. Intentá de nuevo.");
      });
  }, [token]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-violet-800 flex items-center justify-center">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold">OmniFlow <span className="text-violet-500">AI</span></span>
        </div>

        {status === "loading" && (
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-full bg-violet-600/20 border border-violet-500/30 flex items-center justify-center mx-auto animate-pulse">
              <Zap className="w-8 h-8 text-violet-400" />
            </div>
            <p className="text-lg font-semibold text-foreground">Verificando tu acceso...</p>
            <p className="text-sm text-muted-foreground">Estamos validando tu magic link</p>
            <Loader2 className="w-6 h-6 animate-spin text-violet-500 mx-auto" />
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8 text-green-400" />
            </div>
            <p className="text-lg font-semibold text-foreground">¡Acceso verificado!</p>
            <p className="text-sm text-muted-foreground">Redirigiendo a tu workspace...</p>
            <Loader2 className="w-5 h-5 animate-spin text-green-500 mx-auto" />
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center mx-auto">
              <XCircle className="w-8 h-8 text-red-400" />
            </div>
            <p className="text-lg font-semibold text-foreground">Link inválido</p>
            <p className="text-sm text-muted-foreground">{errorMsg}</p>
            <button
              onClick={() => navigate("/login")}
              className="mt-4 bg-violet-600 hover:bg-violet-500 text-white font-semibold py-2.5 px-6 rounded-xl transition-all text-sm"
            >
              Volver al login
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
