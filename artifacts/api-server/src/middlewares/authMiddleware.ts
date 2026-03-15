import { type Request, type Response, type NextFunction } from "express";
import { verifyToken, type JwtPayload } from "../lib/auth";

declare global {
  namespace Express {
    interface User {
      id: string;
      email: string;
      role: string;
      workspaceId?: number | null;
      scope?: string;
      impersonatedBy?: string;
      firstName?: string | null;
      lastName?: string | null;
      profileImageUrl?: string | null;
      customAvatarUrl?: string | null;
    }

    interface Request {
      isAuthenticated(): this is AuthedRequest;
      user?: User | undefined;
    }

    export interface AuthedRequest {
      user: User;
    }
  }
}

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  req.isAuthenticated = function (this: Request) {
    return this.user != null;
  } as Request["isAuthenticated"];

  const authHeader = req.headers["authorization"];
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : req.cookies?.["auth_token"];

  if (!token) {
    next();
    return;
  }

  try {
    const payload: JwtPayload = verifyToken(token);
    req.user = {
      id: payload.userId,
      email: payload.email,
      role: payload.role,
      workspaceId: payload.workspaceId,
      scope: payload.scope,
      impersonatedBy: payload.impersonatedBy,
    };
  } catch {
    // Invalid or expired token — continue unauthenticated
  }

  next();
}
