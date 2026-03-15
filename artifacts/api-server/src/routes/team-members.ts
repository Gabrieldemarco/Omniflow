import { Router } from "express";
import { pool } from "@workspace/db";
import { requireWorkspace } from "../middleware/workspace.js";
import { checkResourceLimit, checkWorkspaceActive } from "../middleware/quotaGuard.js";

const router = Router();

router.use(requireWorkspace);
router.use(checkWorkspaceActive);

router.get("/", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { rows } = await pool.query(
      `SELECT id, name, email, role, avatar_url, status, workspace_id, created_at, updated_at
       FROM team_members WHERE workspace_id = $1 ORDER BY name`,
      [wsId]
    );
    res.json({ data: rows, total: rows.length });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/",
  checkResourceLimit("teamMembersLimit", "team_members", "workspace_id"),
  async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const { name, email, role = "agent", status = "active", avatarUrl } = req.body;
    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({ error: "name and email are required" });
    }
    const existing = await pool.query(
      `SELECT id FROM team_members WHERE email = $1 AND workspace_id = $2`,
      [email.toLowerCase(), wsId]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "Email already exists in this workspace" });
    }
    const { rows } = await pool.query(
      `INSERT INTO team_members (name, email, role, status, avatar_url, workspace_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [name.trim(), email.toLowerCase().trim(), role, status, avatarUrl || null, wsId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const id = Number(req.params.id);
    const { name, email, role, status, avatarUrl } = req.body;
    const fields: string[] = [];
    const values: any[] = [];
    let i = 1;
    if (name !== undefined) { fields.push(`name = $${i++}`); values.push(name.trim()); }
    if (email !== undefined) { fields.push(`email = $${i++}`); values.push(email.toLowerCase().trim()); }
    if (role !== undefined) { fields.push(`role = $${i++}`); values.push(role); }
    if (status !== undefined) { fields.push(`status = $${i++}`); values.push(status); }
    if (avatarUrl !== undefined) { fields.push(`avatar_url = $${i++}`); values.push(avatarUrl || null); }
    fields.push(`updated_at = NOW()`);
    values.push(id);
    values.push(wsId);
    if (fields.length <= 1) return res.status(400).json({ error: "No fields to update" });
    const { rows } = await pool.query(
      `UPDATE team_members SET ${fields.join(", ")} WHERE id = $${i} AND workspace_id = $${i + 1} RETURNING *`,
      values
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const wsId = req.workspaceId!;
    const id = Number(req.params.id);
    const { rowCount } = await pool.query(
      `DELETE FROM team_members WHERE id = $1 AND workspace_id = $2`,
      [id, wsId]
    );
    if (!rowCount) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
