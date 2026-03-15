import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";
import { db, pool } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword, signToken, generateId } from "../lib/auth";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import { OAuth2Client } from "google-auth-library";

const router: IRouter = Router();

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const FRONTEND_URL = process.env.FRONTEND_URL ?? "https://elite-architect.replit.app";
const RESEND_API_KEY = process.env.RESEND_API_KEY ?? "";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN ?? "";
const WHATSAPP_PHONE_ID = process.env.WHATSAPP_PHONE_ID ?? "";
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiados intentos. Intentá de nuevo en 15 minutos." },
  skipSuccessfulRequests: true,
});

const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiadas solicitudes. Intentá de nuevo en 15 minutos." },
});

const otpLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiados envíos de OTP. Intentá en 5 minutos." },
});

const magicLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiadas solicitudes de magic link. Intentá en 5 minutos." },
});

async function trackLoginAttempt(identifier: string): Promise<{ locked: boolean; lockedUntil?: Date }> {
  const { rows } = await pool.query(
    `INSERT INTO login_attempts (identifier, attempt_count, last_attempt_at)
     VALUES ($1, 1, NOW())
     ON CONFLICT (identifier) DO UPDATE
       SET attempt_count = CASE
             WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until <= NOW()
             THEN 1
             ELSE login_attempts.attempt_count + 1
           END,
           last_attempt_at = NOW(),
           locked_until = CASE
             WHEN (login_attempts.attempt_count + 1) >= $2
             THEN NOW() + ($3 || ' minutes')::INTERVAL
             ELSE NULL
           END
     RETURNING attempt_count, locked_until`,
    [identifier, MAX_ATTEMPTS, LOCK_MINUTES]
  );
  const row = rows[0];
  return { locked: !!row?.locked_until, lockedUntil: row?.locked_until };
}

async function checkLockout(identifier: string): Promise<{ locked: boolean; lockedUntil?: Date }> {
  const { rows } = await pool.query(
    `SELECT locked_until FROM login_attempts WHERE identifier = $1 AND locked_until > NOW() LIMIT 1`,
    [identifier]
  );
  if (rows[0]) return { locked: true, lockedUntil: rows[0].locked_until };
  return { locked: false };
}

async function clearAttempts(identifier: string) {
  await pool.query(`DELETE FROM login_attempts WHERE identifier = $1`, [identifier]);
}

async function sendEmail(to: string, subject: string, html: string) {
  if (!RESEND_API_KEY) {
    console.log(`[email] To: ${to} | Subject: ${subject} (no RESEND_API_KEY configured)`);
    return;
  }
  const FROM_EMAIL = process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `OmniFlow AI <${FROM_EMAIL}>`, to, subject, html }),
    });
    if (!res.ok) console.error("[email] Resend error:", await res.text());
  } catch (err) {
    console.error("[email] send failed:", err);
  }
}

