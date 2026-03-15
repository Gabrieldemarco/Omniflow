import { z } from "zod";

export const AuthUser = z.object({
  id: z.string(),
  email: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  profileImageUrl: z.string().nullable().optional(),
  role: z.enum(["admin", "user"]).default("user").optional(),
  customAvatarUrl: z.string().nullable().optional(),
});

export type AuthUser = z.infer<typeof AuthUser>;

export const GetCurrentAuthUserResponse = z.object({
  user: AuthUser.nullable(),
});

export type GetCurrentAuthUserResponse = z.infer<typeof GetCurrentAuthUserResponse>;
