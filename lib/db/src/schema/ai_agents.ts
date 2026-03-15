import { pgTable, serial, text, timestamp, pgEnum, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const aiAgentStatusEnum = pgEnum("ai_agent_status", ["active", "inactive", "training"]);

export const aiAgentsTable = pgTable("ai_agents", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  name: text("name").notNull(),
  description: text("description"),
  persona: text("persona").notNull(),
  capabilities: text("capabilities").array().notNull().default([]),
  status: aiAgentStatusEnum("status").notNull().default("inactive"),
  channels: text("channels").array().notNull().default([]),
  conversationsHandled: integer("conversations_handled").notNull().default(0),
  successRate: numeric("success_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  knowledgeBaseIds: integer("knowledge_base_ids").array().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertAiAgentSchema = createInsertSchema(aiAgentsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAiAgent = z.infer<typeof insertAiAgentSchema>;
export type AiAgent = typeof aiAgentsTable.$inferSelect;