async function sendWhatsAppOTP(phoneNumber: string, code: string) {
  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_ID) {
    console.log(`[whatsapp OTP] Phone: ${phoneNumber} | Code: ${code} (no WhatsApp credentials configured)`);
    return;
  }
  try {
    const res = await fetch(`https://graph.facebook.com/v22.0/${WHATSAPP_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: phoneNumber.replace(/\D/g, ""),
        type: "text",
        text: { body: `Tu código de verificación OmniFlow AI es: *${code}*\n\nExpira en 10 minutos. No lo compartas con nadie.` },
      }),
    });
    if (!res.ok) console.error("[whatsapp] API error:", await res.text());
  } catch (err) {
    console.error("[whatsapp] send failed:", err);
  }
}

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function formatUser(u: any) {
  return {
    id: u.id,
    email: u.email,
    firstName: u.first_name ?? u.firstName,
    lastName: u.last_name ?? u.lastName,
    role: u.role,
    profileImageUrl: u.profile_image_url ?? u.profileImageUrl,
    customAvatarUrl: u.custom_avatar_url ?? u.customAvatarUrl,
    phoneNumber: u.phone_number ?? u.phoneNumber,
    companyName: u.company_name ?? u.companyName,
    birthDate: u.birth_date ?? u.birthDate,
    profileCompleted: u.profile_completed ?? u.profileCompleted ?? false,
    emailVerified: u.email_verified ?? u.emailVerified ?? false,
    phoneVerified: u.phone_verified ?? u.phoneVerified ?? false,
    authProviders: u.auth_providers ?? u.authProviders ?? [],
  };
}

async function findOrCreateSocialUser(params: {
  email?: string;
  phoneNumber?: string;
  provider: string;
  providerId?: string;
  firstName?: string;
  lastName?: string;
  profileImageUrl?: string;
}): Promise<{ user: any; isNew: boolean }> {
  const { email, phoneNumber, provider, providerId, firstName, lastName, profileImageUrl } = params;
  const idCol = provider === "google" ? "google_id" : provider === "facebook" ? "facebook_id" : null;

  let existing: any = null;
  if (email) {
    const { rows } = await pool.query(`SELECT * FROM users WHERE email = $1 LIMIT 1`, [email]);
    existing = rows[0];
  }
  if (!existing && phoneNumber) {
    const { rows } = await pool.query(`SELECT * FROM users WHERE phone_number = $1 LIMIT 1`, [phoneNumber]);
    existing = rows[0];
  }

  if (existing) {
    const updates: string[] = [];
    const vals: any[] = [];
    let idx = 1;
    if (idCol && providerId) {
      updates.push(`${idCol} = COALESCE(${idCol}, $${idx++})`);
      vals.push(providerId);
    }
    if (!existing.auth_providers?.includes(provider)) {
      updates.push(`auth_providers = array_append(auth_providers, $${idx++})`);
      vals.push(provider);
    }
    if (!existing.email_verified && email) updates.push(`email_verified = true`);
    updates.push(`last_login_at = NOW()`, `updated_at = NOW()`);
    vals.push(existing.id);
    await pool.query(`UPDATE users SET ${updates.join(", ")} WHERE id = $${idx}`, vals);
    const { rows } = await pool.query(`SELECT * FROM users WHERE id = $1`, [existing.id]);
    return { user: rows[0], isNew: false };
  }

  const newId = generateId();
  const { rows } = await pool.query(
    `INSERT INTO users (id, email, phone_number, first_name, last_name, profile_image_url, role, auth_providers, email_verified, phone_verified, last_login_at, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'user', $7::text[], $8, $9, NOW(), NOW(), NOW())
     RETURNING *`,
    [newId, email ?? null, phoneNumber ?? null, firstName ?? null, lastName ?? null, profileImageUrl ?? null,
     `{${provider}}`, !!email, !!phoneNumber]
  );
  if (idCol && providerId) {
    await pool.query(`UPDATE users SET ${idCol} = $1 WHERE id = $2`, [providerId, newId]);
  }
  return { user: rows[0], isNew: true };
}

router.post("/auth/register", async (req: Request, res: Response) => {
  const schema = z.object({
    email: z.string().email("Email inválido"),
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: result.error.issues[0]?.message ?? "Datos inválidos" }); return; }
  const { email, password, firstName, lastName } = result.data;
  try {
    const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email));
    if (existing) { res.status(409).json({ error: "Ya existe una cuenta con ese email" }); return; }
    const allUsers = await db.select({ id: usersTable.id }).from(usersTable);
    const isFirstUser = allUsers.length === 0;
    const passwordHash = await hashPassword(password);
    const userId = generateId();
    await pool.query(
      `INSERT INTO users (id, email, first_name, last_name, role, password_hash, auth_providers, email_verified, last_login_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, '{local}', false, NOW(), NOW(), NOW())`,
      [userId, email, firstName ?? null, lastName ?? null, isFirstUser ? "admin" : "user", passwordHash]
    );
    const verifyToken = crypto.randomBytes(32).toString("hex");
    await pool.query(
      `INSERT INTO magic_link_tokens (email, token, user_id, expires_at) VALUES ($1, $2, $3, NOW() + INTERVAL '24 hours')`,
      [email, verifyToken, userId]
    );
    const displayName = firstName ? firstName : email.split("@")[0];
    await sendEmail(email, "¡Bienvenido a OmniFlow AI! Verificá tu cuenta", `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0f0f1a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <div style="max-width:560px;margin:40px auto;padding:0 16px">

    <!-- Header -->
    <div style="text-align:center;padding:32px 0 24px">
      <div style="display:inline-flex;align-items:center;gap:10px">
        <div style="width:36px;height:36px;background:linear-gradient(135deg,#7c3aed,#4f46e5);border-radius:8px;display:inline-block"></div>
        <span style="color:#fff;font-size:22px;font-weight:700;letter-spacing:-0.5px">OmniFlow <span style="color:#a78bfa">AI</span></span>
      </div>
    </div>

    <!-- Main card -->
    <div style="background:#1a1a2e;border:1px solid rgba(255,255,255,0.08);border-radius:16px;overflow:hidden">

      <!-- Top accent -->
      <div style="height:4px;background:linear-gradient(90deg,#7c3aed,#4f46e5,#06b6d4)"></div>

      <div style="padding:36px 36px 32px">
        <h1 style="color:#fff;font-size:26px;font-weight:700;margin:0 0 8px;letter-spacing:-0.5px">
          ¡Hola, ${displayName}! 👋
        </h1>
        <p style="color:#a1a1aa;font-size:15px;line-height:1.6;margin:0 0 28px">
          Tu cuenta en <strong style="color:#e4e4f0">OmniFlow AI</strong> está casi lista.
          Verificá tu email para activarla y empezar a usar la plataforma CRM más inteligente.
        </p>

        <!-- CTA Button -->
        <div style="text-align:center;margin:28px 0">
          <a href="${FRONTEND_URL}/verify-email?token=${verifyToken}"
             style="background:linear-gradient(135deg,#7c3aed,#4f46e5);color:white;padding:14px 32px;border-radius:10px;text-decoration:none;display:inline-block;font-weight:600;font-size:15px;letter-spacing:0.2px">
            ✓ Verificar mi email
          </a>
        </div>
        <p style="color:#52525b;font-size:12px;text-align:center;margin:0 0 28px">Este link expira en 24 horas.</p>

        <!-- Feature highlights -->
        <div style="border-top:1px solid rgba(255,255,255,0.06);padding-top:24px">
          <p style="color:#71717a;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px;margin:0 0 16px">Lo que podés hacer con OmniFlow AI</p>
          <div style="display:grid;gap:12px">
            ${[
              ["💬", "Inbox omnicanal", "WhatsApp, email, Instagram y más en un solo lugar"],
              ["🤖", "Agentes IA", "Respondé automáticamente con inteligencia artificial"],
              ["📊", "Pipeline de ventas", "Seguí tus deals con un kanban visual"],
              ["⚡", "Automatizaciones", "Flujos de trabajo automáticos sin código"],
            ].map(([icon, title, desc]) => `
            <div style="display:flex;align-items:flex-start;gap:12px">
              <span style="font-size:18px;flex-shrink:0">${icon}</span>
              <div>
                <p style="color:#e4e4f0;font-size:13px;font-weight:600;margin:0 0 2px">${title}</p>
                <p style="color:#71717a;font-size:12px;margin:0">${desc}</p>
              </div>
            </div>`).join("")}
          </div>
        </div>
      </div>

      <!-- Footer inside card -->
      <div style="background:rgba(0,0,0,0.2);padding:16px 36px;border-top:1px solid rgba(255,255,255,0.05)">
        <p style="color:#3f3f46;font-size:11px;margin:0;text-align:center">
          Si no creaste esta cuenta, ignorá este email · <a href="${FRONTEND_URL}/terms" style="color:#52525b;text-decoration:none">Términos</a> · <a href="${FRONTEND_URL}/privacy" style="color:#52525b;text-decoration:none">Privacidad</a>
        </p>
      </div>
    </div>

    <!-- Bottom tagline -->
    <p style="color:#3f3f46;font-size:11px;text-align:center;margin:20px 0 40px">
      © ${new Date().getFullYear()} OmniFlow AI · La plataforma CRM de próxima generación
    </p>
  </div>
</body>
</html>
    `);
    const token = signToken({ userId, email, role: isFirstUser ? "admin" : "user" });
    res.status(201).json({
      token,
      user: { id: userId, email, firstName, lastName, role: isFirstUser ? "admin" : "user", profileCompleted: false, emailVerified: false, authProviders: ["local"] },
    });
  } catch (err) {
    console.error("[auth] register error:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

router.post("/auth/login", loginLimiter, async (req: Request, res: Response) => {
  const result = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: "Email o contraseña inválidos" }); return; }
  const { email, password } = result.data;
  try {
    const lockout = await checkLockout(email);
    if (lockout.locked) {
      res.status(429).json({ error: `Cuenta bloqueada temporalmente por demasiados intentos fallidos. Intentá de nuevo en ${LOCK_MINUTES} minutos.` });
      return;
    }
    const { rows } = await pool.query(`SELECT * FROM users WHERE email = $1 LIMIT 1`, [email]);
    const userRow = rows[0];
    if (!userRow || !userRow.password_hash) {
      await trackLoginAttempt(email);
      if (!userRow) { res.status(401).json({ error: "Email o contraseña incorrectos" }); return; }
      res.status(401).json({ error: "Esta cuenta no tiene contraseña. Usá Google, WhatsApp o Magic Link para acceder." });
      return;
    }
    const valid = await verifyPassword(password, userRow.password_hash);
    if (!valid) {
      const attempt = await trackLoginAttempt(email);
      if (attempt.locked) {
        res.status(429).json({ error: `Demasiados intentos fallidos. Cuenta bloqueada por ${LOCK_MINUTES} minutos.` });
      } else {
        res.status(401).json({ error: "Email o contraseña incorrectos" });
      }
      return;
    }
    await clearAttempts(email);
    await pool.query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [userRow.id]);
    const token = signToken({ userId: userRow.id, email: userRow.email, role: userRow.role });
    res.json({ token, user: formatUser(userRow) });
  } catch (err) {
    console.error("[auth] login error:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

router.get("/auth/user", async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  const cookieToken = (req as any).cookies?.auth_token;
  const rawToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : cookieToken;
  if (!rawToken) { res.status(401).json({ error: "No autenticado" }); return; }
  try {
    const jwt = await import("jsonwebtoken");
    const secret = process.env.JWT_SECRET ?? "omniflow-dev-secret-change-in-production";
    const payload = jwt.default.verify(rawToken, secret) as any;
    const { rows } = await pool.query(`SELECT * FROM users WHERE id = $1 LIMIT 1`, [payload.userId]);
    if (!rows[0]) { res.status(404).json({ error: "Usuario no encontrado" }); return; }
    res.json({ user: formatUser(rows[0]) });
  } catch {
    res.status(401).json({ error: "Token inválido o expirado" });
  }
});

router.post("/auth/google", async (req: Request, res: Response) => {
  const result = z.object({ credential: z.string().min(1) }).safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: "Token de Google requerido" }); return; }
  const { credential } = result.data;
  try {
    let payload: any;
    if (googleClient && GOOGLE_CLIENT_ID) {
      const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID });
      payload = ticket.getPayload();
      if (!payload) throw new Error("Invalid Google token");
    } else {
      const parts = credential.split(".");
      if (parts.length !== 3) { res.status(400).json({ error: "Token de Google inválido" }); return; }
      payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    }
    const { sub: googleId, email, given_name: firstName, family_name: lastName, picture: profileImageUrl } = payload;
    if (!email) { res.status(400).json({ error: "Google no proporcionó un email válido" }); return; }
    const { user, isNew } = await findOrCreateSocialUser({ email, provider: "google", providerId: googleId, firstName, lastName, profileImageUrl });
    const { rows } = await pool.query(`SELECT * FROM users WHERE id = $1`, [user.id]);
    const fresh = rows[0];
    const token = signToken({ userId: fresh.id, email: fresh.email, role: fresh.role });
    res.json({ token, user: formatUser(fresh), isNew });
  } catch (err) {
    console.error("[auth] google error:", err);
    res.status(401).json({ error: "No se pudo verificar el token de Google" });
  }
});

router.post("/auth/facebook", async (req: Request, res: Response) => {
  const result = z.object({ accessToken: z.string().min(1) }).safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: "Access token de Facebook requerido" }); return; }
  const { accessToken } = result.data;
  try {
    const fbRes = await fetch(`https://graph.facebook.com/me?fields=id,name,email,first_name,last_name,picture.type(large)&access_token=${accessToken}`);
    if (!fbRes.ok) { res.status(401).json({ error: "Token de Facebook inválido o expirado" }); return; }
    const fbData: any = await fbRes.json();
    if (!fbData.id) { res.status(401).json({ error: "No se pudo obtener el perfil de Facebook" }); return; }
    const { user, isNew } = await findOrCreateSocialUser({
      email: fbData.email,
      provider: "facebook",
      providerId: fbData.id,
      firstName: fbData.first_name ?? fbData.name?.split(" ")[0],
      lastName: fbData.last_name,
      profileImageUrl: fbData.picture?.data?.url,
    });
    const { rows } = await pool.query(`SELECT * FROM users WHERE id = $1`, [user.id]);
    const fresh = rows[0];
    const token = signToken({ userId: fresh.id, email: fresh.email, role: fresh.role });
    res.json({ token, user: formatUser(fresh), isNew });
  } catch (err) {
    console.error("[auth] facebook error:", err);
    res.status(500).json({ error: "Error al autenticar con Facebook" });
  }
});

