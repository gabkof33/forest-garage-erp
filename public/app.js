const apiBase = "/api";
let token = localStorage.getItem("token");
let currentUser = token ? JSON.parse(localStorage.getItem("user")) : null;
let productsCache = [];
let clientsCache = [];
let topChart;
let summaryCache = null;
let categoriesCache = [];
let editingProductId = null;

const el = (id) => document.getElementById(id);
const loginSection = el("login-section");
const dashboard = el("dashboard");
const productsSection = el("products");
const salesSection = el("sales");
const clientsSection = el("clients");
const reportsSection = el("reports");
const productDatalist = el("products-datalist");
const clientsDatalist = el("clients-datalist");
const categorySelect = document.getElementById("prod-category");
const newCategoryInput = document.getElementById("prod-new-category");
const modalBackdrop = document.getElementById("modal-backdrop");
const modalTitle = document.getElementById("modal-title");
const productForm = document.getElementById("product-form");

function setAuth(isAuth) {
  if (isAuth) {
    loginSection.classList.add("hidden");
    dashboard.classList.remove("hidden");
    productsSection.classList.add("hidden");
    salesSection.classList.add("hidden");
    clientsSection.classList.add("hidden");
    reportsSection.classList.add("hidden");
    el("btn-logout").classList.remove("hidden");
    el("user-info").textContent = currentUser.name;
    loadDashboard();
    loadProducts();
    loadCategories();
    loadClients();
    refreshProductsCache();
    refreshClientsCache();
    setActiveSection("dashboard");
  } else {
    loginSection.classList.remove("hidden");
    dashboard.classList.add("hidden");
    productsSection.classList.add("hidden");
    salesSection.classList.add("hidden");
    clientsSection.classList.add("hidden");
    reportsSection.classList.add("hidden");
    el("btn-logout").classList.add("hidden");
    el("user-info").textContent = "";
  }
  hideSplash();
}

async function api(path, options = {}) {
  const res = await fetch(apiBase + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const msg = await res.json().catch(() => ({}));
    throw new Error(msg.error || res.statusText);
  }
  return res.json();
}

async function loadCategories() {
  const data = await api("/categories");
  categoriesCache = data;
  if (categorySelect) {
    categorySelect.innerHTML = '<option value="">Sem categoria</option>' +
      data.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
  }
  const list = document.getElementById("categories-list");
  if (list) {
    list.innerHTML = data
      .map((c) => `<li>${c.name} <button data-cat="${c.id}" class="danger small">x</button></li>`)
      .join("");
    list.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.onclick = async () => {
        if (!confirm("Excluir categoria? Produtos ficarão sem categoria.")) return;
        await api(`/categories/${btn.dataset.cat}`, { method: "DELETE" });
        loadCategories();
        loadProducts();
      };
    });
  }
}

async function refreshProductsCache() {
  const { data } = await api("/products?limit=500");
  productsCache = data;
  if (productDatalist) {
    productDatalist.innerHTML = data
      .map((p) => `<option value="${p.name} | id:${p.id}"></option>`)
      .join("");
  }
}

async function refreshClientsCache() {
  const { data } = await api("/clients?limit=500");
  clientsCache = data;
  if (clientsDatalist) {
    clientsDatalist.innerHTML = data
      .map((c) => `<option value="${c.name} | id:${c.id}"></option>`)
      .join("");
  }
}

function setActiveSection(targetId) {
  const sections = [dashboard, productsSection, salesSection, clientsSection, reportsSection];
  sections.forEach((sec) => sec.classList.add("hidden"));
  const target = document.getElementById(targetId);
  if (target) target.classList.remove("hidden");
  document.querySelectorAll(".nav-link").forEach((b) => {
    b.classList.toggle("active", b.dataset.target === targetId);
  });
}

// Categorias
async function ensureCategory(name) {
  const existing = categoriesCache.find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (existing) return existing.id;
  const res = await api("/categories", { method: "POST", body: JSON.stringify({ name }) });
  categoriesCache.push(res);
  if (categorySelect) {
    categorySelect.innerHTML += `<option value="${res.id}">${res.name}</option>`;
  }
  return res.id;
}

const btnNewCategory = document.getElementById("btn-new-category");
if (btnNewCategory) {
  btnNewCategory.addEventListener("click", async () => {
    const name = prompt("Nome da categoria");
    if (!name) return;
    await ensureCategory(name);
    loadCategories();
  });
}

// Modal de produto
function openProductModal(product = null, term = "") {
  editingProductId = product ? product.id : null;
  modalTitle.textContent = product ? "Editar produto" : "Novo produto";
  el("prod-name").value = product?.name || "";
  el("prod-price").value = product?.price || "";
  el("prod-stock").value = product?.stock || 0;
  el("prod-barcode").value = product?.barcode || "";
  newCategoryInput.value = "";
  if (categorySelect) categorySelect.value = product?.category_id || "";
  modalBackdrop.classList.remove("hidden");
  modalBackdrop.dataset.term = term;
}

