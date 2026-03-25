import { Router } from "express";
import { pool } from "../db.js";
import { authRequired, requireRole } from "../middleware/auth.js";
import { buildPagination } from "../utils/pagination.js";

const router = Router();
const isValidBarcode = (b) => /^\d{13}$/.test(b);

router.use(authRequired);

router.get("/", async (req, res) => {
  const { search = "", category_id, min_stock } = req.query;
  const { limit, offset, page } = buildPagination(req.query);
  const params = [];
  const where = [];

  if (search) {
    params.push(`%${search}%`);
    where.push(`(p.name ILIKE $${params.length} OR p.barcode ILIKE $${params.length})`);
  }
  if (category_id) {
    params.push(Number(category_id));
    where.push(`p.category_id = $${params.length}`);
  }
  if (min_stock) {
    params.push(Number(min_stock));
    where.push(`p.stock <= $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  params.push(limit, offset);
  const sql = `
    SELECT p.*, c.name AS category_name
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    ${whereSql}
    ORDER BY p.created_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
  `;
  const { rows } = await pool.query(sql, params);
  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*) FROM products p ${whereSql}`,
    params.slice(0, -2)
  );
  res.json({ data: rows, page, total: Number(countRows[0].count) });
});

router.post("/", requireRole(["admin"]), async (req, res) => {
  const { name, price, stock, category_id, barcode } = req.body;
  if (!name || price == null) return res.status(400).json({ error: "Dados obrigatórios ausentes" });
  if (barcode && !isValidBarcode(barcode)) {
    return res.status(400).json({ error: "Código de barras deve ter exatamente 13 dígitos numéricos" });
  }
  const { rows } = await pool.query(
    `INSERT INTO products (name, price, stock, category_id, barcode)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [name, price, stock ?? 0, category_id || null, barcode || null]
  );
  res.status(201).json(rows[0]);
});

router.put("/:id", requireRole(["admin"]), async (req, res) => {
  const { id } = req.params;
  const { name, price, stock, category_id, barcode } = req.body;
  if (barcode && !isValidBarcode(barcode)) {
    return res.status(400).json({ error: "Código de barras deve ter exatamente 13 dígitos numéricos" });
  }
  const { rows } = await pool.query(
    `UPDATE products SET name=$1, price=$2, stock=$3, category_id=$4, barcode=$5, updated_at=NOW()
     WHERE id=$6 RETURNING *`,
    [name, price, stock, category_id || null, barcode || null, id]
  );
  if (!rows[0]) return res.status(404).json({ error: "Produto não encontrado" });
  res.json(rows[0]);
});

router.delete("/:id", requireRole(["admin"]), async (req, res) => {
  const { id } = req.params;
  await pool.query("DELETE FROM products WHERE id=$1", [id]);
  res.status(204).send();
});

export default router;
