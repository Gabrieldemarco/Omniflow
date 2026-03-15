import { Router, type Request, type Response } from "express";
import { pool } from "@workspace/db";
import { authMiddleware } from "../middlewares/authMiddleware";
import { workspaceMiddleware } from "../middleware/workspace";

const router = Router();

router.use(authMiddleware);
router.use(workspaceMiddleware);

// GET /api/support/tickets — list current user's tickets
router.get("/tickets", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const workspaceId = (req as any).workspace?.id;
    const { rows } = await pool.query(
      `SELECT t.*,
        (SELECT COUNT(*) FROM support_ticket_replies r WHERE r.ticket_id = t.id) as reply_count,
        (SELECT COUNT(*) FROM support_ticket_replies r WHERE r.ticket_id = t.id AND r.sender_type = 'admin') as admin_replies
       FROM support_tickets t
       WHERE t.workspace_id = $1 AND t.user_id = $2
       ORDER BY t.updated_at DESC`,
      [workspaceId, userId]
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/support/tickets — create a new ticket
router.post("/tickets", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const workspaceId = (req as any).workspace?.id;
    const { subject, message, priority } = req.body as { subject?: string; message?: string; priority?: string };
    if (!subject?.trim() || !message?.trim()) {
      res.status(400).json({ error: "Se requiere asunto y mensaje" }); return;
    }
    const safeP = ["low", "normal", "high", "urgent"].includes(priority ?? "") ? priority : "normal";
    const { rows: [ticket] } = await pool.query(
      `INSERT INTO support_tickets (workspace_id, user_id, subject, message, priority)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [workspaceId, userId, subject.trim(), message.trim(), safeP]
    );
    res.status(201).json({ ticket });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// GET /api/support/tickets/:id — get ticket with replies
router.get("/tickets/:id", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const workspaceId = (req as any).workspace?.id;
    const id = Number(req.params.id);
    const { rows: [ticket] } = await pool.query(
      "SELECT * FROM support_tickets WHERE id = $1 AND workspace_id = $2 AND user_id = $3",
      [id, workspaceId, userId]
    );
    if (!ticket) { res.status(404).json({ error: "Ticket no encontrado" }); return; }
    const { rows: replies } = await pool.query(
      "SELECT * FROM support_ticket_replies WHERE ticket_id = $1 ORDER BY created_at ASC", [id]
    );
    res.json({ ticket, replies });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// POST /api/support/tickets/:id/reply — user adds a reply
router.post("/tickets/:id/reply", async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const workspaceId = (req as any).workspace?.id;
    const id = Number(req.params.id);
    const { message } = req.body as { message?: string };
    if (!message?.trim()) { res.status(400).json({ error: "Mensaje requerido" }); return; }

    const { rows: [ticket] } = await pool.query(
      "SELECT * FROM support_tickets WHERE id = $1 AND workspace_id = $2 AND user_id = $3",
      [id, workspaceId, userId]
    );
    if (!ticket) { res.status(404).json({ error: "Ticket no encontrado" }); return; }

    const { rows: [user] } = await pool.query("SELECT first_name, last_name, email FROM users WHERE id=$1", [userId]);
    const senderName = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.email || "Usuario";

    await pool.query(
      "INSERT INTO support_ticket_replies (ticket_id, sender_type, sender_id, sender_name, message) VALUES ($1,$2,$3,$4,$5)",
      [id, "user", userId, senderName, message.trim()]
    );
    await pool.query(
      "UPDATE support_tickets SET updated_at = NOW(), status = CASE WHEN status = 'resolved' THEN 'in_progress' ELSE status END WHERE id=$1", [id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
