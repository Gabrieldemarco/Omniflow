import { Router, type Request, type Response } from "express";
import { db, pool } from "@workspace/db";
import {
  workspacesTable,
  workspaceMembersTable,
  contactsTable,
  aiAgentsTable,
  teamMembersTable,
  dealsTable,
  leadsTable,
  campaignsTable,
  automationsTable,
} from "@workspace/db/schema";
import { eq, sql, desc, count } from "drizzle-orm";
import { requireSuperAdmin } from "../middleware/requireSuperAdmin";
import { verifyPassword, signToken } from "../lib/auth";
import jwt from "jsonwebtoken";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET ?? "omniflow-dev-secret-change-in-production";

const PLAN_LIMITS = {
  free:       { contactsLimit: 100,   teamMembersLimit: 1,   aiAgentsLimit: 1,   messagesLimit: 500 },
  starter:    { contactsLimit: 1000,  teamMembersLimit: 5,   aiAgentsLimit: 3,   messagesLimit: 5000 },
  pro:        { contactsLimit: 10000, teamMembersLimit: 25,  aiAgentsLimit: 10,  messagesLimit: 50000 },
  enterprise: { contactsLimit: 99999, teamMembersLimit: 999, aiAgentsLimit: 99,  messagesLimit: 999999 },
} as const;

// ── In-memory rate limiter (5 attempts / 15 min per IP) ──────────────────────
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 15 * 60 * 1000;

function checkRateLimit(ip: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (!record || now > record.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { allowed: true };
  }
  if (record.count >= RATE_LIMIT) {
    return { allowed: false, retryAfter: Math.ceil((record.resetAt - now) / 1000) };
  }
  record.count += 1;
  return { allowed: true };
}

function clearRateLimit(ip: string) {
  loginAttempts.delete(ip);
}

