import { type Request, type Response, type NextFunction } from "express";

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (req.user?.role !== "admin") {
    logUnauthorizedAttempt(req, "role check failed");
    res.status(403).json({ error: "Forbidden: super-admin only" });
    return;
  }
  if ((req.user as any).scope !== "GLOBAL") {
    logUnauthorizedAttempt(req, "scope check failed");
    res.status(403).json({ error: "Forbidden: global scope required" });
    return;
  }
  next();
}

function logUnauthorizedAttempt(req: Request, reason: string) {
  const ip = req.ip ?? req.socket?.remoteAddress ?? "unknown";
  const user = req.user?.email ?? "unauthenticated";
  console.warn(`[security] Unauthorized admin access attempt — user=${user} ip=${ip} path=${req.path} reason=${reason}`);
}
