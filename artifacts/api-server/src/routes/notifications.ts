import { Router } from "express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { broadcast } from "../lib/ws.js";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const notifications = await db
      .select()
      .from(notificationsTable)
      .where(eq(notificationsTable.userId, userId))
      .orderBy(desc(notificationsTable.createdAt))
      .limit(50);
    const unreadCount = notifications.filter(n => !n.read).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    console.error("[notifications] GET /:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/read-all", async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    await db.update(notificationsTable)
      .set({ read: true })
      .where(and(eq(notificationsTable.userId, userId), eq(notificationsTable.read, false)));
    res.json({ success: true });
  } catch (err) {
    console.error("[notifications] PATCH /read-all:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id/read", async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const notifId = Number(req.params.id);
    if (!notifId || isNaN(notifId)) return res.status(400).json({ error: "Invalid notification id" });
    const [n] = await db.update(notificationsTable)
      .set({ read: true })
      .where(and(eq(notificationsTable.id, notifId), eq(notificationsTable.userId, userId)))
      .returning();
    if (!n) return res.status(404).json({ error: "Not found" });
    res.json(n);
  } catch (err) {
    console.error("[notifications] PATCH /:id/read:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const requestingUser = req.user;
    if (!requestingUser) return res.status(401).json({ error: "Unauthorized" });
    if ((requestingUser as any).role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }
    const { userId, type, title, body, link } = req.body;
    if (!userId || !type || !title) {
      return res.status(400).json({ error: "userId, type, and title are required" });
    }
    const [n] = await db.insert(notificationsTable).values({ userId, type, title, body: body ?? "", link }).returning();
    broadcast("notification", n);
    res.status(201).json(n);
  } catch (err) {
    console.error("[notifications] POST /:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
