import { pgTable, serial, text, timestamp, pgEnum, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dealsTable = pgTable("deals", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  title: text("title").notNull(),
  contactId: integer("contact_id"),
  pipelineId: integer("pipeline_id").notNull(),
  stage: text("stage").notNull(),
  value: numeric("value", { precision: 12, scale: 2 }).notNull().default("0"),
  currency: text("currency").notNull().default("USD"),
  probability: integer("probability").notNull().default(50),
  expectedCloseDate: timestamp("expected_close_date"),
  assignedToId: integer("assigned_to_id"),
  description: text("description"),
  tags: text("tags").array().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertDealSchema = createInsertSchema(dealsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertDeal = z.infer<typeof insertDealSchema>;
export type Deal = typeof dealsTable.$inferSelect;