function closeModal() {
  modalBackdrop.classList.add("hidden");
}

el("modal-cancel").addEventListener("click", closeModal);

productForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = el("prod-name").value.trim();
  const price = Number((el("prod-price").value || "").replace(",", "."));
  const stock = Number(el("prod-stock").value || 0);
  const barcodeDigits = (el("prod-barcode").value || "").replace(/\D/g, "");
  if (barcodeDigits && barcodeDigits.length !== 13) {
    alert("Código de barras precisa ter exatamente 13 dígitos numéricos.");
    return;
  }
  const barcode = barcodeDigits || null;
  const selectedCat = categorySelect?.value || "";
  const newCat = newCategoryInput.value.trim();
  let category_id = selectedCat || null;
  if (newCat) category_id = await ensureCategory(newCat);

  const payload = { name, price, stock, barcode, category_id };
  const term = modalBackdrop.dataset.term || "";

  try {
    if (editingProductId) {
      await api(`/products/${editingProductId}`, { method: "PUT", body: JSON.stringify(payload) });
    } else {
      await api("/products", { method: "POST", body: JSON.stringify(payload) });
    }
    closeModal();
    loadProducts(term);
    loadCategories();
    refreshProductsCache();
  } catch (err) {
    alert(err.message);
  }
});
// Login
el("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const data = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: el("login-email").value,
        password: el("login-password").value,
      }),
    });
    token = data.token;
    currentUser = data.user;
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(currentUser));
    setAuth(true);
  } catch (err) {
    alert(err.message);
  }
});

el("btn-logout").addEventListener("click", () => {
  token = null;
  currentUser = null;
  localStorage.clear();
  setAuth(false);
});

// Dashboard
async function loadDashboard() {
  try {
    const data = await api("/dashboard");
    el("kpi-vendas").textContent = data.total_vendas_hoje;
    el("kpi-receita").textContent = `R$ ${Number(data.receita_mensal).toFixed(2)}`;
    el("kpi-receita-total").textContent = `R$ ${Number(data.receita_total).toFixed(2)}`;
    el("kpi-falta").textContent = data.produtos_em_falta;
    el("kpi-top").innerHTML = data.top_produtos
      .map((p) => `<li>${p.name} (${p.qty})</li>`)
      .join("");

    drawTopChart(data.top_produtos);
  } catch (err) {
    console.error(err);
  }
}

function drawTopChart(rows) {
  const ctx = document.getElementById("top-chart");
  if (!ctx) return;
  const labels = rows.map((r) => r.name);
  const values = rows.map((r) => Number(r.qty));
  if (topChart) topChart.destroy();
  topChart = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels,
      datasets: [
        {
          label: "Quantidade",
          data: values,
          backgroundColor: ["#22c55e", "#16a34a", "#0ea5e9", "#f97316", "#a855f7"],
          borderWidth: 1,
        },
      ],
    },
    options: {
      plugins: { legend: { position: "bottom" } },
      responsive: true,
      maintainAspectRatio: false,
    },
  });
}

// Produtos
async function loadProducts(term = "") {
  const { data } = await api(`/products?search=${encodeURIComponent(term)}`);
  const tbody = el("products-body");
  tbody.innerHTML = "";
  data.forEach((p) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${p.name}</td>
      <td>R$ ${Number(p.price).toFixed(2)}</td>
      <td>${p.stock}</td>
      <td>${p.category_name || "-"}</td>
      <td>
        <button class="secondary" data-edit="${p.id}">Editar</button>
        <button class="danger" data-id="${p.id}">Excluir</button>
      </td>
    `;
    row.querySelector("[data-edit]").onclick = () => openProductModal(p, term);
    row.querySelector("[data-id]").onclick = async () => {
      if (!confirm("Excluir produto?")) return;
      await api(`/products/${p.id}`, { method: "DELETE" });
      loadProducts(term);
      refreshProductsCache();
    };
    tbody.appendChild(row);
  });
}

el("search-product").addEventListener("input", (e) => loadProducts(e.target.value));

el("btn-new-product").addEventListener("click", () => openProductModal());

// Clientes
async function loadClients() {
  const { data } = await api("/clients?limit=100");
  const tbody = el("clients-body");
  tbody.innerHTML = "";
  data.forEach((c) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${c.name}</td><td>${c.phone || ""}</td><td>${c.email || ""}</td><td>${c.document || ""}</td>`;
    tbody.appendChild(tr);
  });
}