router.post("/auth/whatsapp/send-otp", otpLimiter, async (req: Request, res: Response) => {
  const result = z.object({
    phoneNumber: z.string().min(8).max(20).regex(/^\+?[\d\s\-()]+$/, "Número de teléfono inválido"),
    purpose: z.enum(["login", "verify_phone", "password_reset"]).default("login"),
  }).safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: result.error.issues[0]?.message ?? "Número inválido" }); return; }
  const { phoneNumber, purpose } = result.data;
  const normalizedPhone = phoneNumber.replace(/[\s\-()]/g, "");
  try {
    await pool.query(`UPDATE otp_codes SET used_at = NOW() WHERE phone_number = $1 AND used_at IS NULL AND expires_at > NOW()`, [normalizedPhone]);
    const code = generateOTP();
    await pool.query(
      `INSERT INTO otp_codes (phone_number, code, purpose, expires_at) VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes')`,
      [normalizedPhone, code, purpose]
    );
    await sendWhatsAppOTP(normalizedPhone, code);
    res.json({ ok: true, message: "Código enviado por WhatsApp. Ingresalo antes de 10 minutos." });
  } catch (err) {
    console.error("[auth] whatsapp send-otp error:", err);
    res.status(500).json({ error: "Error al enviar el código" });
  }
});

