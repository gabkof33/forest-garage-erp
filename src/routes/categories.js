import { Router } from "express";
import { pool } from "../db.js";
import { authRequired, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(authRequired);

router.get("/", async (_req, res) => {
  const { rows } = await pool.query("SELECT id, name FROM categories ORDER BY name");
  res.json(rows);
});

router.post("/", requireRole(["admin"]), async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "Nome é obrigatório" });
  const { rows } = await pool.query(
    "INSERT INTO categories (name) VALUES ($1) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING *",
    [name]
  );
  res.status(201).json(rows[0]);
});

router.delete("/:id", requireRole(["admin"]), async (req, res) => {
  const { id } = req.params;
  await pool.query("DELETE FROM categories WHERE id=$1", [id]);
  res.status(204).send();
});

export default router;
