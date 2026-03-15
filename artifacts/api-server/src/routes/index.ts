import { Router, type IRouter, type Request, type Response } from "express";
import { pool } from "@workspace/db";
import healthRouter from "./health";
import authRouter from "./auth";
import contactsRouter from "./contacts";
import leadsRouter from "./leads";
import dealsRouter from "./deals";
import pipelinesRouter from "./pipelines";
import conversationsRouter from "./conversations";
import campaignsRouter from "./campaigns";
import automationsRouter from "./automations";
import aiAgentsRouter from "./ai-agents";
import knowledgeRouter from "./knowledge";
import analyticsRouter from "./analytics";
import usersRouter from "./users";
import adminUsersRouter from "./admin-users";
import adminClientsRouter from "./admin-clients";
import internalAdminRouter from "./internal-admin";
import channelSettingsRouter from "./channel-settings";
import webhooksRouter from "./webhooks";
import teamMembersRouter from "./team-members";
import billingRouter from "./billing";
import notificationsRouter from "./notifications";
import searchRouter from "./search";
import supportRouter from "./support";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use("/contacts", contactsRouter);
router.use("/leads", leadsRouter);
router.use("/deals", dealsRouter);
router.use("/pipelines", pipelinesRouter);
router.use("/conversations", conversationsRouter);
router.use("/campaigns", campaignsRouter);
router.use("/automations", automationsRouter);
router.use("/ai-agents", aiAgentsRouter);
router.use("/knowledge", knowledgeRouter);
router.use("/analytics", analyticsRouter);
router.use("/users", usersRouter);
router.use("/admin/users", adminUsersRouter);
router.use("/admin/clients", adminClientsRouter);
router.use("/internal-admin", internalAdminRouter);
router.use("/settings/channels", channelSettingsRouter);
router.use("/webhooks", webhooksRouter);
router.use("/team-members", teamMembersRouter);
router.use("/billing", billingRouter);
router.use("/notifications", notificationsRouter);
router.use("/search", searchRouter);
router.use("/support", supportRouter);

router.get("/public/pricing", async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query("SELECT plan, label, description, features, monthly_price_cents, annual_price_cents, currency, color, position FROM plan_pricing WHERE is_active = 1 ORDER BY position ASC");
    res.json({ data: rows });
  } catch {
    res.status(500).json({ error: "Error fetching pricing" });
  }
});

export default router;
