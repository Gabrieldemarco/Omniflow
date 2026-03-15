import { pgTable, serial, text, timestamp, pgEnum, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const campaignTypeEnum = pgEnum("campaign_type", ["email", "whatsapp", "sms", "drip", "push"]);
export const campaignStatusEnum = pgEnum("campaign_status", ["draft", "scheduled", "active", "paused", "completed"]);

export const campaignsTable = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  name: text("name").notNull(),
  type: campaignTypeEnum("type").notNull(),
  status: campaignStatusEnum("status").notNull().default("draft"),
  subject: text("subject"),
  content: text("content").notNull(),
  audienceSize: integer("audience_size").notNull().default(0),
  sentCount: integer("sent_count").notNull().default(0),
  openRate: numeric("open_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  clickRate: numeric("click_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  conversionRate: numeric("conversion_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  scheduledAt: timestamp("scheduled_at"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertCampaignSchema = createInsertSchema(campaignsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Campaign = typeof campaignsTable.$inferSelect;
