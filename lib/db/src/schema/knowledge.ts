import { pgTable, serial, text, timestamp, pgEnum, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const knowledgeCategoryEnum = pgEnum("knowledge_category", ["faq", "product", "policy", "script", "document"]);

export const knowledgeTable = pgTable("knowledge", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: knowledgeCategoryEnum("category").notNull(),
  tags: text("tags").array().notNull().default([]),
  usageCount: integer("usage_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertKnowledgeSchema = createInsertSchema(knowledgeTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertKnowledge = z.infer<typeof insertKnowledgeSchema>;
export type KnowledgeEntry = typeof knowledgeTable.$inferSelect;
