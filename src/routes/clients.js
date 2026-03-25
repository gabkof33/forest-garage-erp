import { Router } from "express";
import { pool } from "../db.js";
import { authRequired } from "../middleware/auth.js";
import { buildPagination } from "../utils/pagination.js";

const router = Router();
router.use(authRequired);

router.get("/", async (req, res) => {
  const { search = "" } = req.query;
  const { limit, offset, page } = buildPagination(req.query);
  const params = [];
  let where = "";
  if (search) {
    params.push(`%${search}%`);
    where = `WHERE name ILIKE $1 OR email ILIKE $1 OR document ILIKE $1`;
  }
  params.push(limit, offset);
  const { rows } = await pool.query(
    `SELECT * FROM clients ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*) FROM clients ${where}`,
    params.slice(0, -2)
  );
  res.json({ data: rows, page, total: Number(countRows[0].count) });
});

router.post("/", async (req, res) => {
  const { name, phone, email, document } = req.body;
  if (!name) return res.status(400).json({ error: "Nome é obrigatório" });
  const { rows } = await pool.query(
    `INSERT INTO clients (name, phone, email, document) VALUES ($1,$2,$3,$4) RETURNING *`,
    [name, phone || null, email || null, document || null]
  );
  res.status(201).json(rows[0]);
});

router.put("/:id", async (req, res) => {
  const { id } = req.params;
  const { name, phone, email, document } = req.body;
  const { rows } = await pool.query(
    `UPDATE clients SET name=$1, phone=$2, email=$3, document=$4 WHERE id=$5 RETURNING *`,
    [name, phone || null, email || null, document || null, id]
  );
  if (!rows[0]) return res.status(404).json({ error: "Cliente não encontrado" });
  res.json(rows[0]);
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  await pool.query("DELETE FROM clients WHERE id=$1", [id]);
  res.status(204).send();
});

export default router;