router.post("/auth/whatsapp/verify-otp", async (req: Request, res: Response) => {
  const result = z.object({
    phoneNumber: z.string().min(8),
    code: z.string().length(6, "El código debe tener 6 dígitos"),
    purpose: z.enum(["login", "verify_phone", "password_reset"]).default("login"),
    userId: z.string().optional(),
  }).safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: result.error.issues[0]?.message ?? "Datos inválidos" }); return; }
  const { phoneNumber, code, purpose, userId: authUserId } = result.data;
  const normalizedPhone = phoneNumber.replace(/[\s\-()]/g, "");
  try {
    const { rows: [otpRow] } = await pool.query(
      `SELECT * FROM otp_codes WHERE phone_number = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1`,
      [normalizedPhone, purpose]
    );
    if (!otpRow) { res.status(400).json({ error: "Código expirado o inválido. Solicitá uno nuevo." }); return; }
    if (otpRow.attempts >= 5) {
      await pool.query(`UPDATE otp_codes SET used_at = NOW() WHERE id = $1`, [otpRow.id]);
      res.status(429).json({ error: "Demasiados intentos. Solicitá un nuevo código." });
      return;
    }
    await pool.query(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1`, [otpRow.id]);
    if (otpRow.code !== code) { res.status(400).json({ error: "Código incorrecto. Verificá e intentá de nuevo." }); return; }
    await pool.query(`UPDATE otp_codes SET used_at = NOW() WHERE id = $1`, [otpRow.id]);
    if (purpose === "verify_phone" && authUserId) {
      await pool.query(`UPDATE users SET phone_verified = true, phone_number = COALESCE(phone_number, $1) WHERE id = $2`, [normalizedPhone, authUserId]);
      res.json({ ok: true, message: "Teléfono verificado correctamente." });
      return;
    }
    const { user, isNew } = await findOrCreateSocialUser({ phoneNumber: normalizedPhone, provider: "whatsapp" });
    await pool.query(`UPDATE users SET phone_verified = true, last_login_at = NOW() WHERE id = $1`, [user.id]);
    const { rows } = await pool.query(`SELECT * FROM users WHERE id = $1`, [user.id]);
    const fresh = rows[0];
    const token = signToken({ userId: fresh.id, email: fresh.email ?? "", role: fresh.role });
    res.json({ token, user: formatUser(fresh), isNew });
  } catch (err) {
    console.error("[auth] whatsapp verify-otp error:", err);
    res.status(500).json({ error: "Error al verificar el código" });
  }
});

router.post("/auth/magic-link/send", magicLimiter, async (req: Request, res: Response) => {
  const result = z.object({ email: z.string().email("Email inválido") }).safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: result.error.issues[0]?.message }); return; }
  const { email } = result.data;
  const SAFE = { ok: true, message: "Si el email existe, recibirás un link de acceso en los próximos minutos." };
  try {
    await pool.query(`UPDATE magic_link_tokens SET used_at = NOW() WHERE email = $1 AND used_at IS NULL AND expires_at > NOW()`, [email]);
    const token = crypto.randomBytes(48).toString("hex");
    const { rows: [existingUser] } = await pool.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [email]);
    await pool.query(
      `INSERT INTO magic_link_tokens (email, token, user_id, expires_at) VALUES ($1, $2, $3, NOW() + INTERVAL '15 minutes')`,
      [email, token, existingUser?.id ?? null]
    );
    const magicUrl = `${FRONTEND_URL}/auth/magic?token=${token}`;
    await sendEmail(email, "Tu link de acceso — OmniFlow AI", `
      <div style="font-family:sans-serif;max-width:480px;margin:auto">
        <h2 style="color:#7c3aed">Acceso sin contraseña</h2>
        <p>Hacé clic en el botón para ingresar a OmniFlow AI de forma segura. Este link es de <strong>uso único</strong> y expira en <strong>15 minutos</strong>.</p>
        <a href="${magicUrl}" style="background:#7c3aed;color:white;padding:14px 28px;border-radius:8px;text-decoration:none;display:inline-block;margin:20px 0;font-size:16px;font-weight:600;">Ingresar a OmniFlow AI</a>
        <p style="color:#6b7280;font-size:13px">Si no solicitaste este acceso, podés ignorar este email con total seguridad.</p>
      </div>
    `);
    res.json(SAFE);
  } catch (err) {
    console.error("[auth] magic-link send error:", err);
    res.json(SAFE);
  }
});

router.get("/auth/magic-link/verify", async (req: Request, res: Response) => {
  const { token } = req.query;
  if (!token || typeof token !== "string") { res.status(400).json({ error: "Token inválido" }); return; }
  try {
    const { rows: [row] } = await pool.query(
      `SELECT * FROM magic_link_tokens WHERE token = $1 AND used_at IS NULL AND expires_at > NOW() LIMIT 1`,
      [token]
    );
    if (!row) { res.status(400).json({ error: "El link ya fue usado o expiró. Solicitá uno nuevo." }); return; }
    await pool.query(`UPDATE magic_link_tokens SET used_at = NOW() WHERE id = $1`, [row.id]);
    const { user, isNew } = await findOrCreateSocialUser({ email: row.email, provider: "magic" });
    await pool.query(`UPDATE users SET email_verified = true, last_login_at = NOW() WHERE id = $1`, [user.id]);
    const { rows } = await pool.query(`SELECT * FROM users WHERE id = $1`, [user.id]);
    const fresh = rows[0];
    const authToken = signToken({ userId: fresh.id, email: fresh.email, role: fresh.role });
    res.json({ token: authToken, user: formatUser(fresh), isNew });
  } catch (err) {
    console.error("[auth] magic-link verify error:", err);
    res.status(500).json({ error: "Error al verificar el link" });
  }
});

router.get("/auth/verify-email", async (req: Request, res: Response) => {
  const { token } = req.query;
  if (!token || typeof token !== "string") { res.status(400).json({ error: "Token inválido" }); return; }
  try {
    const { rows: [row] } = await pool.query(
      `SELECT * FROM magic_link_tokens WHERE token = $1 AND used_at IS NULL AND expires_at > NOW() LIMIT 1`,
      [token]
    );
    if (!row || !row.user_id) { res.status(400).json({ error: "Link de verificación inválido o expirado" }); return; }
    await pool.query(`UPDATE magic_link_tokens SET used_at = NOW() WHERE id = $1`, [row.id]);
    await pool.query(`UPDATE users SET email_verified = true, updated_at = NOW() WHERE id = $1`, [row.user_id]);
    res.json({ ok: true, message: "Email verificado correctamente." });
  } catch (err) {
    console.error("[auth] verify-email error:", err);
    res.status(500).json({ error: "Error al verificar el email" });
  }
});

router.put("/auth/onboarding", async (req: Request, res: Response) => {
  const rawToken = req.headers.authorization?.slice(7) ?? (req as any).cookies?.auth_token;
  if (!rawToken) { res.status(401).json({ error: "No autenticado" }); return; }
  const result = z.object({
    firstName: z.string().min(1, "El nombre es requerido"),
    lastName: z.string().min(1, "El apellido es requerido"),
    companyName: z.string().optional(),
    phoneNumber: z.string().optional(),
    birthDate: z.string().optional(),
  }).safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: result.error.issues[0]?.message }); return; }
  try {
    const jwt = await import("jsonwebtoken");
    const secret = process.env.JWT_SECRET ?? "omniflow-dev-secret-change-in-production";
    const payload = jwt.default.verify(rawToken, secret) as any;
    const { firstName, lastName, companyName, phoneNumber, birthDate } = result.data;
    await pool.query(
      `UPDATE users SET first_name=$1, last_name=$2, company_name=$3, phone_number=COALESCE($4, phone_number), birth_date=$5, profile_completed=true, updated_at=NOW() WHERE id=$6`,
      [firstName, lastName, companyName ?? null, phoneNumber ?? null, birthDate ?? null, payload.userId]
    );
    const { rows } = await pool.query(`SELECT * FROM users WHERE id = $1`, [payload.userId]);
    res.json({ ok: true, user: formatUser(rows[0]) });
  } catch (err) {
    console.error("[auth] onboarding error:", err);
    res.status(500).json({ error: "Error al guardar el perfil" });
  }
});

router.post("/auth/forgot-password", forgotLimiter, async (req: Request, res: Response) => {
  const result = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: "Email inválido" }); return; }
  const { email } = result.data;
  const SAFE = { ok: true, message: "Si el email existe, recibirás las instrucciones para restablecer tu contraseña." };
  try {
    const { rows: [user] } = await pool.query(`SELECT id FROM users WHERE email = $1 AND password_hash IS NOT NULL LIMIT 1`, [email]);
    if (!user) { res.json(SAFE); return; }
    const resetToken = crypto.randomBytes(32).toString("hex");
    await pool.query(
      `INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
      [user.id, resetToken]
    );
    await sendEmail(email, "Restablecer contraseña — OmniFlow AI", `
      <div style="font-family:sans-serif;max-width:480px;margin:auto">
        <h2 style="color:#7c3aed">Restablecer tu contraseña</h2>
        <p>Hacé clic en el botón para crear una nueva contraseña. Este link expira en <strong>1 hora</strong>.</p>
        <a href="${FRONTEND_URL}/reset-password?token=${resetToken}" style="background:#7c3aed;color:white;padding:14px 28px;border-radius:8px;text-decoration:none;display:inline-block;margin:20px 0;font-size:16px;font-weight:600;">Crear nueva contraseña</a>
        <p style="color:#6b7280;font-size:13px">Si no solicitaste esto, ignorá este email.</p>
      </div>
    `);
    res.json(SAFE);
  } catch (err) {
    console.error("[auth] forgot-password error:", err);
    res.json(SAFE);
  }
});

