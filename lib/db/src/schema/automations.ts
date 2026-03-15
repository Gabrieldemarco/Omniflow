import { pgTable, serial, text, timestamp, pgEnum, integer, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const automationStatusEnum = pgEnum("automation_status", ["active", "inactive", "draft"]);

export const automationsTable = pgTable("automations", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  name: text("name").notNull(),
  description: text("description"),
  status: automationStatusEnum("status").notNull().default("draft"),
  triggerType: text("trigger_type").notNull(),
  actionType: text("action_type").notNull().default("notify_team"),
  nodes: json("nodes").notNull().default([]),
  executionCount: integer("execution_count").notNull().default(0),
  lastExecutedAt: timestamp("last_executed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertAutomationSchema = createInsertSchema(automationsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertAutomation = z.infer<typeof insertAutomationSchema>;
export type Automation = typeof automationsTable.$inferSelect;
