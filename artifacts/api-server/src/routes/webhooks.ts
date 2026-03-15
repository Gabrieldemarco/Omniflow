import { Router, type Request, type Response } from "express";
import { createHmac } from "crypto";
import { pool } from "@workspace/db";
import { handleIncomingMessage } from "../lib/channel-message-handler.js";

const router = Router();

function verifyMetaSignature(payload: string, signature: string, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = "sha256=" + createHmac("sha256", secret).update(payload).digest("hex");
  return signature === expected;
}

/* ─────────────────────────────────────────────
   WHATSAPP (Meta Cloud API)
──────────────────────────────────────────────*/
router.get("/whatsapp", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  pool.query(`SELECT config FROM channel_settings WHERE channel = 'whatsapp' LIMIT 1`).then(({ rows }) => {
    const cfg = rows[0]?.config as Record<string, string> | undefined;
    if (mode === "subscribe" && token === (cfg?.verifyToken ?? "omniflow_verify")) {
      console.log("[webhook:whatsapp] Webhook verified");
      res.status(200).send(challenge);
    } else {
      res.sendStatus(403);
    }
  }).catch(() => res.sendStatus(500));
});

router.post("/whatsapp", async (req: Request, res: Response) => {
  res.sendStatus(200);
  try {
    const body = req.body;
    const entries = body?.entry ?? [];
    for (const entry of entries) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        const messages = value?.messages ?? [];
        const contacts = value?.contacts ?? [];
        for (const msg of messages) {
          if (msg.type !== "text" && msg.type !== "image" && msg.type !== "audio") continue;
          const fromPhone = msg.from;
          const waContact = contacts.find((c: any) => c.wa_id === fromPhone);
          const senderName = waContact?.profile?.name ?? fromPhone;
          const text = msg.text?.body ?? msg.image?.caption ?? msg.audio?.id ?? "(media)";
          await handleIncomingMessage({
            channel: "whatsapp",
            senderId: fromPhone,
            senderName,
            senderPhone: fromPhone,
            content: text,
            messageId: msg.id,
            timestamp: msg.timestamp ? new Date(Number(msg.timestamp) * 1000) : new Date(),
          });
        }
      }
    }
  } catch (err) {
    console.error("[webhook:whatsapp] Error:", err instanceof Error ? err.message : err);
  }
});

/* ─────────────────────────────────────────────
   TELEGRAM (Bot API)
──────────────────────────────────────────────*/
router.post("/telegram", async (req: Request, res: Response) => {
  res.sendStatus(200);
  try {
    const update = req.body;
    const msg = update?.message ?? update?.edited_message;
    if (!msg) return;
    const chatId = String(msg.chat?.id);
    const senderName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ") || msg.from?.username || chatId;
    const text = msg.text ?? msg.caption ?? "(media)";
    const messageId = String(update.update_id ?? msg.message_id);
    await handleIncomingMessage({
      channel: "telegram",
      senderId: chatId,
      senderName,
      content: text,
      messageId,
      timestamp: msg.date ? new Date(msg.date * 1000) : new Date(),
    });
  } catch (err) {
    console.error("[webhook:telegram] Error:", err instanceof Error ? err.message : err);
  }
});

router.get("/telegram/register", async (_req, res) => {
  try {
    const { rows } = await pool.query(`SELECT config FROM channel_settings WHERE channel = 'telegram' AND is_enabled = true LIMIT 1`);
    const cfg = rows[0]?.config as Record<string, string> | undefined;
    if (!cfg?.botToken) return res.json({ ok: false, message: "No hay token configurado. Guardá la configuración primero." });
    const webhookUrl = `${process.env.APP_URL ?? ""}/api/webhooks/telegram`;
    const apiRes = await fetch(`https://api.telegram.org/bot${cfg.botToken}/setWebhook?url=${encodeURIComponent(webhookUrl)}`);
    const data = await apiRes.json() as any;
    if (data.ok) {
      res.json({ ok: true, message: `✅ Webhook registrado: ${webhookUrl}` });
    } else {
      res.json({ ok: false, message: `❌ Telegram error: ${data.description}` });
    }
  } catch (err) {
    res.json({ ok: false, message: String(err) });
  }
});

/* ─────────────────────────────────────────────
   FACEBOOK MESSENGER (Meta Graph API)
──────────────────────────────────────────────*/
router.get("/facebook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  pool.query(`SELECT config FROM channel_settings WHERE channel = 'facebook' LIMIT 1`).then(({ rows }) => {
    const cfg = rows[0]?.config as Record<string, string> | undefined;
    if (mode === "subscribe" && token === (cfg?.verifyToken ?? "omniflow_verify")) {
      res.status(200).send(challenge);
    } else {
      res.sendStatus(403);
    }
  }).catch(() => res.sendStatus(500));
});

