import { useState, useRef, useEffect, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, Inbox, KanbanSquare, Users, UserPlus, 
  Megaphone, Workflow, Bot, BookOpen, BarChart3, Menu, ChevronRight,
  Zap, Globe, Settings, Sun, Moon, UserCog, Radio, CreditCard, Building2, Brain,
  Bell, CheckCheck, ShieldAlert, LogOut, Ticket, LayoutGrid,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/contexts/theme-context";
import { UserSettingsModal } from "./user-settings-modal";
import { SearchModal } from "@/components/search-modal";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const { user, logout } = useAuth();
  const qc = useQueryClient();

  const { impersonation, isSuperAdmin } = useMemo(() => {
    const token = localStorage.getItem("omniflow_token");
    if (!token) return { impersonation: null, isSuperAdmin: false };
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      if (payload.scope === "IMPERSONATING") return { impersonation: payload, isSuperAdmin: false };
      if (payload.scope === "GLOBAL") return { impersonation: null, isSuperAdmin: true };
    } catch {}
    return { impersonation: null, isSuperAdmin: false };
  }, []);

  const { data: notifData } = useQuery({
    queryKey: ["/api/notifications"],
    queryFn: async () => {
      const token = localStorage.getItem("omniflow_token");
      if (!token) return { notifications: [], unreadCount: 0 };
      const r = await fetch(`${BASE}/api/notifications`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) return { notifications: [], unreadCount: 0 };
      return r.json();
    },
    refetchInterval: 30000,
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const token = localStorage.getItem("omniflow_token");
      await fetch(`${BASE}/api/notifications/read-all`, { method: "PATCH", headers: { Authorization: `Bearer ${token ?? ""}` } });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/notifications"] }),
  });

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);
  const { t, i18n } = useTranslation();
  const { data: workspace } = useQuery({
    queryKey: ["/api/billing/workspace"],
    queryFn: async () => {
      const token = localStorage.getItem("omniflow_token");
      const r = await fetch(`${BASE}/api/billing/workspace`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!r.ok) return null;
      return r.json();
    },
    staleTime: 60000,
  });
  const { theme, toggleTheme } = useTheme();

  const navItems = [
    // Regular user items
    ...(!isSuperAdmin ? [
      { href: "/", label: t("nav.dashboard"), icon: LayoutDashboard },
      { href: "/inbox", label: t("nav.inbox"), icon: Inbox },
      { href: "/pipeline", label: t("nav.pipeline"), icon: KanbanSquare },
      { href: "/contacts", label: t("nav.contacts"), icon: Users },
      { href: "/leads", label: t("nav.leads"), icon: UserPlus },
      { href: "/campaigns", label: t("nav.campaigns"), icon: Megaphone },
      { href: "/automations", label: t("nav.automations"), icon: Workflow },
      { href: "/ai-agents", label: t("nav.aiAgents"), icon: Bot },
      { href: "/knowledge", label: t("nav.knowledge"), icon: BookOpen },
      { href: "/analytics", label: t("nav.analytics"), icon: BarChart3 },
      { href: "/conversation-intelligence", label: "Inteligencia", icon: Brain },
      { href: "/admin/users", label: "Equipo", icon: UserCog },
      { href: "/settings/channels", label: "Canales", icon: Radio },
      { href: "/workspace", label: "Workspace", icon: Settings },
      { href: "/billing", label: "Facturación", icon: CreditCard },
      { href: "/support", label: "Soporte", icon: Ticket },
    ] : []),
    // Super-admin only items
    ...(isSuperAdmin ? [
      { href: "/admin/panel", label: "Panel Admin", icon: LayoutGrid },
      { href: "/admin/clients", label: "Clientes", icon: Building2 },
      { href: "/admin/users", label: "Equipo", icon: UserCog },
    ] : []),
  ];

  const isActive = (href: string) => {
    if (href === "/") return location === "/";
    return location.startsWith(href);
  };

  const toggleLanguage = () => {
    const newLang = i18n.language.startsWith("es") ? "en" : "es";
    i18n.changeLanguage(newLang);
  };

  const currentLang = i18n.language.startsWith("es") ? "ES" : "EN";

  const userInitials = user
    ? `${(user.firstName?.[0] ?? "")}${(user.lastName?.[0] ?? "")}`.toUpperCase() || user.email?.[0]?.toUpperCase() || "U"
    : "U";

  const displayName = user
    ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || "User"
    : "User";

  const pageTitle = () => {
    const path = location.split("/")[1];
    const map: Record<string, string> = {
      "": t("nav.dashboard"),
      inbox: t("nav.inbox"),
      pipeline: t("nav.pipeline"),
      contacts: t("nav.contacts"),
      leads: t("nav.leads"),
      campaigns: t("nav.campaigns"),
      automations: t("nav.automations"),
      "ai-agents": t("nav.aiAgents"),
      knowledge: t("nav.knowledge"),
      analytics: t("nav.analytics"),
      settings: "Configuración",
    };
    return map[path] ?? path;
  };

  return (
    <div className="flex flex-col h-screen w-full bg-background overflow-hidden text-foreground">
      {impersonation && (
        <div className="flex items-center justify-between px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 text-amber-400 flex-shrink-0 z-50">
          <div className="flex items-center gap-2 text-xs font-medium">
            <ShieldAlert className="w-4 h-4" />
            <span>Sesión de impersonación activa — Accediendo como <strong>{user?.email ?? "usuario"}</strong> (Admin: ID {impersonation.adminId})</span>
          </div>
          <button
            onClick={() => { logout(); window.location.href = `${BASE}/admin/clients`; }}
            className="flex items-center gap-1.5 text-xs hover:text-amber-300 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Finalizar sesión
          </button>
        </div>
      )}
    <div className="flex flex-1 overflow-hidden">
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border transform transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0",
        isMobileOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          <div className="h-16 flex items-center px-6 border-b border-border/50">
            <Link href="/" className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-purple-500 flex items-center justify-center shadow-lg shadow-primary/20 flex-shrink-0">
                <Zap className="w-4 h-4 text-white fill-white" />
              </div>
              <div className="min-w-0">
                <span className="font-display font-bold text-lg tracking-tight block leading-tight">
                  OmniFlow <span className="text-primary">AI</span>
                </span>
                {workspace?.name && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground truncate max-w-[100px]">{workspace.name}</span>
                    <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 capitalize font-medium">{workspace.plan ?? "free"}</Badge>
                  </div>
                )}
              </div>
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto py-6 px-3 space-y-1 custom-scrollbar">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link key={item.href} href={item.href}>
                  <div className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-200 group",
                    active
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}>
                    <item.icon className={cn("w-5 h-5 transition-colors", active ? "text-primary" : "group-hover:text-foreground")} />
                    <span>{item.label}</span>
                    {active && <ChevronRight className="w-4 h-4 ml-auto opacity-50" />}
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="p-4 border-t border-border/50 space-y-2">
            <button
              onClick={toggleLanguage}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-all text-sm"
            >
              <Globe className="w-4 h-4" />
              <span>{t("common.language")}</span>
              <span className="ml-auto text-xs font-mono bg-accent px-1.5 py-0.5 rounded">
                {currentLang}
              </span>
            </button>

            <button
              onClick={toggleTheme}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-all text-sm"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>
                {theme === "dark" ? t("settings.appearance.light") : t("settings.appearance.dark")}
              </span>
              <span className="ml-auto text-sm">{theme === "dark" ? "☀️" : "🌙"}</span>
            </button>

            <button
              onClick={() => setSettingsOpen(true)}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-accent/50 border border-border hover:bg-accent transition-all"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-primary flex items-center justify-center text-xs font-bold text-white shadow-inner flex-shrink-0 overflow-hidden">
                {user?.profileImageUrl ? (
                  <img src={user.profileImageUrl} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  userInitials
                )}
              </div>
              <div className="flex flex-col min-w-0 text-left">
                <span className="text-sm font-medium leading-none truncate">{displayName}</span>
                <span className="text-xs text-muted-foreground mt-1 truncate">{user?.email ?? "Admin"}</span>
              </div>
              <Settings className="w-4 h-4 text-muted-foreground ml-auto flex-shrink-0" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8 border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setIsMobileOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </Button>
            <h1 className="text-xl font-display font-semibold hidden sm:block">
              {pageTitle()}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <SearchModal />
            <button
              onClick={toggleLanguage}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-all text-xs border border-border"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="font-mono">{currentLang}</span>
            </button>
            <button
              onClick={toggleTheme}
              className="flex items-center justify-center w-8 h-8 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-all border border-border"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen(o => !o)}
                className="relative flex items-center justify-center w-8 h-8 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-all border border-border"
              >
                <Bell className="w-4 h-4" />
                {(notifData?.unreadCount ?? 0) > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary rounded-full text-[9px] font-bold text-white flex items-center justify-center">
                    {notifData.unreadCount > 9 ? "9+" : notifData.unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-10 w-80 bg-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                    <span className="text-sm font-semibold">Notificaciones</span>
                    {(notifData?.unreadCount ?? 0) > 0 && (
                      <button
                        onClick={() => markAllRead.mutate()}
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        <CheckCheck className="w-3 h-3" />
                        Marcar todo leído
                      </button>
                    )}
                  </div>
                  <ScrollArea className="max-h-80">
                    {(notifData?.notifications ?? []).length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 text-muted-foreground text-sm">
                        <Bell className="w-8 h-8 opacity-20 mb-2" />
                        <p>Sin notificaciones</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {(notifData?.notifications ?? []).map((n: any) => (
                          <div key={n.id} className={cn("px-4 py-3 hover:bg-accent/50 transition-colors", !n.read && "bg-primary/5")}>
                            <div className="flex items-start gap-3">
                              {!n.read && <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 flex-shrink-0" />}
                              <div className={cn(!n.read ? "" : "pl-4")}>
                                <p className="text-sm font-medium leading-tight">{n.title}</p>
                                {n.body && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>}
                                <p className="text-xs text-muted-foreground mt-1">
                                  {new Date(n.createdAt).toLocaleDateString("es-UY", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </div>
              )}
            </div>

            <Link href="/billing">
              <Button variant="outline" size="sm" className="hidden sm:flex border-border bg-accent/50 hover:bg-accent text-xs">
                <Zap className="w-3 h-3 mr-2 text-primary" />
                {t("common.upgrade")}
              </Button>
            </Link>
            <button
              onClick={() => setSettingsOpen(true)}
              className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-primary flex items-center justify-center text-xs font-bold text-white shadow-sm hover:opacity-90 transition-opacity overflow-hidden"
            >
              {user?.profileImageUrl ? (
                <img src={user.profileImageUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                userInitials
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/5 via-background to-background">
          {children}
        </main>
      </div>
    </div>
      <UserSettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
