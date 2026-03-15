import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  X, Sun, Moon, Globe, Bell, Shield, User, Palette, LogOut,
  Check, ChevronRight, Camera, Crown, KeyRound, Eye, EyeOff, AlertTriangle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface UserSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

type Tab = "profile" | "appearance" | "notifications" | "security";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function UserSettingsModal({ open, onClose }: UserSettingsModalProps) {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>("profile");
  const [avatarUrl, setAvatarUrl] = useState(user?.customAvatarUrl ?? "");
  const [editingAvatar, setEditingAvatar] = useState(false);

  const avatarMutation = useMutation({
    mutationFn: async (url: string) => {
      const token = localStorage.getItem("omniflow_token");
      const res = await fetch(`${BASE}/api/admin/users/me/avatar`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ customAvatarUrl: url || null }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth-user"] });
      toast({ title: t("settings.profile.avatarSaved") });
      setEditingAvatar(false);
    },
    onError: (err: any) =>
      toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const [notifications, setNotifications] = useState({
    email: true,
    push: true,
    deals: true,
    leads: true,
    automations: false,
    weekly: true,
  });

  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [showPw, setShowPw] = useState({ current: false, next: false, confirm: false });
  const [pwSuccess, setPwSuccess] = useState(false);

  const changePwMutation = useMutation({
    mutationFn: async () => {
      const token = localStorage.getItem("omniflow_token");
      const res = await fetch(`${BASE}/api/auth/change-password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ currentPassword: pwForm.current, newPassword: pwForm.next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al cambiar contraseña");
      return data;
    },
    onSuccess: () => {
      toast({ title: "Contraseña actualizada", description: "Tu nueva contraseña ya está activa." });
      setPwForm({ current: "", next: "", confirm: "" });
      setPwSuccess(true);
      setTimeout(() => setPwSuccess(false), 4000);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const hasPasswordAuth = user?.authProviders?.includes("password") ?? false;
  const pwValid = pwForm.current && pwForm.next.length >= 8 && pwForm.next === pwForm.confirm;

  if (!open) return null;

  const userInitials = user
    ? `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() ||
      user.email?.[0]?.toUpperCase() || "U"
    : "U";

  const displayName =
    user
      ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || "User"
      : "User";

  const tabs: { id: Tab; icon: React.ElementType; label: string }[] = [
    { id: "profile", icon: User, label: t("settings.tabs.profile") },
    { id: "appearance", icon: Palette, label: t("settings.tabs.appearance") },
    { id: "notifications", icon: Bell, label: t("settings.tabs.notifications") },
    { id: "security", icon: Shield, label: t("settings.tabs.security") },
  ];

  const languages = [
    { code: "en", label: "English", flag: "🇺🇸" },
    { code: "es", label: "Español", flag: "🇪🇸" },
  ];

  const toggleNotif = (key: keyof typeof notifications) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-semibold font-display">{t("settings.title")}</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex h-[480px]">
          <aside className="w-48 border-r border-border p-3 flex flex-col justify-between flex-shrink-0">
            <nav className="space-y-1">
              {tabs.map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all",
                    activeTab === id
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                  {activeTab === id && <ChevronRight className="w-3 h-3 ml-auto opacity-60" />}
                </button>
              ))}
            </nav>

            <button
              onClick={() => { logout(); onClose(); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all"
            >
              <LogOut className="w-4 h-4" />
              {t("common.logOut")}
            </button>
          </aside>

          <div className="flex-1 overflow-y-auto p-6">
            {activeTab === "profile" && (
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="relative group">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-500 to-primary flex items-center justify-center text-xl font-bold text-white shadow-lg shadow-primary/20 flex-shrink-0 overflow-hidden">
                      {(user?.customAvatarUrl || user?.profileImageUrl) ? (
                        <img
                          src={user.customAvatarUrl || user.profileImageUrl!}
                          alt={displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        userInitials
                      )}
                    </div>
                    <button
                      onClick={() => setEditingAvatar(true)}
                      className="absolute inset-0 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                      title={t("settings.profile.changePhoto")}
                    >
                      <Camera className="w-5 h-5 text-white" />
                    </button>
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">{displayName}</h3>
                    <p className="text-sm text-muted-foreground">{user?.email}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-primary/10 text-primary font-medium">
                        <Check className="w-3 h-3" />
                        {t("settings.profile.verified")}
                      </span>
                      {user?.role === "admin" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-yellow-500/10 text-yellow-500 font-medium border border-yellow-500/20">
                          <Crown className="w-3 h-3" />
                          Admin
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {editingAvatar && (
                  <div className="p-4 rounded-xl bg-accent/40 border border-border space-y-3">
                    <p className="text-sm font-medium">{t("settings.profile.changePhoto")}</p>
                    <input
                      type="url"
                      value={avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      placeholder={t("settings.profile.avatarUrlPlaceholder")}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                    />
                    {avatarUrl && (
                      <img
                        src={avatarUrl}
                        alt="Preview"
                        className="w-12 h-12 rounded-xl object-cover border border-border"
                        onError={(e) => (e.currentTarget.style.display = "none")}
                      />
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={() => avatarMutation.mutate(avatarUrl)}
                        disabled={avatarMutation.isPending}
                        className="px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-medium hover:bg-primary/90 transition-all"
                      >
                        {avatarMutation.isPending ? "..." : t("common.save")}
                      </button>
                      <button
                        onClick={() => { setEditingAvatar(false); setAvatarUrl(user?.customAvatarUrl ?? ""); }}
                        className="px-3 py-1.5 border border-border rounded-lg text-xs hover:bg-accent transition-all"
                      >
                        {t("common.cancel")}
                      </button>
                      {user?.customAvatarUrl && (
                        <button
                          onClick={() => { setAvatarUrl(""); avatarMutation.mutate(""); }}
                          className="px-3 py-1.5 text-destructive text-xs hover:underline ml-auto"
                        >
                          {t("settings.profile.removePhoto")}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <SettingRow label={t("settings.profile.name")} value={displayName} />
                  <SettingRow label={t("settings.profile.email")} value={user?.email ?? "—"} />
                  <SettingRow
                    label={t("settings.profile.role")}
                    value={user?.role === "admin" ? t("adminUsers.roleAdmin") : t("adminUsers.roleUser")}
                  />
                  <SettingRow label={t("settings.profile.plan")} value="Pro" badge />
                </div>

                <div className="p-4 rounded-xl bg-primary/5 border border-primary/20">
                  <p className="text-xs text-muted-foreground">
                    {t("settings.profile.replitNote")}
                  </p>
                </div>
              </div>
            )}

            {activeTab === "appearance" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-medium mb-3">{t("settings.appearance.theme")}</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <ThemeCard
                      mode="dark"
                      active={theme === "dark"}
                      onClick={() => setTheme("dark")}
                      label={t("settings.appearance.dark")}
                    />
                    <ThemeCard
                      mode="light"
                      active={theme === "light"}
                      onClick={() => setTheme("light")}
                      label={t("settings.appearance.light")}
                    />
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium mb-3">{t("settings.appearance.language")}</h3>
                  <div className="space-y-2">
                    {languages.map((lang) => (
                      <button
                        key={lang.code}
                        onClick={() => i18n.changeLanguage(lang.code)}
                        className={cn(
                          "w-full flex items-center justify-between px-4 py-3 rounded-xl border text-sm transition-all",
                          i18n.language.startsWith(lang.code)
                            ? "border-primary/50 bg-primary/5 text-primary"
                            : "border-border bg-accent/30 text-foreground hover:border-primary/30"
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="text-lg">{lang.flag}</span>
                          {lang.label}
                        </span>
                        {i18n.language.startsWith(lang.code) && (
                          <Check className="w-4 h-4 text-primary" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "notifications" && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground mb-4">
                  {t("settings.notifications.description")}
                </p>
                {[
                  { key: "email", label: t("settings.notifications.email"), desc: t("settings.notifications.emailDesc") },
                  { key: "push", label: t("settings.notifications.push"), desc: t("settings.notifications.pushDesc") },
                  { key: "deals", label: t("settings.notifications.deals"), desc: t("settings.notifications.dealsDesc") },
                  { key: "leads", label: t("settings.notifications.leads"), desc: t("settings.notifications.leadsDesc") },
                  { key: "automations", label: t("settings.notifications.automations"), desc: t("settings.notifications.automationsDesc") },
                  { key: "weekly", label: t("settings.notifications.weekly"), desc: t("settings.notifications.weeklyDesc") },
                ].map(({ key, label, desc }) => (
                  <div
                    key={key}
                    className="flex items-center justify-between py-3 border-b border-border/50 last:border-0"
                  >
                    <div>
                      <p className="text-sm font-medium">{label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                    </div>
                    <Toggle
                      checked={notifications[key as keyof typeof notifications]}
                      onChange={() => toggleNotif(key as keyof typeof notifications)}
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTab === "security" && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-green-500/5 border border-green-500/20 flex items-start gap-3">
                  <Shield className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-green-400">{t("settings.security.secure")}</p>
                    <p className="text-xs text-muted-foreground mt-1">{t("settings.security.secureDesc")}</p>
                  </div>
                </div>

                {/* Change password — only for email/password accounts */}
                {hasPasswordAuth ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-muted-foreground" />
                      <h3 className="text-sm font-medium">Cambiar contraseña</h3>
                    </div>

                    {pwSuccess && (
                      <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                        <Check className="w-4 h-4 text-green-400 flex-shrink-0" />
                        <p className="text-xs text-green-400">Contraseña actualizada correctamente</p>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {(["current", "next", "confirm"] as const).map((field) => {
                        const labels = { current: "Contraseña actual", next: "Nueva contraseña", confirm: "Confirmar nueva contraseña" };
                        return (
                          <div key={field}>
                            <label className="text-xs text-muted-foreground mb-1 block">{labels[field]}</label>
                            <div className="relative">
                              <input
                                type={showPw[field] ? "text" : "password"}
                                value={pwForm[field]}
                                onChange={e => setPwForm(p => ({ ...p, [field]: e.target.value }))}
                                placeholder="••••••••"
                                className="w-full px-3 py-2.5 pr-10 bg-background border border-border rounded-lg text-sm placeholder-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPw(p => ({ ...p, [field]: !p[field] }))}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                              >
                                {showPw[field] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {pwForm.next && pwForm.next.length < 8 && (
                      <p className="text-xs text-amber-400 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Mínimo 8 caracteres
                      </p>
                    )}
                    {pwForm.next && pwForm.confirm && pwForm.next !== pwForm.confirm && (
                      <p className="text-xs text-destructive flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Las contraseñas no coinciden
                      </p>
                    )}

                    <button
                      onClick={() => changePwMutation.mutate()}
                      disabled={!pwValid || changePwMutation.isPending}
                      className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {changePwMutation.isPending ? "Guardando..." : "Actualizar contraseña"}
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-accent/40 border border-border">
                    <p className="text-sm font-medium mb-1">Contraseña</p>
                    <p className="text-xs text-muted-foreground">
                      Tu cuenta usa autenticación social (Google / Facebook). La contraseña se gestiona desde tu proveedor de identidad.
                    </p>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-medium mb-3">{t("settings.security.sessions")}</h3>
                  <div className="p-3 rounded-xl bg-accent/40 border border-border flex items-center justify-between">
                    <div>
                      <p className="text-sm">{t("settings.security.currentSession")}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t("settings.security.currentSessionDesc")}
                      </p>
                    </div>
                    <span className="text-xs px-2 py-1 rounded-full bg-green-500/10 text-green-400 font-medium border border-green-500/20">
                      {t("settings.security.active")}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingRow({ label, value, badge }: { label: string; value: string; badge?: boolean }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border/40 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn(
        "text-sm font-medium",
        badge && "px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs"
      )}>
        {value}
      </span>
    </div>
  );
}

function ThemeCard({
  mode,
  active,
  onClick,
  label,
}: {
  mode: "dark" | "light";
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "relative flex flex-col items-center gap-2.5 p-4 rounded-xl border-2 transition-all w-full",
        active
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/40"
      )}
    >
      <div
        className={cn(
          "w-full h-16 rounded-lg flex items-center justify-center",
          mode === "dark"
            ? "bg-muted border border-border"
            : "bg-white border border-gray-200"
        )}
      >
        {mode === "dark" ? (
          <Moon className="w-5 h-5 text-muted-foreground" />
        ) : (
          <Sun className="w-5 h-5 text-yellow-500" />
        )}
      </div>
      <span className="text-sm font-medium">{label}</span>
      {active && (
        <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
          <Check className="w-3 h-3 text-white" />
        </span>
      )}
    </button>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      className={cn(
        "relative w-11 h-6 rounded-full transition-all duration-200 flex-shrink-0",
        checked ? "bg-primary" : "bg-border"
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all duration-200",
          checked ? "left-[22px]" : "left-0.5"
        )}
      />
    </button>
  );
}
