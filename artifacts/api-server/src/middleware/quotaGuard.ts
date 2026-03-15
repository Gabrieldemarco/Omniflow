import { type Request, type Response, type NextFunction } from "express";
import { pool } from "@workspace/db";
import { type PlanKey, getPlanFeatures, type PlanFeatures } from "../lib/plan-config.js";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface QuotaError {
  error: string;
  code: "PLAN_LIMIT_EXCEEDED" | "FEATURE_NOT_AVAILABLE" | "TRIAL_EXPIRED" | "WORKSPACE_SUSPENDED" | "MESSAGE_QUOTA_EXCEEDED";
  upgrade?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function deny(res: Response, status: number, payload: QuotaError) {
  res.status(status).json({ ...payload, upgrade: payload.upgrade ?? true });
}

function logQuotaEvent(workspaceId: number, event: string, detail: Record<string, unknown> = {}) {
  pool.query(
    `INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details, created_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, NOW())`,
    ["system", event, "workspace", String(workspaceId), JSON.stringify(detail)]
  ).catch(() => {});
}

// ─────────────────────────────────────────────────────────────────────────────
// Feature flag guard — blocks the route if the plan doesn't include the feature
// Usage: router.post("/", checkFeature("canUseCampaigns"), handler)
// ─────────────────────────────────────────────────────────────────────────────

export function checkFeature(feature: keyof PlanFeatures) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ws = (req as any).workspace;
    const plan: PlanKey = ws?.plan ?? "free";
    const features = getPlanFeatures(plan);

    if (!features[feature]) {
      const wsId = (req as any).workspaceId;
      logQuotaEvent(wsId, "FEATURE_BLOCKED", { feature, plan, path: req.path });
      deny(res, 403, {
        error: `Esta función no está disponible en el plan ${plan === "free" ? "Free" : plan}. Actualiza tu plan para acceder.`,
        code: "FEATURE_NOT_AVAILABLE",
      });
      return;
    }
    next();
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Resource count guard — blocks creation when the workspace hits its limit
// Usage: router.post("/", checkResourceLimit("channels", "channel_settings", "workspace_id"), handler)
// ─────────────────────────────────────────────────────────────────────────────

export function checkResourceLimit(
  limitField: "contactsLimit" | "teamMembersLimit" | "aiAgentsLimit" | "channelsLimit",
  tableName: string,
  workspaceColumn: string,
  extraWhere?: string
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const ws = (req as any).workspace as Record<string, any> | undefined;
    const wsId: number = (req as any).workspaceId;

    if (!ws || !wsId) { next(); return; }

    const limit: number = ws[limitField] ?? 0;

    try {
      const whereClause = extraWhere
        ? `WHERE ${workspaceColumn} = $1 AND ${extraWhere}`
        : `WHERE ${workspaceColumn} = $1`;

      const { rows } = await pool.query(
        `SELECT COUNT(*) AS count FROM ${tableName} ${whereClause}`,
        [wsId]
      );
      const current = Number(rows[0]?.count ?? 0);

      if (current >= limit) {
        logQuotaEvent(wsId, "RESOURCE_LIMIT_EXCEEDED", { limitField, limit, current, table: tableName });
        deny(res, 403, {
          error: `Límite de ${limit} ${friendlyResource(limitField)} alcanzado en tu plan actual. Actualiza tu plan para agregar más.`,
          code: "PLAN_LIMIT_EXCEEDED",
        });
        return;
      }
      next();
    } catch (err) {
      console.error("[quotaGuard.checkResourceLimit]", err);
      next();
    }
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Message quota guard — checks monthly send quota and increments counter
// Usage: call trackMessageSent(workspaceId) inside your send handlers
// ─────────────────────────────────────────────────────────────────────────────

export async function trackMessageSent(workspaceId: number): Promise<{ allowed: boolean; remaining: number }> {
  try {
    const now = new Date();
    const { rows } = await pool.query(
      `SELECT messages_limit, messages_sent_this_month, messages_reset_at, plan
       FROM workspaces WHERE id = $1 LIMIT 1`,
      [workspaceId]
    );
    const ws = rows[0];
    if (!ws) return { allowed: true, remaining: 0 };

    const limit: number = ws.messages_limit ?? 300;
    let sent: number = ws.messages_sent_this_month ?? 0;
    const resetAt: Date | null = ws.messages_reset_at;

    const needsReset = !resetAt || now.getTime() > new Date(resetAt).getTime();
    if (needsReset) {
      const nextReset = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      await pool.query(
        `UPDATE workspaces SET messages_sent_this_month = 1, messages_reset_at = $1, updated_at = NOW() WHERE id = $2`,
        [nextReset, workspaceId]
      );
      return { allowed: true, remaining: limit - 1 };
    }

    if (sent >= limit) {
      logQuotaEvent(workspaceId, "MESSAGE_QUOTA_EXCEEDED", { limit, sent, plan: ws.plan });
      return { allowed: false, remaining: 0 };
    }

    await pool.query(
      `UPDATE workspaces SET messages_sent_this_month = messages_sent_this_month + 1, updated_at = NOW() WHERE id = $1`,
      [workspaceId]
    );
    return { allowed: true, remaining: limit - sent - 1 };
  } catch (err) {
    console.error("[quotaGuard.trackMessageSent]", err);
    return { allowed: true, remaining: -1 };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Trial expiry check — run in workspaceMiddleware; locks sending after trial
// Returns true if the workspace is in an expired trial (not subscribed)
// ─────────────────────────────────────────────────────────────────────────────

export function isTrialExpired(ws: {
  plan: string;
  planStatus: string;
  trialEndsAt: Date | null;
}): boolean {
  if (ws.planStatus === "trialing" && ws.trialEndsAt) {
    return new Date() > new Date(ws.trialEndsAt);
  }
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// Middleware: block all write/send operations when trial has expired
// Apply to routes that generate cost (messaging, AI, campaigns, etc.)
// ─────────────────────────────────────────────────────────────────────────────

export function checkTrialAccess(req: Request, res: Response, next: NextFunction) {
  const ws = (req as any).workspace as { plan: string; planStatus: string; trialEndsAt: Date | null } | undefined;
  if (!ws) { next(); return; }

  if (isTrialExpired(ws)) {
    deny(res, 402, {
      error: "Tu período de prueba ha finalizado. Activa una suscripción para continuar usando esta función.",
      code: "TRIAL_EXPIRED",
    });
    return;
  }
  next();
}

// ─────────────────────────────────────────────────────────────────────────────
// Middleware: block all operations on suspended workspaces
// ─────────────────────────────────────────────────────────────────────────────

export function checkWorkspaceActive(req: Request, res: Response, next: NextFunction) {
  const ws = (req as any).workspace as { suspendedAt?: Date | null } | undefined;
  if (ws?.suspendedAt) {
    deny(res, 403, {
      error: "Tu cuenta ha sido suspendida. Contacta a soporte para más información.",
      code: "WORKSPACE_SUSPENDED",
      upgrade: false,
    });
    return;
  }
  next();
}

// ─────────────────────────────────────────────────────────────────────────────
// Rate limiter per workspace — in-memory sliding window
// ─────────────────────────────────────────────────────────────────────────────

const rateLimitMap = new Map<string, { count: number; windowStart: number }>();
const RATE_WINDOW_MS = 60_000;

export function workspaceRateLimit(maxPerMinute: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const wsId = (req as any).workspaceId;
    if (!wsId) { next(); return; }

    const key = `${wsId}:${req.path}`;
    const now = Date.now();
    const entry = rateLimitMap.get(key);

    if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
      rateLimitMap.set(key, { count: 1, windowStart: now });
      next();
      return;
    }

    entry.count++;
    if (entry.count > maxPerMinute) {
      res.status(429).json({
        error: "Demasiadas solicitudes. Intenta de nuevo en un momento.",
        code: "RATE_LIMITED",
        upgrade: false,
      });
      return;
    }
    next();
  };
}

// Periodic cleanup of rate-limit map (every 5 min)
setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS * 5;
  for (const [key, val] of rateLimitMap.entries()) {
    if (val.windowStart < cutoff) rateLimitMap.delete(key);
  }
}, 300_000);

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function friendlyResource(field: string): string {
  const map: Record<string, string> = {
    contactsLimit: "contactos",
    teamMembersLimit: "miembros del equipo",
    aiAgentsLimit: "agentes de IA",
    channelsLimit: "canales",
  };
  return map[field] ?? field;
}