router.post("/facebook", async (req: Request, res: Response) => {
  res.sendStatus(200);
  try {
    const { rows } = await pool.query(`SELECT config FROM channel_settings WHERE channel = 'facebook' AND is_enabled = true LIMIT 1`);
    const cfg = rows[0]?.config as Record<string, string> | undefined;
    const rawBody = (req as any).rawBody as string | undefined;
    if (cfg?.appSecret && rawBody) {
      const sig = req.headers["x-hub-signature-256"] as string;
      if (!verifyMetaSignature(rawBody, sig, cfg.appSecret)) {
        console.warn("[webhook:facebook] Invalid signature");
        return;
      }
    }
    const body = req.body;
    for (const entry of body?.entry ?? []) {
      for (const event of entry.messaging ?? []) {
        if (!event.message || event.message.is_echo) continue;
        const psid = String(event.sender?.id);
        const text = event.message?.text ?? "(media)";
        const msgId = event.message?.mid ?? String(event.timestamp);
        await handleIncomingMessage({
          channel: "facebook",
          senderId: psid,
          senderName: `FB User ${psid.slice(-6)}`,
          content: text,
          messageId: msgId,
          timestamp: event.timestamp ? new Date(event.timestamp) : new Date(),
        });
      }
    }
  } catch (err) {
    console.error("[webhook:facebook] Error:", err instanceof Error ? err.message : err);
  }
});

/* ─────────────────────────────────────────────
   INSTAGRAM (Meta Graph API)
──────────────────────────────────────────────*/
router.get("/instagram", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  pool.query(`SELECT config FROM channel_settings WHERE channel = 'instagram' LIMIT 1`).then(({ rows }) => {
    const cfg = rows[0]?.config as Record<string, string> | undefined;
    if (mode === "subscribe" && token === (cfg?.verifyToken ?? "omniflow_verify")) {
      res.status(200).send(challenge);
    } else {
      res.sendStatus(403);
    }
  }).catch(() => res.sendStatus(500));
});

router.post("/instagram", async (req: Request, res: Response) => {
  res.sendStatus(200);
  try {
    const body = req.body;
    for (const entry of body?.entry ?? []) {
      for (const event of entry.messaging ?? []) {
        if (!event.message || event.message.is_echo) continue;
        const psid = String(event.sender?.id);
        const text = event.message?.text ?? "(media)";
        const msgId = event.message?.mid ?? String(event.timestamp);
        await handleIncomingMessage({
          channel: "instagram",
          senderId: psid,
          senderName: `IG User ${psid.slice(-6)}`,
          content: text,
          messageId: msgId,
          timestamp: event.timestamp ? new Date(event.timestamp) : new Date(),
        });
      }
    }
  } catch (err) {
    console.error("[webhook:instagram] Error:", err instanceof Error ? err.message : err);
  }
});

/* ─────────────────────────────────────────────
   TIKTOK (TikTok Open Platform)
──────────────────────────────────────────────*/
router.get("/tiktok", (req, res) => {
  const echoStr = req.query["echostr"];
  if (echoStr) {
    res.status(200).send(echoStr);
  } else {
    res.json({ status: "TikTok webhook active" });
  }
});

router.post("/tiktok", async (req: Request, res: Response) => {
  res.sendStatus(200);
  try {
    const body = req.body;
    const events = body?.data ?? [];
    for (const event of Array.isArray(events) ? events : [body]) {
      if (event.message_type !== "text") continue;
      const openId = String(event.sender?.open_id ?? event.from_open_id ?? "unknown");
      const senderName = event.sender?.display_name ?? `TikTok ${openId.slice(-6)}`;
      const text = event.text ?? event.content ?? "(media)";
      const msgId = String(event.message_id ?? event.create_time ?? Date.now());
      await handleIncomingMessage({
        channel: "tiktok",
        senderId: openId,
        senderName,
        content: text,
        messageId: msgId,
        timestamp: event.create_time ? new Date(event.create_time * 1000) : new Date(),
      });
    }
  } catch (err) {
    console.error("[webhook:tiktok] Error:", err instanceof Error ? err.message : err);
  }
});

/* ─────────────────────────────────────────────
   WEBCHAT (embeddable widget)
──────────────────────────────────────────────*/
router.post("/webchat", async (req: Request, res: Response) => {
  try {
    const { sessionId, message, name, email } = req.body;
    if (!sessionId || !message) {
      return res.status(400).json({ error: "sessionId y message son requeridos" });
    }
    const senderName = name || `Visitor ${sessionId.slice(0, 8)}`;
    await pool.query(
      `INSERT INTO webchat_messages (session_id, content, direction, created_at) VALUES ($1, $2, 'inbound', NOW())`,
      [sessionId, message]
    );
    const result = await handleIncomingMessage({
      channel: "webchat",
      senderId: sessionId,
      senderName,
      content: message,
      messageId: `wc_${sessionId}_${Date.now()}`,
      timestamp: new Date(),
    });
    res.json({ ok: true, conversationId: result?.conversationId });
  } catch (err) {
    console.error("[webhook:webchat] Error:", err instanceof Error ? err.message : err);
    res.status(500).json({ error: "Error interno" });
  }
});

