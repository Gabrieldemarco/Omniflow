import { pgTable, serial, text, timestamp, pgEnum, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const workspacePlanEnum = pgEnum("workspace_plan", ["free", "starter", "pro", "enterprise"]);
export const workspacePlanStatusEnum = pgEnum("workspace_plan_status", ["active", "trialing", "canceled", "past_due", "incomplete"]);
export const workspaceMemberRoleEnum = pgEnum("workspace_member_role", ["owner", "admin", "member"]);

export const workspacesTable = pgTable("workspaces", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  ownerId: text("owner_id").notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripePriceId: text("stripe_price_id"),
  plan: workspacePlanEnum("plan").notNull().default("free"),
  planStatus: workspacePlanStatusEnum("plan_status").notNull().default("active"),
  trialEndsAt: timestamp("trial_ends_at"),
  contactsLimit: integer("contacts_limit").notNull().default(100),
  teamMembersLimit: integer("team_members_limit").notNull().default(1),
  aiAgentsLimit: integer("ai_agents_limit").notNull().default(1),
  channelsLimit: integer("channels_limit").notNull().default(1),
  messagesLimit: integer("messages_limit").notNull().default(300),
  messagesSentThisMonth: integer("messages_sent_this_month").notNull().default(0),
  messagesResetAt: timestamp("messages_reset_at"),
  suspendedAt: timestamp("suspended_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const workspaceMembersTable = pgTable("workspace_members", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id").notNull(),
  userId: text("user_id").notNull(),
  role: workspaceMemberRoleEnum("role").notNull().default("member"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertWorkspaceSchema = createInsertSchema(workspacesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertWorkspace = z.infer<typeof insertWorkspaceSchema>;
export type Workspace = typeof workspacesTable.$inferSelect;

export const insertWorkspaceMemberSchema = createInsertSchema(workspaceMembersTable).omit({ id: true, createdAt: true });
export type InsertWorkspaceMember = z.infer<typeof insertWorkspaceMemberSchema>;
export type WorkspaceMember = typeof workspaceMembersTable.$inferSelect;
