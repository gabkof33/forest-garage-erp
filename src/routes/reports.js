import { Router } from "express";
import { pool } from "../db.js";
import { authRequired } from "../middleware/auth.js";

const router = Router();
router.use(authRequired);

router.get("/sales", async (req, res) => {
  const { from, to } = req.query;
  const params = [];
  const where = [];
  if (from) {
    params.push(from);
    where.push(`s.created_at >= $${params.length}`);
  }
  if (to) {
    params.push(to);
    where.push(`s.created_at <= $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const { rows } = await pool.query(
    `SELECT s.id, s.total, s.payment_method, s.created_at, c.name AS client_name
     FROM sales s
     LEFT JOIN clients c ON c.id = s.client_id
     ${whereSql}
     ORDER BY s.created_at DESC`,
    params
  );
  res.json(rows);
});

router.get("/summary", async (_req, res) => {
  const [{ rows: salesSum }, { rows: byMonth }] = await Promise.all([
    pool.query("SELECT COALESCE(SUM(total),0) AS total FROM sales"),
    pool.query(`
      SELECT TO_CHAR(created_at, 'YYYY-MM') AS month, COALESCE(SUM(total),0) AS total
      FROM sales
      GROUP BY 1
      ORDER BY 1 DESC
      LIMIT 12
    `),
  ]);
  res.json({ total_revenue: Number(salesSum[0].total), by_month: byMonth });
});

router.get("/top-products", async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT p.id, p.name, SUM(si.quantity) AS qty
     FROM sale_items si
     JOIN products p ON p.id = si.product_id
     GROUP BY p.id, p.name
     ORDER BY qty DESC
     LIMIT 5`
  );
  res.json(rows);
});

router.get("/low-stock", async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT id, name, stock FROM products WHERE stock <= 5 ORDER BY stock ASC LIMIT 10`
  );
  res.json(rows);
});

export default router;