router.get("/webchat/:sessionId/messages", async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const since = req.query.since ? new Date(req.query.since as string) : new Date(Date.now() - 3600_000);
    const { rows } = await pool.query(
      `SELECT id, content, direction, created_at FROM webchat_messages WHERE session_id = $1 AND direction = 'outbound' AND created_at > $2 ORDER BY created_at ASC`,
      [sessionId, since]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Error interno" });
  }
});

router.get("/webchat/widget.js", async (req: Request, res: Response) => {
  const { rows } = await pool.query(`SELECT config FROM channel_settings WHERE channel = 'webchat' AND is_enabled = true LIMIT 1`);
  const cfg = (rows[0]?.config ?? {}) as Record<string, string>;
  const title = cfg.widgetTitle ?? "Chat con nosotros";
  const color = cfg.widgetColor ?? "#6d28d9";
  const welcome = cfg.welcomeMessage ?? "¡Hola! ¿En qué te podemos ayudar hoy?";
  const apiBase = req.headers.origin ? "" : process.env.APP_URL ?? "";

  res.setHeader("Content-Type", "application/javascript");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.send(`
(function() {
  var SESSION_KEY = 'omniflow_session';
  var sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) { sessionId = 'wc_' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(SESSION_KEY, sessionId); }
  var API = '${apiBase}';
  var lastCheck = new Date().toISOString();
  var open = false;

  var style = document.createElement('style');
  style.textContent = '.omniflow-btn{position:fixed;bottom:24px;right:24px;width:56px;height:56px;border-radius:50%;background:${color};color:#fff;border:none;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;z-index:99999;font-size:24px;transition:transform .2s}.omniflow-btn:hover{transform:scale(1.08)}.omniflow-box{position:fixed;bottom:92px;right:24px;width:360px;max-height:520px;background:#fff;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.18);z-index:99998;display:flex;flex-direction:column;overflow:hidden;font-family:system-ui,sans-serif}.omniflow-head{background:${color};color:#fff;padding:16px 20px;font-weight:600;font-size:15px}.omniflow-msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;min-height:200px}.omniflow-msg{max-width:80%;padding:8px 12px;border-radius:12px;font-size:14px;line-height:1.4}.omniflow-msg.in{background:#f0f0f5;align-self:flex-start;border-radius:4px 12px 12px 12px}.omniflow-msg.out{background:${color};color:#fff;align-self:flex-end;border-radius:12px 4px 12px 12px}.omniflow-foot{display:flex;border-top:1px solid #eee;padding:8px}.omniflow-input{flex:1;border:none;outline:none;padding:8px 12px;font-size:14px;background:transparent}.omniflow-send{background:${color};color:#fff;border:none;border-radius:8px;padding:8px 16px;cursor:pointer;font-size:14px;font-weight:600}.omniflow-send:hover{opacity:.9}';
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.className = 'omniflow-btn'; btn.innerHTML = '💬'; btn.title = '${title}';
  document.body.appendChild(btn);

  var box = document.createElement('div');
  box.className = 'omniflow-box'; box.style.display = 'none';
  box.innerHTML = '<div class="omniflow-head">${title}</div><div class="omniflow-msgs" id="omf-msgs"></div><div class="omniflow-foot"><input class="omniflow-input" id="omf-input" placeholder="Escribí tu mensaje..." /><button class="omniflow-send" id="omf-send">Enviar</button></div>';
  document.body.appendChild(box);

  var msgs = document.getElementById('omf-msgs');
  var input = document.getElementById('omf-input');
  var sendBtn = document.getElementById('omf-send');

  function addMsg(text, dir) {
    var m = document.createElement('div'); m.className = 'omniflow-msg ' + (dir === 'out' ? 'in' : 'out');
    if (dir === 'in') m.className = 'omniflow-msg out';
    else m.className = 'omniflow-msg in';
    m.textContent = text;
    msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight;
  }

  if (open === false) { addMsg('${welcome}', 'out'); }

  function sendMsg() {
    var text = input.value.trim(); if (!text) return;
    addMsg(text, 'in'); input.value = '';
    fetch(API + '/api/webhooks/webchat', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ sessionId: sessionId, message: text }) }).catch(console.error);
  }

  sendBtn.addEventListener('click', sendMsg);
  input.addEventListener('keydown', function(e) { if (e.key === 'Enter') sendMsg(); });

  btn.addEventListener('click', function() {
    open = !open;
    box.style.display = open ? 'flex' : 'none';
    btn.innerHTML = open ? '✕' : '💬';
  });

  setInterval(function() {
    fetch(API + '/api/webhooks/webchat/' + sessionId + '/messages?since=' + encodeURIComponent(lastCheck))
      .then(function(r) { return r.json(); })
      .then(function(rows) {
        if (!Array.isArray(rows)) return;
        rows.forEach(function(r) { addMsg(r.content, 'out'); lastCheck = r.created_at; });
        if (rows.length > 0 && !open) { btn.innerHTML = '💬🔴'; }
      }).catch(function(){});
  }, 3000);
})();
`);
});

export default router;
