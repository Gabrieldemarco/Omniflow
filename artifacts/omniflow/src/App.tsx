import "@/i18n";
import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useTranslation } from "react-i18next";
import { ThemeProvider } from "@/contexts/theme-context";
import { AuthProvider, useAuth } from "@/contexts/auth-context";
import { ErrorBoundary } from "@/components/error-boundary";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

import Landing from "@/pages/landing";
import InternalAdminLogin from "@/pages/internal-admin-login";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Inbox from "@/pages/inbox";
import Pipeline from "@/pages/pipeline";
import Contacts from "@/pages/contacts";
import Automations from "@/pages/automations";
import Leads from "@/pages/leads";
import Campaigns from "@/pages/campaigns";
import AiAgents from "@/pages/ai-agents";
import Knowledge from "@/pages/knowledge";
import Analytics from "@/pages/analytics";
import ConversationIntelligence from "@/pages/conversation-intelligence";
import Login from "@/pages/login";
import ResetPassword from "@/pages/reset-password";
import MagicVerify from "@/pages/magic-verify";
import Terms from "@/pages/terms";
import Privacy from "@/pages/privacy";
import AdminUsers from "@/pages/admin-users";
import AdminClients from "@/pages/admin-clients";
import AdminWorkspace from "@/pages/admin-workspace";
import AdminPanel from "@/pages/admin-panel";
import SupportTickets from "@/pages/support-tickets";
import SettingsChannels from "@/pages/settings-channels";
import Billing from "@/pages/billing";
import WorkspaceSettings from "@/pages/workspace-settings";
import { useRealtime } from "@/hooks/use-realtime";
import Onboarding from "@/pages/onboarding";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/inbox" component={Inbox} />
      <Route path="/pipeline" component={Pipeline} />
      <Route path="/contacts" component={Contacts} />
      <Route path="/leads" component={Leads} />
      <Route path="/automations" component={Automations} />
      <Route path="/campaigns" component={Campaigns} />
      <Route path="/ai-agents" component={AiAgents} />
      <Route path="/knowledge" component={Knowledge} />
      <Route path="/analytics" component={Analytics} />
      <Route path="/admin/users" component={AdminUsers} />
      <Route path="/admin/clients">{() => <SuperAdminGuard component={AdminClients} />}</Route>
      <Route path="/admin/panel">{() => <SuperAdminGuard component={AdminPanel} />}</Route>
      <Route path="/admin/workspace/:id">{() => <SuperAdminGuard component={AdminWorkspace} />}</Route>
      <Route path="/support" component={SupportTickets} />
      <Route path="/settings/channels" component={SettingsChannels} />
      <Route path="/billing" component={Billing} />
      <Route path="/workspace" component={WorkspaceSettings} />
      <Route path="/conversation-intelligence" component={ConversationIntelligence} />
      <Route path="/onboarding" component={Onboarding} />
      <Route path="/auth/magic" component={MagicVerify} />
      <Route path="/terms" component={Terms} />
      <Route path="/privacy" component={Privacy} />
      <Route component={NotFound} />
    </Switch>
  );
}

function SuperAdminGuard({ component: Component }: { component: React.ComponentType }) {
  const isSuperAdmin = (() => {
    try {
      const token = localStorage.getItem("omniflow_token");
      if (!token) return false;
      const payload = JSON.parse(atob(token.split(".")[1]));
      return payload.scope === "GLOBAL";
    } catch { return false; }
  })();
  if (!isSuperAdmin) return <Redirect to="/" />;
  return <Component />;
}

function RealtimeProvider() {
  useRealtime();
  return null;
}

function isPublicPath(pathname: string) {
  return (
    pathname.includes("/reset-password") ||
    pathname.includes("/auth/magic") ||
    pathname.includes("/verify-email")
  );
}

function AuthGate() {
  const { isLoading, isAuthenticated, login } = useAuth();
  const { t } = useTranslation();

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.includes("id_token=")) return;
    const params = new URLSearchParams(hash.slice(1));
    const idToken = params.get("id_token");
    if (!idToken) return;
    window.history.replaceState({}, "", window.location.pathname);
    fetch(`${BASE}/api/auth/google`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: idToken }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.token && data.user) {
          login(data.token, data.user);
        }
      })
      .catch(() => {});
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm">{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const path = window.location.pathname;
    if (path.includes("/reset-password")) return <ResetPassword />;
    if (path.includes("/auth/magic")) return <MagicVerify />;
    if (path.includes("/terms")) return <Terms />;
    if (path.includes("/privacy")) return <Privacy />;
    if (path.includes("/internal-admin")) return <InternalAdminLogin />;
    if (path.endsWith("/login") || path === BASE + "/login") return <Login />;
    return <Landing />;
  }

  if (window.location.pathname.includes("/internal-admin")) {
    return <InternalAdminLogin />;
  }

  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <RealtimeProvider />
      <ErrorBoundary>
        <Router />
      </ErrorBoundary>
    </WouterRouter>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthProvider>
            <AuthGate />
            <Toaster />
          </AuthProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
