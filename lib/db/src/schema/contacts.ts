import { pgTable, serial, text, timestamp, pgEnum, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const channelEnum = pgEnum("channel", ["whatsapp", "instagram", "facebook", "telegram", "email", "sms", "webchat", "tiktok"]);
export const contactStatusEnum = pgEnum("contact_status", ["active", "inactive", "blocked"]);

export const contactsTable = pgTable("contacts", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  company: text("company"),
  jobTitle: text("job_title"),
  channel: channelEnum("channel").notNull(),
  tags: text("tags").array().notNull().default([]),
  leadScore: integer("lead_score").notNull().default(0),
  status: contactStatusEnum("status").notNull().default("active"),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertContactSchema = createInsertSchema(contactsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertContact = z.infer<typeof insertContactSchema>;
export type Contact = typeof contactsTable.$inferSelect;
