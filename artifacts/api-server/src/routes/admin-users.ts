import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

function requireAdmin(req: Request, res: Response, next: () => void) {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (req.user?.role !== "admin") {
    res.status(403).json({ error: "Forbidden: admin only" });
    return;
  }
  next();
}

router.get("/", requireAdmin, async (req: Request, res: Response) => {
  try {
    const users = await db
      .select()
      .from(usersTable)
      .orderBy(usersTable.createdAt);
    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(usersTable);
    res.json({ data: users, total: Number(countResult?.count ?? 0) });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.patch("/me/avatar", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const { customAvatarUrl } = req.body as { customAvatarUrl?: string };
    const [updated] = await db
      .update(usersTable)
      .set({ customAvatarUrl: customAvatarUrl ?? null, updatedAt: new Date() })
      .where(eq(usersTable.id, req.user!.id))
      .returning();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.patch("/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { role, customAvatarUrl } = req.body as {
      role?: "admin" | "user";
      customAvatarUrl?: string | null;
    };

    const updates: Partial<{ role: string; customAvatarUrl: string | null; updatedAt: Date }> = {
      updatedAt: new Date(),
    };
    if (role !== undefined) updates.role = role;
    if (customAvatarUrl !== undefined) updates.customAvatarUrl = customAvatarUrl;

    const [updated] = await db
      .update(usersTable)
      .set(updates)
      .where(eq(usersTable.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (id === req.user!.id) {
      res.status(400).json({ error: "Cannot delete your own account" });
      return;
    }

    const [adminCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(usersTable)
      .where(eq(usersTable.role, "admin"));

    const targetUser = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (targetUser[0]?.role === "admin" && Number(adminCount?.count ?? 0) <= 1) {
      res.status(400).json({ error: "Cannot delete the last admin" });
      return;
    }

    await db.delete(usersTable).where(eq(usersTable.id, id));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
