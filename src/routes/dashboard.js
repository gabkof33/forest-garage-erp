import { Router } from "express";
import { pool } from "../db.js";
import { authRequired } from "../middleware/auth.js";

const router = Router();
router.use(authRequired);

router.get("/", async (_req, res) => {
  const [salesToday, revenueMonth, revenueTotal, lowStock, topProducts] = await Promise.all([
    pool.query("SELECT COUNT(*) AS count FROM sales WHERE DATE(created_at)=CURRENT_DATE"),
    pool.query(
      `SELECT COALESCE(SUM(total),0) AS total
       FROM sales
       WHERE DATE_PART('year', created_at)=DATE_PART('year', CURRENT_DATE)
       AND DATE_PART('month', created_at)=DATE_PART('month', CURRENT_DATE)`
    ),
    pool.query(`SELECT COALESCE(SUM(total),0) AS total FROM sales`),
    pool.query("SELECT COUNT(*) AS count FROM products WHERE stock <= 5"),
    pool.query(
      `SELECT p.name, SUM(si.quantity) AS qty
       FROM sale_items si
       JOIN products p ON p.id=si.product_id
       GROUP BY p.name
       ORDER BY qty DESC
       LIMIT 5`
    ),
  ]);

  res.json({
    total_vendas_hoje: Number(salesToday.rows[0].count),
    receita_mensal: Number(revenueMonth.rows[0].total),
    receita_total: Number(revenueTotal.rows[0].total),
    produtos_em_falta: Number(lowStock.rows[0].count),
    top_produtos: topProducts.rows,
  });
});

export default router;
