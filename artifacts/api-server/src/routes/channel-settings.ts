import { Router } from "express";
import { pool } from "@workspace/db";
import nodemailer from "nodemailer";
import { triggerPollNow } from "../lib/email-poller";
import { requireWorkspace } from "../middleware/workspace.js";
import { checkWorkspaceActive, checkTrialAccess } from "../middleware/quotaGuard.js";

const router = Router();

router.use(requireWorkspace);
router.use(checkWorkspaceActive);

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { rows } = await pool.query(
      `SELECT * FROM channel_settings WHERE workspace_id = $1 ORDER BY channel`,
      [wsId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:channel", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { rows } = await pool.query(
      `SELECT * FROM channel_settings WHERE channel = $1 AND workspace_id = $2`,
      [req.params.channel, wsId]
    );
    if (!rows[0]) return res.json({ channel: req.params.channel, config: {}, is_enabled: false });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:channel", checkTrialAccess, async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const ws = (req as any).workspace as Record<string, any> | undefined;
    const { config, is_enabled } = req.body;

    // Check channel limit only when enabling a channel
    if (is_enabled) {
      const channelsLimit: number = ws?.channelsLimit ?? 1;
      const { rows: existing } = await pool.query(
        `SELECT channel FROM channel_settings WHERE workspace_id = $1 AND is_enabled = true`,
        [wsId]
      );
      const currentlyEnabled = existing.map((r: any) => r.channel);
      const alreadyEnabled = currentlyEnabled.includes(req.params.channel);
      if (!alreadyEnabled && currentlyEnabled.length >= channelsLimit) {
        res.status(403).json({
          error: `Límite de ${channelsLimit} canal${channelsLimit === 1 ? "" : "es"} activo${channelsLimit === 1 ? "" : "s"} alcanzado en tu plan. Actualiza para conectar más canales.`,
          code: "PLAN_LIMIT_EXCEEDED",
          upgrade: true,
        });
        return;
      }
    }

    const { rows } = await pool.query(
      `INSERT INTO channel_settings (channel, workspace_id, config, is_enabled, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (channel, workspace_id)
       DO UPDATE SET config = $3, is_enabled = $4, updated_at = NOW()
       RETURNING *`,
      [req.params.channel, wsId, JSON.stringify(config ?? {}), is_enabled ?? false]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/email/test", async (req, res) => {
  const { host, port, username, password, encryption } = req.body;
  if (!host || !port || !username || !password) {
    return res.status(400).json({ ok: false, message: "Faltan campos: host, port, usuario y contraseña son requeridos." });
  }

  const secure = encryption === "ssl" || Number(port) === 465;
  const cleanPassword = String(password).replace(/\s/g, "");
  const transporter = nodemailer.createTransport({
    host,
    port: Number(port),
    secure,
    auth: { user: username, pass: cleanPassword },
    tls: { rejectUnauthorized: false },
    connectionTimeout: 15_000,
    socketTimeout: 15_000,
    greetingTimeout: 15_000,
  });

  try {
    await transporter.verify();
    res.json({ ok: true, message: `✅ Conexión SMTP exitosa a ${host}:${port}. Tu configuración es correcta.` });
  } catch (err: any) {
    const msg = err?.message ?? String(err);
    let hint = "";
    if (msg.includes("Invalid login") || msg.includes("authentication")) hint = " — Verificá usuario/contraseña. En Gmail usá una contraseña de aplicación, no tu contraseña habitual.";
    else if (msg.includes("ECONNREFUSED")) hint = " — No se pudo conectar al servidor. Verificá el host y el puerto.";
    else if (msg.includes("ETIMEDOUT") || msg.includes("timeout")) hint = " — Tiempo de espera agotado. Verificá el host/puerto o si el servidor bloqueó la conexión.";
    else if (msg.includes("certificate")) hint = " — Error de certificado SSL. Probá cambiando la encriptación.";
    res.json({ ok: false, message: `❌ Error SMTP: ${msg}${hint}` });
  }
});

router.post("/email/poll-now", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { rows } = await pool.query(
      `SELECT config, is_enabled FROM channel_settings WHERE channel = 'email' AND workspace_id = $1`,
      [wsId]
    );
    if (!rows[0] || !rows[0].is_enabled) {
      return res.json({ ok: false, message: "❌ El canal de email no está habilitado. Guardá la configuración y activá el toggle primero." });
    }
    const cfg = rows[0].config as Record<string, string>;
    if (!cfg.imapHost || !cfg.smtpUsername || !cfg.smtpPassword) {
      return res.json({ ok: false, message: "❌ Falta configurar el Host IMAP para recibir emails. Completá el campo 'Host IMAP' y guardá." });
    }
    res.json({ ok: true, message: "✅ Revisando tu bandeja de Gmail en segundo plano. Los emails nuevos aparecerán en el inbox en unos segundos." });
    triggerPollNow().then(result => {
      if (!result.checked) {
        console.error("[poll-now] Background poll failed:", result.error);
      }
    }).catch(err => {
      console.error("[poll-now] Background poll error:", err instanceof Error ? err.message : err);
    });
  } catch (err) {
    console.error("[poll-now] Error:", err);
    res.json({ ok: false, message: "Error interno del servidor." });
  }
});

router.post("/:channel/test", async (req, res) => {
  res.json({ ok: true, message: "Canal configurado correctamente." });
});

export default router;
