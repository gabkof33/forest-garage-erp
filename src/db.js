import dotenv from "dotenv";
import pkg from "pg";

dotenv.config();
const { Pool } = pkg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function initDb() {
  // Cria tabelas básicas se não existirem. Mantém SQL simples para demonstração.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'funcionario')),
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      price NUMERIC(12,2) NOT NULL,
      stock INT NOT NULL DEFAULT 0,
      category_id INT REFERENCES categories(id) ON DELETE SET NULL,
      barcode TEXT UNIQUE,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS clients (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      document TEXT, -- CPF ou CNPJ
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS sales (
      id SERIAL PRIMARY KEY,
      client_id INT REFERENCES clients(id) ON DELETE SET NULL,
      user_id INT REFERENCES users(id) ON DELETE SET NULL,
      total NUMERIC(12,2) NOT NULL,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('dinheiro', 'cartao', 'pix')),
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS sale_items (
      id SERIAL PRIMARY KEY,
      sale_id INT REFERENCES sales(id) ON DELETE CASCADE,
      product_id INT REFERENCES products(id) ON DELETE SET NULL,
      quantity INT NOT NULL,
      unit_price NUMERIC(12,2) NOT NULL
    );
  `);

  // Usuário admin padrão se não existir
  const { rows } = await pool.query("SELECT COUNT(*) AS count FROM users");
  if (Number(rows[0].count) === 0) {
    const bcrypt = await import("bcrypt");
    const passwordHash = await bcrypt.hash("admin123", 10);
    await pool.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4)",
      ["Admin", "admin@erp.local", passwordHash, "admin"]
    );
    console.log("Usuário admin criado: admin@erp.local / admin123");
  }

  // Seed de categorias, produtos e cliente de exemplo para facilitar testes
  const [{ rows: catCount }] = await Promise.all([
    pool.query("SELECT COUNT(*) AS count FROM categories"),
  ]);
  if (Number(catCount[0].count) === 0) {
    const { rows: cats } = await pool.query(
      `INSERT INTO categories (name) VALUES ($1), ($2), ($3) RETURNING id, name`,
      ["Bebidas", "Mercearia", "Higiene"]
    );
    const catId = Object.fromEntries(cats.map((c) => [c.name, c.id]));
    await pool.query(
      `INSERT INTO products (name, price, stock, category_id, barcode) VALUES
        ('Água Mineral 500ml', 2.50, 100, $1, '789000000001'),
        ('Arroz 5kg', 25.00, 50, $2, '789000000002'),
        ('Sabonete 90g', 4.00, 80, $3, '789000000003')`,
      [catId.Bebidas, catId.Mercearia, catId.Higiene]
    );
    await pool.query(
      `INSERT INTO clients (name, phone, email, document) VALUES
        ('Cliente Padrão', '11999990000', 'cliente@exemplo.com', '000.000.000-00')`
    );
    console.log("Dados de exemplo inseridos (categorias, produtos, cliente).");
  }
}
