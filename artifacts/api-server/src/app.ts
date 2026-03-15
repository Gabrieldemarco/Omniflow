import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import fs from "fs";
import { authMiddleware } from "./middlewares/authMiddleware";
import { workspaceMiddleware } from "./middleware/workspace";
import { WebhookHandlers } from "./webhookHandlers";
import router from "./routes";
import { pool } from "@workspace/db";
import { startEmailPoller } from "./lib/email-poller";
import { startMetricsRefreshJob } from "./lib/ai-metrics";

async function runMigrations() {
  const client = await pool.connect();
  try {
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS role varchar NOT NULL DEFAULT 'user';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS custom_avatar_url varchar;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash varchar;
    `);
    await client.query(`
      UPDATE users SET role = 'admin'
      WHERE id = (SELECT id FROM users ORDER BY created_at ASC LIMIT 1)
        AND role = 'user';
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS channel_settings (
        id serial PRIMARY KEY,
        channel varchar NOT NULL UNIQUE,
        config jsonb NOT NULL DEFAULT '{}',
        is_enabled boolean NOT NULL DEFAULT false,
        created_at timestamp NOT NULL DEFAULT NOW(),
        updated_at timestamp NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS processed_emails (
        id serial PRIMARY KEY,
        message_id text NOT NULL UNIQUE,
        processed_at timestamp NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id serial PRIMARY KEY,
        user_id varchar NOT NULL,
        token varchar NOT NULL UNIQUE,
        expires_at timestamp NOT NULL,
        used boolean NOT NULL DEFAULT false,
        created_at timestamp NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`
      ALTER TABLE channel_settings ADD COLUMN IF NOT EXISTS workspace_id integer NOT NULL DEFAULT 1;
      ALTER TABLE pipelines ADD COLUMN IF NOT EXISTS workspace_id integer;
      ALTER TABLE team_members ALTER COLUMN workspace_id SET DEFAULT 1;
    `);
    await client.query(`
      ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS suspended_at timestamp;
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id serial PRIMARY KEY,
        admin_id varchar NOT NULL,
        action varchar NOT NULL,
        target_type varchar,
        target_id varchar,
        details jsonb NOT NULL DEFAULT '{}',
        created_at timestamp NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON admin_audit_logs (created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_admin_id ON admin_audit_logs (admin_id);
    `);
    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'channel_settings_channel_key'
        ) THEN
          ALTER TABLE channel_settings DROP CONSTRAINT channel_settings_channel_key;
          ALTER TABLE channel_settings ADD CONSTRAINT channel_settings_channel_workspace_id_key UNIQUE (channel, workspace_id);
        END IF;
      END $$;
    `);
  } finally {
    client.release();
  }
}

async function seedSuperAdmin() {
  // Creates admin@omniflow.ai with default password "Admin2024!" if it doesn't exist yet.
  // The password hash below corresponds to "Admin2024!" with bcrypt cost 12.
  const DEFAULT_HASH = "$2b$12$U/b.6tsrxOpSbcgpz6ZhR.GQLDmHZiN7Wsj9PpVnumkuYYHhBhHOa";
  const client = await pool.connect();
  try {
    const { rows } = await client.query(
      "SELECT id FROM users WHERE email = 'admin@omniflow.ai' LIMIT 1"
    );
    if (rows.length === 0) {
      await client.query(`
        INSERT INTO users (email, first_name, last_name, role, password_hash, auth_providers, created_at, updated_at)
        VALUES ('admin@omniflow.ai', 'Super', 'Admin', 'admin', $1, ARRAY['password'], NOW(), NOW())
        ON CONFLICT (email) DO NOTHING
      `, [DEFAULT_HASH]);
      console.info("[seed] Created default super-admin: admin@omniflow.ai / Admin2024!");
    } else {
      // Ensure the existing user has role=admin (in case it was reset)
      await client.query(
        "UPDATE users SET role = 'admin' WHERE email = 'admin@omniflow.ai' AND role != 'admin'"
      );
    }
  } catch (err) {
    console.error("[seed] Failed to seed super-admin:", err);
  } finally {
    client.release();
  }
}

runMigrations()
  .then(async () => {
    await seedSuperAdmin();
    startEmailPoller();
    startMetricsRefreshJob();
  })
  .catch(console.error);

const app: Express = express();
app.set("trust proxy", 1);

app.use(cors({ credentials: true, origin: true }));
app.use(cookieParser());

app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];
    if (!signature) return res.status(400).json({ error: "Missing stripe-signature" });
    try {
      const sig = Array.isArray(signature) ? signature[0] : signature;
      await WebhookHandlers.processWebhook(req.body as Buffer, sig);
      res.status(200).json({ received: true });
    } catch (err: any) {
      console.error("[stripe webhook]", err.message);
      res.status(400).json({ error: "Webhook error" });
    }
  }
);

app.use(express.json({
  verify: (req: any, _res, buf) => { req.rawBody = buf.toString("utf8"); }
}));
app.use(express.urlencoded({ extended: true }));
app.use(authMiddleware);
app.use(workspaceMiddleware);

app.use("/api", router);

if (process.env.NODE_ENV === "production") {
  const staticDir = path.resolve(__dirname, "public");
  if (fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(staticDir, "index.html"));
    });
  }
}

export default app;
