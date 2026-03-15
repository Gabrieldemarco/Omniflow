import { pgTable, serial, text, timestamp, pgEnum, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const leadStatusEnum = pgEnum("lead_status", ["new", "qualified", "unqualified", "nurturing", "converted", "lost"]);
export const leadIntentEnum = pgEnum("lead_intent", ["hot", "warm", "cold"]);

export const leadsTable = pgTable("leads", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  contactId: integer("contact_id").notNull(),
  source: text("source").notNull(),
  status: leadStatusEnum("status").notNull().default("new"),
  score: integer("score").notNull().default(0),
  intent: leadIntentEnum("intent"),
  notes: text("notes"),
  assignedToId: integer("assigned_to_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertLeadSchema = createInsertSchema(leadsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leadsTable.$inferSelect;