el("btn-new-client").addEventListener("click", async () => {
  const name = prompt("Nome do cliente");
  if (!name) return;
  const phone = prompt("Telefone");
  const email = prompt("Email");
  const document = prompt("CPF/CNPJ");
  try {
    await api("/clients", { method: "POST", body: JSON.stringify({ name, phone, email, document }) });
    loadClients();
    refreshClientsCache();
  } catch (err) {
    alert(err.message);
  }
});

// Vendas (PDV)
const saleItemsContainer = el("sale-items");
function addSaleItemRow() {
  const wrap = document.createElement("div");
  wrap.className = "grid";
  wrap.innerHTML = `
    <label>Produto (busque)<input list="products-datalist" class="sale-product-name" placeholder="Digite nome ou id"></label>
    <label>Produto ID<input type="number" class="sale-product"></label>
    <label>Quantidade<input type="number" min="1" value="1" class="sale-qty"></label>
  `;
  const nameInput = wrap.querySelector(".sale-product-name");
  const idInput = wrap.querySelector(".sale-product");
  nameInput.addEventListener("change", () => {
    const val = nameInput.value.toLowerCase();
    const found = productsCache.find(
      (p) => val.includes(`id:${p.id}`) || p.name.toLowerCase() === val
    );
    if (found) idInput.value = found.id;
  });
  saleItemsContainer.appendChild(wrap);
}
el("btn-add-item").addEventListener("click", addSaleItemRow);
addSaleItemRow();

function computeTotalPreview() {
  const rows = saleItemsContainer.querySelectorAll(".grid");
  let qty = 0;
  rows.forEach((r) => (qty += Number(r.querySelector(".sale-qty").value || 0)));
  el("sale-total").textContent = `Itens: ${qty}`;
}
saleItemsContainer.addEventListener("input", computeTotalPreview);

el("sale-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const items = [...saleItemsContainer.querySelectorAll(".grid")]
    .map((r) => ({
      product_id: Number(r.querySelector(".sale-product").value),
      quantity: Number(r.querySelector(".sale-qty").value),
    }))
    .filter((i) => i.product_id && i.quantity);

  let clientVal = el("sale-client").value.trim();
  let clientId = clientVal ? Number(clientVal.replace(/[^0-9]/g, "")) : null;
  const clientMatch = clientsCache.find(
    (c) => clientVal.toLowerCase().includes(`id:${c.id}`) || c.name.toLowerCase() === clientVal.toLowerCase()
  );
  if (clientMatch) clientId = clientMatch.id;

  try {
    const res = await api("/sales", {
      method: "POST",
      body: JSON.stringify({
        client_id: clientId || null,
        payment_method: el("sale-payment").value,
        items,
      }),
    });
    alert(`Venda ${res.sale.id} registrada! Total R$ ${res.sale.total}`);
    saleItemsContainer.innerHTML = "";
    addSaleItemRow();
    loadDashboard();
    loadProducts();
    refreshProductsCache();
  } catch (err) {
    alert(err.message);
  }
});

// Relatórios
el("btn-load-reports").addEventListener("click", async () => {
  const from = prompt("Data inicial (YYYY-MM-DD) (opcional)");
  const to = prompt("Data final (YYYY-MM-DD) (opcional)");
  try {
    const rows = await api(`/reports/sales?from=${from || ""}&to=${to || ""}`);
    el("report-sales").innerHTML = rows
      .map((r) => `<div>#${r.id} - ${r.client_name || "Cliente avulso"} - R$ ${Number(r.total).toFixed(2)} - ${new Date(r.created_at).toLocaleString()}</div>`)
      .join("");
  } catch (err) {
    alert(err.message);
  }
});

// Resumo e impressão
async function loadSummary() {
  if (summaryCache) return summaryCache;
  summaryCache = await api("/reports/summary");
  return summaryCache;
}

el("btn-print-summary")?.addEventListener("click", async () => {
  try {
    const summary = await loadSummary();
    const totalEl = document.getElementById("print-total");
    const monthsEl = document.querySelector("#print-months tbody");
    totalEl.textContent = `Receita total: R$ ${Number(summary.total_revenue).toFixed(2)}`;
    monthsEl.innerHTML = summary.by_month
      .map((m) => `<tr><td>${m.month}</td><td>R$ ${Number(m.total).toFixed(2)}</td></tr>`)
      .join("");
    document.getElementById("print-area").classList.remove("hidden");
    window.print();
    document.getElementById("print-area").classList.add("hidden");
  } catch (err) {
    alert(err.message);
  }
});

function hideSplash() {
  const splash = document.getElementById("splash");
  if (splash) splash.classList.add("hidden");
}

window.addEventListener("load", hideSplash);

// Navegação lateral
document.querySelectorAll(".nav-link").forEach((btn) => {
  btn.addEventListener("click", () => {
    setActiveSection(btn.dataset.target);
  });
});

// Bootstrap
if (token) setAuth(true);
