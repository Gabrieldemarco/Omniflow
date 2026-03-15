import { pool } from "@workspace/db";
import type { ChannelType } from "./channel-message-handler.js";

async function getChannelConfig(channel: ChannelType): Promise<Record<string, string> | null> {
  const { rows } = await pool.query(
    `SELECT config FROM channel_settings WHERE channel = $1 AND is_enabled = true LIMIT 1`,
    [channel]
  );
  return rows[0]?.config ?? null;
}

export async function sendChannelMessage(channel: ChannelType, recipientId: string, text: string): Promise<boolean> {
  try {
    switch (channel) {
      case "whatsapp": return await sendWhatsApp(recipientId, text);
      case "telegram": return await sendTelegram(recipientId, text);
      case "facebook": return await sendFacebook(recipientId, text);
      case "instagram": return await sendInstagram(recipientId, text);
      case "webchat": return await sendWebchat(recipientId, text);
      case "tiktok": return await sendTikTok(recipientId, text);
      case "email": return false;
      default: return false;
    }
  } catch (err) {
    console.error(`[channel-sender:${channel}] Error:`, err instanceof Error ? err.message : err);
    return false;
  }
}

async function sendWhatsApp(to: string, text: string): Promise<boolean> {
  const cfg = await getChannelConfig("whatsapp");
  if (!cfg?.phoneNumberId || !cfg?.accessToken) return false;

  const res = await fetch(
    `https://graph.facebook.com/v19.0/${cfg.phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to.replace(/\D/g, ""),
        type: "text",
        text: { body: text },
      }),
    }
  );
  const data = await res.json() as any;
  if (!res.ok) {
    console.error("[whatsapp] Send error:", JSON.stringify(data));
    return false;
  }
  console.log("[whatsapp] ✉ Sent to", to);
  return true;
}

async function sendTelegram(chatId: string, text: string): Promise<boolean> {
  const cfg = await getChannelConfig("telegram");
  if (!cfg?.botToken) return false;

  const res = await fetch(`https://api.telegram.org/bot${cfg.botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });
  const data = await res.json() as any;
  if (!res.ok || !data.ok) {
    console.error("[telegram] Send error:", JSON.stringify(data));
    return false;
  }
  console.log("[telegram] ✉ Sent to chat", chatId);
  return true;
}

async function sendFacebook(psid: string, text: string): Promise<boolean> {
  const cfg = await getChannelConfig("facebook");
  if (!cfg?.pageAccessToken) return false;

  const res = await fetch(
    `https://graph.facebook.com/v19.0/me/messages?access_token=${cfg.pageAccessToken}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: { id: psid },
        message: { text },
        messaging_type: "RESPONSE",
      }),
    }
  );
  const data = await res.json() as any;
  if (!res.ok || data.error) {
    console.error("[facebook] Send error:", JSON.stringify(data));
    return false;
  }
  console.log("[facebook] ✉ Sent to", psid);
  return true;
}

async function sendInstagram(psid: string, text: string): Promise<boolean> {
  const cfg = await getChannelConfig("instagram");
  if (!cfg?.pageAccessToken) return false;

  const res = await fetch(
    `https://graph.facebook.com/v19.0/me/messages?access_token=${cfg.pageAccessToken}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: { id: psid },
        message: { text },
        messaging_type: "RESPONSE",
      }),
    }
  );
  const data = await res.json() as any;
  if (!res.ok || data.error) {
    console.error("[instagram] Send error:", JSON.stringify(data));
    return false;
  }
  console.log("[instagram] ✉ Sent to", psid);
  return true;
}

async function sendWebchat(sessionId: string, text: string): Promise<boolean> {
  await pool.query(
    `INSERT INTO webchat_messages (session_id, content, direction, created_at)
     VALUES ($1, $2, 'outbound', NOW())`,
    [sessionId, text]
  );
  console.log("[webchat] ✉ Message queued for session", sessionId);
  return true;
}

async function sendTikTok(openId: string, text: string): Promise<boolean> {
  const cfg = await getChannelConfig("tiktok");
  if (!cfg?.accessToken) return false;

  const res = await fetch("https://open.tiktokapis.com/v2/direct/message/send/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.accessToken}`,
    },
    body: JSON.stringify({
      sender_open_id: cfg.senderOpenId,
      receiver_open_id: openId,
      message_type: "TEXT",
      content: JSON.stringify({ text }),
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error("[tiktok] Send error:", err);
    return false;
  }
  console.log("[tiktok] ✉ Sent to", openId);
  return true;
}
