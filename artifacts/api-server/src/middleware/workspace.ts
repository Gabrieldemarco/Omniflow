import { Request, Response, NextFunction } from "express";
import { db } from "@workspace/db";
import { workspacesTable, workspaceMembersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

declare global {
  namespace Express {
    interface Request {
      workspaceId?: number;
      workspace?: typeof workspacesTable.$inferSelect;
    }
  }
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) + "-" + Math.random().toString(36).slice(2, 7);
}

export function requireWorkspace(req: Request, res: Response, next: NextFunction) {
  if (!req.workspaceId) {
    res.status(401).json({ error: "No workspace found for this user. Please log in again." });
    return;
  }
  next();
}

export async function workspaceMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user;
    const userId = user?.id;
    if (!userId) return next();

    // Super-admin with global scope: skip workspace resolution
    if (user?.scope === "GLOBAL") return next();

    const [row] = await db
      .select({
        id: workspacesTable.id,
        name: workspacesTable.name,
        slug: workspacesTable.slug,
        ownerId: workspacesTable.ownerId,
        plan: workspacesTable.plan,
        planStatus: workspacesTable.planStatus,
        trialEndsAt: workspacesTable.trialEndsAt,
        suspendedAt: workspacesTable.suspendedAt,
        contactsLimit: workspacesTable.contactsLimit,
        teamMembersLimit: workspacesTable.teamMembersLimit,
        aiAgentsLimit: workspacesTable.aiAgentsLimit,
        channelsLimit: workspacesTable.channelsLimit,
        messagesLimit: workspacesTable.messagesLimit,
        messagesSentThisMonth: workspacesTable.messagesSentThisMonth,
        messagesResetAt: workspacesTable.messagesResetAt,
        createdAt: workspacesTable.createdAt,
        updatedAt: workspacesTable.updatedAt,
      })
      .from(workspaceMembersTable)
      .innerJoin(workspacesTable, eq(workspacesTable.id, workspaceMembersTable.workspaceId))
      .where(eq(workspaceMembersTable.userId, userId))
      .limit(1);

    if (row) {
      req.workspaceId = row.id;
      req.workspace = row as typeof workspacesTable.$inferSelect;
      return next();
    }

    const userName = (req as any).user?.name || (req as any).user?.email || "Mi Empresa";
    const [newWs] = await db.insert(workspacesTable).values({
      name: `${userName.split(" ")[0]}'s Workspace`,
      slug: slugify(userName),
      ownerId: userId,
      plan: "free",
      planStatus: "active",
      contactsLimit: 100,
      teamMembersLimit: 1,
      aiAgentsLimit: 1,
      channelsLimit: 1,
      messagesLimit: 300,
    }).returning();

    await db.insert(workspaceMembersTable).values({
      workspaceId: newWs.id,
      userId,
      role: "owner",
    });

    req.workspaceId = newWs.id;
    req.workspace = newWs;
    next();
  } catch (err) {
    console.error("[workspace middleware] Error:", err);
    next();
  }
}