// ── Audit log helper ─────────────────────────────────────────────────────────
async function auditLog(
  adminId: string,
  action: string,
  targetType: string | null,
  targetId: string | null,
  details: Record<string, unknown> = {}
) {
  try {
    await pool.query(
      `INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [adminId, action, targetType, targetId, JSON.stringify(details)]
    );
  } catch (err) {
    console.error("[audit-log] Failed to write:", err);
  }
}

// ── POST /internal-admin/login ───────────────────────────────────────────────
router.post("/login", async (req: Request, res: Response) => {
  const ip = req.ip ?? req.socket?.remoteAddress ?? "unknown";
  const { allowed, retryAfter } = checkRateLimit(ip);

  if (!allowed) {
    console.warn(`[admin-login] Rate limited ip=${ip}`);
    res.status(429).json({
      error: "Demasiados intentos. Intentá nuevamente más tarde.",
      retryAfter,
    });
    return;
  }

  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: "Email y contraseña son requeridos" });
    return;
  }

  // Env-var fallback credentials (works in both dev and prod without DB dependency).
  // SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD_HASH can be set as Replit secrets.
  // Default fallback: admin@omniflow.ai / Admin2024!
  const FALLBACK_EMAIL = process.env.SUPER_ADMIN_EMAIL ?? "admin@omniflow.ai";
  const FALLBACK_HASH  = process.env.SUPER_ADMIN_PASSWORD_HASH ?? "$2b$12$U/b.6tsrxOpSbcgpz6ZhR.GQLDmHZiN7Wsj9PpVnumkuYYHhBhHOa";

  try {
    const { verifyPassword: vp } = await import("../lib/auth");

    // 1. Try DB-backed admin user first
    const { rows } = await pool.query(
      "SELECT id, email, role, password_hash FROM users WHERE email = $1 LIMIT 1",
      [email.toLowerCase().trim()]
    );
    const dbUser = rows[0];

    if (dbUser && dbUser.role === "admin" && dbUser.password_hash) {
      const valid = await vp(password, dbUser.password_hash);
      if (!valid) {
        console.warn(`[admin-login] Failed attempt for email=${email} ip=${ip} reason=wrong-password`);
        await auditLog("system", "LOGIN_FAILED", "user", email, { ip, reason: "wrong-password" });
        res.status(401).json({ error: "Credenciales inválidas" });
        return;
      }
      clearRateLimit(ip);
      const token = jwt.sign(
        { userId: dbUser.id, email: dbUser.email, role: "admin", workspaceId: null, scope: "GLOBAL" },
        JWT_SECRET,
        { expiresIn: "8h" }
      );
      await auditLog(dbUser.id, "LOGIN_SUCCESS", "user", dbUser.id, { ip });
      console.info(`[admin-login] Super-admin login (db): email=${email} ip=${ip}`);
      res.json({ token, user: { id: dbUser.id, email: dbUser.email, role: "admin", scope: "GLOBAL" } });
      return;
    }

    // 2. Fall back to env-var credentials (works even if admin user not yet in DB)
    if (email.toLowerCase().trim() === FALLBACK_EMAIL.toLowerCase()) {
      const valid = await vp(password, FALLBACK_HASH);
      if (!valid) {
        console.warn(`[admin-login] Failed attempt for email=${email} ip=${ip} reason=wrong-password-fallback`);
        await auditLog("system", "LOGIN_FAILED", "user", email, { ip, reason: "wrong-password-fallback" });
        res.status(401).json({ error: "Credenciales inválidas" });
        return;
      }
      clearRateLimit(ip);
      const token = jwt.sign(
        { userId: "superadmin", email: FALLBACK_EMAIL, role: "admin", workspaceId: null, scope: "GLOBAL" },
        JWT_SECRET,
        { expiresIn: "8h" }
      );
      console.info(`[admin-login] Super-admin login (env-fallback): email=${email} ip=${ip}`);
      res.json({ token, user: { id: "superadmin", email: FALLBACK_EMAIL, role: "admin", scope: "GLOBAL" } });
      return;
    }

    // 3. Not found / not admin
    console.warn(`[admin-login] Failed attempt for email=${email} ip=${ip} reason=not-admin`);
    await auditLog("system", "LOGIN_FAILED", "user", email, { ip, reason: "not-admin-or-not-found" });
    res.status(401).json({ error: "Credenciales inválidas" });
  } catch (err) {
    console.error("[admin-login]", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// ── All routes below require super-admin ─────────────────────────────────────
router.use(requireSuperAdmin);

// GET /internal-admin/me
router.get("/me", async (req: Request, res: Response) => {
  res.json({ id: req.user!.id, email: req.user!.email, role: req.user!.role, scope: "GLOBAL" });
});

// GET /internal-admin/metrics — global platform stats
router.get("/metrics", async (_req: Request, res: Response) => {
  try {
    const [wsCount, userCount, contactCount, dealCount] = await Promise.all([
      pool.query("SELECT count(*) FROM workspaces"),
      pool.query("SELECT count(*) FROM users"),
      pool.query("SELECT count(*) FROM contacts"),
      pool.query("SELECT count(*) FROM deals"),
    ]);
    const [planDist] = await [pool.query(
      "SELECT plan, count(*) as count FROM workspaces GROUP BY plan ORDER BY count DESC"
    )];
    res.json({
      totalWorkspaces: Number(wsCount.rows[0]?.count ?? 0),
      totalUsers: Number(userCount.rows[0]?.count ?? 0),
      totalContacts: Number(contactCount.rows[0]?.count ?? 0),
      totalDeals: Number(dealCount.rows[0]?.count ?? 0),
      planDistribution: planDist.rows.map((r: any) => ({ plan: r.plan, count: Number(r.count) })),
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /internal-admin/workspaces — all workspaces with usage
router.get("/workspaces", async (req: Request, res: Response) => {
  try {
    const workspaces = await db.select().from(workspacesTable).orderBy(desc(workspacesTable.createdAt));

    const enriched = await Promise.all(workspaces.map(async (ws) => {
      const [ownerMembership] = await db
        .select({ userId: workspaceMembersTable.userId })
        .from(workspaceMembersTable)
        .where(eq(workspaceMembersTable.workspaceId, ws.id))
        .limit(1);

      let ownerEmail: string | null = null;
      let ownerName: string | null = null;
      if (ownerMembership?.userId) {
        const { rows } = await pool.query(
          "SELECT email, first_name, last_name FROM users WHERE id=$1 LIMIT 1",
          [ownerMembership.userId]
        );
        const u = rows[0];
        if (u) {
          ownerEmail = u.email;
          ownerName = [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email;
        }
      }

      const [[contacts], [agents], [members]] = await Promise.all([
        db.select({ count: sql<number>`count(*)` }).from(contactsTable).where(eq(contactsTable.workspaceId, ws.id)),
        db.select({ count: sql<number>`count(*)` }).from(aiAgentsTable).where(eq(aiAgentsTable.workspaceId, ws.id)),
        db.select({ count: sql<number>`count(*)` }).from(teamMembersTable).where(eq(teamMembersTable.workspaceId, ws.id)),
      ]);

      const { rows: susRows } = await pool.query(
        "SELECT suspended_at FROM workspaces WHERE id=$1 LIMIT 1", [ws.id]
      );
      const isSuspended = !!susRows[0]?.suspended_at;

      return {
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        plan: ws.plan,
        planStatus: ws.planStatus,
        contactsLimit: ws.contactsLimit,
        teamMembersLimit: ws.teamMembersLimit,
        aiAgentsLimit: ws.aiAgentsLimit,
        messagesLimit: ws.messagesLimit,
        createdAt: ws.createdAt,
        isSuspended,
        ownerEmail,
        ownerName,
        usage: {
          contacts: Number(contacts?.count ?? 0),
          agents: Number(agents?.count ?? 0),
          members: Number(members?.count ?? 0),
        },
      };
    }));

    res.json({ data: enriched, total: enriched.length });
  } catch (err) {
    console.error("[internal-admin/workspaces]", err);
    res.status(500).json({ error: String(err) });
  }
});

// GET /internal-admin/workspaces/:id — workspace detail
router.get("/workspaces/:id", async (req: Request, res: Response) => {
  try {
    const wsId = Number(req.params.id);
    const [ws] = await db.select().from(workspacesTable).where(eq(workspacesTable.id, wsId)).limit(1);
    if (!ws) { res.status(404).json({ error: "Workspace not found" }); return; }

    const [ownerMembership] = await db
      .select({ userId: workspaceMembersTable.userId, role: workspaceMembersTable.role })
      .from(workspaceMembersTable)
      .where(eq(workspaceMembersTable.workspaceId, wsId))
      .limit(1);

    let owner = null;
    if (ownerMembership?.userId) {
      const { rows } = await pool.query(
        "SELECT email, first_name, last_name FROM users WHERE id=$1 LIMIT 1",
        [ownerMembership.userId]
      );
      if (rows[0]) owner = { email: rows[0].email, firstName: rows[0].first_name, lastName: rows[0].last_name, role: ownerMembership.role };
    }

    const [[contactCount], [dealCount], [leadCount], [agentCount]] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(contactsTable).where(eq(contactsTable.workspaceId, wsId)),
      db.select({ count: sql<number>`count(*)` }).from(dealsTable).where(eq(dealsTable.workspaceId, wsId)),
      db.select({ count: sql<number>`count(*)` }).from(leadsTable).where(eq(leadsTable.workspaceId, wsId)),
      db.select({ count: sql<number>`count(*)` }).from(aiAgentsTable).where(eq(aiAgentsTable.workspaceId, wsId)),
    ]);

    const { rows: susRows } = await pool.query(
      "SELECT suspended_at FROM workspaces WHERE id=$1 LIMIT 1", [wsId]
    );

    res.json({
      workspace: { ...ws, isSuspended: !!susRows[0]?.suspended_at },
      owner,
      stats: {
        contacts: Number(contactCount?.count ?? 0),
        deals: Number(dealCount?.count ?? 0),
        leads: Number(leadCount?.count ?? 0),
        agents: Number(agentCount?.count ?? 0),
      },
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// PATCH /internal-admin/workspaces/:id/suspend
router.patch("/workspaces/:id/suspend", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (id === 1) { res.status(400).json({ error: "No se puede suspender el workspace principal" }); return; }
    await pool.query("UPDATE workspaces SET suspended_at = NOW(), updated_at = NOW() WHERE id = $1", [id]);
    await auditLog(req.user!.id, "WORKSPACE_SUSPENDED", "workspace", String(id), { reason: req.body.reason });
    res.json({ success: true, message: "Workspace suspendido" });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// PATCH /internal-admin/workspaces/:id/activate
router.patch("/workspaces/:id/activate", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    await pool.query("UPDATE workspaces SET suspended_at = NULL, updated_at = NOW() WHERE id = $1", [id]);
    await auditLog(req.user!.id, "WORKSPACE_ACTIVATED", "workspace", String(id), {});
    res.json({ success: true, message: "Workspace activado" });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// PATCH /internal-admin/workspaces/:id/plan
router.patch("/workspaces/:id/plan", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { plan } = req.body as { plan: keyof typeof PLAN_LIMITS };
    if (!PLAN_LIMITS[plan]) { res.status(400).json({ error: "Plan inválido" }); return; }

    const [updated] = await db
      .update(workspacesTable)
      .set({ plan, planStatus: "active", ...PLAN_LIMITS[plan], updatedAt: new Date() })
      .where(eq(workspacesTable.id, id))
      .returning();

    if (!updated) { res.status(404).json({ error: "Workspace not found" }); return; }
    await auditLog(req.user!.id, "WORKSPACE_PLAN_CHANGED", "workspace", String(id), { plan });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// DELETE /internal-admin/workspaces/:id
router.delete("/workspaces/:id", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (id === 1) { res.status(400).json({ error: "No puedes eliminar el workspace principal" }); return; }
    await db.delete(workspacesTable).where(eq(workspacesTable.id, id));
    await auditLog(req.user!.id, "WORKSPACE_DELETED", "workspace", String(id), {});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /internal-admin/impersonate/:workspaceId
router.post("/impersonate/:workspaceId", async (req: Request, res: Response) => {
  try {
    const workspaceId = Number(req.params.workspaceId);
    const [ws] = await db.select({ id: workspacesTable.id, name: workspacesTable.name })
      .from(workspacesTable).where(eq(workspacesTable.id, workspaceId)).limit(1);
    if (!ws) { res.status(404).json({ error: "Workspace not found" }); return; }

    const token = jwt.sign(
      {
        userId: req.user!.id,
        email: req.user!.email,
        role: "admin",
        workspaceId,
        scope: "IMPERSONATING",
        impersonatedBy: req.user!.id,
      },
      JWT_SECRET,
      { expiresIn: "2h" }
    );

    await auditLog(req.user!.id, "IMPERSONATION_START", "workspace", String(workspaceId), {
      workspaceName: ws.name,
    });
    console.warn(`[admin-impersonate] ${req.user!.email} started impersonating workspace ${workspaceId}`);

    res.json({ token, workspaceId, workspaceName: ws.name, expiresIn: "2h" });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /internal-admin/audit-log
router.get("/audit-log", async (req: Request, res: Response) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const { rows } = await pool.query(
      `SELECT l.id, l.admin_id, u.email as admin_email, l.action, l.target_type, l.target_id, l.details, l.created_at
       FROM admin_audit_logs l
       LEFT JOIN users u ON u.id = l.admin_id
       ORDER BY l.created_at DESC
       LIMIT $1`,
      [limit]
    );
    res.json({ data: rows, total: rows.length });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// PATCH /internal-admin/change-password — super-admin changes their own password
router.patch("/change-password", async (req: Request, res: Response) => {
  const adminUser = { userId: (req as any).user?.id as string, email: (req as any).user?.email as string };
  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };

  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: "Se requieren la contraseña actual y la nueva" });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: "La nueva contraseña debe tener al menos 8 caracteres" });
    return;
  }

  const FALLBACK_HASH = process.env.SUPER_ADMIN_PASSWORD_HASH ?? "$2b$12$U/b.6tsrxOpSbcgpz6ZhR.GQLDmHZiN7Wsj9PpVnumkuYYHhBhHOa";

  try {
    const { verifyPassword: vp, hashPassword: hp } = await import("../lib/auth");

    // Look up by id OR by email (handles the "superadmin" fallback userId)
    const { rows } = await pool.query(
      "SELECT id, email, password_hash FROM users WHERE id = $1 OR email = $2 LIMIT 1",
      [adminUser.userId, adminUser.email]
    );
    let user = rows[0];

    // If still not found in DB (pure fallback), verify against the hardcoded hash
    // and upsert the user with the new password so future logins use the DB
    if (!user || !user.password_hash) {
      const validFallback = await vp(currentPassword, FALLBACK_HASH);
      if (!validFallback) {
        res.status(401).json({ error: "La contraseña actual es incorrecta" });
        return;
      }
      const newHash = await hp(newPassword);
      // Upsert the admin user in DB so future logins work from DB
      await pool.query(`
        INSERT INTO users (email, first_name, last_name, role, password_hash, auth_providers, created_at, updated_at)
        VALUES ($1, 'Super', 'Admin', 'admin', $2, ARRAY['password'], NOW(), NOW())
        ON CONFLICT (email) DO UPDATE SET password_hash = $2, updated_at = NOW()
      `, [adminUser.email, newHash]);
      await auditLog(adminUser.userId, "PASSWORD_CHANGED", "user", adminUser.email, {});
      res.json({ success: true, message: "Contraseña actualizada correctamente" });
      return;
    }

    const valid = await vp(currentPassword, user.password_hash);
    if (!valid) { res.status(401).json({ error: "La contraseña actual es incorrecta" }); return; }

    const newHash = await hp(newPassword);
    await pool.query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2", [newHash, user.id]);
    await auditLog(adminUser.userId, "PASSWORD_CHANGED", "user", user.id, {});
    res.json({ success: true, message: "Contraseña actualizada correctamente" });
  } catch (err) {
    console.error("[change-password]", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// ── SUPPORT TICKETS ───────────────────────────────────────────────────────────

// GET /internal-admin/tickets
router.get("/tickets", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const { status, search } = req.query as { status?: string; search?: string };
    let query = `
      SELECT t.*, w.name as workspace_name, u.email as user_email, u.first_name, u.last_name,
        (SELECT COUNT(*) FROM support_ticket_replies r WHERE r.ticket_id = t.id) as reply_count
      FROM support_tickets t
      LEFT JOIN workspaces w ON w.id = t.workspace_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (status && status !== "all") { params.push(status); query += ` AND t.status = $${params.length}`; }
    if (search) { params.push(`%${search}%`); query += ` AND (t.subject ILIKE $${params.length} OR u.email ILIKE $${params.length})`; }
    query += " ORDER BY t.created_at DESC LIMIT 100";
    const { rows } = await pool.query(query, params);
    res.json({ data: rows, total: rows.length });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /internal-admin/tickets/:id
router.get("/tickets/:id", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { rows: [ticket] } = await pool.query(`
      SELECT t.*, w.name as workspace_name, u.email as user_email, u.first_name, u.last_name
      FROM support_tickets t
      LEFT JOIN workspaces w ON w.id = t.workspace_id
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.id = $1
    `, [id]);
    if (!ticket) { res.status(404).json({ error: "Ticket no encontrado" }); return; }
    const { rows: replies } = await pool.query(
      "SELECT * FROM support_ticket_replies WHERE ticket_id = $1 ORDER BY created_at ASC", [id]
    );
    res.json({ ticket, replies });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// PATCH /internal-admin/tickets/:id
router.patch("/tickets/:id", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { status, priority } = req.body as { status?: string; priority?: string };
    const sets: string[] = ["updated_at = NOW()"];
    const params: any[] = [id];
    if (status) { params.push(status); sets.push(`status = $${params.length}`); }
    if (priority) { params.push(priority); sets.push(`priority = $${params.length}`); }
    await pool.query(`UPDATE support_tickets SET ${sets.join(", ")} WHERE id = $1`, params);
    const adminId = (req as any).user?.id ?? "superadmin";
    await auditLog(adminId, "TICKET_UPDATED", "support_ticket", String(id), { status, priority });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /internal-admin/tickets/:id/reply
router.post("/tickets/:id/reply", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { message } = req.body as { message?: string };
    if (!message?.trim()) { res.status(400).json({ error: "El mensaje no puede estar vacío" }); return; }
    const adminId = (req as any).user?.id ?? "superadmin";
    await pool.query(
      "INSERT INTO support_ticket_replies (ticket_id, sender_type, sender_id, sender_name, message) VALUES ($1, $2, $3, $4, $5)",
      [id, "admin", adminId, "Super Admin", message.trim()]
    );
    await pool.query("UPDATE support_tickets SET updated_at = NOW(), status = CASE WHEN status = 'open' THEN 'in_progress' ELSE status END WHERE id = $1", [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ── USER PASSWORD RESET ────────────────────────────────────────────────────────

// POST /internal-admin/users/:userId/reset-password
router.post("/users/:userId/reset-password", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { newPassword } = req.body as { newPassword?: string };
    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ error: "La nueva contraseña debe tener al menos 8 caracteres" }); return;
    }
    const { rows: [user] } = await pool.query("SELECT id, email FROM users WHERE id = $1 LIMIT 1", [userId]);
    if (!user) { res.status(404).json({ error: "Usuario no encontrado" }); return; }
    const { hashPassword } = await import("../lib/auth");
    const hash = await hashPassword(newPassword);
    await pool.query(
      "UPDATE users SET password_hash = $1, auth_providers = array_append(COALESCE(auth_providers, ARRAY[]::text[]), 'password'), updated_at = NOW() WHERE id = $2",
      [hash, userId]
    );
    const adminId = (req as any).user?.id ?? "superadmin";
    await auditLog(adminId, "USER_PASSWORD_RESET", "user", userId, { email: user.email });
    res.json({ success: true, message: `Contraseña reseteada para ${user.email}` });
  } catch (err) {
    console.error("[reset-password]", err);
    res.status(500).json({ error: String(err) });
  }
});

// ── BILLING / REVENUE ─────────────────────────────────────────────────────────

// GET /internal-admin/billing/revenue
router.get("/billing/revenue", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const { rows: workspaces } = await pool.query(`
      SELECT w.id, w.name, w.plan, w.plan_status, w.created_at,
        w.stripe_subscription_id, w.stripe_customer_id,
        u.email as owner_email,
        pp.monthly_price_cents, pp.annual_price_cents, pp.currency
      FROM workspaces w
      LEFT JOIN workspace_members wm ON wm.workspace_id = w.id
      LEFT JOIN users u ON u.id = wm.user_id
      LEFT JOIN plan_pricing pp ON pp.plan = w.plan
      ORDER BY w.created_at DESC
    `);

    const byPlan: Record<string, number> = { free: 0, starter: 0, pro: 0, enterprise: 0 };
    let mrrCents = 0;
    for (const ws of workspaces) {
      const plan = ws.plan ?? "free";
      byPlan[plan] = (byPlan[plan] ?? 0) + 1;
      if (ws.plan_status === "active" && plan !== "free") {
        mrrCents += ws.monthly_price_cents ?? 0;
      }
    }

    const { rows: recentPayments } = await pool.query(`
      SELECT w.id as workspace_id, w.name, w.plan, w.plan_status, u.email as owner_email,
        pp.monthly_price_cents, pp.currency, w.created_at
      FROM workspaces w
      LEFT JOIN workspace_members wm ON wm.workspace_id = w.id
      LEFT JOIN users u ON u.id = wm.user_id
      LEFT JOIN plan_pricing pp ON pp.plan = w.plan
      WHERE w.plan != 'free' AND w.plan_status = 'active'
      ORDER BY w.created_at DESC
      LIMIT 50
    `);

    res.json({
      mrr: mrrCents,
      arr: mrrCents * 12,
      currency: "USD",
      byPlan,
      totalWorkspaces: workspaces.length,
      activeSubscriptions: workspaces.filter((w: any) => w.plan !== "free" && w.plan_status === "active").length,
      recentPayments,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ── PLAN PRICING ──────────────────────────────────────────────────────────────

// GET /internal-admin/pricing
router.get("/pricing", requireSuperAdmin, async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query("SELECT * FROM plan_pricing ORDER BY position ASC, id ASC");
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /internal-admin/plans — create a new plan
router.post("/plans", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const { plan, label, description, features, monthlyPriceCents, annualPriceCents, currency, color, position } = req.body as {
      plan: string; label?: string; description?: string; features?: string[];
      monthlyPriceCents?: number; annualPriceCents?: number; currency?: string;
      color?: string; position?: number;
    };
    if (!plan) return res.status(400).json({ error: "El campo 'plan' es requerido" });
    await pool.query(
      `INSERT INTO plan_pricing (plan, label, description, features, monthly_price_cents, annual_price_cents, currency, color, position, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1)`,
      [plan.toLowerCase().trim(), label ?? plan, description ?? "", features ?? [], monthlyPriceCents ?? 0, annualPriceCents ?? 0, currency ?? "USD", color ?? "slate", position ?? 99]
    );
    const adminId = (req as any).user?.id ?? "superadmin";
    await auditLog(adminId, "PLAN_CREATED", "plan", plan, { label, monthlyPriceCents });
    res.json({ success: true });
  } catch (err: any) {
    if (err.code === "23505") return res.status(409).json({ error: "Ya existe un plan con ese slug" });
    res.status(500).json({ error: String(err) });
  }
});

// PATCH /internal-admin/pricing/:plan — update any plan field
router.patch("/pricing/:plan", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const { plan } = req.params;
    const { monthlyPriceCents, annualPriceCents, currency, label, description, features, color, position, isActive } = req.body as {
      monthlyPriceCents?: number; annualPriceCents?: number; currency?: string;
      label?: string; description?: string; features?: string[];
      color?: string; position?: number; isActive?: number;
    };
    const sets: string[] = ["updated_at = NOW()"];
    const params: any[] = [plan];
    if (monthlyPriceCents !== undefined) { params.push(monthlyPriceCents); sets.push(`monthly_price_cents = $${params.length}`); }
    if (annualPriceCents !== undefined) { params.push(annualPriceCents); sets.push(`annual_price_cents = $${params.length}`); }
    if (currency) { params.push(currency); sets.push(`currency = $${params.length}`); }
    if (label !== undefined) { params.push(label); sets.push(`label = $${params.length}`); }
    if (description !== undefined) { params.push(description); sets.push(`description = $${params.length}`); }
    if (features !== undefined) { params.push(features); sets.push(`features = $${params.length}`); }
    if (color !== undefined) { params.push(color); sets.push(`color = $${params.length}`); }
    if (position !== undefined) { params.push(position); sets.push(`position = $${params.length}`); }
    if (isActive !== undefined) { params.push(isActive); sets.push(`is_active = $${params.length}`); }
    const { rowCount } = await pool.query(`UPDATE plan_pricing SET ${sets.join(", ")} WHERE plan = $1`, params);
    if (!rowCount) return res.status(404).json({ error: "Plan no encontrado" });
    const adminId = (req as any).user?.id ?? "superadmin";
    await auditLog(adminId, "PLAN_UPDATED", "plan", plan, { label, monthlyPriceCents, annualPriceCents });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// DELETE /internal-admin/plans/:plan — delete a plan
router.delete("/plans/:plan", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const { plan } = req.params;
    const { rowCount } = await pool.query("DELETE FROM plan_pricing WHERE plan = $1", [plan]);
    if (!rowCount) return res.status(404).json({ error: "Plan no encontrado" });
    const adminId = (req as any).user?.id ?? "superadmin";
    await auditLog(adminId, "PLAN_DELETED", "plan", plan, {});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// ── WORKSPACE USERS — for password reset UI ───────────────────────────────────

// GET /internal-admin/workspaces/:id/users
router.get("/workspaces/:id/users", requireSuperAdmin, async (req: Request, res: Response) => {
  try {
    const wsId = Number(req.params.id);
    const { rows } = await pool.query(`
      SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.auth_providers, u.created_at,
        wm.role as workspace_role
      FROM workspace_members wm
      JOIN users u ON u.id = wm.user_id
      WHERE wm.workspace_id = $1
      ORDER BY u.created_at DESC
    `, [wsId]);
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