router.post("/auth/reset-password", async (req: Request, res: Response) => {
  const result = z.object({ token: z.string().min(1), password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres") }).safeParse(req.body);
  if (!result.success) { res.status(400).json({ error: result.error.issues[0]?.message ?? "Datos inválidos" }); return; }
  const { token, password } = result.data;
  try {
    const { rows: [row] } = await pool.query(
      `SELECT * FROM password_reset_tokens WHERE token = $1 AND used = false AND expires_at > NOW() LIMIT 1`,
      [token]
    );
    if (!row) { res.status(400).json({ error: "El enlace es inválido o ya expiró. Solicitá uno nuevo." }); return; }
    const passwordHash = await hashPassword(password);
    await pool.query(`UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`, [passwordHash, row.user_id]);
    await pool.query(`UPDATE password_reset_tokens SET used = true WHERE id = $1`, [row.id]);
    await clearAttempts(row.user_id);
    res.json({ ok: true, message: "Contraseña actualizada correctamente." });
  } catch (err) {
    console.error("[auth] reset-password error:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

router.post("/auth/logout", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// PATCH /auth/change-password — authenticated user changes their own password
router.patch("/auth/change-password", async (req: Request, res: Response) => {
  const userId = (req as any).user?.id;
  if (!userId) { res.status(401).json({ error: "No autenticado" }); return; }

  const result = z.object({
    currentPassword: z.string().min(1, "Contraseña actual requerida"),
    newPassword: z.string().min(8, "La nueva contraseña debe tener al menos 8 caracteres"),
  }).safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ error: result.error.issues[0]?.message ?? "Datos inválidos" });
    return;
  }
  const { currentPassword, newPassword } = result.data;

  try {
    const { rows } = await pool.query(
      "SELECT id, password_hash, auth_providers FROM users WHERE id = $1 LIMIT 1",
      [userId]
    );
    const user = rows[0];
    if (!user) { res.status(404).json({ error: "Usuario no encontrado" }); return; }

    if (!user.password_hash) {
      res.status(400).json({
        error: "Tu cuenta usa un proveedor social (Google/Facebook). No podés cambiar la contraseña aquí.",
      });
      return;
    }

    const valid = await verifyPassword(currentPassword, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: "La contraseña actual es incorrecta" });
      return;
    }

    const newHash = await hashPassword(newPassword);
    await pool.query(
      "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
      [newHash, userId]
    );
    res.json({ success: true, message: "Contraseña actualizada correctamente" });
  } catch (err) {
    console.error("[auth] change-password error:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

export default router;
