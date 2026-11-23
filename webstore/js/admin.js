/**
 * Hanzla Store - Admin Management Console
 * Live Backend API Integration: Database KPI Analytics, Order Status Updates,
 * and Catalog Management.
 */
const Admin = {
  currentTab: "orders",

  init() {
    this.bindEvents();
  },

  bindEvents() {
    // Open Admin Dialog
    document.getElementById("adminToggleBtn")?.addEventListener("click", () => {
      this.openAdminModal();
    });

    // Close Admin Dialog
    document.getElementById("adminModalCloseBtn")?.addEventListener("click", () => {
      document.getElementById("adminDialog")?.close();
    });

    // Admin Tabs
    document.querySelectorAll(".admin-tab").forEach(tab => {
      tab.addEventListener("click", (e) => {
        document.querySelectorAll(".admin-tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        this.currentTab = tab.dataset.tab;
        this.renderTabContent();
      });
    });

    // Add Product Form
    document.getElementById("addProductForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      this.handleAddProduct();
    });
  },

  async openAdminModal() {
    await this.renderMetrics();
    await this.renderTabContent();
    document.getElementById("adminDialog")?.showModal();
  },

  async renderMetrics() {
    const stats = await store.fetchStats();

    const revEl = document.getElementById("adminTotalRevenue");
    const ordersEl = document.getElementById("adminTotalOrders");
    const prodsEl = document.getElementById("adminTotalProducts");
    const stockEl = document.getElementById("adminLowStockCount");

    if (revEl) revEl.textContent = store.formatPrice(stats.totalRevenue || 0);
    if (ordersEl) ordersEl.textContent = stats.totalOrders || 0;
    if (prodsEl) prodsEl.textContent = stats.totalProducts || 1020;
    if (stockEl) stockEl.textContent = stats.lowStock || 0;
  },

  async renderTabContent() {
    const ordersView = document.getElementById("adminOrdersTabContent");
    const productsView = document.getElementById("adminProductsTabContent");

    if (this.currentTab === "orders") {
      if (ordersView) ordersView.style.display = "block";
      if (productsView) productsView.style.display = "none";
      await this.renderOrdersTable();
    } else {
      if (ordersView) ordersView.style.display = "none";
      if (productsView) productsView.style.display = "block";
      this.renderProductsTable();
    }
  },

  async renderOrdersTable() {
    const tbody = document.getElementById("adminOrdersTableBody");
    if (!tbody) return;

    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 2rem; color: var(--text-secondary);">Loading orders from live database...</td></tr>`;

    const orders = await store.fetchAdminOrders();

    if (orders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 2rem;">No orders yet in database.</td></tr>`;
      return;
    }

    tbody.innerHTML = orders.map(order => `
      <tr>
        <td style="font-weight: 800;">#${order.id}</td>
        <td>${order.customerName || order.customer_name}<br/><span style="font-size: 0.78rem; color: var(--text-muted);">${order.customerEmail || order.customer_email}</span></td>
        <td>${order.date || order.created_at || 'Recently Placed'}</td>
        <td style="font-weight: 800; color: var(--primary);">${store.formatPrice(order.total)}</td>
        <td>
          <select class="form-control" style="padding: 0.35rem 0.6rem; font-size: 0.85rem;" 
                  onchange="Admin.changeOrderStatus('${order.id}', this.value)">
            <option value="Processing" ${order.status === 'Processing' ? 'selected' : ''}>Processing</option>
            <option value="Packed" ${order.status === 'Packed' ? 'selected' : ''}>Packed</option>
            <option value="In Transit" ${order.status === 'In Transit' ? 'selected' : ''}>In Transit</option>
            <option value="Out for Delivery" ${order.status === 'Out for Delivery' ? 'selected' : ''}>Out for Delivery</option>
            <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
            <option value="Cancelled" ${order.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
          </select>
        </td>
        <td>
          <button class="btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.78rem;" 
                  onclick="Admin.viewOrderDetails('${order.id}')">
            View Receipt
          </button>
        </td>
      </tr>
    `).join("");
  },

  async changeOrderStatus(orderId, newStatus) {
    const ok = await store.updateOrderStatus(orderId, newStatus);
    if (ok) {
      showToast(`Order #${orderId} updated to ${newStatus} in database`, "info");
      await this.renderMetrics();
    }
  },

  async viewOrderDetails(orderId) {
    const order = await store.findOrder(orderId);
    if (!order) return;
    document.getElementById("adminDialog")?.close();
    Checkout.showOrderReceipt(order);
  },

  renderProductsTable() {
    const tbody = document.getElementById("adminProductsTableBody");
    if (!tbody) return;

    // Show current page items from store
    tbody.innerHTML = store.products.map(p => `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <img src="${p.image}" style="width: 40px; height: 40px; border-radius: 6px; object-fit: cover;" />
            <span style="font-weight: 600;">${p.name}</span>
          </div>
        </td>
        <td><span class="product-category-tag">${p.category}</span></td>
        <td style="font-weight: 700;">${store.formatPrice(p.price)}</td>
        <td>
          <span style="font-weight: 700; ${p.stock <= 5 ? 'color: var(--danger);' : ''}">${p.stock} units</span>
        </td>
        <td>
          <button class="btn-secondary" style="color: var(--danger); padding: 0.35rem 0.7rem; font-size: 0.8rem;" 
                  onclick="Admin.deleteProduct(${p.id})">
            Delete
          </button>
        </td>
      </tr>
    `).join("");
  },

  async handleAddProduct() {
    const name = document.getElementById("newProdName")?.value.trim();
    const category = document.getElementById("newProdCategory")?.value;
    const price = document.getElementById("newProdPrice")?.value;
    const stock = document.getElementById("newProdStock")?.value;
    const image = document.getElementById("newProdImage")?.value.trim();
    const desc = document.getElementById("newProdDesc")?.value.trim();

    if (!name || !price || !category) {
      showToast("Please fill in required fields", "warning");
      return;
    }

    const ok = await store.addProduct({
      name,
      category,
      price,
      stock,
      image: image || undefined,
      description: desc
    });

    if (ok) {
      document.getElementById("addProductForm")?.reset();
      showToast(`Added "${name}" to Hanzla Store database!`, "success");
      this.renderProductsTable();
      await this.renderMetrics();
    }
  },

  async deleteProduct(id) {
    if (confirm("Are you sure you want to delete this product from the database?")) {
      const ok = await store.deleteProduct(id);
      if (ok) {
        showToast("Product deleted from database", "info");
        this.renderProductsTable();
        await this.renderMetrics();
      }
    }
  }
};

document.addEventListener("DOMContentLoaded", () => Admin.init());
