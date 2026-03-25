import { Router } from "express";
import { pool } from "../db.js";
import { authRequired } from "../middleware/auth.js";
import { buildPagination } from "../utils/pagination.js";

const router = Router();
router.use(authRequired);

router.get("/", async (req, res) => {
  const { limit, offset, page } = buildPagination(req.query);
  const { rows } = await pool.query(
    `SELECT s.*, c.name AS client_name, u.name AS user_name
     FROM sales s
     LEFT JOIN clients c ON c.id = s.client_id
     LEFT JOIN users u ON u.id = s.user_id
     ORDER BY s.created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  const { rows: countRows } = await pool.query("SELECT COUNT(*) FROM sales");
  res.json({ data: rows, page, total: Number(countRows[0].count) });
});

router.post("/", async (req, res) => {
  const { client_id, items, payment_method } = req.body;
  if (!items?.length) return res.status(400).json({ error: "Nenhum item informado" });
  if (!["dinheiro", "cartao", "pix"].includes(payment_method)) {
    return res.status(400).json({ error: "Forma de pagamento inválida" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const clientId = client_id ? Number(client_id) : null;
    if (clientId) {
      const { rowCount } = await client.query("SELECT 1 FROM clients WHERE id=$1", [clientId]);
      if (!rowCount) throw new Error("Cliente não encontrado");
    }
    // Carrega preços atuais
    const productIds = items.map((i) => i.product_id);
    const { rows: products } = await client.query(
      `SELECT id, price, stock, name FROM products WHERE id = ANY($1::int[])`,
      [productIds]
    );
    const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

    let total = 0;
    for (const item of items) {
      const p = productMap[item.product_id];
      if (!p) throw new Error(`Produto ${item.product_id} não encontrado`);
      if (p.stock < item.quantity) throw new Error(`Estoque insuficiente para ${p.name}`);
      total += Number(p.price) * item.quantity;
    }

    const { rows: saleRows } = await client.query(
      `INSERT INTO sales (client_id, user_id, total, payment_method)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [clientId || null, req.user.id, total, payment_method]
    );
    const sale = saleRows[0];

    for (const item of items) {
      const p = productMap[item.product_id];
      await client.query(
        `INSERT INTO sale_items (sale_id, product_id, quantity, unit_price)
         VALUES ($1,$2,$3,$4)`,
        [sale.id, item.product_id, item.quantity, p.price]
      );
      await client.query(
        `UPDATE products SET stock = stock - $1, updated_at=NOW() WHERE id=$2`,
        [item.quantity, item.product_id]
      );
    }

    await client.query("COMMIT");
    res.status(201).json({ sale, items });
  } catch (err) {
    await client.query("ROLLBACK");
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

export default router;
