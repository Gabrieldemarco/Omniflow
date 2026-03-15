import { pgTable, serial, text, timestamp, pgEnum, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const conversationStatusEnum = pgEnum("conversation_status", ["open", "pending", "resolved", "snoozed"]);
export const sentimentEnum = pgEnum("sentiment", ["positive", "neutral", "negative"]);
export const messageTypeEnum = pgEnum("message_type", ["text", "image", "file", "audio", "video", "template"]);
export const messageDirectionEnum = pgEnum("message_direction", ["inbound", "outbound"]);
export const senderTypeEnum = pgEnum("sender_type", ["contact", "agent", "ai"]);

export const conversationsTable = pgTable("conversations", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id"),
  contactId: integer("contact_id").notNull(),
  channel: text("channel").notNull(),
  status: conversationStatusEnum("status").notNull().default("open"),
  subject: text("subject"),
  lastMessage: text("last_message"),
  lastMessageAt: timestamp("last_message_at"),
  unreadCount: integer("unread_count").notNull().default(0),
  assignedToId: integer("assigned_to_id"),
  aiHandled: boolean("ai_handled").notNull().default(false),
  sentiment: sentimentEnum("sentiment"),
  tags: text("tags").array().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const messagesTable = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull(),
  content: text("content").notNull(),
  type: messageTypeEnum("type").notNull().default("text"),
  direction: messageDirectionEnum("direction").notNull(),
  senderName: text("sender_name").notNull(),
  senderType: senderTypeEnum("sender_type").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertConversationSchema = createInsertSchema(conversationsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMessageSchema = createInsertSchema(messagesTable).omit({ id: true, createdAt: true });
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Conversation = typeof conversationsTable.$inferSelect;
export type Message = typeof messagesTable.$inferSelect;
