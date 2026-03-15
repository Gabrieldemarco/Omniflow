import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { teamMembersTable } from "@workspace/db/schema";
import { eq, sql, and } from "drizzle-orm";
import { requireWorkspace } from "../middleware/workspace.js";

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

router.get("/me", async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) return res.status(401).json({ error: "Unauthorized" });
    const wsId = req.workspaceId;

    if (wsId) {
      const [member] = await db.select().from(teamMembersTable)
        .where(and(eq(teamMembersTable.workspaceId, wsId), eq(teamMembersTable.email, req.user.email)))
        .limit(1);
      if (member) return res.json(member);
    }

    res.json({
      id: req.user.id,
      name: req.user.firstName ? `${req.user.firstName} ${req.user.lastName ?? ""}`.trim() : req.user.email,
      email: req.user.email,
      role: req.user.role ?? "agent",
      avatarUrl: req.user.profileImageUrl ?? req.user.customAvatarUrl ?? null,
      status: "active",
      workspaceId: wsId ?? null,
    });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/", requireWorkspace, async (req: Request, res: Response) => {
  try {
    const wsId = req.workspaceId!;
    const users = await db.select().from(teamMembersTable)
      .where(eq(teamMembersTable.workspaceId, wsId))
      .orderBy(teamMembersTable.createdAt);
    const [countResult] = await db.select({ count: sql<number>`count(*)` })
      .from(teamMembersTable)
      .where(eq(teamMembersTable.workspaceId, wsId));
    res.json({ data: users, total: Number(countResult?.count ?? 0) });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", requireWorkspace, requireAdmin, async (req: Request, res: Response) => {
  try {
    const wsId = req.workspaceId!;
    const { name, email, role, status, avatarUrl } = req.body as {
      name: string;
      email: string;
      role?: "admin" | "manager" | "agent" | "readonly";
      status?: "active" | "inactive" | "away";
      avatarUrl?: string;
    };

    if (!name?.trim() || !email?.trim()) {
      res.status(400).json({ error: "Name and email are required" });
      return;
    }

    const [created] = await db
      .insert(teamMembersTable)
      .values({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: role ?? "agent",
        status: status ?? "active",
        avatarUrl: avatarUrl ?? null,
        workspaceId: wsId,
      })
      .returning();

    res.status(201).json(created);
  } catch (err: any) {
    if (err?.code === "23505") {
      res.status(409).json({ error: "Email already exists" });
      return;
    }
    res.status(500).json({ error: String(err) });
  }
});

router.patch("/:id", requireWorkspace, requireAdmin, async (req: Request, res: Response) => {
  try {
    const wsId = req.workspaceId!;
    const id = Number(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid ID" });
      return;
    }

    const { name, email, role, status, avatarUrl } = req.body as {
      name?: string;
      email?: string;
      role?: "admin" | "manager" | "agent" | "readonly";
      status?: "active" | "inactive" | "away";
      avatarUrl?: string | null;
    };

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (name !== undefined) updates.name = name.trim();
    if (email !== undefined) updates.email = email.trim().toLowerCase();
    if (role !== undefined) updates.role = role;
    if (status !== undefined) updates.status = status;
    if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl;

    const [updated] = await db
      .update(teamMembersTable)
      .set(updates)
      .where(and(eq(teamMembersTable.id, id), eq(teamMembersTable.workspaceId, wsId)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json(updated);
  } catch (err: any) {
    if (err?.code === "23505") {
      res.status(409).json({ error: "Email already exists" });
      return;
    }
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", requireWorkspace, requireAdmin, async (req: Request, res: Response) => {
  try {
    const wsId = req.workspaceId!;
    const id = Number(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid ID" });
      return;
    }

    await db.delete(teamMembersTable)
      .where(and(eq(teamMembersTable.id, id), eq(teamMembersTable.workspaceId, wsId)));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
